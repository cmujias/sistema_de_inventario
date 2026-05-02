const path = require('path');
const fs = require('fs');

// Genera código usando prefijos configurables desde settings
const generateCode = (db, type) => {
  const settingKey = `prefix_${type}`;
  const prefixRow = db.prepare('SELECT value FROM settings WHERE key = ?').get(settingKey);
  const paddingRow = db.prepare('SELECT value FROM settings WHERE key = ?').get('prefix_padding');
  const prefix = prefixRow?.value || (type === 'equipo' ? 'EQ' : type === 'mobiliario' ? 'MO' : 'IN');
  const padding = parseInt(paddingRow?.value || '3');
  const last = db.prepare(`SELECT code FROM assets WHERE code LIKE ? ORDER BY id DESC LIMIT 1`).get(`${prefix}-%`);
  if (!last) return `${prefix}-${'1'.padStart(padding, '0')}`;
  const parts = last.code.split('-');
  const num = parseInt(parts[parts.length - 1]) + 1;
  return `${prefix}-${String(num).padStart(padding, '0')}`;
};

const getAll = (req, res) => {
  const db = req.db;
  const { search, category_id, type, condition } = req.query;
  let query = `
    SELECT a.*, c.name as category_name, c.type as category_type,
      COALESCE((SELECT SUM(i.quantity) FROM inventory i WHERE i.asset_id = a.id),0) as total_quantity,
      COALESCE((SELECT SUM(i.quantity) FROM inventory i WHERE i.asset_id = a.id AND i.area_id = 1),0) as stock_almacen,
      s.name as supplier_name,
      (SELECT COUNT(*) FROM asset_associations aa WHERE aa.child_asset_id = a.id) as is_peripheral
    FROM assets a
    JOIN categories c ON a.category_id = c.id
    LEFT JOIN suppliers s ON a.supplier_id = s.id
    WHERE a.active = 1
  `;
  const params = [];
  if (search) {
    query += ' AND (a.name LIKE ? OR a.code LIKE ? OR a.brand LIKE ? OR a.model LIKE ? OR a.serial_number LIKE ?)';
    const s = `%${search}%`; params.push(s,s,s,s,s);
  }
  if (category_id) { query += ' AND a.category_id = ?'; params.push(category_id); }
  if (type) { query += ' AND c.type = ?'; params.push(type); }
  if (condition) { query += ' AND a.condition = ?'; params.push(condition); }
  query += ' ORDER BY a.name';
  res.json(db.prepare(query).all(...params));
};

const search = (req, res) => {
  const db = req.db;
  const { q, area_id } = req.query;
  if (!q || q.trim().length < 2) return res.json([]);
  const s = `%${q.trim()}%`;
  let query = `
    SELECT a.id, a.code, a.name, a.brand, a.model, a.serial_number, a.image_url,
      c.name as category_name, c.type as category_type,
      COALESCE((SELECT SUM(i.quantity) FROM inventory i WHERE i.asset_id = a.id ${area_id ? 'AND i.area_id = '+parseInt(area_id) : ''}),0) as available_qty,
      (SELECT COUNT(*) FROM asset_associations aa WHERE aa.child_asset_id = a.id) as is_peripheral,
      (SELECT COUNT(*) FROM asset_associations aa2 WHERE aa2.parent_asset_id = a.id) as peripheral_count
    FROM assets a JOIN categories c ON a.category_id = c.id
    WHERE a.active = 1 AND (a.name LIKE ? OR a.code LIKE ? OR a.brand LIKE ? OR a.serial_number LIKE ?)
    ORDER BY a.name LIMIT 20
  `;
  res.json(db.prepare(query).all(s,s,s,s));
};

