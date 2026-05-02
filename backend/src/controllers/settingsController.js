
const getAll = (req, res) => {
  const db = req.db;
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const result = {};
  rows.forEach(r => { result[r.key] = r.value; });
  res.json(result);
};

const update = (req, res) => {
  const db = req.db;
  const { key, value } = req.body;
  if (!key) return res.status(400).json({ error: 'key requerido' });
  db.prepare('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=CURRENT_TIMESTAMP').run(key, value ?? '');
  res.json({ message: 'Configuracion guardada' });
};

const updateMany = (req, res) => {
  const db = req.db;
  const settings = req.body; // { key: value, ... }
  if (!settings || typeof settings !== 'object') return res.status(400).json({ error: 'Datos invalidos' });
  const upsert = db.prepare('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=CURRENT_TIMESTAMP');
  const doTx = db.transaction(() => {
    Object.entries(settings).forEach(([k, v]) => upsert.run(k, v ?? ''));
  });
  doTx();
  res.json({ message: 'Configuracion actualizada' });
};

const uploadLogo = (req, res) => {
  const db = req.db;
  if (!req.file) return res.status(400).json({ error: 'Imagen requerida' });
  const fs = require('fs');
  const data = fs.readFileSync(req.file.path);
  const base64 = `data:${req.file.mimetype};base64,${data.toString('base64')}`;
  db.prepare('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=CURRENT_TIMESTAMP').run('institution_logo', base64);
  // Limpiar archivo temporal
  fs.unlinkSync(req.file.path);
  res.json({ message: 'Logo actualizado correctamente', logo: base64 });
};

module.exports = { getAll, update, updateMany, uploadLogo };
