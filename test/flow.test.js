require('dotenv').config();
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { after, before, describe, test } = require('node:test');
const app = require('../app');
const { run, all, initTables } = require('../config/sqlite');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'clinicq-flow-test-secret';

const context = {
  createdUserIds: [],
  password: 'FlowTestPassword123'
};

function localDateTime(minutesAhead) {
  const date = new Date(Date.now() + minutesAhead * 60 * 1000);
  const pad = (value) => String(value).padStart(2, '0');
  return {
    date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`
  };
}

async function request(method, route, token, body) {
  const response = await fetch(`${context.baseUrl}${route}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const text = await response.text();
  return {
    status: response.status,
    body: text && response.headers.get('content-type').includes('application/json')
      ? JSON.parse(text)
      : null,
    text
  };
}

describe('ClinicQ backend flow', () => {
  before(async () => {
    await initTables();

    const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    context.adminEmail = `flow-admin-${suffix}@clinicq.test`;
    context.doctorEmail = `flow-doctor-${suffix}@clinicq.test`;
    context.patientEmail = `flow-patient-${suffix}@clinicq.test`;
    context.secondPatientEmail = `flow-second-${suffix}@clinicq.test`;

    const adminHash = await bcrypt.hash(context.password, 10);
    const adminResult = await run(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      ['Flow Admin', context.adminEmail, adminHash, 'admin']
    );
    context.createdUserIds.push(adminResult.lastID);

    context.server = app.listen(0, '127.0.0.1');
    await new Promise((resolve, reject) => {
      context.server.once('listening', resolve);
      context.server.once('error', reject);
    });
    context.baseUrl = `http://127.0.0.1:${context.server.address().port}`;

    const adminLogin = await request('POST', '/api/auth/login', null, {
      email: context.adminEmail,
      password: context.password
    });
    assert.equal(adminLogin.status, 200);
    context.adminToken = adminLogin.body.token;
  });

  after(async () => {
    if (context.server) {
      await new Promise((resolve) => context.server.close(resolve));
    }

    if (context.createdUserIds.length > 0) {
      const userPlaceholders = context.createdUserIds.map(() => '?').join(', ');
      const doctors = await all(
        `SELECT id FROM doctors WHERE user_id IN (${userPlaceholders})`,
        context.createdUserIds
      );
      if (doctors.length > 0) {
        const doctorIds = doctors.map((doctor) => doctor.id);
        const doctorPlaceholders = doctorIds.map(() => '?').join(', ');
        await run(
          `DELETE FROM appointments WHERE patient_id IN (${userPlaceholders}) OR doctor_id IN (${doctorPlaceholders})`,
          [...context.createdUserIds, ...doctorIds]
        );
        await run(`DELETE FROM slots WHERE doctor_id IN (${doctorPlaceholders})`, doctorIds);
        await run(`DELETE FROM doctors WHERE id IN (${doctorPlaceholders})`, doctorIds);
      }
      await run(`DELETE FROM users WHERE id IN (${userPlaceholders})`, context.createdUserIds);
    }
  });

  test('admin creates a doctor and the doctor login token has the doctor role', async () => {
    const registration = await request('POST', '/api/auth/register', null, {
      name: 'Flow Doctor',
      email: context.doctorEmail,
      password: context.password
    });
    assert.equal(registration.status, 201);
    context.doctorUserId = registration.body.id;
    context.createdUserIds.push(context.doctorUserId);

    const duplicateRegistration = await request('POST', '/api/auth/register', null, {
      name: 'Duplicate Flow Doctor',
      email: context.doctorEmail,
      password: context.password
    });
    assert.equal(duplicateRegistration.status, 409);

    const created = await request('POST', '/api/doctors', context.adminToken, {
      user_id: context.doctorUserId,
      specialization: 'General Medicine'
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.user_id, context.doctorUserId);
    context.doctorId = created.body.id;

    const duplicate = await request('POST', '/api/doctors', context.adminToken, {
      user_id: context.doctorUserId,
      specialization: 'General Medicine'
    });
    assert.equal(duplicate.status, 409);

    const adminProfile = await request('POST', '/api/doctors', context.adminToken, {
      user_id: context.createdUserIds[0],
      specialization: 'General Medicine'
    });
    assert.equal(adminProfile.status, 400);

    const doctorLogin = await request('POST', '/api/auth/login', null, {
      email: context.doctorEmail,
      password: context.password
    });
    assert.equal(doctorLogin.status, 200);
    context.doctorToken = doctorLogin.body.token;
    assert.equal(jwt.verify(context.doctorToken, process.env.JWT_SECRET).role, 'doctor');
  });

  test('patients book slots, duplicate bookings fail, and active or past slots are rejected', async () => {
    const patient = await request('POST', '/api/auth/register', null, {
      name: 'Flow Patient',
      email: context.patientEmail,
      password: context.password
    });
    assert.equal(patient.status, 201);
    context.patientUserId = patient.body.id;
    context.createdUserIds.push(context.patientUserId);

    const secondPatient = await request('POST', '/api/auth/register', null, {
      name: '=Formula Patient',
      email: context.secondPatientEmail,
      password: context.password
    });
    assert.equal(secondPatient.status, 201);
    context.secondPatientUserId = secondPatient.body.id;
    context.createdUserIds.push(context.secondPatientUserId);

    const patientLogin = await request('POST', '/api/auth/login', null, {
      email: context.patientEmail,
      password: context.password
    });
    assert.equal(patientLogin.status, 200);
    context.patientToken = patientLogin.body.token;

    const secondPatientLogin = await request('POST', '/api/auth/login', null, {
      email: context.secondPatientEmail,
      password: context.password
    });
    assert.equal(secondPatientLogin.status, 200);
    context.secondPatientToken = secondPatientLogin.body.token;

    const slot = localDateTime(20);
    const createdSlot = await request('POST', '/api/slots', context.doctorToken, {
      doctor_id: context.doctorId,
      slot_date: slot.date,
      start_time: slot.time
    });
    assert.equal(createdSlot.status, 201);
    context.slotId = createdSlot.body.id;

    const booking = await request('POST', '/api/appointments', context.patientToken, {
      slot_id: context.slotId,
      reason: 'Flow test'
    });
    assert.equal(booking.status, 201);
    context.appointmentId = booking.body.id;

    const duplicateBooking = await request(
      'POST',
      '/api/appointments',
      context.secondPatientToken,
      { slot_id: context.slotId }
    );
    assert.equal(duplicateBooking.status, 409);

    const secondSlotTime = localDateTime(24 * 60 + 20);
    const secondSlot = await request('POST', '/api/slots', context.doctorToken, {
      doctor_id: context.doctorId,
      slot_date: secondSlotTime.date,
      start_time: secondSlotTime.time
    });
    assert.equal(secondSlot.status, 201);
    const secondBooking = await request(
      'POST',
      '/api/appointments',
      context.secondPatientToken,
      { slot_id: secondSlot.body.id }
    );
    assert.equal(secondBooking.status, 201);
    context.secondAppointmentId = secondBooking.body.id;

    const sameDaySlotTime = localDateTime(35);
    const sameDaySlot = await request('POST', '/api/slots', context.doctorToken, {
      doctor_id: context.doctorId,
      slot_date: sameDaySlotTime.date,
      start_time: sameDaySlotTime.time
    });
    assert.equal(sameDaySlot.status, 201);
    const activeConflict = await request(
      'POST',
      '/api/appointments',
      context.patientToken,
      { slot_id: sameDaySlot.body.id }
    );
    assert.equal(activeConflict.status, 409);

    const pastTime = localDateTime(-20);
    const pastSlot = await request('POST', '/api/slots', context.doctorToken, {
      doctor_id: context.doctorId,
      slot_date: pastTime.date,
      start_time: pastTime.time
    });
    assert.equal(pastSlot.status, 201);
    const pastBooking = await request(
      'POST',
      '/api/appointments',
      context.secondPatientToken,
      { slot_id: pastSlot.body.id }
    );
    assert.equal(pastBooking.status, 400);
    assert.equal(pastBooking.body.message, 'Slot is in the past');
  });

  test('appointment lists are role-scoped and check-in populates the doctor queue', async () => {
    const patientList = await request('GET', '/api/appointments', context.patientToken);
    assert.equal(patientList.status, 200);
    assert.equal(patientList.body.data.length, 1);
    assert.equal(patientList.body.data[0].patient_id, context.patientUserId);
    assert.equal(patientList.body.data[0].patient_name, 'Flow Patient');

    const secondPatientList = await request('GET', '/api/appointments', context.secondPatientToken);
    assert.equal(secondPatientList.status, 200);
    assert.equal(secondPatientList.body.data.length, 1);
    assert.equal(secondPatientList.body.data[0].id, context.secondAppointmentId);

    const statusFilter = await request(
      'GET',
      '/api/appointments?status=booked',
      context.patientToken
    );
    assert.equal(statusFilter.status, 200);
    assert.equal(statusFilter.body.data.length, 1);

    const invalidStatus = await request(
      'GET',
      '/api/appointments?status=unknown',
      context.patientToken
    );
    assert.equal(invalidStatus.status, 400);

    const checkIn = await request(
      'POST',
      `/api/queue/check-in/${context.appointmentId}`,
      context.adminToken
    );
    assert.equal(checkIn.status, 200);
    assert.equal(checkIn.body.queue_number, 1);

    const repeatCheckIn = await request(
      'POST',
      `/api/queue/check-in/${context.appointmentId}`,
      context.adminToken
    );
    assert.equal(repeatCheckIn.status, 400);

    const doctorList = await request('GET', '/api/appointments', context.doctorToken);
    assert.equal(doctorList.status, 200);
    assert.equal(doctorList.body.data.length, 2);
    assert.ok(doctorList.body.data.some((appointment) => appointment.id === context.appointmentId));

    const doctorQueue = await request(
      'GET',
      `/api/queue/doctor/${context.doctorId}/today`,
      context.doctorToken
    );
    assert.equal(doctorQueue.status, 200);
    assert.equal(doctorQueue.body.data.length, 1);
    assert.equal(doctorQueue.body.data[0].queue_number, 1);

    const directCheckIn = await request(
      'PATCH',
      `/api/appointments/${context.appointmentId}/status`,
      context.doctorToken,
      { status: 'checked_in' }
    );
    assert.equal(directCheckIn.status, 400);
    assert.equal(
      directCheckIn.body.message,
      'Use /api/queue/check-in to check in a patient'
    );
  });

  test('admin CSV export protects formula-like patient names', async () => {
    const csv = await request(
      'GET',
      '/api/reports/appointments.csv',
      context.adminToken
    );
    assert.equal(csv.status, 200);
    assert.match(csv.text, /'=Formula Patient/);
  });
});
