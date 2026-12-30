const { run, get, all } = require('../config/sqlite');

const allowedStatuses = ['booked', 'checked_in', 'in_consultation', 'completed', 'cancelled'];
const allowedTransitions = {
  booked: ['checked_in', 'cancelled'],
  checked_in: ['in_consultation'],
  in_consultation: ['completed']
};

async function bookAppointment(req, res, next) {
  const { slot_id, reason } = req.body || {};

  if (slot_id === undefined || slot_id === null || slot_id === '') {
    return res.status(400).json({ success: false, message: 'slot_id is required' });
  }

  let slot;
  let reservation;

  try {
    slot = await get(
      `SELECT slots.id, slots.doctor_id, slots.slot_date, slots.start_time
       FROM slots
       JOIN doctors ON doctors.id = slots.doctor_id
       WHERE slots.id = ?`,
      [slot_id]
    );

    if (!slot) {
      return res.status(404).json({ success: false, message: 'Slot not found' });
    }

    const slotDateTime = new Date(`${slot.slot_date}T${slot.start_time}:00`);
    if (slotDateTime < new Date()) {
      return res.status(400).json({ success: false, message: 'Slot is in the past' });
    }

    const activeAppointment = await get(
      `SELECT appointments.id
       FROM appointments
       JOIN slots ON slots.id = appointments.slot_id
       WHERE appointments.patient_id = ?
         AND appointments.doctor_id = ?
         AND slots.slot_date = ?
         AND appointments.status IN ('booked', 'checked_in', 'in_consultation')
       LIMIT 1`,
      [req.user.sub, slot.doctor_id, slot.slot_date]
    );

    if (activeAppointment) {
      return res.status(409).json({
        success: false,
        message: 'An active appointment already exists with this doctor on this date'
      });
    }

    reservation = await run(
      `UPDATE slots
       SET is_booked = 1
       WHERE id = ?
         AND is_booked = 0
         AND NOT EXISTS (
           SELECT 1
           FROM appointments
           JOIN slots AS appointment_slot ON appointment_slot.id = appointments.slot_id
           WHERE appointments.patient_id = ?
             AND appointments.doctor_id = ?
             AND appointment_slot.slot_date = ?
             AND appointments.status IN ('booked', 'checked_in', 'in_consultation')
         )`,
      [slot_id, req.user.sub, slot.doctor_id, slot.slot_date]
    );
  } catch (error) {
    return next(error);
  }

  if (reservation.changes === 0) {
    try {
      const activeAppointment = await get(
        `SELECT appointments.id
         FROM appointments
         JOIN slots ON slots.id = appointments.slot_id
         WHERE appointments.patient_id = ?
           AND appointments.doctor_id = ?
           AND slots.slot_date = ?
           AND appointments.status IN ('booked', 'checked_in', 'in_consultation')
         LIMIT 1`,
        [req.user.sub, slot.doctor_id, slot.slot_date]
      );
      if (activeAppointment) {
        return res.status(409).json({
          success: false,
          message: 'An active appointment already exists with this doctor on this date'
        });
      }
    } catch (error) {
      return next(error);
    }

    return res.status(409).json({ success: false, message: 'Slot already booked' });
  }

  let appointment;
  try {
    appointment = await run(
      'INSERT INTO appointments (patient_id, doctor_id, slot_id, status, reason) VALUES (?, ?, ?, ?, ?)',
      [req.user.sub, slot.doctor_id, slot_id, 'booked', reason === undefined ? null : reason]
    );
  } catch (error) {
    try {
      await run('UPDATE slots SET is_booked = 0 WHERE id = ?', [slot_id]);
    } catch (rollbackError) {
      rollbackError.cause = error;
      return next(rollbackError);
    }

    return next(error);
  }

  return res.status(201).json({ success: true, id: appointment.lastID });
}

