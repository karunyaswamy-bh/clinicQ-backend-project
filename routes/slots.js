const express = require('express');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { createSlot } = require('../controllers/slotController');

const router = express.Router();

router.post('/', authenticate, authorize('doctor', 'admin'), createSlot);

module.exports = router;
