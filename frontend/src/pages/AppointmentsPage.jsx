import {
  CalendarCheck,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Paperclip,
  Pencil,
  Play,
  Trash2,
  Upload,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import api, { extractApiError, triggerBlobDownload } from '../lib/api';
import { formatStatus, STATUS_BADGE_STYLES } from '../lib/format';

const STATUS_OPTIONS = ['', 'booked', 'checked_in', 'in_consultation', 'completed', 'cancelled'];

export default function AppointmentsPage() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const [notesModalAppt, setNotesModalAppt] = useState(null);
  const [notes, setNotes] = useState([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [newDiagnosis, setNewDiagnosis] = useState('');
  const [newPrescription, setNewPrescription] = useState('');
  const [newAdvice, setNewAdvice] = useState('');
  const [newFollowUpDate, setNewFollowUpDate] = useState('');
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [savingNote, setSavingNote] = useState(false);

  const [docModalAppt, setDocModalAppt] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [lastUploadedDoc, setLastUploadedDoc] = useState(null);
  const [downloadDocId, setDownloadDocId] = useState('');
  const [downloading, setDownloading] = useState(false);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const url = statusFilter ? `/appointments?status=${statusFilter}` : '/appointments';
      const res = await api.get(url);
      const list = res.data.data || res.data.appointments || [];
      setAppointments(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load appointments'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const handleCheckIn = async (id) => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      const res = await api.post(`/queue/check-in/${id}`);
      const qNum = res.data.queue_number;
      setNotice(qNum ? `Checked in! Assigned Queue #${qNum}.` : 'Patient checked in.');
      await loadAppointments();
    } catch (err) {
      setError(extractApiError(err, 'Check-in failed'));
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusChange = async (id, nextStatus) => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      await api.patch(`/appointments/${id}/status`, { status: nextStatus });
      setNotice(`Appointment #${id} updated to ${formatStatus(nextStatus)}.`);
      await loadAppointments();
    } catch (err) {
      setError(extractApiError(err, 'Status update failed'));
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (id) => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      await api.patch(`/appointments/${id}/cancel`);
      setNotice(`Appointment #${id} cancelled.`);
      await loadAppointments();
    } catch (err) {
      setError(extractApiError(err, 'Cancellation failed'));
    } finally {
      setBusyId(null);
    }
  };

  const openNotes = async (appt) => {
    setNotesModalAppt(appt);
    setNotes([]);
    setNotesLoading(true);
    setError(null);
    try {
      const res = await api.get('/notes?limit=50');
      const list = res.data.data || res.data.notes || [];
      const arr = Array.isArray(list) ? list : [];
      setNotes(arr.filter((n) => Number(n.appointmentId) === Number(appt.id)));
    } catch (err) {
      setError(extractApiError(err, 'Failed to load consultation notes'));
    } finally {
      setNotesLoading(false);
    }
  };

  const resetNoteForm = () => {
    setEditingNoteId(null);
    setNewDiagnosis('');
    setNewPrescription('');
    setNewAdvice('');
    setNewFollowUpDate('');
  };

  const handleEditNote = (note) => {
    setEditingNoteId(note._id);
    setNewDiagnosis(note.diagnosis || '');
    setNewPrescription(Array.isArray(note.prescription) ? note.prescription.join(', ') : '');
    setNewAdvice(note.advice || '');
    setNewFollowUpDate(note.followUpDate ? String(note.followUpDate).slice(0, 10) : '');
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!notesModalAppt) return;
    setSavingNote(true);
    setError(null);
    try {
      const rxList = newPrescription
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
      const payload = {
        diagnosis: newDiagnosis.trim(),
        prescription: rxList,
        advice: newAdvice.trim() || undefined,
        followUpDate: newFollowUpDate || undefined,
      };

      if (editingNoteId) {
        await api.put(`/notes/${editingNoteId}`, payload);
      } else {
        await api.post('/notes', { ...payload, appointmentId: notesModalAppt.id });
      }
      resetNoteForm();
      await openNotes(notesModalAppt);
    } catch (err) {
      setError(extractApiError(err, 'Failed to save consultation note'));
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (noteId) => {
    if (!notesModalAppt) return;
    setError(null);
    try {
      await api.delete(`/notes/${noteId}`);
      await openNotes(notesModalAppt);
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete note'));
    }
  };

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!docModalAppt || !selectedFile) return;
    setUploading(true);
    setError(null);
    setNotice(null);
    try {
      const buffer = await selectedFile.arrayBuffer();
      const res = await api.post(`/documents/${docModalAppt.id}`, buffer, {
        headers: {
          'Content-Type': selectedFile.type || 'application/octet-stream',
          'X-File-Name': selectedFile.name,
        },
      });
      const created = res.data.data || res.data;
      setLastUploadedDoc(created);
      setDownloadDocId(created?._id || '');
      setSelectedFile(null);
      setNotice(`Document uploaded! Document ID: ${created?._id || 'created'}`);
    } catch (err) {
      setError(extractApiError(err, 'Failed to upload document (max 5 MB)'));
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadDocument = async (e) => {
    e.preventDefault();
    const id = downloadDocId.trim();
    if (!id) return;
    setDownloading(true);
    setError(null);
    try {
      await triggerBlobDownload(`/documents/${encodeURIComponent(id)}`, `document-${id}`);
    } catch (err) {
      setError(extractApiError(err, 'Failed to download document'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Appointments</h1>
          <p className="text-sm text-slate-500">
            Track scheduled visits, queue numbers, status transitions, notes, and medical documents.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt || 'all'} value={opt}>
              {opt ? formatStatus(opt) : 'All statuses'}
            </option>
          ))}
        </select>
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

      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-teal-600" />
          <span className="text-sm">Loading appointments...</span>
        </div>
      ) : appointments.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No appointments found"
          description="Booked appointments matching the selected filter will appear here."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Slot</th>
                  <th className="px-4 py-3">Queue</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.map((appt) => (
                  <tr key={appt.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-700">#{appt.id}</td>
                    <td className="px-4 py-3 text-slate-900">
                      {appt.patient_name || `Patient #${appt.patient_id}`}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <div>{appt.slot_date || '—'}</div>
                      <div className="text-xs text-slate-400">{appt.start_time || ''}</div>
                    </td>
                    <td className="px-4 py-3">
                      {appt.queue_number ? (
                        <span className="rounded-lg bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">
                          Q-{appt.queue_number}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-3 text-xs text-slate-600">
                      {appt.reason || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          STATUS_BADGE_STYLES[appt.status] ||
                          'border-slate-200 bg-slate-100 text-slate-700'
                        }`}
                      >
                        {formatStatus(appt.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {user?.role === 'admin' && appt.status === 'booked' && (
                          <button
                            type="button"
                            disabled={busyId === appt.id}
                            onClick={() => handleCheckIn(appt.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            Check In
                          </button>
                        )}

                        {(user?.role === 'doctor' || user?.role === 'admin') &&
                          appt.status === 'checked_in' && (
                            <button
                              type="button"
                              disabled={busyId === appt.id}
                              onClick={() => handleStatusChange(appt.id, 'in_consultation')}
                              className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-100 disabled:opacity-60"
                            >
                              <Play className="h-3.5 w-3.5" />
                              Start
                            </button>
                          )}

                        {(user?.role === 'doctor' || user?.role === 'admin') &&
                          appt.status === 'in_consultation' && (
                            <button
                              type="button"
                              disabled={busyId === appt.id}
                              onClick={() => handleStatusChange(appt.id, 'completed')}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-60"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Complete
                            </button>
                          )}

                        {user?.role === 'patient' && appt.status === 'booked' && (
                          <button
                            type="button"
                            disabled={busyId === appt.id}
                            onClick={() => handleCancel(appt.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Cancel
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => openNotes(appt)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Notes
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setDocModalAppt(appt);
                            setLastUploadedDoc(null);
                            setSelectedFile(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Paperclip className="h-3.5 w-3.5" />
                          Docs
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(notesModalAppt)}
        title={notesModalAppt ? `Consultation Notes — Appointment #${notesModalAppt.id}` : 'Notes'}
        onClose={() => {
          setNotesModalAppt(null);
          resetNoteForm();
        }}
      >
        {notesLoading ? (
          <div className="flex items-center justify-center py-6 text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-600" />
            <span className="text-sm">Loading notes...</span>
          </div>
        ) : (
          <div className="space-y-4">
            {notes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
                No consultation notes recorded for this appointment yet.
              </p>
            ) : (
              <div className="max-h-56 space-y-2.5 overflow-y-auto">
                {notes.map((n, idx) => (
                  <div
                    key={n._id || n.id || idx}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        {n.diagnosis && (
                          <div>
                            <span className="font-semibold text-slate-700">Diagnosis:</span>{' '}
                            {n.diagnosis}
                          </div>
                        )}
                        {Array.isArray(n.prescription) && n.prescription.length > 0 && (
                          <div>
                            <span className="font-semibold text-slate-700">Prescription:</span>{' '}
                            {n.prescription.join(', ')}
                          </div>
                        )}
                        {n.advice && (
                          <div className="text-slate-600">
                            <span className="font-semibold text-slate-700">Advice:</span>{' '}
                            {n.advice}
                          </div>
                        )}
                        {n.followUpDate && (
                          <div className="text-slate-600">
                            <span className="font-semibold text-slate-700">Follow-up:</span>{' '}
                            {String(n.followUpDate).slice(0, 10)}
                          </div>
                        )}
                      </div>
                      {user?.role === 'doctor' && n._id && (
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEditNote(n)}
                            title="Edit note"
                            className="rounded-lg p-1 text-slate-400 hover:bg-teal-50 hover:text-teal-700"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteNote(n._id)}
                            title="Delete note"
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {user?.role === 'doctor' && (
              <form onSubmit={handleAddNote} className="space-y-3 border-t border-slate-100 pt-3">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  {editingNoteId ? 'Edit Consultation Note' : 'Add Consultation Note'}
                </h3>
                <input
                  type="text"
                  required
                  value={newDiagnosis}
                  onChange={(e) => setNewDiagnosis(e.target.value)}
                  placeholder="Diagnosis (required)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />
                <input
                  type="text"
                  value={newPrescription}
                  onChange={(e) => setNewPrescription(e.target.value)}
                  placeholder="Prescription items (comma-separated)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />
                <textarea
                  rows={2}
                  value={newAdvice}
                  onChange={(e) => setNewAdvice(e.target.value)}
                  placeholder="Medical advice (optional)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Follow-up Date (optional)
                  </label>
                  <input
                    type="date"
                    value={newFollowUpDate}
                    onChange={(e) => setNewFollowUpDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  {editingNoteId && (
                    <button
                      type="button"
                      onClick={resetNoteForm}
                      className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={savingNote}
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                  >
                    {savingNote && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {editingNoteId ? 'Update Note' : 'Save Note'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(docModalAppt)}
        title={docModalAppt ? `Medical Documents — Appointment #${docModalAppt.id}` : 'Documents'}
        onClose={() => setDocModalAppt(null)}
      >
        <div className="space-y-5">
          {user?.role === 'patient' && (
            <form onSubmit={handleUploadDocument} className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Upload Document (max 5 MB)
              </h3>
              <input
                type="file"
                required
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-teal-700"
              />
              <button
                type="submit"
                disabled={uploading || !selectedFile}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                Upload
              </button>
              {lastUploadedDoc?._id && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                  Uploaded <strong>{lastUploadedDoc.originalName}</strong>
                  <div className="mt-1 font-mono text-[11px]">ID: {lastUploadedDoc._id}</div>
                </div>
              )}
            </form>
          )}

          <form
            onSubmit={handleDownloadDocument}
            className={`space-y-3 ${user?.role === 'patient' ? 'border-t border-slate-100 pt-4' : ''}`}
          >
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Download by Document ID
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={downloadDocId}
                onChange={(e) => setDownloadDocId(e.target.value)}
                placeholder="MongoDB Document ID"
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />
              <button
                type="submit"
                disabled={downloading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                {downloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                Download
              </button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}
