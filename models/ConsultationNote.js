const mongoose = require('mongoose');

const consultationNoteSchema = new mongoose.Schema(
  {
    appointmentId: { type: Number, required: true },
    patientId: { type: Number, required: true },
    doctorId: { type: Number, required: true },
    diagnosis: { type: String, required: true },
    prescription: { type: [String], default: [] },
    advice: { type: String },
    followUpDate: { type: Date }
  },
  {
    collection: 'consultation_notes',
    timestamps: true
  }
);

consultationNoteSchema.index({ diagnosis: 1 }, { collation: { locale: 'en', strength: 2 } });

module.exports = mongoose.model('ConsultationNote', consultationNoteSchema);
