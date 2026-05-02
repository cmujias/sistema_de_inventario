const XLSX = require('xlsx');

const getDashboard = (req, res) => {
  const db = req.db;
  const totalAssets = db.prepare('SELECT COUNT(*) as cnt FROM assets WHERE active=1').get().cnt;
  const totalItems = db.prepare('SELECT COALESCE(SUM(quantity),0) as cnt FROM inventory WHERE quantity>0').get().cnt;
  const byType = db.prepare(`SELECT c.type, COUNT(DISTINCT a.id) as assets, COALESCE(SUM(i.quantity),0) as items FROM assets a JOIN categories c ON a.category_id=c.id LEFT JOIN inventory i ON a.id=i.asset_id AND i.quantity>0 WHERE a.active=1 GROUP BY c.type`).all();
  const byStatus = db.prepare(`SELECT i.status, COALESCE(SUM(i.quantity),0) as total FROM inventory i JOIN assets a ON i.asset_id=a.id WHERE a.active=1 AND i.quantity>0 GROUP BY i.status`).all();
  const byArea = db.prepare(`SELECT ar.name as area_name, ar.id as area_id, COUNT(DISTINCT i.asset_id) as assets, COALESCE(SUM(i.quantity),0) as items FROM inventory i JOIN areas ar ON i.area_id=ar.id JOIN assets a ON i.asset_id=a.id WHERE i.quantity>0 AND a.active=1 GROUP BY ar.id HAVING items>0 ORDER BY items DESC LIMIT 10`).all();
  const byCondition = db.prepare(`SELECT a.condition, COUNT(DISTINCT a.id) as cnt FROM assets a WHERE a.active=1 GROUP BY a.condition`).all();
  const recentMovements = db.prepare(`SELECT m.*, a.code, a.name as asset_name, u.name as user_name, ta.name as to_area_name, fa.name as from_area_name FROM movements m JOIN assets a ON m.asset_id=a.id JOIN users u ON m.user_id=u.id LEFT JOIN areas ta ON m.to_area_id=ta.id LEFT JOIN areas fa ON m.from_area_id=fa.id ORDER BY m.date DESC LIMIT 10`).all();
  const lowStock = db.prepare(`SELECT a.code, a.name, i.quantity, i.min_quantity, ar.name as area_name FROM inventory i JOIN assets a ON i.asset_id=a.id JOIN areas ar ON i.area_id=ar.id WHERE i.quantity<=i.min_quantity AND i.min_quantity>0 AND a.active=1`).all();
  const maintenancePending = db.prepare("SELECT COUNT(*) as cnt FROM maintenance WHERE status IN ('programado','en_proceso')").get().cnt;
  const totalValue = db.prepare('SELECT COALESCE(SUM(purchase_value),0) as total FROM assets WHERE active=1').get().total;

  // Alertas garantía
  const now = new Date();
  const nowISO = now.toISOString();
  const inTwoDaysISO = new Date(Date.now()+2*24*60*60*1000).toISOString();
  db.prepare("UPDATE loans SET status='vencido', updated_at=CURRENT_TIMESTAMP WHERE status='activo' AND end_date<?").run(nowISO);

  const warrantyDaysRow = db.prepare("SELECT value FROM settings WHERE key='warranty_alert_days'").get();
  const warnDays = parseInt(warrantyDaysRow?.value || 30);
  const warnDate = new Date(Date.now()+warnDays*24*60*60*1000).toISOString().split('T')[0];
  const todayDateOnly = now.toISOString().split('T')[0];
  const warrantyAlerts = db.prepare(`SELECT a.code, a.name, a.warranty_date, ROUND(julianday(a.warranty_date)-julianday('now')) as days_left FROM assets a WHERE a.active=1 AND a.warranty_date IS NOT NULL AND a.warranty_date BETWEEN ? AND ? ORDER BY a.warranty_date`).all(todayDateOnly, warnDate);

  const loansExpiring = db.prepare("SELECT COUNT(*) as cnt FROM loans WHERE status='activo' AND end_date<=? AND end_date>=?").get(inTwoDaysISO, nowISO).cnt;
  const loansActive = db.prepare("SELECT COUNT(*) as cnt FROM loans WHERE status IN ('activo','aprobado')").get().cnt;

  res.json({ totalAssets, totalItems, byType, byStatus, byArea, byCondition, recentMovements, lowStock, maintenancePending, totalValue, warrantyAlerts, loansExpiring, loansActive });
};

