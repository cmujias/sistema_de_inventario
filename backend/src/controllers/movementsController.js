
const getAll = (req, res) => {
  const db = req.db;
  const { type, asset_id, area_id, from_date, to_date, limit = 50 } = req.query;
  let query = `
    SELECT m.*, a.code as asset_code, a.name as asset_name, u.name as user_name,
           fa.name as from_area_name, ta.name as to_area_name, r.name as responsible_name
    FROM movements m
    JOIN assets a ON m.asset_id = a.id
    JOIN users u ON m.user_id = u.id
    LEFT JOIN areas fa ON m.from_area_id = fa.id
    LEFT JOIN areas ta ON m.to_area_id = ta.id
    LEFT JOIN users r ON m.responsible_id = r.id
    WHERE 1=1
  `;
  const params = [];
  if (type) { query += ' AND m.type = ?'; params.push(type); }
  if (asset_id) { query += ' AND m.asset_id = ?'; params.push(asset_id); }
  if (area_id) { query += ' AND (m.from_area_id = ? OR m.to_area_id = ?)'; params.push(area_id, area_id); }
  if (from_date) { query += ' AND m.date >= ?'; params.push(from_date); }
  if (to_date) { query += ' AND m.date <= ?'; params.push(to_date + ' 23:59:59'); }
  query += ` ORDER BY m.date DESC LIMIT ${parseInt(limit)}`;
  res.json(db.prepare(query).all(...params));
};

