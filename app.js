const express = require('express');

const app = express();
const authRoutes = require('./routes/auth');
const doctorRoutes = require('./routes/doctors');
const slotRoutes = require('./routes/slots');
const appointmentRoutes = require('./routes/appointments');
const queueRoutes = require('./routes/queue');
const notesRoutes = require('./routes/notes');
const documentRoutes = require('./routes/documents');
const reportRoutes = require('./routes/reports');
const { notFound, errorHandler } = require('./middleware/errorHandler');

app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/slots', slotRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/queue', queueRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/reports', reportRoutes);

app.get('/', (req, res) => {
  res.json({ success: true, message: 'ClinicQ API is running' });
});

app.use(notFound);
app.use(errorHandler);

module.exports = app;
