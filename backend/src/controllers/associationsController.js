
const getByAsset = (req, res) => {
  const db = req.db;
  const children = db.prepare(`
    SELECT aa.id, aa.relation_type, aa.notes, aa.created_at,
      a.id as asset_id, a.code, a.name, a.brand, a.model, a.serial_number, a.condition, a.image_url,
      c.name as category_name
    FROM asset_associations aa
    JOIN assets a ON aa.child_asset_id = a.id
    JOIN categories c ON a.category_id = c.id
    WHERE aa.parent_asset_id = ? AND a.active = 1
    ORDER BY aa.relation_type, a.name
  `).all(req.params.asset_id);

  const parents = db.prepare(`
    SELECT aa.id, aa.relation_type,
      a.id as asset_id, a.code, a.name, a.brand, a.model
    FROM asset_associations aa
    JOIN assets a ON aa.parent_asset_id = a.id
    WHERE aa.child_asset_id = ? AND a.active = 1
  `).all(req.params.asset_id);

  res.json({ children, parents });
};

const addAssociation = (req, res) => {
  const { child_asset_id, relation_type, notes } = req.body;
  if (!child_asset_id) return res.status(400).json({ error: 'child_asset_id requerido' });

  const parent_asset_id = parseInt(req.params.asset_id);
  const childId = parseInt(child_asset_id);

  if (parent_asset_id === childId)
    return res.status(400).json({ error: 'No puede asociar un activo consigo mismo' });

  const db = req.db;

  // Verificar que el activo hijo existe
  const child = db.prepare('SELECT id, code, name FROM assets WHERE id = ? AND active = 1').get(childId);
  if (!child) return res.status(404).json({ error: 'Activo periférico no encontrado' });

  // ✅ RESTRICCIÓN: un periférico solo puede estar asociado a UN padre
  const existingParent = db.prepare(`
    SELECT aa.id, a.code as parent_code, a.name as parent_name
    FROM asset_associations aa
    JOIN assets a ON aa.parent_asset_id = a.id
    WHERE aa.child_asset_id = ?
  `).get(childId);

  if (existingParent) {
    return res.status(400).json({
      error: `El activo "${child.name}" (${child.code}) ya está asociado al equipo "${existingParent.parent_name}" (${existingParent.parent_code}). Un periférico solo puede pertenecer a un equipo a la vez.`
    });
  }

  try {
    const result = db.prepare(
      'INSERT INTO asset_associations (parent_asset_id, child_asset_id, relation_type, notes) VALUES (?, ?, ?, ?)'
    ).run(parent_asset_id, childId, relation_type || 'Periférico', notes || null);
    res.status(201).json({ id: result.lastInsertRowid, message: 'Asociación creada correctamente' });
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.status(400).json({ error: 'Este activo ya está asociado a este equipo' });
    throw e;
  }
};

const removeAssociation = (req, res) => {
  const db = req.db;
  db.prepare('DELETE FROM asset_associations WHERE id = ? AND parent_asset_id = ?')
    .run(req.params.assoc_id, req.params.asset_id);
  res.json({ message: 'Asociación eliminada' });
};

// Buscar activos disponibles para asociar (no asociados a ningún padre)
const searchAvailable = (req, res) => {
  const db = req.db;
  const { q, exclude_parent } = req.query;
  if (!q || q.trim().length < 2) return res.json([]);
  const s = `%${q.trim()}%`;
  const excludeId = parseInt(exclude_parent) || 0;

  const results = db.prepare(`
    SELECT a.id, a.code, a.name, a.brand, a.model, a.serial_number, c.name as category_name
    FROM assets a JOIN categories c ON a.category_id = c.id
    WHERE a.active = 1
      AND a.id != ?
      AND (a.name LIKE ? OR a.code LIKE ? OR a.brand LIKE ? OR a.serial_number LIKE ?)
      AND NOT EXISTS (
        SELECT 1 FROM asset_associations aa WHERE aa.child_asset_id = a.id
      )
    ORDER BY a.name LIMIT 15
  `).all(excludeId, s, s, s, s);

  res.json(results);
};

module.exports = { getByAsset, addAssociation, removeAssociation, searchAvailable };
