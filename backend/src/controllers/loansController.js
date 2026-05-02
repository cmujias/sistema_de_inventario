
const BASE_QUERY = `
  SELECT l.*,
    a.code as asset_code, a.name as asset_name, a.brand, a.model, a.image_url,
    fa.name as from_area_name, ta.name as to_area_name,
    u.name as requested_by_name, ap.name as approved_by_name,
    c.name as category_name, c.type as category_type
  FROM loans l
  JOIN assets a ON l.asset_id = a.id
  JOIN areas fa ON l.from_area_id = fa.id
  JOIN areas ta ON l.to_area_id = ta.id
  JOIN users u ON l.requested_by = u.id
  JOIN categories c ON a.category_id = c.id
  LEFT JOIN users ap ON l.approved_by = ap.id
`;

// ── Helpers ────────────────────────────────────────────────────

// All dates are stored in UTC ISO format. Compare using UTC 'now' consistently.
const checkExpired = (db) => {
  const now = new Date().toISOString();
  db.prepare("UPDATE loans SET status='vencido', updated_at=CURRENT_TIMESTAMP WHERE status='activo' AND end_date < ?").run(now);
};

// Insert a notification for a user (fire-and-forget, never throws)
const _notify = (db, userId, title, message) => {
  try {
    db.prepare("INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)").run(userId, title, message);
  } catch (e) {
    console.error('Notification insert error:', e.message);
  }
};

// Notify users about loans expiring in the next 10 minutes (only once per loan)
const checkUpcomingDeadlines = (db) => {
  try {
    const now = new Date();
    const in10 = new Date(now.getTime() + 10 * 60 * 1000).toISOString();
    const nowISO = now.toISOString();

    // Find active loans expiring in the next 10 minutes that haven't been notified yet
    const upcoming = db.prepare(`
      SELECT l.id, l.requested_by, l.end_date,
        a.name as asset_name, ta.name as to_area_name
      FROM loans l
      JOIN assets a ON l.asset_id = a.id
      JOIN areas ta ON l.to_area_id = ta.id
      WHERE l.status = 'activo'
        AND l.end_date <= ?
        AND l.end_date >= ?
        AND l.deadline_notified = 0
    `).all(in10, nowISO);

    for (const loan of upcoming) {
      const mins = Math.max(0, Math.round((new Date(loan.end_date) - now) / 60000));
      _notify(
        db,
        loan.requested_by,
        '⏰ Devolución próxima',
        `Tienes ${mins} min para devolver "${loan.asset_name}". Vence a las ${new Date(loan.end_date).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}.`
      );
      db.prepare("UPDATE loans SET deadline_notified=1 WHERE id=?").run(loan.id);
    }
  } catch (e) {
    // Column may not exist yet — migration handled gracefully
    if (!e.message.includes('no such column')) {
      console.error('checkUpcomingDeadlines error:', e.message);
    }
  }
};

// ── Controllers ───────────────────────────────────────────────

const getAll = (req, res) => {
  const db = req.db;
  checkExpired(db);
  checkUpcomingDeadlines(db);
  const { status, area_id, asset_id } = req.query;
  let query = BASE_QUERY + ' WHERE 1=1';
  const params = [];
  if (status) { query += ' AND l.status=?'; params.push(status); }
  if (area_id) { query += ' AND (l.from_area_id=? OR l.to_area_id=?)'; params.push(area_id, area_id); }
  if (asset_id) { query += ' AND l.asset_id=?'; params.push(asset_id); }
  query += ' ORDER BY l.created_at DESC';
  res.json(db.prepare(query).all(...params));
};

const getOne = (req, res) => {
  const db = req.db;
  const loan = db.prepare(BASE_QUERY + ' WHERE l.id=?').get(req.params.id);
  if (!loan) return res.status(404).json({ error: 'Préstamo no encontrado' });

  const peripherals = db.prepare(`
    SELECT aa.relation_type, a.code, a.name, a.brand, a.model, a.serial_number
    FROM asset_associations aa JOIN assets a ON aa.child_asset_id = a.id
    WHERE aa.parent_asset_id = ? AND a.active = 1
  `).all(loan.asset_id);

  res.json({ ...loan, peripherals: loan.include_peripherals ? peripherals : [] });
};

const getAlerts = (req, res) => {
  const db = req.db;
  checkExpired(db);
  checkUpcomingDeadlines(db);
  const now = new Date();
  const inTwoDays = new Date(Date.now() + 2*24*60*60*1000).toISOString();
  const nowISO = now.toISOString();
  const expiring = db.prepare(BASE_QUERY + " WHERE l.status='activo' AND l.end_date<=? AND l.end_date>=?").all(inTwoDays, nowISO);
  const overdue = db.prepare(BASE_QUERY + " WHERE l.status='vencido'").all();
  const pending = db.prepare(BASE_QUERY + " WHERE l.status='pendiente'").all();
  res.json({ expiring, overdue, pending });
};

