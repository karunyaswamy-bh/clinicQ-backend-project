const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(req, res, next) {
  const { name, email, password } = req.body || {};
  const isRegister = req.path === '/register';

  if (isRegister && (typeof name !== 'string' || name.trim() === '')) {
    return res.status(400).json({ success: false, message: 'Name is required' });
  }

  if (typeof email !== 'string' || !emailPattern.test(email)) {
    return res.status(400).json({ success: false, message: 'A valid email is required' });
  }

  if (typeof password !== 'string' || password.length === 0) {
    return res.status(400).json({ success: false, message: 'Password is required' });
  }

  if (isRegister && password.length < 8) {
    return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });
  }

  next();
}

module.exports = validate;
