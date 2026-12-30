# ClinicQ — Doctor Appointment Scheduling & Queue Management Portal

Full-stack healthcare application for **doctor appointment scheduling, live queue management, consultation notes, medical document uploads, and streaming CSV reporting**.

- **Frontend:** Vite + React 19 + Tailwind CSS v4 + React Router v7 + Axios + Lucide React
- **Backend:** Express 5 + SQLite (`sqlite3`) + MongoDB Atlas (Mongoose) + JWT + bcrypt
- **Live Frontend (Vercel):** https://clinicq-frontend.vercel.app/
- **Live Backend API (Render):** https://clinicq-backend-ssvp.onrender.com
- **Repository:** https://github.com/karunyaswamy-bh/clinicQ-backend-project

---

## Live Portal Features

| Role | What they can do |
| --- | --- |
| **Patient** (`patient`) | Register an account, browse/sort/search doctors, view date-wise available slots, book appointments, cancel booked appointments, view assigned queue numbers, read consultation notes, and upload/download medical documents (≤ 5 MB). |
| **Doctor** (`doctor`) | Create time slots for their own schedule, view assigned appointments, monitor today's live queue, start consultations and mark visits completed, create/edit/delete consultation notes (diagnosis, prescription, advice, follow-up date), and download patient medical documents. |
| **Admin** (`admin`) | Create doctor profiles, add slots for any doctor, check in booked patients (auto-assigns queue number), monitor live queues across doctors, update appointment status, view all appointments/notes/documents, and export appointments as a streaming CSV report. |

> **Note on Nurse / Front-Desk Role:** The ClinicQ backend database schema enforces three roles (`CHECK (role IN ('patient', 'doctor', 'admin'))`). Reception / nurse front-desk workflows such as patient check-in and queue assignment are handled under the `admin` role in the current backend without modifying the database schema.

---

## Project Structure

```text
.
├── app.js                          # Express 5 app setup and API route mounting
├── server.js                       # Env loading, DB initialization, and server startup
├── render.yaml                     # Render Blueprint configuration (rebuilds sqlite3 from source)
├── package.json                    # Backend scripts and dependencies
├── .env.example                    # Backend environment variable template
├── PROJECT_OVERVIEW.md             # Concise backend architecture notes
├── ClinicQ_Postman_Collection.json # Ready-to-import Postman API test collection
├── config/
│   ├── sqlite.js                   # SQLite schema & promise helpers
│   ├── mongo.js                    # MongoDB Atlas connection via Mongoose
│   └── bootstrap.js                # Optional first-admin bootstrap (ADMIN_EMAIL / ADMIN_PASSWORD)
├── controllers/                    # auth, doctor, slot, appointment, queue, notes, document, report
├── middleware/                     # authenticate (JWT), authorize (RBAC), validate, errorHandler
├── models/                         # Mongoose schemas: ConsultationNote, MedicalDocument
├── routes/                         # Express route definitions for all 8 API modules
├── test/
│   └── flow.test.js                # End-to-end backend flow test (node --test)
└── frontend/                       # Vite + React 19 + Tailwind CSS v4 SPA (deployed on Vercel)
    ├── vercel.json                 # SPA rewrite + same-origin /api proxy to Render backend
    ├── vite.config.js              # Vite config with /api dev proxy
    ├── package.json
    ├── .env.example                # Optional VITE_API_BASE_URL override
    ├── index.html
    └── src/
        ├── main.jsx
        ├── index.css
        ├── App.jsx
        ├── context/AuthContext.jsx # JWT login, /auth/me role hydration & logout
        ├── lib/                    # api.js (Axios + interceptors + blob downloads), format.js
        ├── components/             # Alert, EmptyState, Modal, Navbar, ProtectedRoute
        └── pages/                  # LoginPage, RegisterPage, DoctorsPage, AppointmentsPage,
                                    # QueuePage, AdminDashboardPage
```

---

## Role-Based Access Control (RBAC)