// Obtener activos disponibles en un área para el formulario de préstamo
const getAreaAssets = (req, res) => {
  const db = req.db;
  const { area_id } = req.params;
  const { q } = req.query;

  let query = `
    SELECT a.id, a.code, a.name, a.brand, a.model, a.image_url,
      i.quantity as available_qty, c.name as category_name, c.type as category_type
    FROM inventory i
    JOIN assets a ON i.asset_id = a.id
    JOIN categories c ON a.category_id = c.id
    WHERE i.area_id = ? AND i.quantity > 0 AND a.active = 1
  `;
  const params = [area_id];

  if (q && q.trim()) {
    query += ` AND (a.name LIKE ? OR a.code LIKE ? OR a.brand LIKE ? OR a.model LIKE ?)`;
    const like = `%${q.trim()}%`;
    params.push(like, like, like, like);
  }

  query += ' ORDER BY a.name';
  res.json(db.prepare(query).all(...params));
};

// Obtener periféricos de un activo para mostrar en préstamo
const getAssetPeripherals = (req, res) => {
  const db = req.db;
  const peripherals = db.prepare(`
    SELECT aa.id, aa.relation_type, a.id as asset_id, a.code, a.name, a.brand, a.model,
      a.serial_number, a.condition,
      COALESCE((SELECT SUM(i.quantity) FROM inventory i WHERE i.asset_id=a.id AND i.area_id=?),0) as area_qty
    FROM asset_associations aa JOIN assets a ON aa.child_asset_id=a.id
    WHERE aa.parent_asset_id=? AND a.active=1
    ORDER BY aa.relation_type, a.name
  `).all(req.query.area_id || 0, req.params.asset_id);
  res.json(peripherals);
};