const getInventoryReport = (req, res) => {
  const db = req.db;
  const { area_id, type, format } = req.query;
  let query = `SELECT a.code as codigo, a.name as activo, c.name as categoria, c.type as tipo, a.brand as marca, a.model as modelo, a.serial_number as serie, a.condition as condicion, ar.name as area, i.quantity as cantidad, i.location as ubicacion, u.name as responsable, i.status as estado, a.purchase_value as valor FROM inventory i JOIN assets a ON i.asset_id=a.id JOIN categories c ON a.category_id=c.id JOIN areas ar ON i.area_id=ar.id LEFT JOIN users u ON i.responsible_id=u.id WHERE a.active=1 AND i.quantity>0`;
  const params = [];
  if (area_id) { query += ' AND i.area_id=?'; params.push(area_id); }
  if (type) { query += ' AND c.type=?'; params.push(type); }
  query += ' ORDER BY c.type, ar.name, a.name';
  const data = db.prepare(query).all(...params);
  if (format === 'excel') {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);
    ws['!cols'] = Array(14).fill({ wch: 18 });
    XLSX.utils.book_append_sheet(wb, ws, 'Inventario');
    const buf = XLSX.write(wb, { type:'buffer', bookType:'xlsx' });
    res.setHeader('Content-Disposition','attachment; filename=inventario.xlsx');
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    return res.send(buf);
  }
  res.json(data);
};

const getMovementsReport = (req, res) => {
  const db = req.db;
  const { from_date, to_date, type, format } = req.query;
  let query = `SELECT m.date as fecha, m.type as tipo_movimiento, a.code as codigo, a.name as activo, m.quantity as cantidad, fa.name as area_origen, ta.name as area_destino, u.name as usuario, r.name as responsable, m.notes as notas, m.document_ref as referencia FROM movements m JOIN assets a ON m.asset_id=a.id JOIN users u ON m.user_id=u.id LEFT JOIN areas fa ON m.from_area_id=fa.id LEFT JOIN areas ta ON m.to_area_id=ta.id LEFT JOIN users r ON m.responsible_id=r.id WHERE 1=1`;
  const params = [];
  if (from_date) { query += ' AND m.date>=?'; params.push(from_date); }
  if (to_date) { query += ' AND m.date<=?'; params.push(to_date+' 23:59:59'); }
  if (type) { query += ' AND m.type=?'; params.push(type); }
  query += ' ORDER BY m.date DESC';
  const data = db.prepare(query).all(...params);
  if (format === 'excel') {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, ws, 'Movimientos');
    const buf = XLSX.write(wb, { type:'buffer', bookType:'xlsx' });
    res.setHeader('Content-Disposition','attachment; filename=movimientos.xlsx');
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    return res.send(buf);
  }
  res.json(data);
};

const getEquipmentProfile = (req, res) => {
  const db = req.db;
  const asset = db.prepare(`SELECT a.*, c.name as category_name, c.type as category_type, s.name as supplier_name, u.name as responsible_name, ar.name as area_name, ar.location as area_location FROM assets a JOIN categories c ON a.category_id=c.id LEFT JOIN suppliers s ON a.supplier_id=s.id LEFT JOIN inventory i ON a.id=i.asset_id AND i.quantity>0 LEFT JOIN users u ON i.responsible_id=u.id LEFT JOIN areas ar ON i.area_id=ar.id WHERE a.id=? AND a.active=1 LIMIT 1`).get(req.params.id);
  if (!asset) return res.status(404).json({ error: 'Activo no encontrado' });
  const specs = db.prepare('SELECT * FROM asset_specs WHERE asset_id=? ORDER BY display_order, id').all(req.params.id);
  const peripherals = db.prepare(`SELECT aa.relation_type, a.code, a.name, a.brand, a.model, a.serial_number, a.condition FROM asset_associations aa JOIN assets a ON aa.child_asset_id=a.id WHERE aa.parent_asset_id=? AND a.active=1 ORDER BY aa.relation_type, a.name`).all(req.params.id);
  const maintenance = db.prepare(`SELECT m.*, u.name as user_name FROM maintenance m JOIN users u ON m.user_id=u.id WHERE m.asset_id=? ORDER BY COALESCE(m.scheduled_date,m.created_at) DESC LIMIT 3`).all(req.params.id);
  const settingsRows = db.prepare('SELECT key, value FROM settings').all();
  const settings = {};
  settingsRows.forEach(r => { settings[r.key] = r.value; });
  res.json({ asset, specs, peripherals, maintenance, settings });
};

