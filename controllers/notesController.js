const { get } = require('../config/sqlite');
const mongoose = require('mongoose');
const ConsultationNote = require('../models/ConsultationNote');

async function createNote(req, res, next) {
  const { appointmentId, diagnosis, prescription, advice, followUpDate } = req.body || {};

  if (
    appointmentId === undefined ||
    appointmentId === null ||
    appointmentId === '' ||
    typeof diagnosis !== 'string' ||
    diagnosis.trim() === ''
  ) {
    return res.status(400).json({
      success: false,
      message: 'appointmentId and diagnosis are required'
    });
  }

  try {
    const appointment = await get(
      'SELECT id, patient_id, doctor_id FROM appointments WHERE id = ?',
      [appointmentId]
    );

    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    const doctor = await get(
      'SELECT id FROM doctors WHERE user_id = ?',
      [req.user.sub]
    );

    if (!doctor || doctor.id !== appointment.doctor_id) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission for this action'
      });
    }

    const note = await ConsultationNote.create({
      appointmentId: appointment.id,
      patientId: appointment.patient_id,
      doctorId: appointment.doctor_id,
      diagnosis: diagnosis.trim(),
      prescription,
      advice,
      followUpDate
    });

    return res.status(201).json({ success: true, data: note });
  } catch (error) {
    return next(error);
  }
}

async function listNotes(req, res, next) {
  const { q } = req.query;
  const search = typeof q === 'string' ? q.trim() : '';
  const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const requestedSort = typeof req.query.sortBy === 'string' ? req.query.sortBy : '';
  const sortBy = requestedSort === 'followUpDate' ? 'followUpDate' : 'createdAt';
  const requestedOrder = typeof req.query.order === 'string'
    ? req.query.order.toLowerCase()
    : '';
  const sortOrder = requestedOrder === 'asc' ? 1 : -1;
  const requestedPage = Number.parseInt(req.query.page, 10);
  const requestedLimit = Number.parseInt(req.query.limit, 10);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0
    ? requestedPage
    : 1;
  const limit = Number.isSafeInteger(requestedLimit) && requestedLimit > 0
    ? Math.min(requestedLimit, 50)
    : 10;
  const filter = {};

  if (search) {
    filter.diagnosis = new RegExp(escaped, 'i');
  }

  try {
    if (req.user.role === 'patient') {
      filter.patientId = Number(req.user.sub);
    } else if (req.user.role === 'doctor') {
      const doctor = await get(
        'SELECT id FROM doctors WHERE user_id = ?',
        [req.user.sub]
      );

      if (!doctor) {
        return res.status(200).json({ success: true, data: [] });
      }

      filter.doctorId = doctor.id;
    } else if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission for this action'
      });
    }

    const notes = await ConsultationNote.find(filter)
      .sort({ [sortBy]: sortOrder })
      .skip((page - 1) * limit)
      .limit(limit);

    return res.status(200).json({ success: true, data: notes });
  } catch (error) {
    return next(error);
  }
}

async function getOwnedNote(id, userId) {
  const note = await ConsultationNote.findById(id);

  if (!note) {
    return { statusCode: 404 };
  }

  const doctor = await get('SELECT id FROM doctors WHERE user_id = ?', [userId]);
  if (!doctor || doctor.id !== note.doctorId) {
    return { statusCode: 403 };
  }

  return { note };
}

async function updateNote(req, res, next) {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ success: false, message: 'Invalid note id' });
  }

  const body = req.body || {};
  if (
    Object.prototype.hasOwnProperty.call(body, 'diagnosis') &&
    (typeof body.diagnosis !== 'string' || body.diagnosis.trim() === '')
  ) {
    return res.status(400).json({ success: false, message: 'Diagnosis must be a non-empty string' });
  }

  try {
    const ownership = await getOwnedNote(id, req.user.sub);
    if (ownership.statusCode === 404) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }
    if (ownership.statusCode === 403) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission for this action'
      });
    }

    const updates = {};
    for (const field of ['diagnosis', 'prescription', 'advice', 'followUpDate']) {
      if (Object.prototype.hasOwnProperty.call(body, field)) {
        updates[field] = field === 'diagnosis' ? body[field].trim() : body[field];
      }
    }

    const note = await ConsultationNote.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!note) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }

    return res.status(200).json({ success: true, data: note });
  } catch (error) {
    return next(error);
  }
}

async function deleteNote(req, res, next) {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ success: false, message: 'Invalid note id' });
  }

  try {
    const ownership = await getOwnedNote(id, req.user.sub);
    if (ownership.statusCode === 404) {
      return res.status(404).json({ success: false, message: 'Note not found' });
    }
    if (ownership.statusCode === 403) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission for this action'
      });
    }

    await ConsultationNote.findByIdAndDelete(id);
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

module.exports = { createNote, listNotes, updateNote, deleteNote };