| Action | `admin` | `doctor` (own profile) | `patient` (self) | Unauthenticated |
| --- | :---: | :---: | :---: | :---: |
| `GET /` (Health check) | ✅ | ✅ | ✅ | ✅ |
| `POST /api/auth/register`, `POST /api/auth/login` | ✅ | ✅ | ✅ | ✅ |
| `GET /api/auth/me` | ✅ | ✅ | ✅ | ❌ `401` |
| `POST /api/doctors` (create doctor profile) | ✅ | ❌ `403` | ❌ `403` | ❌ `401` |
| `GET /api/doctors`, `GET /api/doctors/:id/slots?date=YYYY-MM-DD` | ✅ | ✅ | ✅ | ❌ `401` |
| `POST /api/slots` | ✅ (any doctor) | ✅ (own only) | ❌ `403` | ❌ `401` |
| `POST /api/appointments` (book slot) | ❌ `403` | ❌ `403` | ✅ | ❌ `401` |
| `GET /api/appointments` (optional `?status=`) | ✅ (all) | ✅ (assigned) | ✅ (own) | ❌ `401` |
| `PATCH /api/appointments/:id/status` | ✅ | ✅ (assigned) | ❌ `403` | ❌ `401` |
| `PATCH /api/appointments/:id/cancel` | ❌ `403` | ❌ `403` | ✅ (own booked) | ❌ `401` |
| `POST /api/queue/check-in/:id` (assigns queue number) | ✅ | ❌ `403` | ❌ `403` | ❌ `401` |
| `GET /api/queue/doctor/:id/today` | ✅ (any doctor) | ✅ (own only) | ❌ `403` | ❌ `401` |
| `POST / PUT / DELETE /api/notes` | ❌ `403` | ✅ (own) | ❌ `403` | ❌ `401` |
| `GET /api/notes` (`q`, `sortBy`, `order`, `page`, `limit`) | ✅ (all) | ✅ (own) | ✅ (own) | ❌ `401` |
| `POST /api/documents/:appointmentId` (≤ 5 MB) | ❌ `403` | ❌ `403` | ✅ (own) | ❌ `401` |
| `GET /api/documents/:id` (streamed download) | ✅ | ✅ (assigned) | ✅ (own) | ❌ `401` |
| `GET /api/reports/appointments.csv` (streaming CSV) | ✅ | ❌ `403` | ❌ `403` | ❌ `401` |

---

## Demo Seed Accounts (Development Only)

The accounts below follow ClinicQ's bootstrap (`config/bootstrap.js`) and demo-seed (`config/demoSeed.js`) setup. Passwords are configured via environment variables (`ADMIN_PASSWORD` ≥ 8 chars, `DEMO_PASSWORD` ≥ 16 chars) — never commit real production credentials.

| Role | Name | Email | Password |
| --- | --- | --- | --- |
| `admin` | ClinicQ Administrator | `admin@clinicq.test` | `Admin@ClinicQ!2026` *(set via `ADMIN_PASSWORD`)* |
| `doctor` | Demo Doctor One *(General Medicine, 8 yrs, ₹500)* | `demo.doctor1@clinicq.test` | `ClinicQ!DemoPass2026` *(set via `DEMO_PASSWORD`)* |
| `doctor` | Demo Doctor Two *(Cardiology, 12 yrs, ₹800)* | `demo.doctor2@clinicq.test` | `ClinicQ!DemoPass2026` *(set via `DEMO_PASSWORD`)* |
| `patient` | Demo Patient One | `demo.patient1@clinicq.test` | `ClinicQ!DemoPass2026` *(set via `DEMO_PASSWORD`)* |
| `patient` | Demo Patient Two | `demo.patient2@clinicq.test` | `ClinicQ!DemoPass2026` *(set via `DEMO_PASSWORD`)* |

> **Tip:** New patient accounts can also be created directly from the live portal via **`/register`** (`POST /api/auth/register`).

### Required Environment Variables for Demo Seeding

Set these on your host (e.g. Render → **Environment**) or in your local `.env` to create the accounts above automatically on startup:

```env
ADMIN_EMAIL=admin@clinicq.test
ADMIN_PASSWORD=Admin@ClinicQ!2026
SEED_DEMO=true
DEMO_PASSWORD=ClinicQ!DemoPass2026
```

