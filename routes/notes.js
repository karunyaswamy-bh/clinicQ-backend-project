const express = require('express');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const {
  createNote,
  listNotes,
  updateNote,
  deleteNote
} = require('../controllers/notesController');

const router = express.Router();

router.post('/', authenticate, authorize('doctor'), createNote);
router.get('/', authenticate, listNotes);
router.put('/:id', authenticate, authorize('doctor'), updateNote);
router.delete('/:id', authenticate, authorize('doctor'), deleteNote);

module.exports = router;