const getOne = (req, res) => {
  const db = req.db;
  const asset = db.prepare(`
    SELECT a.*, c.name as category_name, c.type as category_type, s.name as supplier_name
    FROM assets a JOIN categories c ON a.category_id = c.id LEFT JOIN suppliers s ON a.supplier_id = s.id
    WHERE a.id = ? AND a.active = 1
  `).get(req.params.id);
  if (!asset) return res.status(404).json({ error: 'Activo no encontrado' });

  const inventory = db.prepare(`
    SELECT i.*, ar.name as area_name, u.name as responsible_name
    FROM inventory i LEFT JOIN areas ar ON i.area_id = ar.id LEFT JOIN users u ON i.responsible_id = u.id
    WHERE i.asset_id = ?
  `).all(req.params.id);

  const movements = db.prepare(`
    SELECT m.*, u.name as user_name, fa.name as from_area_name, ta.name as to_area_name
    FROM movements m JOIN users u ON m.user_id = u.id
    LEFT JOIN areas fa ON m.from_area_id = fa.id LEFT JOIN areas ta ON m.to_area_id = ta.id
    WHERE m.asset_id = ? ORDER BY m.date DESC LIMIT 20
  `).all(req.params.id);

  const maintenance = db.prepare(`
    SELECT m.*, u.name as user_name, ar.name as area_name
    FROM maintenance m JOIN users u ON m.user_id = u.id LEFT JOIN areas ar ON m.area_id = ar.id
    WHERE m.asset_id = ? ORDER BY COALESCE(m.scheduled_date, m.created_at) DESC LIMIT 10
  `).all(req.params.id);

  res.json({ ...asset, inventory, movements, maintenance });
};

const create = (req, res) => {
  const { name, description, category_id, brand, model, serial_number, color, condition,
          purchase_date, purchase_value, warranty_date, supplier_id, notes } = req.body;
  if (!name || !category_id) return res.status(400).json({ error: 'Nombre y categoría son requeridos' });
  const db = req.db;
  const cat = db.prepare('SELECT * FROM categories WHERE id = ?').get(category_id);
  if (!cat) return res.status(400).json({ error: 'Categoría no válida' });
  const code = generateCode(db, cat.type);
  const image_url = req.file ? `/uploads/${req.file.filename}` : null;
  const result = db.prepare(`
    INSERT INTO assets (code, name, description, category_id, brand, model, serial_number, color, condition,
      purchase_date, purchase_value, warranty_date, supplier_id, image_url, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(code, name, description||null, category_id, brand||null, model||null, serial_number||null,
    color||null, condition||'bueno', purchase_date||null, purchase_value||null,
    warranty_date||null, supplier_id||null, image_url, notes||null);
  res.status(201).json({ id: result.lastInsertRowid, code, message: 'Activo creado correctamente' });
};

const update = (req, res) => {
  const { name, description, category_id, brand, model, serial_number, color, condition,
          purchase_date, purchase_value, warranty_date, supplier_id, notes } = req.body;
  const db = req.db;
  const asset = db.prepare('SELECT * FROM assets WHERE id = ? AND active = 1').get(req.params.id);
  if (!asset) return res.status(404).json({ error: 'Activo no encontrado' });
  const image_url = req.file ? `/uploads/${req.file.filename}` : asset.image_url;
  db.prepare(`UPDATE assets SET name=?, description=?, category_id=?, brand=?, model=?, serial_number=?,
    color=?, condition=?, purchase_date=?, purchase_value=?, warranty_date=?, supplier_id=?, image_url=?,
    notes=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
    .run(name, description||null, category_id, brand||null, model||null, serial_number||null,
      color||null, condition||'bueno', purchase_date||null, purchase_value||null,
      warranty_date||null, supplier_id||null, image_url, notes||null, req.params.id);
  res.json({ message: 'Activo actualizado correctamente' });
};

const remove = (req, res) => {
  const db = req.db;
  db.prepare('UPDATE assets SET active=0, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(req.params.id);
  res.json({ message: 'Activo eliminado' });
};

const getCategories = (req, res) => {
  res.json(req.db.prepare('SELECT * FROM categories WHERE active = 1 ORDER BY type, name').all());
};

const getSuppliers = (req, res) => {
  res.json(req.db.prepare('SELECT * FROM suppliers WHERE active = 1 ORDER BY name').all());
};

// Preview de código según tipo (para UI)
const previewCode = (req, res) => {
  try {
    const { type } = req.params;
    if (!['equipo','mobiliario','insumo'].includes(type)) return res.status(400).json({ error: 'Tipo inválido' });
    res.json({ preview: generateCode(req.db, type) });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

module.exports = { getAll, getOne, search, create, update, remove, getCategories, getSuppliers, previewCode };
