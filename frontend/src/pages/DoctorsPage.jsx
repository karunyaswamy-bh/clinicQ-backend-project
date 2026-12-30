import { Calendar, Clock, Loader2, Plus, Search, Stethoscope } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import api, { extractApiError } from '../lib/api';
import { formatCurrency } from '../lib/format';

export default function DoctorsPage() {
  const { user } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [search, setSearch] = useState('');

  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [bookingSlot, setBookingSlot] = useState(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [slotModalOpen, setSlotModalOpen] = useState(false);
  const [slotDate, setSlotDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('10:00');
  const [slotDoctorId, setSlotDoctorId] = useState('');

  const loadDoctors = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/doctors');
      const list = res.data.doctors || res.data.data || res.data || [];
      setDoctors(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load doctors'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors]);

  const openDoctorSlots = async (doctor) => {
    setSelectedDoctor(doctor);
    setSlots([]);
    setSlotsLoading(true);
    setError(null);
    try {
      const res = await api.get(`/doctors/${doctor.id}/slots`);
      const list = res.data.slots || res.data.data || res.data || [];
      setSlots(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load slots'));
    } finally {
      setSlotsLoading(false);
    }
  };

  const handleBookSlot = async (e) => {
    e.preventDefault();
    if (!bookingSlot || !selectedDoctor) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await api.post('/appointments', {
        slot_id: bookingSlot.id,
        reason: reason.trim() || 'General consultation',
      });
      setNotice(
        `Appointment booked for ${bookingSlot.slot_date} at ${bookingSlot.start_time}.`
      );
      setBookingSlot(null);
      setReason('');
      await openDoctorSlots(selectedDoctor);
    } catch (err) {
      setError(extractApiError(err, 'Could not book slot'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSlot = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        slot_date: slotDate,
        start_time: startTime,
      };
      if (user.role === 'admin' && slotDoctorId) {
        payload.doctor_id = Number(slotDoctorId);
      }
      await api.post('/slots', payload);
      setNotice(`Slot created for ${slotDate} at ${startTime}.`);
      setSlotModalOpen(false);
      if (selectedDoctor) {
        await openDoctorSlots(selectedDoctor);
      }
    } catch (err) {
      setError(extractApiError(err, 'Failed to create slot'));
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = doctors.filter((doc) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(doc.name || '').toLowerCase().includes(q) ||
      String(doc.specialization || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Doctors &amp; Slots</h1>
          <p className="text-sm text-slate-500">
            Browse doctors, inspect available time slots, and book appointments.
          </p>
        </div>

        {(user?.role === 'doctor' || user?.role === 'admin') && (
          <button
            type="button"
            onClick={() => {
              setSlotDoctorId(selectedDoctor?.id ? String(selectedDoctor.id) : '');
              setSlotModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            Add Slot
          </button>
        )}
      </div>

      {notice && <Alert variant="success" message={notice} onClose={() => setNotice(null)} />}
      {error && (
        <Alert
          variant="error"
          message={error.message}
          details={error.details}
          onClose={() => setError(null)}
        />
      )}

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or specialization..."
          className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-teal-600" />
          <span className="text-sm">Loading doctors...</span>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Stethoscope}
          title="No doctors found"
          description="Ask an administrator to add doctor profiles before booking slots."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {doc.name || `Doctor #${doc.id}`}
                    </h2>
                    <p className="text-xs font-medium text-teal-700">
                      {doc.specialization || 'General Practice'}
                    </p>
                  </div>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    #{doc.id}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-600">
                  <span>{doc.experience_years ?? 0} yrs experience</span>
                  <span>•</span>
                  <span className="font-semibold text-slate-900">
                    {formatCurrency(doc.consultation_fee)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openDoctorSlots(doc)}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100"
              >
                <Calendar className="h-3.5 w-3.5" />
                View Available Slots
              </button>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selectedDoctor)}
        title={
          selectedDoctor
            ? `Slots — ${selectedDoctor.name || `Doctor #${selectedDoctor.id}`}`
            : 'Slots'
        }
        onClose={() => {
          setSelectedDoctor(null);
          setBookingSlot(null);
        }}
      >
        {slotsLoading ? (
          <div className="flex items-center justify-center py-8 text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-600" />
            <span className="text-sm">Loading slots...</span>
          </div>
        ) : slots.length === 0 ? (
          <EmptyState
            icon={Clock}
            title="No slots available"
            description="No appointment slots have been published for this doctor yet."
          />
        ) : bookingSlot ? (
          <form onSubmit={handleBookSlot} className="space-y-4">
            <div className="rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-sm text-teal-900">
              Booking <strong>{bookingSlot.slot_date}</strong> at{' '}
              <strong>{bookingSlot.start_time}</strong>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Reason for visit
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Fever, follow-up, routine checkup..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBookingSlot(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm Booking
              </button>
            </div>
          </form>
        ) : (
          <div className="grid max-h-80 gap-2.5 overflow-y-auto sm:grid-cols-2">
            {slots.map((slot) => {
              const booked = Boolean(slot.is_booked);
              return (
                <div
                  key={slot.id}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 ${
                    booked
                      ? 'border-slate-200 bg-slate-50 opacity-60'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{slot.slot_date}</div>
                    <div className="text-xs text-slate-500">{slot.start_time}</div>
                  </div>
                  {booked ? (
                    <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                      Booked
                    </span>
                  ) : user?.role === 'patient' ? (
                    <button
                      type="button"
                      onClick={() => setBookingSlot(slot)}
                      className="rounded-lg bg-teal-600 px-3 py-1 text-xs font-semibold text-white hover:bg-teal-700"
                    >
                      Book
                    </button>
                  ) : (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      Open
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Modal>

      <Modal
        open={slotModalOpen}
        title="Create Appointment Slot"
        onClose={() => setSlotModalOpen(false)}
      >
        <form onSubmit={handleCreateSlot} className="space-y-4">
          {user?.role === 'admin' && (
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Doctor
              </label>
              <select
                required
                value={slotDoctorId}
                onChange={(e) => setSlotDoctorId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              >
                <option value="">Select a doctor</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name || `Doctor #${d.id}`} ({d.specialization})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Slot Date
            </label>
            <input
              type="date"
              required
              value={slotDate}
              onChange={(e) => setSlotDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Start Time
            </label>
            <input
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSlotModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Create Slot
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
