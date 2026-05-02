// Migration: run on every app start to ensure new settings/columns exist

const runMigrations = (db) => {

// Add new tables if missing (idempotent)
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
      include_peripherals INTEGER DEFAULT 0,
      purpose TEXT, notes TEXT, rejection_reason TEXT, return_notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY, value TEXT, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS maintenance_fields (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      maintenance_id INTEGER NOT NULL REFERENCES maintenance(id) ON DELETE CASCADE,
      field_key TEXT NOT NULL, field_value TEXT, display_order INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS credentials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      platform TEXT NOT NULL,
      url TEXT,
      username TEXT NOT NULL,
      password TEXT NOT NULL,
      notes TEXT,
      created_by INTEGER REFERENCES users(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS credential_users (
      credential_id INTEGER NOT NULL REFERENCES credentials(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (credential_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Add new settings keys if missing
  const defaults = [
    ['prefix_equipo', 'EQ'],
    ['prefix_mobiliario', 'MO'],
    ['prefix_insumo', 'IN'],
    ['prefix_padding', '3'],
    ['warranty_alert_days', '30'],
    ['institution_name', 'Institución'],
    ['institution_logo', ''],
    ['it_responsible_name', ''],
    ['it_responsible_title', ''],
  ];
  const upsert = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  defaults.forEach(([k, v]) => upsert.run(k, v));

  // Add include_peripherals column to loans if it doesn't exist yet
  try {
    db.prepare('ALTER TABLE loans ADD COLUMN include_peripherals INTEGER DEFAULT 0').run();
  } catch (e) { /* column already exists */ }

  // Add deadline_notified column to loans (tracks if the 10-min alert was sent)
  try {
    db.prepare('ALTER TABLE loans ADD COLUMN deadline_notified INTEGER DEFAULT 0').run();
  } catch (e) { /* column already exists */ }

  console.log('✅ Migraciones aplicadas');
};

module.exports = { runMigrations };
