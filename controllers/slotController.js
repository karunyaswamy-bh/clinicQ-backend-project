const { run, get, all } = require('../config/sqlite');

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function isValidDate(value) {
  if (typeof value !== 'string' || !datePattern.test(value)) {
    return false;
  }

  const parsedDate = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === value;
}

async function createSlot(req, res, next) {
  const { doctor_id, slot_date, start_time } = req.body || {};
  const doctorId = Number(doctor_id);
  const validDoctorId = (typeof doctor_id === 'number' || typeof doctor_id === 'string') &&
    /^\d+$/.test(String(doctor_id)) &&
    Number.isSafeInteger(doctorId) &&
    doctorId > 0;

  if (!validDoctorId || !isValidDate(slot_date) || typeof start_time !== 'string' || !timePattern.test(start_time)) {
    return res.status(400).json({
      success: false,
      message: 'A valid doctor_id, slot_date (YYYY-MM-DD), and start_time (HH:MM) are required'
    });
  }

  try {
    if (req.user.role === 'doctor') {
      const doctor = await get('SELECT id FROM doctors WHERE user_id = ?', [req.user.sub]);
      if (!doctor || doctor.id !== doctorId) {
        return res.status(403).json({
          success: false,
          message: 'You do not have permission for this action'
        });
      }
    }

    const result = await run(
      'INSERT INTO slots (doctor_id, slot_date, start_time) VALUES (?, ?, ?)',
      [doctorId, slot_date, start_time]
    );

    return res.status(201).json({ success: true, id: result.lastID });
  } catch (error) {
    if (
      error.code === 'SQLITE_CONSTRAINT' &&
      error.message.includes('UNIQUE constraint failed: slots.doctor_id, slots.slot_date, slots.start_time')
    ) {
      return res.status(409).json({ success: false, message: 'Slot already exists' });
    }

    return next(error);
  }
}

async function listSlotsForDoctor(req, res, next) {
  const { id } = req.params;
  const { date } = req.query;

  if (!isValidDate(date)) {
    return res.status(400).json({ success: false, message: 'A valid date (YYYY-MM-DD) is required' });
  }

  try {
    const rows = await all(
      'SELECT id, doctor_id, slot_date, start_time, is_booked FROM slots WHERE doctor_id = ? AND slot_date = ? ORDER BY start_time',
      [id, date]
    );

    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    return next(error);
  }
}

module.exports = { createSlot, listSlotsForDoctor };
