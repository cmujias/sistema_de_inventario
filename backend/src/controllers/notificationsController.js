
const getMyNotifications = (req, res) => {
  const db = req.db;
  const notifs = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50').all(req.user.id);
  res.json(notifs);
};

const markAsRead = (req, res) => {
  const db = req.db;
  const { id } = req.params;
  db.prepare('UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?').run(id, req.user.id);
  res.json({ message: 'Notificación leída' });
};

const markAllAsRead = (req, res) => {
  const db = req.db;
  db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ message: 'Todas las notificaciones leídas' });
};

module.exports = { getMyNotifications, markAsRead, markAllAsRead };
