const express = require('express');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { register, login } = require('../controllers/authController');

const router = express.Router();

router.post('/register', validate, register);
router.post('/login', validate, login);
router.get('/me', authenticate, (req, res) => {
  res.json({ success: true, user: req.user });
});

module.exports = router;
