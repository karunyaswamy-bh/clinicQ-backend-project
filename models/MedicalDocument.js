const mongoose = require('mongoose');

const medicalDocumentSchema = new mongoose.Schema(
  {
    appointmentId: { type: Number, required: true },
    patientId: { type: Number, required: true },
    originalName: String,
    storedName: String,
    mimeType: String,
    size: Number
  },
  {
    collection: 'medical_documents',
    timestamps: true
  }
);

module.exports = mongoose.model('MedicalDocument', medicalDocumentSchema);
