const { run, get, all } = require('../config/sqlite');

async function checkIn(req, res, next) {
  const { id } = req.params;

  try {
    const appointment = await get('SELECT id, status FROM appointments WHERE id = ?', [id]);

    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({ success: false, message: 'Invalid status change' });
    }

    const result = await run(
      `UPDATE appointments
       SET status = 'checked_in',
           queue_number = (
             SELECT COALESCE(MAX(queue_appointment.queue_number), 0) + 1
             FROM appointments AS queue_appointment
             JOIN slots AS queue_slot ON queue_slot.id = queue_appointment.slot_id
             JOIN slots AS target_slot ON target_slot.id = appointments.slot_id
             WHERE queue_appointment.doctor_id = appointments.doctor_id
               AND queue_slot.slot_date = target_slot.slot_date
               AND queue_appointment.id <> appointments.id
           )
       WHERE id = ? AND status = 'booked'`,
      [id]
    );

    if (result.changes === 0) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    const updatedAppointment = await get(
      'SELECT id, status, queue_number FROM appointments WHERE id = ?',
      [id]
    );

    if (!updatedAppointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    return res.status(200).json({
      success: true,
      id: updatedAppointment.id,
      status: updatedAppointment.status,
      queue_number: updatedAppointment.queue_number
    });
  } catch (error) {
    return next(error);
  }
}

async function doctorQueueToday(req, res, next) {
  const { id } = req.params;

  try {
    if (req.user.role === 'doctor') {
      const doctor = await get('SELECT id FROM doctors WHERE user_id = ?', [req.user.sub]);
      if (!doctor || String(doctor.id) !== String(id)) {
        return res.status(403).json({
          success: false,
          message: 'You do not have permission for this action'
        });
      }
    }

    const rows = await all(
      `SELECT appointments.id, appointments.patient_id, appointments.doctor_id,
              appointments.slot_id, appointments.status, appointments.queue_number,
              appointments.reason, slots.start_time, users.name AS patient_name
       FROM appointments
       JOIN slots ON slots.id = appointments.slot_id
       JOIN users ON users.id = appointments.patient_id
       WHERE appointments.doctor_id = ?
         AND slots.slot_date = date('now', 'localtime')
         AND appointments.status IN ('checked_in', 'in_consultation', 'completed')
       ORDER BY appointments.queue_number`,
      [id]
    );

    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    return next(error);
  }
}

module.exports = { checkIn, doctorQueueToday };