*(On Render's free plan, SQLite `clinicq.db` and local `uploads/` are ephemeral and reset on restarts/redeploys.)*

---

## Setup & Run (PowerShell)

```powershell
# 1. Install backend and frontend dependencies
npm install
cd frontend; npm install; cd ..

# 2. Configure backend environment
Copy-Item .env.example .env
# Edit .env with your MONGO_URI, a long random JWT_SECRET, and optional ADMIN_EMAIL / ADMIN_PASSWORD.

# 3. Terminal 1 — Start backend API (http://localhost:3000)
npm run dev

# 4. Terminal 2 — Start frontend UI (http://localhost:5173)
cd frontend
npm run dev

# 5. Run end-to-end backend tests
npm test
```

### Frontend Build (Production)

```powershell
cd frontend
npm run build
```

---

## Key Endpoint Reference

- **Auth (`/api/auth`):**
  - `POST /register` — Register a new `patient` account (`{ name, email, password }`)
  - `POST /login` — Authenticate and receive a 1-hour JWT (`{ token, user: { id, name, email } }`)
  - `GET /me` — Decode the current JWT payload (`{ user: { sub, role } }`)
- **Doctors (`/api/doctors`):**
  - `GET /` — List doctors (supports `?specialization=`, `?sortBy=consultation_fee|experience_years`, `?order=asc|desc`)
  - `POST /` — Admin creates a doctor profile (`{ user_id, specialization, experience_years, consultation_fee }`)
  - `GET /:id/slots?date=YYYY-MM-DD` — List all slots for a doctor on a given date
- **Slots (`/api/slots`):**
  - `POST /` — Create a slot (`{ doctor_id, slot_date, start_time }`; unique per doctor/date/time)
- **Appointments (`/api/appointments`):**
  - `POST /` — Patient books an available future slot (`{ slot_id, reason }`; double-booking guarded with conditional `UPDATE slots ... WHERE is_booked = 0`)
  - `GET /` — List appointments visible to the caller (optional `?status=`)
  - `PATCH /:id/status` — Doctor/Admin updates status (`checked_in → in_consultation → completed`; check-in itself uses `/api/queue/check-in/:id`)
  - `PATCH /:id/cancel` — Patient cancels their `booked` appointment (frees the slot)
- **Queue (`/api/queue`):**
  - `POST /check-in/:id` — Admin checks in a `booked` appointment and assigns the next sequential `queue_number` for that doctor and date
  - `GET /doctor/:id/today` — Doctor (own only) or Admin views today's queue ordered by `queue_number`
- **Consultation Notes (`/api/notes`, MongoDB):**
  - `POST /` — Doctor creates a note (`{ appointmentId, diagnosis, prescription: string[], advice?, followUpDate? }`)
  - `GET /` — Search/sort/paginate notes (`?q=`, `?sortBy=followUpDate|createdAt`, `?order=asc|desc`, `?page=`, `?limit=`)
  - `PUT /:id` — Doctor updates their own note
  - `DELETE /:id` — Doctor deletes their own note (`204`)
- **Medical Documents (`/api/documents`, MongoDB metadata + local stream):**
  - `POST /:appointmentId` — Patient uploads raw file bytes (≤ 5 MB) with `X-File-Name` and `Content-Type` headers
  - `GET /:id` — Authorized patient/doctor/admin downloads the file stream
- **Reports (`/api/reports`):**
  - `GET /appointments.csv` — Admin streams all appointments as CSV (`appointments.csv`)

---

## Deployment Architecture

| Layer | Platform | Config | URL |
| --- | --- | --- | --- |
| Frontend (React + Vite SPA) | Vercel | `frontend/vercel.json` (`Root Directory: frontend`) | https://clinicq-frontend.vercel.app/ |
| Backend API (Express 5 + SQLite + Mongoose) | Render | `render.yaml` (`npm install && npm rebuild sqlite3 --build-from-source`) | https://clinicq-backend-ssvp.onrender.com |

`frontend/vercel.json` proxies `/api/:path*` directly to `https://clinicq-backend-ssvp.onrender.com/api/:path*`, so the frontend talks to the backend on the same origin without modifying backend CORS configuration.
