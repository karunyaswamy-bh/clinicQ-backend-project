const crypto = require('crypto');
const fs = require('fs');
const mongoose = require('mongoose');
const path = require('path');
const { Transform } = require('stream');
const { pipeline } = require('stream/promises');
const { get } = require('../config/sqlite');
const MedicalDocument = require('../models/MedicalDocument');
const { AppError } = require('../middleware/errorHandler');

const maxFileSize = 5 * 1024 * 1024;

async function removeFile(filePath) {
  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}

async function uploadDocument(req, res, next) {
  const appointmentId = req.params.appointmentId;
  const originalName = req.headers['x-file-name'];

  if (typeof originalName !== 'string' || originalName.trim() === '') {
    return res.status(400).json({ success: false, message: 'X-File-Name header is required' });
  }

  const extension = path.extname(originalName);
  if (extension && !/^\.[a-zA-Z0-9]{1,16}$/.test(extension)) {
    return res.status(400).json({ success: false, message: 'Invalid file name extension' });
  }

  try {
    const appointment = await get(
      'SELECT id, patient_id FROM appointments WHERE id = ?',
      [appointmentId]
    );

    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    if (String(appointment.patient_id) !== String(req.user.sub)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission for this action'
      });
    }

    const storedName = `${crypto.randomUUID()}${extension}`;
    const uploadPath = path.join(__dirname, '..', 'uploads', storedName);
    let size = 0;
    const sizeCounter = new Transform({
      transform(chunk, encoding, callback) {
        size += chunk.length;
        if (size > maxFileSize) {
          callback(new AppError(413, 'File exceeds the 5 MB limit'));
          return;
        }

        callback(null, chunk);
      }
    });

    await fs.promises.mkdir(path.dirname(uploadPath), { recursive: true });
    try {
      await pipeline(req, sizeCounter, fs.createWriteStream(uploadPath, { flags: 'wx' }));
    } catch (error) {
      try {
        await removeFile(uploadPath);
      } catch (cleanupError) {
        cleanupError.cause = error;
        return next(cleanupError);
      }

      return next(error);
    }

    if (size === 0) {
      try {
        await removeFile(uploadPath);
      } catch (cleanupError) {
        return next(cleanupError);
      }
      return res.status(400).json({ success: false, message: 'Empty files are not allowed' });
    }

    let document;
    try {
      document = await MedicalDocument.create({
        appointmentId: appointment.id,
        patientId: appointment.patient_id,
        originalName,
        storedName,
        mimeType: req.headers['content-type'],
        size
      });
    } catch (error) {
      try {
        await removeFile(uploadPath);
      } catch (cleanupError) {
        cleanupError.cause = error;
        return next(cleanupError);
      }

      return next(error);
    }

    return res.status(201).json({ success: true, data: document });
  } catch (error) {
    return next(error);
  }
}

async function downloadDocument(req, res, next) {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ success: false, message: 'Invalid document id' });
  }

  try {
    const document = await MedicalDocument.findById(id);

    if (!document) {
      return res.status(404).json({ success: false, message: 'Document not found' });
    }

    let hasAccess = req.user.role === 'admin';

    if (req.user.role === 'patient') {
      hasAccess = String(document.patientId) === String(req.user.sub);
    } else if (req.user.role === 'doctor') {
      const doctor = await get(
        'SELECT id FROM doctors WHERE user_id = ?',
        [req.user.sub]
      );

      if (doctor) {
        const appointment = await get(
          'SELECT doctor_id FROM appointments WHERE id = ?',
          [document.appointmentId]
        );
        hasAccess = Boolean(appointment && appointment.doctor_id === doctor.id);
      }
    }

    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission for this action'
      });
    }

    if (typeof document.storedName !== 'string' || document.storedName === '') {
      return res.status(404).json({ success: false, message: 'Document file not found' });
    }

    const uploadsDirectory = path.resolve(__dirname, '..', 'uploads');
    const filePath = path.resolve(uploadsDirectory, document.storedName);
    const relativePath = path.relative(uploadsDirectory, filePath);

    if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
      return res.status(404).json({ success: false, message: 'Document file not found' });
    }

    try {
      await fs.promises.access(filePath);
    } catch (error) {
      if (error.code === 'ENOENT') {
        return res.status(404).json({ success: false, message: 'Document file not found' });
      }

      return next(error);
    }

    const originalName = path.basename(document.originalName || 'download')
      .replace(/[\u0000-\u001f\u007f"\\]/g, '_')
      .replace(/[^\x20-\x7e]/g, '_');
    res.setHeader('Content-Type', document.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${originalName}"`);

    try {
      await pipeline(fs.createReadStream(filePath), res);
    } catch (error) {
      return next(error);
    }
  } catch (error) {
    return next(error);
  }
}

module.exports = { uploadDocument, downloadDocument };
