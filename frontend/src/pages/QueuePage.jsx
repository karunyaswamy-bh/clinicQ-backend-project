import { CheckCircle2, Clock, Loader2, Play, RefreshCw, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import { useAuth } from '../context/AuthContext';
import api, { extractApiError } from '../lib/api';
import { formatStatus, STATUS_BADGE_STYLES } from '../lib/format';

export default function QueuePage() {
  const { user } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [queue, setQueue] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const loadDoctors = useCallback(async () => {
    setLoadingDoctors(true);
    try {
      const res = await api.get('/doctors');
      const list = res.data.data || res.data.doctors || [];
      const arr = Array.isArray(list) ? list : [];
      setDoctors(arr);
      if (arr.length > 0 && !selectedDoctorId) {
        const own = arr.find((d) => Number(d.user_id) === Number(user?.id));
        setSelectedDoctorId(String(user?.role === 'doctor' && own ? own.id : arr[0].id));
      }
    } catch (err) {
      setError(extractApiError(err, 'Failed to load doctors'));
    } finally {
      setLoadingDoctors(false);
    }
  }, [selectedDoctorId, user?.id, user?.role]);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors]);

  const loadQueue = useCallback(async (doctorId) => {
    if (!doctorId) {
      setQueue([]);
      return;
    }
    setLoadingQueue(true);
    setError(null);
    try {
      const res = await api.get(`/queue/doctor/${doctorId}/today`);
      const list = res.data.data || res.data.queue || res.data.appointments || [];
      setQueue(Array.isArray(list) ? list : []);
    } catch (err) {
      setQueue([]);
      setError(extractApiError(err, 'Failed to load today’s queue'));
    } finally {
      setLoadingQueue(false);
    }
  }, []);

  useEffect(() => {
    if (selectedDoctorId) {
      loadQueue(selectedDoctorId);
    }
  }, [selectedDoctorId, loadQueue]);

  const handleStatusChange = async (id, nextStatus) => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      await api.patch(`/appointments/${id}/status`, { status: nextStatus });
      setNotice(`Appointment #${id} marked as ${formatStatus(nextStatus)}.`);
      await loadQueue(selectedDoctorId);
    } catch (err) {
      setError(extractApiError(err, 'Failed to update status'));
    } finally {
      setBusyId(null);
    }
  };

  if (user?.role === 'patient') {
    return (
      <EmptyState
        icon={Users}
        title="Queue view is for doctors and admins"
        description="Check your assigned queue number on the Appointments page."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Today&apos;s Live Queue</h1>
          <p className="text-sm text-slate-500">
            Monitor checked-in patients in queue order and advance consultations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedDoctorId}
            disabled={loadingDoctors || doctors.length === 0}
            onChange={(e) => setSelectedDoctorId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
          >
            {doctors.length === 0 && <option value="">No doctors</option>}
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name || `Doctor #${d.id}`} ({d.specialization})
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!selectedDoctorId || loadingQueue}
            onClick={() => loadQueue(selectedDoctorId)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loadingQueue ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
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

      {loadingQueue ? (
        <div className="flex items-center justify-center py-16 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-teal-600" />
          <span className="text-sm">Loading queue...</span>
        </div>
      ) : queue.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No patients in today's queue"
          description="Checked-in appointments for this doctor today will appear here in order."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {queue.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-xl bg-indigo-50 px-3 py-1 text-lg font-bold text-indigo-700">
                    Q-{item.queue_number ?? '—'}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      STATUS_BADGE_STYLES[item.status] ||
                      'border-slate-200 bg-slate-100 text-slate-700'
                    }`}
                  >
                    {formatStatus(item.status)}
                  </span>
                </div>
                <h2 className="mt-3 text-base font-bold text-slate-900">
                  {item.patient_name || `Patient #${item.patient_id}`}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Appointment #{item.id}
                  {item.start_time ? ` · ${item.start_time}` : ''}
                </p>
                {item.reason && (
                  <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                    {item.reason}
                  </p>
                )}
              </div>

              <div className="mt-4 flex gap-2">
                {item.status === 'checked_in' && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleStatusChange(item.id, 'in_consultation')}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Start Consultation
                  </button>
                )}
                {item.status === 'in_consultation' && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleStatusChange(item.id, 'completed')}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Complete Visit
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
