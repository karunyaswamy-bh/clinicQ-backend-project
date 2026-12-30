import { Download, Loader2, Plus, ShieldCheck, Stethoscope, UserCheck, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import Alert from '../components/Alert';
import api, { extractApiError, triggerBlobDownload } from '../lib/api';
import { formatCurrency, formatStatus, STATUS_BADGE_STYLES } from '../lib/format';

export default function AdminDashboardPage() {
  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const [userId, setUserId] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [experienceYears, setExperienceYears] = useState('');
  const [consultationFee, setConsultationFee] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [docRes, apptRes] = await Promise.all([api.get('/doctors'), api.get('/appointments')]);
      const docList = docRes.data.doctors || docRes.data.data || docRes.data || [];
      const apptList = apptRes.data.appointments || apptRes.data.data || apptRes.data || [];
      setDoctors(Array.isArray(docList) ? docList : []);
      setAppointments(Array.isArray(apptList) ? apptList : []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load admin dashboard'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateDoctor = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await api.post('/doctors', {
        user_id: Number(userId),
        specialization: specialization.trim(),
        experience_years: Number(experienceYears),
        consultation_fee: Number(consultationFee),
      });
      setNotice('Doctor profile created successfully.');
      setUserId('');
      setSpecialization('');
      setExperienceYears('');
      setConsultationFee('');
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Failed to create doctor profile'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    setError(null);
    try {
      await triggerBlobDownload('/reports/appointments.csv', 'appointments.csv');
      setNotice('Appointments CSV exported.');
    } catch (err) {
      setError(extractApiError(err, 'Failed to export CSV'));
    } finally {
      setExporting(false);
    }
  };

  const handleCheckIn = async (id) => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      const res = await api.post(`/queue/check-in/${id}`);
      const qNum = res.data.queue_number;
      setNotice(qNum ? `Appointment #${id} checked in as Q-${qNum}.` : `Appointment #${id} checked in.`);
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Check-in failed'));
    } finally {
      setBusyId(null);
    }
  };

  const checkedInCount = appointments.filter((a) => a.status === 'checked_in').length;
  const completedCount = appointments.filter((a) => a.status === 'completed').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900">
            <ShieldCheck className="h-6 w-6 text-purple-600" />
            Admin Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Manage doctor profiles, monitor appointments, and export clinic reports.
          </p>
        </div>

        <button
          type="button"
          disabled={exporting}
          onClick={handleExportCsv}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-60"
        >
          {exporting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          Export CSV
        </button>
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

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Doctors</span>
            <Stethoscope className="h-4 w-4 text-teal-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">{doctors.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>In Queue</span>
            <Users className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">{checkedInCount}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Completed</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">{completedCount}</div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleCreateDoctor}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Plus className="h-4 w-4 text-teal-600" />
            Add Doctor Profile
          </h2>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Doctor User ID
            </label>
            <input
              type="number"
              required
              min={1}
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              placeholder="e.g. 2"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Specialization
            </label>
            <input
              type="text"
              required
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              placeholder="Cardiology"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Experience (yrs)
              </label>
              <input
                type="number"
                required
                min={0}
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value)}
                placeholder="8"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Fee (₹)
              </label>
              <input
                type="number"
                required
                min={0}
                value={consultationFee}
                onChange={(e) => setConsultationFee(e.target.value)}
                placeholder="500"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Create Doctor
          </button>
        </form>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <h2 className="text-base font-bold text-slate-900">Recent Appointments</h2>
          {loading ? (
            <div className="flex items-center justify-center py-8 text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-600" />
              <span className="text-sm">Loading...</span>
            </div>
          ) : appointments.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No appointments yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-left text-sm">
                <thead className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="pb-2 pr-3">ID</th>
                    <th className="pb-2 pr-3">Patient</th>
                    <th className="pb-2 pr-3">Date</th>
                    <th className="pb-2 pr-3">Queue</th>
                    <th className="pb-2 pr-3">Status</th>
                    <th className="pb-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {appointments.slice(0, 8).map((a) => (
                    <tr key={a.id}>
                      <td className="py-2 pr-3 font-semibold text-slate-700">#{a.id}</td>
                      <td className="py-2 pr-3 text-slate-900">
                        {a.patient_name || `Patient #${a.patient_id}`}
                      </td>
                      <td className="py-2 pr-3 text-slate-600">{a.slot_date || '—'}</td>
                      <td className="py-2 pr-3 text-slate-600">
                        {a.queue_number ? `Q-${a.queue_number}` : '—'}
                      </td>
                      <td className="py-2 pr-3">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${
                            STATUS_BADGE_STYLES[a.status] ||
                            'border-slate-200 bg-slate-100 text-slate-700'
                          }`}
                        >
                          {formatStatus(a.status)}
                        </span>
                      </td>
                      <td className="py-2 text-right">
                        {a.status === 'booked' ? (
                          <button
                            type="button"
                            disabled={busyId === a.id}
                            onClick={() => handleCheckIn(a.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            Check In
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {doctors.length > 0 && (
            <div className="border-t border-slate-100 pt-4">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                Registered Doctors
              </h3>
              <div className="flex flex-wrap gap-2">
                {doctors.map((d) => (
                  <span
                    key={d.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700"
                  >
                    <strong>{d.name || `Doctor #${d.id}`}</strong> · {d.specialization} ·{' '}
                    {formatCurrency(d.consultation_fee)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
