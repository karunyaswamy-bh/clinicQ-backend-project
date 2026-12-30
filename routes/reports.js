const express = require('express');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { asyncHandler } = require('../middleware/errorHandler');
const { exportAppointmentsCsv } = require('../controllers/reportController');

const router = express.Router();

router.get('/appointments.csv', authenticate, authorize('admin'), asyncHandler(exportAppointmentsCsv));

module.exports = router;