async function listAppointments(req, res, next) {
  const conditions = [];
  const params = [];

  if (req.query.status !== undefined) {
    if (typeof req.query.status !== 'string' || !allowedStatuses.includes(req.query.status)) {
      return res.status(400).json({ success: false, message: 'Invalid appointment status' });
    }
    conditions.push('appointments.status = ?');
    params.push(req.query.status);
  }

  try {
    if (req.user.role === 'patient') {
      conditions.push('appointments.patient_id = ?');
      params.push(req.user.sub);
    } else if (req.user.role === 'doctor') {
      const doctor = await get('SELECT id FROM doctors WHERE user_id = ?', [req.user.sub]);
      if (!doctor) {
        return res.status(200).json({ success: true, data: [] });
      }
      conditions.push('appointments.doctor_id = ?');
      params.push(doctor.id);
    }

    const whereClause = conditions.length > 0
      ? `WHERE ${conditions.join(' AND ')}`
      : '';
    const appointments = await all(
      `SELECT appointments.id, appointments.patient_id, appointments.doctor_id,
              appointments.slot_id, appointments.status, appointments.queue_number,
              appointments.reason, slots.slot_date, slots.start_time,
              users.name AS patient_name
       FROM appointments
       JOIN slots ON slots.id = appointments.slot_id
       JOIN users ON users.id = appointments.patient_id
       ${whereClause}
       ORDER BY slots.slot_date, slots.start_time, appointments.id`,
      params
    );

    return res.status(200).json({ success: true, data: appointments });
  } catch (error) {
    return next(error);
  }
}

async function updateStatus(req, res, next) {
  const { id } = req.params;
  const { status } = req.body || {};

  if (status === 'checked_in') {
    return res.status(400).json({
      success: false,
      message: 'Use /api/queue/check-in to check in a patient'
    });
  }

  try {
    const appointment = await get(
      'SELECT id, status, slot_id, doctor_id FROM appointments WHERE id = ?',
      [id]
    );

    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    if (req.user.role === 'doctor') {
      const doctor = await get('SELECT id FROM doctors WHERE user_id = ?', [req.user.sub]);
      if (!doctor || doctor.id !== appointment.doctor_id) {
        return res.status(403).json({
          success: false,
          message: 'You do not have permission for this action'
        });
      }
    }

    if (!allowedTransitions[appointment.status]?.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status change' });
    }

    const result = await run(
      'UPDATE appointments SET status = ? WHERE id = ? AND status = ?',
      [status, id, appointment.status]
    );

    if (result.changes === 0) {
      const currentAppointment = await get(
        'SELECT id, status FROM appointments WHERE id = ?',
        [id]
      );
      if (!currentAppointment) {
        return res.status(404).json({ success: false, message: 'Appointment not found' });
      }

      return res.status(400).json({ success: false, message: 'Invalid status change' });
    }

    if (status === 'cancelled') {
      await run('UPDATE slots SET is_booked = 0 WHERE id = ?', [appointment.slot_id]);
    }

    return res.status(200).json({ success: true, id: appointment.id, status });
  } catch (error) {
    return next(error);
  }
}

async function cancelAppointment(req, res, next) {
  const { id } = req.params;
  const patientId = req.user.sub;

  try {
    const appointment = await get(
      'SELECT id, status, slot_id FROM appointments WHERE id = ? AND patient_id = ?',
      [id, patientId]
    );

    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({ success: false, message: 'Invalid status change' });
    }

    const result = await run(
      'UPDATE appointments SET status = ? WHERE id = ? AND patient_id = ? AND status = ?',
      ['cancelled', id, patientId, 'booked']
    );

    if (result.changes === 0) {
      const currentAppointment = await get(
        'SELECT id, status FROM appointments WHERE id = ? AND patient_id = ?',
        [id, patientId]
      );
      if (!currentAppointment) {
        return res.status(404).json({ success: false, message: 'Appointment not found' });
      }

      return res.status(400).json({ success: false, message: 'Invalid status change' });
    }

    await run('UPDATE slots SET is_booked = 0 WHERE id = ?', [appointment.slot_id]);

    return res.status(200).json({ success: true, id: appointment.id, status: 'cancelled' });
  } catch (error) {
    return next(error);
  }
}

module.exports = { bookAppointment, listAppointments, updateStatus, cancelAppointment };
