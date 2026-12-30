const express = require('express');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { createDoctor, listDoctors } = require('../controllers/doctorController');
const { listSlotsForDoctor } = require('../controllers/slotController');

const router = express.Router();

router.post('/', authenticate, authorize('admin'), createDoctor);
router.get('/', authenticate, listDoctors);
router.get('/:id/slots', authenticate, listSlotsForDoctor);

module.exports = router;
