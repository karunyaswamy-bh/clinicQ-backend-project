const bcrypt = require('bcrypt');
const { get, run } = require('./sqlite');

const DEMO_DOCTORS = [
  {
    key: 'doctor1',
    name: 'Dr. Aarav Mehta',
    email: 'demo.doctor1@clinicq.test',
    specialization: 'General Medicine',
    experienceYears: 8,
    consultationFee: 500
  },
  {
    key: 'doctor2',
    name: 'Dr. Priya Nair',
    email: 'demo.doctor2@clinicq.test',
    specialization: 'Cardiology',
    experienceYears: 12,
    consultationFee: 800
  },
  {
    key: 'doctor3',
    name: 'Dr. Rohan Kulkarni',
    email: 'demo.doctor3@clinicq.test',
    specialization: 'Pediatrics',
    experienceYears: 6,
    consultationFee: 600
  },
  {
    key: 'doctor4',
    name: 'Dr. Sneha Iyer',
    email: 'demo.doctor4@clinicq.test',
    specialization: 'Dermatology',
    experienceYears: 10,
    consultationFee: 700
  },
  {
    key: 'doctor5',
    name: 'Dr. Vikram Rao',
    email: 'demo.doctor5@clinicq.test',
    specialization: 'Orthopedics',
    experienceYears: 15,
    consultationFee: 900
  }
];

const DEMO_PATIENTS = [
  { key: 'patient1', name: 'Ananya Sharma', email: 'demo.patient1@clinicq.test' },
  { key: 'patient2', name: 'Rahul Verma', email: 'demo.patient2@clinicq.test' },
  { key: 'patient3', name: 'Kavya Reddy', email: 'demo.patient3@clinicq.test' },
  { key: 'patient4', name: 'Arjun Patel', email: 'demo.patient4@clinicq.test' }
];

function formatUtcDate(date) {
  return date.toISOString().slice(0, 10);
}

function addUtcDays(date, days) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + days));
}

async function ensureUser(name, email, passwordHash, role) {
  const existing = await get('SELECT id FROM users WHERE email = ?', [email]);
  if (existing) {
    return existing.id;
  }

  const result = await run(
    'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
    [name, email, passwordHash, role]
  );
  return result.lastID;
}

async function ensureDoctorProfile(userId, specialization, experienceYears, consultationFee) {
  const existing = await get('SELECT id FROM doctors WHERE user_id = ?', [userId]);
  if (existing) {
    return existing.id;
  }

  const result = await run(
    'INSERT INTO doctors (user_id, specialization, experience_years, consultation_fee) VALUES (?, ?, ?, ?)',
    [userId, specialization, experienceYears, consultationFee]
  );
  return result.lastID;
}

async function ensureSlot(doctorId, slotDate, startTime) {
  const existing = await get(
    'SELECT id FROM slots WHERE doctor_id = ? AND slot_date = ? AND start_time = ?',
    [doctorId, slotDate, startTime]
  );
  if (existing) {
    return existing.id;
  }

  const result = await run(
    'INSERT INTO slots (doctor_id, slot_date, start_time) VALUES (?, ?, ?)',
    [doctorId, slotDate, startTime]
  );
  return result.lastID;
}

async function ensureAppointment(patientId, doctorId, slotId, status, queueNumber, reason) {
  const existing = await get('SELECT id FROM appointments WHERE slot_id = ?', [slotId]);
  if (existing) {
    return existing.id;
  }

  if (status !== 'cancelled') {
    await run('UPDATE slots SET is_booked = 1 WHERE id = ?', [slotId]);
  }

  const result = await run(
    'INSERT INTO appointments (patient_id, doctor_id, slot_id, status, queue_number, reason) VALUES (?, ?, ?, ?, ?, ?)',
    [patientId, doctorId, slotId, status, queueNumber, reason]
  );
  return result.lastID;
}

/**
 * Seeds idempotent demo doctors, patients, slots, and appointments into SQLite
 * when SEED_DEMO is "true" and DEMO_PASSWORD meets the 16-character minimum.
 */
