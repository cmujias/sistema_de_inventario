const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const login = (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email y contraseña requeridos' });

  const db = req.db;
  const user = db.prepare(`
    SELECT u.*, a.name as area_name FROM users u
    LEFT JOIN areas a ON u.area_id = a.id
    WHERE u.email = ? AND u.active = 1
  `).get(email);

  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Credenciales incorrectas' });
  }

  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name, area_id: user.area_id },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );

  const { password: _, ...userSafe } = user;
  res.json({ token, user: userSafe });
};

const getProfile = (req, res) => {
  const db = req.db;
  const user = db.prepare(`
    SELECT u.id, u.name, u.email, u.role, u.phone, u.area_id, a.name as area_name, u.created_at
    FROM users u LEFT JOIN areas a ON u.area_id = a.id WHERE u.id = ?
  `).get(req.user.id);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
  res.json(user);
};

const changePassword = (req, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password) return res.status(400).json({ error: 'Contraseñas requeridas' });
  if (new_password.length < 6) return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres' });

  const db = req.db;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!bcrypt.compareSync(current_password, user.password)) {
    return res.status(400).json({ error: 'Contraseña actual incorrecta' });
  }
  const hashed = bcrypt.hashSync(new_password, 10);
  db.prepare('UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(hashed, req.user.id);
  res.json({ message: 'Contraseña actualizada correctamente' });
};

module.exports = { login, getProfile, changePassword };
