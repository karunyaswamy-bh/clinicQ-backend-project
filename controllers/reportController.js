const { Readable, Transform } = require('stream');
const { pipeline } = require('stream/promises');
const { all } = require('../config/sqlite');

const batchSize = 100;
const reportQuery = `
  SELECT appointments.id AS appointment_id,
         users.name AS patient_name,
         doctors.id AS doctor_id,
         slots.slot_date,
         slots.start_time,
         appointments.status,
         appointments.queue_number
  FROM appointments
  JOIN users ON users.id = appointments.patient_id
  JOIN doctors ON doctors.id = appointments.doctor_id
  JOIN slots ON slots.id = appointments.slot_id
  WHERE slots.slot_date > ?
     OR (slots.slot_date = ? AND slots.start_time > ?)
     OR (slots.slot_date = ? AND slots.start_time = ? AND appointments.id > ?)
  ORDER BY slots.slot_date, slots.start_time, appointments.id
  LIMIT ?
`;
const columns = [
  'appointment_id',
  'patient_name',
  'doctor_id',
  'slot_date',
  'start_time',
  'status',
  'queue_number'
];

function escapeCsvValue(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

async function* readAppointmentRows() {
  let lastSlotDate = '';
  let lastStartTime = '';
  let lastAppointmentId = 0;

  while (true) {
    const rows = await all(reportQuery, [
      lastSlotDate,
      lastSlotDate,
      lastStartTime,
      lastSlotDate,
      lastStartTime,
      lastAppointmentId,
      batchSize
    ]);
    if (rows.length === 0) {
      return;
    }

    for (const row of rows) {
      yield row;
      lastSlotDate = row.slot_date;
      lastStartTime = row.start_time;
      lastAppointmentId = row.appointment_id;
    }

    if (rows.length < batchSize) {
      return;
    }
  }
}

async function exportAppointmentsCsv(req, res, next) {
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="appointments.csv"');
  res.write(`${columns.map(escapeCsvValue).join(',')}\r\n`);

  const csvTransform = new Transform({
    writableObjectMode: true,
    transform(row, encoding, callback) {
      const line = columns.map((column) => escapeCsvValue(row[column])).join(',');
      callback(null, `${line}\r\n`);
    }
  });

  try {
    await pipeline(Readable.from(readAppointmentRows()), csvTransform, res);
  } catch (error) {
    return next(error);
  }
}

module.exports = { exportAppointmentsCsv };
