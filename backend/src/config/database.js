const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const DATA_DIR = path.dirname(process.env.DB_PATH || './database.sqlite');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const MASTER_DB_PATH = path.join(DATA_DIR, 'master.sqlite');
let masterDb;
const tenantDbs = {};

const getMasterDb = () => {
  if (!masterDb) {
    masterDb = new Database(MASTER_DB_PATH);
    masterDb.pragma('journal_mode = WAL');
    masterDb.exec(`
      CREATE TABLE IF NOT EXISTS institutions (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        db_filename TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Check if there are any institutions. If not, register the default one.
    const count = masterDb.prepare('SELECT COUNT(*) as count FROM institutions').get().count;
    if (count === 0) {
      masterDb.prepare('INSERT INTO institutions (id, name, db_filename) VALUES (?, ?, ?)').run(
        'default', 'Institución Principal', 'database.sqlite'
      );
    }
  }
  return masterDb;
};

const getTenantDb = (tenantId) => {
  if (!tenantId) tenantId = 'default';
  
  if (tenantDbs[tenantId]) {
    return tenantDbs[tenantId];
  }

  const mDb = getMasterDb();
  const institution = mDb.prepare('SELECT db_filename FROM institutions WHERE id = ?').get(tenantId);
  
  if (!institution) {
    throw new Error(`Institución ${tenantId} no encontrada`);
  }

  const dbPath = path.join(DATA_DIR, institution.db_filename);
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  // Run migrations for this tenant
  const { runMigrations } = require('./migrate');
  runMigrations(db);

  tenantDbs[tenantId] = db;
  return db;
};

// Also export a generic getDb that just defaults to getTenantDb for backwards compatibility during refactor
const getDb = (tenantId = 'default') => getTenantDb(tenantId);

const closeTenantDb = (tenantId) => {
  if (tenantDbs[tenantId]) {
    try { tenantDbs[tenantId].close(); } catch(e) {}
    delete tenantDbs[tenantId];
  }
};

module.exports = { getMasterDb, getTenantDb, getDb, closeTenantDb };
