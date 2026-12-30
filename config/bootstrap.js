// TEMPORARY: remove ADMIN_EMAIL and ADMIN_PASSWORD from the host after the first admin exists.
const bcrypt = require('bcrypt');
const { get, run } = require('./sqlite');

async function ensureBootstrapAdmin() {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    return;
  }

  if (adminPassword.length < 8) {
    console.log('ADMIN_PASSWORD must be at least 8 characters');
    return;
  }

  const existingAdmin = await get(
    "SELECT id FROM users WHERE role = 'admin' LIMIT 1"
  );

  if (existingAdmin) {
    console.log('Bootstrap admin already exists');
    return;
  }

  const passwordHash = await bcrypt.hash(adminPassword, 10);
  await run(
    'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
    ['Administrator', adminEmail, passwordHash, 'admin']
  );
  console.log('Bootstrap admin created');
}

module.exports = { ensureBootstrapAdmin };
