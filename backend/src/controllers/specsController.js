
const getByAsset = (req, res) => {
  const db = req.db;
  const specs = db.prepare('SELECT * FROM asset_specs WHERE asset_id = ? ORDER BY display_order, id').all(req.params.asset_id);
  res.json(specs);
};

const upsertSpecs = (req, res) => {
  const { specs } = req.body; // Array of { spec_key, spec_value, display_order }
  if (!Array.isArray(specs)) return res.status(400).json({ error: 'specs debe ser un array' });
  const db = req.db;
  const asset = db.prepare('SELECT id FROM assets WHERE id = ? AND active = 1').get(req.params.asset_id);
  if (!asset) return res.status(404).json({ error: 'Activo no encontrado' });

  const doTransaction = db.transaction(() => {
    db.prepare('DELETE FROM asset_specs WHERE asset_id = ?').run(req.params.asset_id);
    const insert = db.prepare('INSERT INTO asset_specs (asset_id, spec_key, spec_value, display_order) VALUES (?, ?, ?, ?)');
    specs.forEach((s, i) => {
      if (s.spec_key && s.spec_key.trim()) insert.run(req.params.asset_id, s.spec_key.trim(), s.spec_value || '', s.display_order ?? i);
    });
  });
  doTransaction();
  res.json({ message: 'Especificaciones guardadas correctamente' });
};

const addSpec = (req, res) => {
  const { spec_key, spec_value, display_order } = req.body;
  if (!spec_key) return res.status(400).json({ error: 'spec_key requerido' });
  const db = req.db;
  const result = db.prepare('INSERT INTO asset_specs (asset_id, spec_key, spec_value, display_order) VALUES (?, ?, ?, ?)').run(req.params.asset_id, spec_key, spec_value || '', display_order || 0);
  res.status(201).json({ id: result.lastInsertRowid, message: 'Especificacion agregada' });
};

const removeSpec = (req, res) => {
  const db = req.db;
  db.prepare('DELETE FROM asset_specs WHERE id = ? AND asset_id = ?').run(req.params.spec_id, req.params.asset_id);
  res.json({ message: 'Especificacion eliminada' });
};

module.exports = { getByAsset, upsertSpecs, addSpec, removeSpec };
