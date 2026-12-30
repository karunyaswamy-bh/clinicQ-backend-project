const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { run, get } = require('../config/sqlite');

async function register(req, res) {
  const { name, email, password } = req.body;
  const existingUser = await get('SELECT id FROM users WHERE email = ?', [email]);

  if (existingUser) {
    return res.status(409).json({ success: false, message: 'Email already registered' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  let result;
  try {
    result = await run(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [name, email, passwordHash, 'patient']
    );
  } catch (error) {
    if (
      error.code === 'SQLITE_CONSTRAINT' &&
      error.message.includes('UNIQUE constraint failed: users.email')
    ) {
      return res.status(409).json({ success: false, message: 'Email already registered' });
    }

    throw error;
  }

  return res.status(201).json({ id: result.lastID, name, email });
}

async function login(req, res) {
  const { email, password } = req.body;
  const user = await get(
    'SELECT id, name, email, password_hash, role FROM users WHERE email = ?',
    [email]
  );

  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ success: false, message: 'Invalid email or password' });
  }

  const token = jwt.sign(
    { sub: String(user.id), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  return res.status(200).json({
    token,
    user: { id: user.id, name: user.name, email: user.email }
  });
}

module.exports = { register, login };
