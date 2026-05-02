const bcrypt = require('bcryptjs');

const getAll = (req, res) => {
  const db = req.db;
  const users = db.prepare(`
    SELECT u.id, u.name, u.email, u.role, u.phone, u.active, u.area_id, a.name as area_name, u.created_at
    FROM users u LEFT JOIN areas a ON u.area_id = a.id ORDER BY u.name
  `).all();
  res.json(users);
};

const getOne = (req, res) => {
  const db = req.db;
  const user = db.prepare(`
    SELECT u.id, u.name, u.email, u.role, u.phone, u.active, u.area_id, a.name as area_name, u.created_at
    FROM users u LEFT JOIN areas a ON u.area_id = a.id WHERE u.id = ?
  `).get(req.params.id);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
  res.json(user);
};

const create = (req, res) => {
  const { name, email, password, role, area_id, phone } = req.body;
  if (!name || !email || !password || !role) return res.status(400).json({ error: 'Campos requeridos: name, email, password, role' });

  const db = req.db;
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return res.status(400).json({ error: 'El email ya está registrado' });

  const hashed = bcrypt.hashSync(password, 10);
  const result = db.prepare(
    'INSERT INTO users (name, email, password, role, area_id, phone) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(name, email, hashed, role, area_id || null, phone || null);

  res.status(201).json({ id: result.lastInsertRowid, message: 'Usuario creado correctamente' });
};

const update = (req, res) => {
  const { name, email, role, area_id, phone, active } = req.body;
  const db = req.db;
  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

  db.prepare(`UPDATE users SET name=?, email=?, role=?, area_id=?, phone=?, active=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
    .run(name, email, role, area_id || null, phone || null, active !== undefined ? active : 1, req.params.id);

  res.json({ message: 'Usuario actualizado correctamente' });
};

const resetPassword = (req, res) => {
  const { new_password } = req.body;
  if (!new_password || new_password.length < 6) return res.status(400).json({ error: 'Contraseña debe tener al menos 6 caracteres' });
  const db = req.db;
  const hashed = bcrypt.hashSync(new_password, 10);
  db.prepare('UPDATE users SET password=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(hashed, req.params.id);
  res.json({ message: 'Contraseña restablecida correctamente' });
};

const remove = (req, res) => {
  const db = req.db;
  db.prepare('UPDATE users SET active=0, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(req.params.id);
  res.json({ message: 'Usuario desactivado' });
};

const XLSX = require('xlsx');

const importUsers = (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Archivo Excel requerido' });
  const db = req.db;
  try {
    const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
    let imported = 0, errors = [];

    const validRoles = ['admin', 'almacen', 'area'];
    const roleMap = {
      'admin': 'admin', 'administrador': 'admin',
      'almacen': 'almacen', 'almacén': 'almacen', 'bodega': 'almacen',
      'area': 'area', 'área': 'area', 'usuario': 'area',
    };

    const insertUser = db.prepare(
      'INSERT INTO users (name, email, password, role, area_id, phone) VALUES (?, ?, ?, ?, ?, ?)'
    );

    const doRow = db.transaction((row, idx) => {
      const name = String(row.nombre || row.name || '').trim();
      if (!name) { errors.push(`Fila ${idx+2}: Columna 'nombre' requerida`); return; }

      const email = String(row.email || row.correo || '').trim().toLowerCase();
      if (!email) { errors.push(`Fila ${idx+2}: Columna 'email' requerida`); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { errors.push(`Fila ${idx+2}: Email "${email}" no es válido`); return; }

      const existing = db.prepare('SELECT id FROM users WHERE email=?').get(email);
      if (existing) { errors.push(`Fila ${idx+2}: Email "${email}" ya está registrado, omitido`); return; }

      const roleRaw = String(row.rol || row.role || 'area').trim().toLowerCase();
      const role = roleMap[roleRaw];
      if (!role) { errors.push(`Fila ${idx+2}: Rol "${roleRaw}" inválido. Válidos: admin, almacen, area`); return; }

      const password = String(row.contrasena || row.contraseña || row.password || 'Cambiar123!').trim();
      if (password.length < 6) { errors.push(`Fila ${idx+2}: Contraseña debe tener al menos 6 caracteres`); return; }

      // Resolver área (opcional)
      let areaId = null;
      const areaNombre = String(row.area || '').trim();
      if (areaNombre) {
        const area = db.prepare('SELECT id FROM areas WHERE LOWER(name)=LOWER(?) AND active=1').get(areaNombre);
        if (!area) { errors.push(`Fila ${idx+2}: Área "${areaNombre}" no encontrada`); return; }
        areaId = area.id;
      }

      const phone = String(row.telefono || row.phone || '').trim() || null;
      const hashed = bcrypt.hashSync(password, 10);

      insertUser.run(name, email, hashed, role, areaId, phone);
      imported++;
    });

    rows.forEach((row, idx) => {
      try { doRow(row, idx); }
      catch(e) { errors.push(`Fila ${idx+2}: ${e.message}`); }
    });

    res.json({ imported, errors, message: `Se importaron ${imported} de ${rows.length} usuarios` });
  } catch(e) { res.status(400).json({ error: 'Error al procesar Excel: ' + e.message }); }
};

const getUsersTemplate = (req, res) => {
  const db = req.db;
  const wb = XLSX.utils.book_new();

  // Hoja 1: Plantilla usuarios
  const userRows = [
    { nombre: 'Juan Pérez', email: 'juan.perez@empresa.com', rol: 'area', contrasena: 'MiClave123!', area: 'Direccion General', telefono: '3001234567' },
    { nombre: 'María López', email: 'maria.lopez@empresa.com', rol: 'almacen', contrasena: 'MiClave123!', area: 'Almacen Central', telefono: '3009876543' },
    { nombre: 'Carlos Admin', email: 'carlos@empresa.com', rol: 'admin', contrasena: 'Admin123!', area: '', telefono: '' },
  ];
  const wsUsers = XLSX.utils.json_to_sheet(userRows);
  wsUsers['!cols'] = Array(6).fill({ wch: 22 });
  XLSX.utils.book_append_sheet(wb, wsUsers, 'Usuarios');

  // Hoja 2: Roles válidos
  const rolesRows = [
    { rol: 'admin', descripcion: 'Acceso total al sistema' },
    { rol: 'almacen', descripcion: 'Gestión de inventario y movimientos' },
    { rol: 'area', descripcion: 'Consulta y solicitudes de su área' },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rolesRows), 'Roles_Validos');

  // Hoja 3: Áreas existentes
  const areas = db.prepare('SELECT name, description, location FROM areas WHERE active=1').all();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(areas), 'Areas');

  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Disposition', 'attachment; filename=plantilla_usuarios.xlsx');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
};

module.exports = { getAll, getOne, create, update, resetPassword, remove, importUsers, getUsersTemplate };

