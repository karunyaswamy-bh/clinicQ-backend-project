# ClinicQ Backend Overview

ClinicQ is an Express 5 API for healthcare appointment scheduling and queue management. It uses SQLite for accounts and appointment workflows, and MongoDB through Mongoose for consultation notes and medical-document metadata.

## Project files

| File or folder | Purpose |
| --- | --- |
| `app.js` | Express setup and API route mounting |
| `server.js` | Environment loading, database initialization, and server startup |
| `package.json` | Project scripts and dependencies |
| `package-lock.json` | Locked dependency versions |
| `config/` | SQLite helpers/schema and MongoDB connection |
| `controllers/` | Authentication, doctor, slot, appointment, queue, notes, documents, and report behavior |
| `middleware/` | Validation, authentication, authorization, and error handling |
| `models/` | Mongoose models for consultation notes and medical documents |
| `routes/` | Express route definitions |
| `seed.js` | Local test-account and doctor-profile seeding; exclude from submission when test accounts should not ship |
| `.env.example` | Placeholder environment-variable template; never put real credentials here |
| `.gitignore` | Excludes local dependencies, secrets, database, uploads, logs, seed data, and CSV exports |
| `test/flow.test.js` | End-to-end flow test |

## Data and access

SQLite stores users, doctor profiles, appointment slots, and appointments. MongoDB stores consultation notes and medical-document metadata. Passwords are hashed with bcrypt; login issues one-hour JWTs. Protected routes use authentication and role checks, with patient and doctor ownership enforced where applicable.

## Appointment and queue behavior

Slot creation has a unique constraint on doctor, date, and start time to prevent duplicate slot creation. Booking uses a conditional `UPDATE slots ... WHERE is_booked = 0` as the double-booking guard. The API also rejects past slots and a patient's second active appointment with the same doctor on the same date.

Use `POST /api/queue/check-in/:id` to check in an appointment; it assigns a queue number. The appointment status endpoint does not perform check-in.

## Appointment endpoints

| Method and path | Access | Behavior |
| --- | --- | --- |
| `POST /api/appointments` | Patient | Book an available slot |
| `GET /api/appointments` | Any authenticated role | List appointments visible to the caller; optional `?status=` filter |
| `PATCH /api/appointments/:id/status` | Doctor or admin | Advance an allowed appointment status (not check-in) |
| `PATCH /api/appointments/:id/cancel` | Patient | Cancel the caller's booked appointment |

Patients see only their own appointments. Doctors see appointments assigned to their doctor profile; admins see all appointments. Appointment results include slot date/time and patient name.

## Local commands

Install dependencies with `npm install`, configure `.env` from `.env.example`, then run `npm start` or `npm run dev`. Run the flow test with `npm test`. Do not submit `.env`, `clinicq.db`, `node_modules/`, local uploads/logs, or test data.
