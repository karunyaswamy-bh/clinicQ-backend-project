const express = require('express');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { checkIn, doctorQueueToday } = require('../controllers/queueController');

const router = express.Router();

router.post('/check-in/:id', authenticate, authorize('admin'), checkIn);
router.get('/doctor/:id/today', authenticate, authorize('doctor', 'admin'), doctorQueueToday);

module.exports = router;