const create = (req, res) => {
  const { asset_id, from_area_id, to_area_id, quantity, start_date, end_date, purpose, notes, include_peripherals } = req.body;
  if (!asset_id || !from_area_id || !to_area_id || !start_date || !end_date)
    return res.status(400).json({ error: 'Activo, áreas y fechas son requeridos' });
  if (parseInt(from_area_id) === parseInt(to_area_id))
    return res.status(400).json({ error: 'Origen y destino deben ser diferentes' });
  if (new Date(end_date) <= new Date(start_date))
    return res.status(400).json({ error: 'La fecha/hora de fin debe ser posterior a la de inicio' });

  // Restrict 'area' role: their area must be the RECEIVER (to_area_id)
  if (req.user.role === 'area') {
    if (!req.user.area_id || parseInt(to_area_id) !== parseInt(req.user.area_id)) {
      return res.status(403).json({ error: 'Solo puedes solicitar préstamos para tu área asignada' });
    }
  }

  const db = req.db;
  const inv = db.prepare('SELECT * FROM inventory WHERE asset_id=? AND area_id=?').get(asset_id, from_area_id);
  if (!inv || inv.quantity < (quantity || 1))
    return res.status(400).json({ error: `Stock insuficiente. Disponible: ${inv ? inv.quantity : 0}` });

  const result = db.prepare(`
    INSERT INTO loans (asset_id, from_area_id, to_area_id, quantity, requested_by, start_date, end_date, purpose, notes, include_peripherals)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(asset_id, from_area_id, to_area_id, quantity||1, req.user.id, start_date, end_date, purpose||null, notes||null, include_peripherals ? 1 : 0);

  res.status(201).json({ id: result.lastInsertRowid, message: 'Solicitud de préstamo creada. Pendiente de aprobación.' });
};

const approve = (req, res) => {
  const db = req.db;
  const loan = db.prepare('SELECT * FROM loans WHERE id=?').get(req.params.id);
  if (!loan) return res.status(404).json({ error: 'Préstamo no encontrado' });
  if (loan.status !== 'pendiente') return res.status(400).json({ error: 'Solo se pueden aprobar préstamos pendientes' });

  const now = new Date().toISOString();
  // Both start_date and now are in UTC, comparison is correct
  const newStatus = loan.start_date <= now ? 'activo' : 'aprobado';

  const doTx = db.transaction(() => {
    db.prepare("UPDATE loans SET status=?, approved_by=?, updated_at=CURRENT_TIMESTAMP WHERE id=?").run(newStatus, req.user.id, loan.id);
    if (newStatus === 'activo') _activateLoan(db, loan, req.user.id);

    // Notify the requester
    const asset = db.prepare('SELECT name FROM assets WHERE id=?').get(loan.asset_id);
    _notify(
      db,
      loan.requested_by,
      '✅ Préstamo aprobado',
      `Tu solicitud del activo "${asset?.name || loan.asset_id}" fue aprobada. Estado: ${newStatus === 'activo' ? 'Activo' : 'Listo para activar en la fecha de inicio'}.`
    );
  });
  doTx();
  res.json({ message: `Préstamo ${newStatus === 'activo' ? 'aprobado y activado' : 'aprobado. Se activará en la fecha de inicio.'}` });
};

const activate = (req, res) => {
  const db = req.db;
  const loan = db.prepare('SELECT * FROM loans WHERE id=?').get(req.params.id);
  if (!loan) return res.status(404).json({ error: 'Préstamo no encontrado' });
  if (loan.status !== 'aprobado') return res.status(400).json({ error: 'Solo se pueden activar préstamos aprobados' });
  const doTx = db.transaction(() => {
    db.prepare("UPDATE loans SET status='activo', updated_at=CURRENT_TIMESTAMP WHERE id=?").run(loan.id);
    _activateLoan(db, loan, req.user.id);
  });
  doTx();
  res.json({ message: 'Préstamo activado correctamente' });
};

const _activateLoan = (db, loan, userId) => {
  db.prepare('UPDATE inventory SET quantity=quantity-?, updated_at=CURRENT_TIMESTAMP WHERE asset_id=? AND area_id=?').run(loan.quantity, loan.asset_id, loan.from_area_id);
  const dest = db.prepare('SELECT * FROM inventory WHERE asset_id=? AND area_id=?').get(loan.asset_id, loan.to_area_id);
  if (dest) db.prepare('UPDATE inventory SET quantity=quantity+?, status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(loan.quantity, 'asignado', dest.id);
  else db.prepare('INSERT INTO inventory (asset_id, area_id, quantity, status) VALUES (?,?,?,?)').run(loan.asset_id, loan.to_area_id, loan.quantity, 'asignado');
  db.prepare("INSERT INTO movements (type, asset_id, from_area_id, to_area_id, quantity, user_id, notes) VALUES ('prestamo',?,?,?,?,?,?)").run(loan.asset_id, loan.from_area_id, loan.to_area_id, loan.quantity, userId, `Préstamo #${loan.id}`);
};

const reject = (req, res) => {
  const { rejection_reason } = req.body;
  const db = req.db;
  const loan = db.prepare('SELECT * FROM loans WHERE id=?').get(req.params.id);
  if (!loan) return res.status(404).json({ error: 'Préstamo no encontrado' });
  if (!['pendiente','aprobado'].includes(loan.status)) return res.status(400).json({ error: 'No se puede rechazar este préstamo' });

  db.prepare("UPDATE loans SET status='rechazado', rejection_reason=?, approved_by=?, updated_at=CURRENT_TIMESTAMP WHERE id=?").run(rejection_reason||null, req.user.id, loan.id);

  // Notify the requester
  const asset = db.prepare('SELECT name FROM assets WHERE id=?').get(loan.asset_id);
  _notify(
    db,
    loan.requested_by,
    '❌ Préstamo rechazado',
    `Tu solicitud del activo "${asset?.name || loan.asset_id}" fue rechazada.${rejection_reason ? ` Motivo: ${rejection_reason}` : ''}`
  );

  res.json({ message: 'Préstamo rechazado' });
};

const returnLoan = (req, res) => {
  const { return_notes } = req.body;
  const db = req.db;
  const loan = db.prepare('SELECT * FROM loans WHERE id=?').get(req.params.id);
  if (!loan) return res.status(404).json({ error: 'Préstamo no encontrado' });
  if (!['activo','vencido'].includes(loan.status)) return res.status(400).json({ error: 'Solo activos o vencidos pueden devolverse' });

  const nowISO = new Date().toISOString();
  const doTx = db.transaction(() => {
    db.prepare("UPDATE loans SET status='devuelto', actual_return_date=?, return_notes=?, updated_at=CURRENT_TIMESTAMP WHERE id=?").run(nowISO, return_notes||null, loan.id);
    db.prepare('UPDATE inventory SET quantity=quantity-?, updated_at=CURRENT_TIMESTAMP WHERE asset_id=? AND area_id=?').run(loan.quantity, loan.asset_id, loan.to_area_id);
    const orig = db.prepare('SELECT * FROM inventory WHERE asset_id=? AND area_id=?').get(loan.asset_id, loan.from_area_id);
    if (orig) db.prepare('UPDATE inventory SET quantity=quantity+?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(loan.quantity, orig.id);
    else db.prepare('INSERT INTO inventory (asset_id, area_id, quantity, status) VALUES (?,?,?,?)').run(loan.asset_id, loan.from_area_id, loan.quantity, 'asignado');
    db.prepare("INSERT INTO movements (type,asset_id,from_area_id,to_area_id,quantity,user_id,notes) VALUES ('retorno_prestamo',?,?,?,?,?,?)").run(loan.asset_id, loan.to_area_id, loan.from_area_id, loan.quantity, loan.requested_by, `Devolución préstamo #${loan.id}. ${return_notes||''}`);
  });
  doTx();
  res.json({ message: 'Devolución registrada. Activo retornado al área original.' });
};

module.exports = { getAll, getOne, getAlerts, getAreaAssets, getAssetPeripherals, create, approve, activate, reject, returnLoan };