async function seedDemoData() {
  if (process.env.SEED_DEMO !== 'true') {
    return;
  }

  const demoPassword = process.env.DEMO_PASSWORD;
  if (!demoPassword || demoPassword.length < 16) {
    console.log('Demo seed skipped');
    return;
  }

  const passwordHash = await bcrypt.hash(demoPassword, 10);

  const doctorIds = {};
  for (const doc of DEMO_DOCTORS) {
    const userId = await ensureUser(doc.name, doc.email, passwordHash, 'doctor');
    doctorIds[doc.key] = await ensureDoctorProfile(
      userId,
      doc.specialization,
      doc.experienceYears,
      doc.consultationFee
    );
  }

  const patientIds = {};
  for (const patient of DEMO_PATIENTS) {
    patientIds[patient.key] = await ensureUser(patient.name, patient.email, passwordHash, 'patient');
  }

  const now = new Date();
  const todayUtc = formatUtcDate(now);
  const yesterdayUtc = formatUtcDate(addUtcDays(now, -1));
  const tomorrowUtc = formatUtcDate(addUtcDays(now, 1));

  const slotSpecs = [
    { key: 'd1_today_2300', doctorKey: 'doctor1', date: todayUtc, time: '23:00' },
    { key: 'd1_today_2330', doctorKey: 'doctor1', date: todayUtc, time: '23:30' },
    { key: 'd1_yesterday_0900', doctorKey: 'doctor1', date: yesterdayUtc, time: '09:00' },
    { key: 'd1_tomorrow_1000', doctorKey: 'doctor1', date: tomorrowUtc, time: '10:00' },
    { key: 'd2_today_2300', doctorKey: 'doctor2', date: todayUtc, time: '23:00' },
    { key: 'd2_today_2330', doctorKey: 'doctor2', date: todayUtc, time: '23:30' },
    { key: 'd2_tomorrow_1030', doctorKey: 'doctor2', date: tomorrowUtc, time: '10:30' },
    { key: 'd3_today_2300', doctorKey: 'doctor3', date: todayUtc, time: '23:00' },
    { key: 'd3_tomorrow_1100', doctorKey: 'doctor3', date: tomorrowUtc, time: '11:00' },
    { key: 'd4_today_2300', doctorKey: 'doctor4', date: todayUtc, time: '23:00' },
    { key: 'd4_tomorrow_1130', doctorKey: 'doctor4', date: tomorrowUtc, time: '11:30' },
    { key: 'd5_today_2300', doctorKey: 'doctor5', date: todayUtc, time: '23:00' },
    { key: 'd5_tomorrow_1200', doctorKey: 'doctor5', date: tomorrowUtc, time: '12:00' }
  ];

  const slotIds = {};
  for (const slot of slotSpecs) {
    slotIds[slot.key] = await ensureSlot(doctorIds[slot.doctorKey], slot.date, slot.time);
  }

  const appointmentSpecs = [
    {
      key: 'primary',
      patientKey: 'patient1',
      doctorKey: 'doctor1',
      slotKey: 'd1_today_2300',
      status: 'checked_in',
      queueNumber: 1,
      reason: 'Demo consultation'
    },
    {
      key: 'cardiology',
      patientKey: 'patient2',
      doctorKey: 'doctor2',
      slotKey: 'd2_today_2300',
      status: 'booked',
      queueNumber: null,
      reason: 'Chest discomfort and blood pressure check'
    },
    {
      key: 'pediatrics',
      patientKey: 'patient3',
      doctorKey: 'doctor3',
      slotKey: 'd3_today_2300',
      status: 'in_consultation',
      queueNumber: 1,
      reason: 'Pediatric fever follow-up'
    },
    {
      key: 'completed',
      patientKey: 'patient4',
      doctorKey: 'doctor1',
      slotKey: 'd1_yesterday_0900',
      status: 'completed',
      queueNumber: 1,
      reason: 'Annual health checkup'
    },
    {
      key: 'dermatology',
      patientKey: 'patient4',
      doctorKey: 'doctor4',
      slotKey: 'd4_today_2300',
      status: 'booked',
      queueNumber: null,
      reason: 'Skin allergy evaluation'
    }
  ];

  const appointmentIds = {};
  for (const appt of appointmentSpecs) {
    appointmentIds[appt.key] = await ensureAppointment(
      patientIds[appt.patientKey],
      doctorIds[appt.doctorKey],
      slotIds[appt.slotKey],
      appt.status,
      appt.queueNumber,
      appt.reason
    );
  }

  console.log(
    `Demo seed ready: doctor1_id=${doctorIds.doctor1}, doctor2_id=${doctorIds.doctor2}, patient1_id=${patientIds.patient1}, patient2_id=${patientIds.patient2}, slot_today_2300_id=${slotIds.d1_today_2300}, slot_today_2330_id=${slotIds.d1_today_2330}, slot_yesterday_0900_id=${slotIds.d1_yesterday_0900}, appointment_id=${appointmentIds.primary}, total_doctors=${DEMO_DOCTORS.length}, total_patients=${DEMO_PATIENTS.length}, total_slots=${slotSpecs.length}, total_appointments=${appointmentSpecs.length}`
  );
}

module.exports = { seedDemoData };