// Entrada de nuevo inventario (almacén)
const entrada = (req, res) => {
  const { asset_id, quantity, location, notes, document_ref } = req.body;
  if (!asset_id || !quantity || quantity < 1) return res.status(400).json({ error: 'Activo y cantidad requeridos' });

  const db = req.db;
  const asset = db.prepare('SELECT * FROM assets WHERE id = ? AND active = 1').get(asset_id);
  if (!asset) return res.status(404).json({ error: 'Activo no encontrado' });

  const ALMACEN_ID = 1;
  const doTransaction = db.transaction(() => {
    const existing = db.prepare('SELECT * FROM inventory WHERE asset_id = ? AND area_id = ?').get(asset_id, ALMACEN_ID);
    if (existing) {
      db.prepare('UPDATE inventory SET quantity = quantity + ?, location = COALESCE(?, location), updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run(quantity, location, existing.id);
    } else {
      db.prepare('INSERT INTO inventory (asset_id, area_id, quantity, location, status) VALUES (?, ?, ?, ?, ?)')
        .run(asset_id, ALMACEN_ID, quantity, location || 'Almacén Central', 'disponible');
    }
    const mov = db.prepare(`INSERT INTO movements (type, asset_id, to_area_id, quantity, user_id, notes, document_ref) VALUES ('entrada', ?, ?, ?, ?, ?, ?)`)
      .run(asset_id, ALMACEN_ID, quantity, req.user.id, notes || null, document_ref || null);
    return mov.lastInsertRowid;
  });

  const movId = doTransaction();
  res.status(201).json({ id: movId, message: 'Entrada registrada correctamente' });
};

// Asignación de almacén a área
const asignacion = (req, res) => {
  const { asset_id, to_area_id, quantity, responsible_id, location, notes } = req.body;
  if (!asset_id || !to_area_id || !quantity) return res.status(400).json({ error: 'Activo, área destino y cantidad requeridos' });

  const db = req.db;
  const ALMACEN_ID = 1;

  const doTransaction = db.transaction(() => {
    const stock = db.prepare('SELECT * FROM inventory WHERE asset_id = ? AND area_id = ?').get(asset_id, ALMACEN_ID);
    if (!stock || stock.quantity < quantity) throw new Error(`Stock insuficiente en almacén. Disponible: ${stock ? stock.quantity : 0}`);

    db.prepare('UPDATE inventory SET quantity = quantity - ?, updated_at = CURRENT_TIMESTAMP WHERE asset_id = ? AND area_id = ?').run(quantity, asset_id, ALMACEN_ID);

    const destino = db.prepare('SELECT * FROM inventory WHERE asset_id = ? AND area_id = ?').get(asset_id, to_area_id);
    if (destino) {
      db.prepare('UPDATE inventory SET quantity = quantity + ?, responsible_id = COALESCE(?, responsible_id), location = COALESCE(?, location), status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run(quantity, responsible_id, location, 'asignado', destino.id);
    } else {
      db.prepare('INSERT INTO inventory (asset_id, area_id, quantity, responsible_id, location, status) VALUES (?, ?, ?, ?, ?, ?)')
        .run(asset_id, to_area_id, quantity, responsible_id || null, location || null, 'asignado');
    }

    const mov = db.prepare(`INSERT INTO movements (type, asset_id, from_area_id, to_area_id, quantity, user_id, responsible_id, notes) VALUES ('asignacion', ?, ?, ?, ?, ?, ?, ?)`)
      .run(asset_id, ALMACEN_ID, to_area_id, quantity, req.user.id, responsible_id || null, notes || null);
    return mov.lastInsertRowid;
  });

  try {
    const movId = doTransaction();
    res.status(201).json({ id: movId, message: 'Asignación realizada correctamente' });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
};

// Transferencia entre áreas
const transferencia = (req, res) => {
  const { asset_id, from_area_id, to_area_id, quantity, responsible_id, notes } = req.body;
  if (!asset_id || !from_area_id || !to_area_id || !quantity) return res.status(400).json({ error: 'Todos los campos son requeridos' });
  if (from_area_id === to_area_id) return res.status(400).json({ error: 'Origen y destino deben ser diferentes' });

  const db = req.db;
  const doTransaction = db.transaction(() => {
    const origen = db.prepare('SELECT * FROM inventory WHERE asset_id = ? AND area_id = ?').get(asset_id, from_area_id);
    if (!origen || origen.quantity < quantity) throw new Error(`Stock insuficiente en área origen. Disponible: ${origen ? origen.quantity : 0}`);

    db.prepare('UPDATE inventory SET quantity = quantity - ?, updated_at = CURRENT_TIMESTAMP WHERE asset_id = ? AND area_id = ?').run(quantity, asset_id, from_area_id);

    const destino = db.prepare('SELECT * FROM inventory WHERE asset_id = ? AND area_id = ?').get(asset_id, to_area_id);
    if (destino) {
      db.prepare('UPDATE inventory SET quantity = quantity + ?, responsible_id = COALESCE(?, responsible_id), updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(quantity, responsible_id, destino.id);
    } else {
      db.prepare('INSERT INTO inventory (asset_id, area_id, quantity, responsible_id, status) VALUES (?, ?, ?, ?, ?)').run(asset_id, to_area_id, quantity, responsible_id || null, 'asignado');
    }

    const mov = db.prepare(`INSERT INTO movements (type, asset_id, from_area_id, to_area_id, quantity, user_id, responsible_id, notes) VALUES ('transferencia', ?, ?, ?, ?, ?, ?, ?)`)
      .run(asset_id, from_area_id, to_area_id, quantity, req.user.id, responsible_id || null, notes || null);
    return mov.lastInsertRowid;
  });

  try {
    const movId = doTransaction();
    res.status(201).json({ id: movId, message: 'Transferencia realizada correctamente' });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
};

// Devolución al almacén
const devolucion = (req, res) => {
  const { asset_id, from_area_id, quantity, notes } = req.body;
  if (!asset_id || !from_area_id || !quantity) return res.status(400).json({ error: 'Activo, área origen y cantidad requeridos' });

  const db = req.db;
  const ALMACEN_ID = 1;

  const doTransaction = db.transaction(() => {
    const origen = db.prepare('SELECT * FROM inventory WHERE asset_id = ? AND area_id = ?').get(asset_id, from_area_id);
    if (!origen || origen.quantity < quantity) throw new Error(`Stock insuficiente. Disponible: ${origen ? origen.quantity : 0}`);

    db.prepare('UPDATE inventory SET quantity = quantity - ?, updated_at = CURRENT_TIMESTAMP WHERE asset_id = ? AND area_id = ?').run(quantity, asset_id, from_area_id);

    const almacen = db.prepare('SELECT * FROM inventory WHERE asset_id = ? AND area_id = ?').get(asset_id, ALMACEN_ID);
    if (almacen) {
      db.prepare('UPDATE inventory SET quantity = quantity + ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(quantity, 'disponible', almacen.id);
    } else {
      db.prepare('INSERT INTO inventory (asset_id, area_id, quantity, status) VALUES (?, ?, ?, ?)').run(asset_id, ALMACEN_ID, quantity, 'disponible');
    }

    const mov = db.prepare(`INSERT INTO movements (type, asset_id, from_area_id, to_area_id, quantity, user_id, notes) VALUES ('devolucion', ?, ?, ?, ?, ?, ?)`)
      .run(asset_id, from_area_id, ALMACEN_ID, quantity, req.user.id, notes || null);
    return mov.lastInsertRowid;
  });

  try {
    const movId = doTransaction();
    res.status(201).json({ id: movId, message: 'Devolución registrada correctamente' });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
};

const getInventoryByArea = (req, res) => {
  const db = req.db;
  const { area_id } = req.params;
  const items = db.prepare(`
    SELECT i.*, a.code, a.name as asset_name, a.brand, a.model, a.serial_number, a.condition, a.image_url,
           c.name as category_name, c.type as category_type, u.name as responsible_name
    FROM inventory i JOIN assets a ON i.asset_id = a.id JOIN categories c ON a.category_id = c.id
    LEFT JOIN users u ON i.responsible_id = u.id
    WHERE i.area_id = ? AND i.quantity > 0 AND a.active = 1
    ORDER BY c.type, a.name
  `).all(area_id);
  res.json(items);
};

module.exports = { getAll, entrada, asignacion, transferencia, devolucion, getInventoryByArea };
