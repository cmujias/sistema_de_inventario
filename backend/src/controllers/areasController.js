
const getAll = (req, res) => {
  const db = req.db;
  const areas = db.prepare(`
    SELECT a.*, 
      (SELECT SUM(i.quantity) FROM inventory i WHERE i.area_id = a.id) as total_items,
      (SELECT COUNT(DISTINCT u.id) FROM users u WHERE u.area_id = a.id AND u.active=1) as user_count
    FROM areas a WHERE a.active = 1 ORDER BY a.name
  `).all();
  res.json(areas);
};

const getOne = (req, res) => {
  const db = req.db;
  const area = db.prepare('SELECT * FROM areas WHERE id = ?').get(req.params.id);
  if (!area) return res.status(404).json({ error: 'Área no encontrada' });

  const inventory = db.prepare(`
    SELECT i.*, ast.code, ast.name as asset_name, ast.brand, ast.model, ast.condition,
           c.name as category_name, c.type as category_type,
           u.name as responsible_name
    FROM inventory i
    JOIN assets ast ON i.asset_id = ast.id
    JOIN categories c ON ast.category_id = c.id
    LEFT JOIN users u ON i.responsible_id = u.id
    WHERE i.area_id = ? AND i.quantity > 0
    ORDER BY c.type, ast.name
  `).all(req.params.id);

  const users = db.prepare('SELECT id, name, email, role FROM users WHERE area_id = ? AND active = 1').all(req.params.id);
  res.json({ ...area, inventory, users });
};

const create = (req, res) => {
  const { name, description, location } = req.body;
  if (!name) return res.status(400).json({ error: 'Nombre del área requerido' });
  const db = req.db;
  const result = db.prepare('INSERT INTO areas (name, description, location) VALUES (?, ?, ?)').run(name, description || null, location || null);
  res.status(201).json({ id: result.lastInsertRowid, message: 'Área creada correctamente' });
};

const update = (req, res) => {
  const { name, description, location, active } = req.body;
  const db = req.db;
  const area = db.prepare('SELECT id FROM areas WHERE id = ?').get(req.params.id);
  if (!area) return res.status(404).json({ error: 'Área no encontrada' });
  db.prepare('UPDATE areas SET name=?, description=?, location=?, active=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')
    .run(name, description || null, location || null, active !== undefined ? active : 1, req.params.id);
  res.json({ message: 'Área actualizada correctamente' });
};

const remove = (req, res) => {
  const db = req.db;
  db.prepare('UPDATE areas SET active=0, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(req.params.id);
  res.json({ message: 'Área desactivada' });
};

module.exports = { getAll, getOne, create, update, remove };
