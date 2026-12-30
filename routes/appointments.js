const express = require('express');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const {
  bookAppointment,
  listAppointments,
  updateStatus,
  cancelAppointment
} = require('../controllers/appointmentController');

const router = express.Router();

router.get('/', authenticate, listAppointments);
router.post('/', authenticate, authorize('patient'), bookAppointment);
router.patch('/:id/status', authenticate, authorize('doctor', 'admin'), updateStatus);
router.patch('/:id/cancel', authenticate, authorize('patient'), cancelAppointment);

module.exports = router;
