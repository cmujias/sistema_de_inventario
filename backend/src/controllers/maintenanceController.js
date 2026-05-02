
const getAll = (req, res) => {
  const db = req.db;
  const { status, type, asset_id } = req.query;
  let query = `
    SELECT m.*, a.code as asset_code, a.name as asset_name, a.brand, a.model,
           c.name as category_name, u.name as user_name, ar.name as area_name
    FROM maintenance m JOIN assets a ON m.asset_id = a.id
    JOIN categories c ON a.category_id = c.id
    JOIN users u ON m.user_id = u.id LEFT JOIN areas ar ON m.area_id = ar.id WHERE 1=1
  `;
  const params = [];
  if (status) { query += ' AND m.status = ?'; params.push(status); }
  if (type) { query += ' AND m.type = ?'; params.push(type); }
  if (asset_id) { query += ' AND m.asset_id = ?'; params.push(asset_id); }
  query += ' ORDER BY m.scheduled_date DESC';
  res.json(db.prepare(query).all(...params));
};

const getOne = (req, res) => {
  const db = req.db;
  const m = db.prepare(`
    SELECT m.*, a.code as asset_code, a.name as asset_name, u.name as user_name, ar.name as area_name
    FROM maintenance m JOIN assets a ON m.asset_id = a.id JOIN users u ON m.user_id = u.id
    LEFT JOIN areas ar ON m.area_id = ar.id WHERE m.id = ?
  `).get(req.params.id);
  if (!m) return res.status(404).json({ error: 'Mantenimiento no encontrado' });
  res.json(m);
};

const create = (req, res) => {
  const { asset_id, type, scheduled_date, description, technician, cost, area_id, next_date } = req.body;
  if (!asset_id || !type || !description) return res.status(400).json({ error: 'Activo, tipo y descripción son requeridos' });

  const db = req.db;
  const result = db.prepare(`
    INSERT INTO maintenance (asset_id, type, scheduled_date, description, technician, cost, area_id, next_date, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(asset_id, type, scheduled_date || null, description, technician || null, cost || null, area_id || null, next_date || null, req.user.id);

  // Si el activo está disponible, marcarlo en mantenimiento
  db.prepare(`UPDATE inventory SET status = 'mantenimiento', updated_at = CURRENT_TIMESTAMP WHERE asset_id = ? AND status != 'baja'`).run(asset_id);

  res.status(201).json({ id: result.lastInsertRowid, message: 'Mantenimiento programado correctamente' });
};

const update = (req, res) => {
  const { status, completed_date, technician, cost, result: resultText, next_date, description } = req.body;
  const db = req.db;
  const maint = db.prepare('SELECT * FROM maintenance WHERE id = ?').get(req.params.id);
  if (!maint) return res.status(404).json({ error: 'Mantenimiento no encontrado' });

  db.prepare(`UPDATE maintenance SET status=?, completed_date=?, technician=?, cost=?, result=?, next_date=?, description=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
    .run(status || maint.status, completed_date || maint.completed_date, technician || maint.technician, cost || maint.cost, resultText || maint.result, next_date || maint.next_date, description || maint.description, req.params.id);

  // Si se completó, liberar el activo
  if (status === 'completado') {
    db.prepare(`UPDATE inventory SET status = 'disponible', updated_at = CURRENT_TIMESTAMP WHERE asset_id = ? AND status = 'mantenimiento'`).run(maint.asset_id);
  }

  res.json({ message: 'Mantenimiento actualizado correctamente' });
};

const remove = (req, res) => {
  const db = req.db;
  const maint = db.prepare('SELECT * FROM maintenance WHERE id = ?').get(req.params.id);
  if (!maint) return res.status(404).json({ error: 'Mantenimiento no encontrado' });
  db.prepare('UPDATE maintenance SET status = ? WHERE id = ?').run('cancelado', req.params.id);
  res.json({ message: 'Mantenimiento cancelado' });
};

module.exports = { getAll, getOne, create, update, remove };

// Override update to handle custom_fields serialized in notes
