const { run, get, all } = require('../config/sqlite');

async function createDoctor(req, res, next) {
  const { user_id, specialization, experience_years, consultation_fee } = req.body || {};
  const userId = Number(user_id);
  const validUserId = (typeof user_id === 'number' || typeof user_id === 'string') &&
    /^\d+$/.test(String(user_id)) &&
    Number.isSafeInteger(userId) &&
    userId > 0;

  if (
    !validUserId ||
    typeof specialization !== 'string' ||
    specialization.trim() === ''
  ) {
    return res.status(400).json({
      success: false,
      message: 'user_id and specialization are required'
    });
  }

  try {
    await run('BEGIN');
    const user = await get('SELECT id, role FROM users WHERE id = ?', [userId]);

    if (!user) {
      await run('ROLLBACK');
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (user.role === 'admin') {
      await run('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'An admin cannot be assigned a doctor profile'
      });
    }

    const existingDoctor = await get('SELECT id FROM doctors WHERE user_id = ?', [userId]);
    if (existingDoctor) {
      await run('ROLLBACK');
      return res.status(409).json({ success: false, message: 'Doctor profile already exists' });
    }

    if (user.role === 'patient') {
      await run("UPDATE users SET role = 'doctor' WHERE id = ?", [userId]);
    }

    const result = await run(
      'INSERT INTO doctors (user_id, specialization, experience_years, consultation_fee) VALUES (?, ?, ?, ?)',
      [
        userId,
        specialization,
        experience_years === undefined ? null : experience_years,
        consultation_fee === undefined ? null : consultation_fee
      ]
    );

    await run('COMMIT');
    return res.status(201).json({ success: true, id: result.lastID, user_id: userId });
  } catch (error) {
    try {
      await run('ROLLBACK');
    } catch (rollbackError) {
      rollbackError.cause = error;
      return next(rollbackError);
    }

    return next(error);
  }
}

async function listDoctors(req, res, next) {
  const sortColumns = {
    consultation_fee: 'd.consultation_fee',
    experience_years: 'd.experience_years'
  };
  const sortColumn = Object.prototype.hasOwnProperty.call(sortColumns, req.query.sortBy)
    ? sortColumns[req.query.sortBy]
    : 'd.id';
  const requestedOrder = typeof req.query.order === 'string'
    ? req.query.order.toLowerCase()
    : '';
  const sortOrder = requestedOrder === 'desc' ? 'DESC' : 'ASC';
  const specialization = typeof req.query.specialization === 'string'
    ? req.query.specialization.trim()
    : '';
  const conditions = [];
  const params = [];

  if (specialization) {
    conditions.push('d.specialization LIKE ? COLLATE NOCASE');
    params.push(`%${specialization}%`);
  }

  const whereClause = conditions.length > 0
    ? `WHERE ${conditions.join(' AND ')}`
    : '';

  try {
    const rows = await all(
      `SELECT d.id, d.user_id, d.specialization, d.experience_years, d.consultation_fee, u.name, u.email
       FROM doctors d
       JOIN users u ON d.user_id = u.id
       ${whereClause}
       ORDER BY ${sortColumn} ${sortOrder}`,
      params
    );

    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    return next(error);
  }
}

module.exports = { createDoctor, listDoctors };
