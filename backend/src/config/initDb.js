const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const DB_PATH = process.env.DB_PATH || './database.sqlite';
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const initializeDatabase = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS areas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, description TEXT, location TEXT, active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin','almacen','area')),
      area_id INTEGER REFERENCES areas(id), phone TEXT, active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, type TEXT NOT NULL CHECK(type IN ('equipo','mobiliario','insumo')),
      description TEXT, active INTEGER DEFAULT 1, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, contact TEXT, phone TEXT, email TEXT, address TEXT,
      active INTEGER DEFAULT 1, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, description TEXT,
      category_id INTEGER NOT NULL REFERENCES categories(id),
      brand TEXT, model TEXT, serial_number TEXT, color TEXT,
      condition TEXT DEFAULT 'bueno' CHECK(condition IN ('nuevo','bueno','regular','malo','baja')),
      purchase_date DATE, purchase_value REAL, warranty_date DATE,
      supplier_id INTEGER REFERENCES suppliers(id), image_url TEXT, notes TEXT,
      active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_id INTEGER NOT NULL REFERENCES assets(id),
      area_id INTEGER REFERENCES areas(id),
      quantity INTEGER NOT NULL DEFAULT 0, min_quantity INTEGER DEFAULT 0,
      location TEXT, responsible_id INTEGER REFERENCES users(id),
      status TEXT DEFAULT 'disponible' CHECK(status IN ('disponible','asignado','mantenimiento','baja')),
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK(type IN ('entrada','asignacion','transferencia','devolucion','baja','ajuste','prestamo','retorno_prestamo')),
      asset_id INTEGER NOT NULL REFERENCES assets(id),
      from_area_id INTEGER REFERENCES areas(id), to_area_id INTEGER REFERENCES areas(id),
      quantity INTEGER NOT NULL DEFAULT 1,
      user_id INTEGER NOT NULL REFERENCES users(id), responsible_id INTEGER REFERENCES users(id),
      date DATETIME DEFAULT CURRENT_TIMESTAMP, notes TEXT, document_ref TEXT,
      status TEXT DEFAULT 'completado' CHECK(status IN ('pendiente','completado','cancelado')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS maintenance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_id INTEGER NOT NULL REFERENCES assets(id),
      type TEXT NOT NULL CHECK(type IN ('preventivo','correctivo')),
      status TEXT DEFAULT 'programado' CHECK(status IN ('programado','en_proceso','completado','cancelado')),
      scheduled_date DATE, completed_date DATE,
      description TEXT NOT NULL, technician TEXT, cost REAL, result TEXT, next_date DATE,
      area_id INTEGER REFERENCES areas(id), user_id INTEGER NOT NULL REFERENCES users(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS maintenance_fields (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      maintenance_id INTEGER NOT NULL REFERENCES maintenance(id) ON DELETE CASCADE,
      field_key TEXT NOT NULL, field_value TEXT, display_order INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK(type IN ('stock_bajo','mantenimiento','garantia','dano','prestamo')),
      asset_id INTEGER REFERENCES assets(id), area_id INTEGER REFERENCES areas(id),
      message TEXT NOT NULL, severity TEXT DEFAULT 'media' CHECK(severity IN ('baja','media','alta')),
      read_status INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS asset_specs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_id INTEGER NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
      spec_key TEXT NOT NULL, spec_value TEXT, display_order INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS asset_associations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parent_asset_id INTEGER NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
      child_asset_id INTEGER NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
      relation_type TEXT DEFAULT 'Periférico', notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(parent_asset_id, child_asset_id),
      CHECK(parent_asset_id != child_asset_id)
    );
    CREATE TABLE IF NOT EXISTS loans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_id INTEGER NOT NULL REFERENCES assets(id),
      from_area_id INTEGER NOT NULL REFERENCES areas(id),
      to_area_id INTEGER NOT NULL REFERENCES areas(id),
      quantity INTEGER NOT NULL DEFAULT 1,
      requested_by INTEGER NOT NULL REFERENCES users(id),
      approved_by INTEGER REFERENCES users(id),
      start_date DATE NOT NULL, end_date DATE NOT NULL, actual_return_date DATE,
      status TEXT DEFAULT 'pendiente' CHECK(status IN ('pendiente','aprobado','activo','devuelto','rechazado','vencido')),
      purpose TEXT, notes TEXT, rejection_reason TEXT, return_notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY, value TEXT, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
  console.log('Tablas creadas/verificadas correctamente');
};

const seedDatabase = () => {
  const areaCount = db.prepare('SELECT COUNT(*) as cnt FROM areas').get();
  if (areaCount.cnt > 0) { console.log('Base de datos ya tiene datos, omitiendo seed'); return; }

  const insertArea = db.prepare('INSERT INTO areas (name, description, location) VALUES (?, ?, ?)');
  [
    ['Almacen Central', 'Almacen principal', 'Edificio A - Planta Baja'],
    ['Direccion General', 'Oficina de direccion', 'Edificio A - Piso 2'],
    ['Recursos Humanos', 'Departamento RRHH', 'Edificio A - Piso 1'],
    ['Sistemas TI', 'Departamento de tecnologia', 'Edificio B - Piso 1'],
    ['Contabilidad', 'Departamento contable', 'Edificio A - Piso 1'],
    ['Sala de Reuniones', 'Sala principal', 'Edificio A - Planta Baja'],
  ].forEach(a => insertArea.run(...a));

  const insertCat = db.prepare('INSERT INTO categories (name, type, description) VALUES (?, ?, ?)');
  [
    ['Computadoras','equipo','Equipos de computo desktop y laptop'],
    ['Impresoras','equipo','Impresoras y multifuncionales'],
    ['Monitores','equipo','Pantallas y monitores'],
    ['Telefonos','equipo','Telefonos fijos e IP'],
    ['Escritorios','mobiliario','Escritorios y mesas de trabajo'],
    ['Sillas','mobiliario','Sillas de oficina'],
    ['Archiveros','mobiliario','Archiveros y gabinetes'],
    ['Papeleria','insumo','Materiales de oficina y papeleria'],
    ['Consumibles','insumo','Tintas, toner y consumibles'],
    ['Proyectores','equipo','Proyectores y canones'],
    ['Perifericos','equipo','Mouse, teclado, bocinas y perifericos'],
  ].forEach(c => insertCat.run(...c));

  db.prepare('INSERT INTO suppliers (name, contact, phone, email) VALUES (?, ?, ?, ?)').run('Proveedor Generico','Contacto General','000-0000','proveedor@ejemplo.com');

  const hashed = bcrypt.hashSync('Admin123!', 10);
  const passAlmacen = bcrypt.hashSync('Almacen123!', 10);
  const passArea = bcrypt.hashSync('Area123!', 10);
  const insertUser = db.prepare('INSERT INTO users (name, email, password, role, area_id) VALUES (?, ?, ?, ?, ?)');
  insertUser.run('Administrador Sistema','admin@inventario.com', hashed,'admin',null);
  insertUser.run('Jefe de Almacen','almacen@inventario.com',passAlmacen,'almacen',1);
  insertUser.run('Usuario Direccion','direccion@inventario.com',passArea,'area',2);
  insertUser.run('Usuario TI','ti@inventario.com',passArea,'area',4);

  const insertAsset = db.prepare('INSERT INTO assets (code, name, description, category_id, brand, model, serial_number, condition, purchase_date, purchase_value) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  [
    ['EQ-001','PC de Mesa Direccion','Computadora escritorio para direccion',1,'HP','ProDesk 400 G7','HP-2024-001','bueno','2024-01-15',22000],
    ['EQ-002','Laptop TI Dell','Laptop para sistemas',1,'Dell','Latitude 5520','DL-2024-002','bueno','2024-01-15',18500],
    ['EQ-003','Impresora HP LaserJet','Impresora laser',2,'HP','LaserJet Pro M404dn','HP-2023-010','bueno','2023-06-10',8500],
    ['EQ-004','Monitor LG 24"','Monitor estacion de trabajo',3,'LG','24BK550','LG-2024-003','nuevo','2024-02-01',4200],
    ['EQ-005','Monitor Samsung 22"','Monitor secundario',3,'Samsung','S22F350','SS-2023-005','bueno','2023-03-10',3100],
    ['EQ-006','Mouse Logitech M310','Mouse inalambrico',11,'Logitech','M310',null,'bueno','2024-01-15',350],
    ['EQ-007','Teclado HP USB','Teclado estandar',11,'HP','K1500',null,'bueno','2024-01-15',280],
    ['MO-001','Escritorio Ejecutivo','Escritorio de madera',5,'Ofimobel','Ejecutivo-180',null,'bueno','2022-03-15',6500],
    ['MO-002','Silla Ergonomica','Silla de oficina ergonomica',6,'Herman Miller','Aeron',null,'bueno','2022-03-15',12000],
    ['IN-001','Resma de Papel A4','Papel bond A4 500 hojas',8,'Navigator','A4 80gr',null,'nuevo','2024-03-01',95],
    ['EQ-008','Proyector Epson','Proyector sala de reuniones',10,'Epson','EX3280','EP-2023-008','bueno','2023-09-01',9500],
    ['IN-002','Toner HP CF217A','Cartucho de toner',9,'HP','CF217A',null,'nuevo','2024-03-05',650],
  ].forEach(a => insertAsset.run(...a));

  const insertInv = db.prepare('INSERT INTO inventory (asset_id, area_id, quantity, min_quantity, location, status) VALUES (?, ?, ?, ?, ?, ?)');
  // En almacen
  insertInv.run(3,1,1,0,'Almacen - Estante A','disponible');
  insertInv.run(10,1,50,10,'Almacen - Estante B','disponible');
  insertInv.run(12,1,10,3,'Almacen - Estante B','disponible');
  // Asignados a areas
  insertInv.run(1,2,1,0,'Direccion - Escritorio','asignado');
  insertInv.run(4,2,1,0,'Direccion - Escritorio','asignado');
  insertInv.run(6,2,1,0,'Direccion - Escritorio','asignado');
  insertInv.run(7,2,1,0,'Direccion - Escritorio','asignado');
  insertInv.run(2,4,1,0,'TI - Estacion de trabajo','asignado');
  insertInv.run(5,4,1,0,'TI - Estacion de trabajo','asignado');
  insertInv.run(8,2,1,0,'Direccion - Oficina','asignado');
  insertInv.run(9,2,1,0,'Direccion - Oficina','asignado');
  insertInv.run(11,6,1,0,'Sala Reuniones','asignado');

  const insertMov = db.prepare("INSERT INTO movements (type, asset_id, to_area_id, quantity, user_id, notes, document_ref) VALUES ('entrada', ?, 1, ?, 2, 'Entrada inicial', 'DOC-INICIAL-001')");
  [[1,1],[2,1],[3,1],[4,1],[5,1],[6,1],[7,1],[8,1],[9,1],[10,50],[11,1],[12,10]].forEach(([aid,qty]) => insertMov.run(aid,qty));

  const movAsign = db.prepare("INSERT INTO movements (type, asset_id, from_area_id, to_area_id, quantity, user_id, notes) VALUES ('asignacion', ?, 1, ?, 1, 2, 'Asignacion inicial')");
  [[1,2],[4,2],[6,2],[7,2],[2,4],[5,4],[8,2],[9,2],[11,6]].forEach(([aid,area]) => movAsign.run(aid,area));

  // Asociaciones: PC Direccion -> monitor, mouse, teclado
  const insertAssoc = db.prepare('INSERT OR IGNORE INTO asset_associations (parent_asset_id, child_asset_id, relation_type) VALUES (?, ?, ?)');
  insertAssoc.run(1,4,'Monitor'); insertAssoc.run(1,6,'Mouse'); insertAssoc.run(1,7,'Teclado');

  // Specs para PC Escritorio (id=1) y Laptop TI (id=2)
  const insertSpec = db.prepare('INSERT INTO asset_specs (asset_id, spec_key, spec_value, display_order) VALUES (?, ?, ?, ?)');
  [[1,'Procesador','Intel Core i7-11700 @ 2.5 GHz',1],[1,'RAM','16 GB DDR4 3200 MHz',2],[1,'Disco Duro','512 GB SSD NVMe',3],
   [1,'Tarjeta Grafica','Intel UHD Graphics 750',4],[1,'Sistema Operativo','Windows 11 Pro 64-bit',5],[1,'Tipo','PC de Mesa',6],
   [2,'Procesador','Intel Core i5-1135G7 @ 2.4 GHz',1],[2,'RAM','8 GB DDR4 3200 MHz',2],[2,'Disco Duro','256 GB SSD NVMe',3],
   [2,'Pantalla','15.6" FHD 1920x1080',4],[2,'Sistema Operativo','Windows 11 Pro 64-bit',5],[2,'Tipo','Portatil',6],[2,'Bateria','65Wh, hasta 10 horas',7],
  ].forEach(s => insertSpec.run(...s));

  // Mantenimientos de ejemplo
  db.prepare("INSERT INTO maintenance (asset_id, type, status, scheduled_date, completed_date, description, technician, cost, result, next_date, area_id, user_id) VALUES (1,'preventivo','completado','2024-06-01','2024-06-03','Limpieza general, actualizacion de drivers','Tecnico Lopez',500,'Equipo en optimas condiciones','2024-12-01',2,4)").run();
  db.prepare("INSERT INTO maintenance (asset_id, type, status, scheduled_date, description, technician, area_id, user_id) VALUES (1,'preventivo','completado','2024-03-10','Revision de temperatura y limpieza de ventiladores','Tecnico Lopez',2,4)").run();
  db.prepare("INSERT INTO maintenance (asset_id, type, status, scheduled_date, description, technician, area_id, user_id) VALUES (2,'correctivo','programado','2024-09-15','Reparacion de ventilador, limpieza termica','Tecnico Garcia',4,4)").run();

  // Configuracion inicial
  db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('institution_name', 'Institucion Ejemplo')").run();
  db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('institution_logo', '')").run();
  db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('it_responsible_name', 'Responsable TI')").run();
  db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('it_responsible_title', 'Jefe de Sistemas')").run();

  console.log('Datos iniciales v2.0 insertados correctamente');
  console.log('\nCREDENCIALES:');
  console.log('  Admin:   admin@inventario.com    / Admin123!');
  console.log('  Almacen: almacen@inventario.com  / Almacen123!');
  console.log('  Area:    direccion@inventario.com / Area123!\n');
};

initializeDatabase();
seedDatabase();
db.close();
console.log('Base de datos v2.0 inicializada correctamente');
// Patch applied at end - will not re-run due to seed guard