const importAssets = (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Archivo Excel requerido' });
  const db = req.db;
  try {
    const wb = XLSX.read(req.file.buffer, { type:'buffer' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
    let imported = 0, errors = [];

    const insertAsset = db.prepare('INSERT OR IGNORE INTO assets (code, name, description, category_id, brand, model, serial_number, condition, purchase_date, purchase_value) VALUES (?,?,?,?,?,?,?,?,?,?)');
    const insertInventory = db.prepare('INSERT OR IGNORE INTO inventory (asset_id, area_id, quantity, min_quantity, location, status) VALUES (?, 1, ?, 0, ?, ?)');
    const adminUser = db.prepare('SELECT id FROM users WHERE role=? LIMIT 1').get('admin');
    const adminId = adminUser?.id || 1;
    const insertMovement = db.prepare("INSERT INTO movements (type, asset_id, to_area_id, quantity, user_id, notes, document_ref) VALUES ('entrada', ?, 1, ?, ?, 'Importación masiva Excel', ?)");

    // Mapa de condiciones válidas (normaliza mayúsculas/sinónimos)
    const condicionMap = {
      'nuevo': 'nuevo', 'new': 'nuevo',
      'bueno': 'bueno', 'good': 'bueno', 'bien': 'bueno', 'ok': 'bueno',
      'regular': 'regular', 'fair': 'regular',
      'malo': 'malo', 'bad': 'malo', 'dañado': 'malo', 'danado': 'malo',
      'baja': 'baja', 'dado de baja': 'baja',
    };

    const doRow = db.transaction((row, idx) => {
      const catName = String(row.categoria || row.category || '').trim();
      if (!catName) { errors.push(`Fila ${idx+2}: Columna 'categoria' requerida`); return; }
      const cat = db.prepare('SELECT id FROM categories WHERE LOWER(name)=LOWER(?)').get(catName);
      if (!cat) { errors.push(`Fila ${idx+2}: Categoría "${catName}" no existe. Válidas: Computadoras, Impresoras, Monitores, Telefonos, Escritorios, Sillas, Archiveros, Papeleria, Consumibles, Proyectores, Perifericos`); return; }

      const nombre = String(row.nombre || row.name || '').trim();
      if (!nombre) { errors.push(`Fila ${idx+2}: Columna 'nombre' requerida`); return; }

      const code = String(row.codigo || row.code || `IMP-${Date.now()}-${idx}`).trim();

      // Normalizar condición a minúsculas y mapear sinónimos
      const condRaw = String(row.condicion || row.condition || 'bueno').trim().toLowerCase();
      const condicion = condicionMap[condRaw] || 'bueno';

      const cantidad = parseInt(row.cantidad || row.quantity || 1) || 1;
      const ubicacion = String(row.ubicacion || row.location || '').trim() || null;
      // Convertir serie a string (puede venir como número en Excel)
      const serie = row.serie != null && row.serie !== '' ? String(row.serie).trim() : null;
      const fechaCompra = String(row.fecha_compra || '').trim() || null;
      const valor = row.valor !== '' ? (parseFloat(row.valor) || null) : null;

      const info = insertAsset.run(
        code, nombre, String(row.descripcion || '').trim() || null, cat.id,
        String(row.marca || '').trim() || null,
        String(row.modelo || '').trim() || null,
        serie, condicion, fechaCompra, valor
      );

      if (info.changes === 0) {
        errors.push(`Fila ${idx+2}: Código "${code}" ya existe, omitido`);
        return;
      }

      const assetId = info.lastInsertRowid;
      insertInventory.run(assetId, cantidad, ubicacion, 'disponible');
      insertMovement.run(assetId, cantidad, adminId, `IMPORT-${Date.now()}-${idx}`);
      imported++;
    });

    // Procesar fila por fila (errores individuales no afectan las demás)
    rows.forEach((row, idx) => {
      try { doRow(row, idx); }
      catch(e) { errors.push(`Fila ${idx+2}: ${e.message}`); }
    });

    res.json({ imported, errors, message: `Se importaron ${imported} de ${rows.length} activos al Almacén Central` });
  } catch(e) { res.status(400).json({ error: 'Error al procesar Excel: '+e.message }); }
};


const importMovements = (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Archivo Excel requerido' });
  const db = req.db;
  try {
    const wb = XLSX.read(req.file.buffer, { type:'buffer' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws);
    let imported = 0, errors = [];

    const adminUser = db.prepare('SELECT id FROM users WHERE role=? LIMIT 1').get('admin');
    const adminId = adminUser?.id || 1;

    const validTypes = ['entrada','asignacion','transferencia','devolucion','baja'];

    const doImport = db.transaction(() => {
      rows.forEach((row, idx) => {
        try {
          // Resolver activo por código
          const codigo = row.codigo || row.code;
          if (!codigo) { errors.push(`Fila ${idx+2}: Columna 'codigo' requerida`); return; }
          const asset = db.prepare('SELECT id FROM assets WHERE code=? AND active=1').get(codigo);
          if (!asset) { errors.push(`Fila ${idx+2}: Activo con código "${codigo}" no encontrado`); return; }

          const tipo = (row.tipo || row.type || '').toLowerCase();
          if (!validTypes.includes(tipo)) { errors.push(`Fila ${idx+2}: Tipo "${tipo}" inválido. Usa: ${validTypes.join(', ')}`); return; }

          const cantidad = parseInt(row.cantidad || row.quantity || 1) || 1;

          // Resolver áreas
          let fromAreaId = null, toAreaId = null;
          if (row.area_origen || row.from_area) {
            const fa = db.prepare('SELECT id FROM areas WHERE LOWER(name)=LOWER(?)').get(row.area_origen || row.from_area);
            if (!fa) { errors.push(`Fila ${idx+2}: Área origen "${row.area_origen}" no encontrada`); return; }
            fromAreaId = fa.id;
          } else if (['asignacion', 'transferencia', 'devolucion', 'baja'].includes(tipo)) {
            fromAreaId = 1; // Default to Almacen Central
          }

          if (row.area_destino || row.to_area) {
            const ta = db.prepare('SELECT id FROM areas WHERE LOWER(name)=LOWER(?)').get(row.area_destino || row.to_area);
            if (!ta) { errors.push(`Fila ${idx+2}: Área destino "${row.area_destino}" no encontrada`); return; }
            toAreaId = ta.id;
          } else if (['entrada', 'devolucion'].includes(tipo)) {
            toAreaId = 1; // Default to Almacen Central
          }

          // UPDATE INVENTORY BASED ON TYPE
          if (['asignacion', 'transferencia', 'devolucion', 'baja'].includes(tipo)) {
            // Deduct from origin
            const origen = db.prepare('SELECT * FROM inventory WHERE asset_id = ? AND area_id = ?').get(asset.id, fromAreaId);
            if (!origen || origen.quantity < cantidad) { errors.push(`Fila ${idx+2}: Stock insuficiente en área origen. Disp: ${origen ? origen.quantity : 0}`); return; }
            db.prepare('UPDATE inventory SET quantity = quantity - ?, updated_at = CURRENT_TIMESTAMP WHERE asset_id = ? AND area_id = ?').run(cantidad, asset.id, fromAreaId);
          }

          if (['entrada', 'asignacion', 'transferencia', 'devolucion'].includes(tipo)) {
            // Add to destination
            const destino = db.prepare('SELECT * FROM inventory WHERE asset_id = ? AND area_id = ?').get(asset.id, toAreaId);
            const status = (tipo === 'asignacion' || tipo === 'transferencia') ? 'asignado' : 'disponible';
            if (destino) {
              db.prepare('UPDATE inventory SET quantity = quantity + ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(cantidad, status, destino.id);
            } else {
              db.prepare('INSERT INTO inventory (asset_id, area_id, quantity, status) VALUES (?, ?, ?, ?)').run(asset.id, toAreaId, cantidad, status);
            }
          }

          if (tipo === 'baja') {
            // Register baja stock
             const bajaDestino = db.prepare('SELECT * FROM inventory WHERE asset_id = ? AND status = ?').get(asset.id, 'baja');
             if (bajaDestino) {
               db.prepare('UPDATE inventory SET quantity = quantity + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(cantidad, bajaDestino.id);
             } else {
               db.prepare('INSERT INTO inventory (asset_id, area_id, quantity, status) VALUES (?, NULL, ?, ?)').run(asset.id, cantidad, 'baja');
             }
          }

          db.prepare('INSERT INTO movements (type, asset_id, from_area_id, to_area_id, quantity, user_id, notes, document_ref, date) VALUES (?,?,?,?,?,?,?,?,?)').run(
            tipo, asset.id, fromAreaId, toAreaId, cantidad, adminId,
            row.notas || row.notes || 'Importado desde Excel',
            row.referencia || row.document_ref || null,
            row.fecha || row.date || new Date().toISOString()
          );
          imported++;
        } catch(e) { errors.push(`Fila ${idx+2}: ${e.message}`); }
      });
    });

    doImport();
    res.json({ imported, errors, message: `Se importaron ${imported} movimientos` });
  } catch(e) { res.status(400).json({ error: 'Error al procesar Excel: '+e.message }); }
};

const getTemplate = (req, res) => {
  const wb = XLSX.utils.book_new();

  // Hoja 1: Plantilla de activos
  const assetRows = [
    { codigo:'EQ-001', nombre:'PC de Mesa', descripcion:'Computadora escritorio', categoria:'Computadoras', marca:'HP', modelo:'ProDesk 400', serie:'SN-2024-001', condicion:'bueno', fecha_compra:'2024-01-15', valor:22000, cantidad:1, ubicacion:'Almacen - Estante A' },
    { codigo:'MO-001', nombre:'Escritorio Ejecutivo', descripcion:'Escritorio de madera', categoria:'Escritorios', marca:'Ofimobel', modelo:'Ejecutivo-180', serie:'', condicion:'bueno', fecha_compra:'2022-03-15', valor:6500, cantidad:1, ubicacion:'' },
    { codigo:'IN-001', nombre:'Resma Papel A4', descripcion:'Papel bond 500 hojas', categoria:'Papeleria', marca:'Navigator', modelo:'A4 80gr', serie:'', condicion:'nuevo', fecha_compra:'2024-03-01', valor:95, cantidad:10, ubicacion:'Almacen - Estante B' },
  ];
  const wsAssets = XLSX.utils.json_to_sheet(assetRows);
  wsAssets['!cols'] = Array(12).fill({ wch: 18 });
  XLSX.utils.book_append_sheet(wb, wsAssets, 'Activos');

  // Hoja 2: Categorías válidas
  const catRows = [
    { categoria:'Computadoras', tipo:'equipo' }, { categoria:'Impresoras', tipo:'equipo' },
    { categoria:'Monitores', tipo:'equipo' }, { categoria:'Telefonos', tipo:'equipo' },
    { categoria:'Proyectores', tipo:'equipo' }, { categoria:'Perifericos', tipo:'equipo' },
    { categoria:'Escritorios', tipo:'mobiliario' }, { categoria:'Sillas', tipo:'mobiliario' },
    { categoria:'Archiveros', tipo:'mobiliario' }, { categoria:'Papeleria', tipo:'insumo' },
    { categoria:'Consumibles', tipo:'insumo' },
  ];
  const wsCats = XLSX.utils.json_to_sheet(catRows);
  XLSX.utils.book_append_sheet(wb, wsCats, 'Categorias_Validas');

  const buf = XLSX.write(wb, { type:'buffer', bookType:'xlsx' });
  res.setHeader('Content-Disposition','attachment; filename=plantilla_activos.xlsx');
  res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
};

const getMovementsTemplate = (req, res) => {
  const db = req.db;
  const wb = XLSX.utils.book_new();

  // Hoja 1: Plantilla movimientos
  const movRows = [
    { codigo:'EQ-001', tipo:'entrada', cantidad:1, area_origen:'', area_destino:'Almacen Central', fecha:'2024-01-15', notas:'Entrada inicial', referencia:'DOC-001' },
    { codigo:'EQ-001', tipo:'asignacion', cantidad:1, area_origen:'Almacen Central', area_destino:'Direccion General', fecha:'2024-02-01', notas:'Asignacion a dirección', referencia:'' },
    { codigo:'EQ-001', tipo:'transferencia', cantidad:1, area_origen:'Direccion General', area_destino:'Recursos Humanos', fecha:'2024-03-10', notas:'Traslado por reasignación', referencia:'' },
  ];
  const wsMov = XLSX.utils.json_to_sheet(movRows);
  wsMov['!cols'] = Array(8).fill({ wch: 20 });
  XLSX.utils.book_append_sheet(wb, wsMov, 'Movimientos');

  // Hoja 2: Tipos válidos
  const tiposRows = [
    { tipo:'entrada', descripcion:'Ingreso al almacén' },
    { tipo:'asignacion', descripcion:'Asignación a un área' },
    { tipo:'transferencia', descripcion:'Traslado entre áreas' },
    { tipo:'devolucion', descripcion:'Devolución al almacén' },
    { tipo:'baja', descripcion:'Baja del activo' },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tiposRows), 'Tipos_Validos');

  // Hoja 3: Áreas existentes
  const areas = db.prepare('SELECT name, description, location FROM areas WHERE active=1').all();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(areas), 'Areas');

  const buf = XLSX.write(wb, { type:'buffer', bookType:'xlsx' });
  res.setHeader('Content-Disposition','attachment; filename=plantilla_movimientos.xlsx');
  res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
};

const getAreaInventory = (req, res) => {
  const db = req.db;
  const { area_id } = req.params;
  const { format } = req.query;

  const area = db.prepare('SELECT * FROM areas WHERE id=? AND active=1').get(area_id);
  if (!area) return res.status(404).json({ error: 'Área no encontrada' });

  // Activos en el área
  const assets = db.prepare(`
    SELECT
      a.code, a.name, c.name as categoria, c.type as tipo,
      a.brand as marca, a.model as modelo, a.serial_number as serie,
      a.condition as condicion, i.quantity as cantidad,
      i.location as ubicacion, i.status as estado,
      u.name as responsable, a.purchase_value as valor
    FROM inventory i
    JOIN assets a ON i.asset_id = a.id
    JOIN categories c ON a.category_id = c.id
    LEFT JOIN users u ON i.responsible_id = u.id
    WHERE i.area_id = ? AND a.active = 1 AND i.quantity > 0
    ORDER BY c.type, a.name
  `).all(area_id);

  // Préstamos activos de esa área
  const loans = db.prepare(`
    SELECT
      l.id, a.code as asset_code, a.name as asset_name,
      l.quantity, l.start_date, l.end_date, l.status,
      ta.name as to_area, l.purpose,
      u.name as requested_by
    FROM loans l
    JOIN assets a ON l.asset_id = a.id
    JOIN areas ta ON l.to_area_id = ta.id
    JOIN users u ON l.requested_by = u.id
    WHERE l.from_area_id = ? AND l.status IN ('activo','aprobado')
    ORDER BY l.end_date
  `).all(area_id);

  // Resumen
  const summary = {
    total_activos: assets.length,
    total_unidades: assets.reduce((s, a) => s + a.cantidad, 0),
    por_condicion: assets.reduce((acc, a) => { acc[a.condicion] = (acc[a.condicion]||0)+1; return acc; }, {}),
    valor_total: assets.reduce((s, a) => s + (a.valor||0), 0),
    prestamos_activos: loans.length,
  };

  // Settings para encabezado del PDF
  const settingsRows = db.prepare('SELECT key, value FROM settings').all();
  const settings = {};
  settingsRows.forEach(r => { settings[r.key] = r.value; });

  if (format === 'excel') {
    const wb = XLSX.utils.book_new();

    // Hoja 1: Inventario
    const wsData = assets.map(a => ({
      'Código': a.code, 'Activo': a.name, 'Categoría': a.categoria,
      'Tipo': a.tipo, 'Marca': a.marca||'', 'Modelo': a.modelo||'',
      'N° Serie': a.serie||'', 'Condición': a.condicion,
      'Cantidad': a.cantidad, 'Ubicación': a.ubicacion||'',
      'Estado': a.estado, 'Responsable': a.responsable||'',
      'Valor': a.valor||0,
    }));
    const ws1 = XLSX.utils.json_to_sheet(wsData);
    ws1['!cols'] = Array(13).fill({ wch: 18 });
    XLSX.utils.book_append_sheet(wb, ws1, 'Inventario');

    // Hoja 2: Préstamos activos
    if (loans.length > 0) {
      const wsLoans = loans.map(l => ({
        '#': l.id, 'Código': l.asset_code, 'Activo': l.asset_name,
        'Cantidad': l.quantity, 'Área Destino': l.to_area,
        'Inicio': l.start_date, 'Vence': l.end_date,
        'Estado': l.status, 'Propósito': l.purpose||'',
        'Solicitante': l.requested_by,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(wsLoans), 'Préstamos Activos');
    }

    const areaName = area.name.replace(/[^a-zA-Z0-9]/g, '_');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Disposition', `attachment; filename=inventario_${areaName}.xlsx`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    return res.send(buf);
  }

  res.json({ area, assets, loans, summary, settings });
};

module.exports = { getDashboard, getInventoryReport, getMovementsReport, getEquipmentProfile, importAssets, importMovements, getTemplate, getMovementsTemplate, getAreaInventory };
