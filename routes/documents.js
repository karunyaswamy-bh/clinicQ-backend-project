const express = require('express');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { asyncHandler } = require('../middleware/errorHandler');
const { uploadDocument, downloadDocument } = require('../controllers/documentController');

const router = express.Router();

router.post('/:appointmentId', authenticate, authorize('patient'), asyncHandler(uploadDocument));
router.get('/:id', authenticate, authorize('patient', 'doctor', 'admin'), asyncHandler(downloadDocument));

module.exports = router;
