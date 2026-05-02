const fs = require('fs');
const path = require('path');
const { getMasterDb, getTenantDb, closeTenantDb } = require('../config/database');

const getAll = (req, res) => {
  const mDb = getMasterDb();
  const institutions = mDb.prepare('SELECT id, name, created_at FROM institutions ORDER BY created_at ASC').all();
  res.json(institutions);
};

const create = (req, res) => {
  const { name, copyAreas, copyUsers, copyCategories } = req.body;
  if (!name) return res.status(400).json({ error: 'El nombre de la institución es requerido' });

  const mDb = getMasterDb();
  
  // Create safe ID and filename
  const id = name.toLowerCase().replace(/[^a-z0-9]/g, '_') + '_' + Date.now().toString().slice(-4);
  const dbFilename = `database_${id}.sqlite`;

  try {
    mDb.prepare('INSERT INTO institutions (id, name, db_filename) VALUES (?, ?, ?)').run(id, name, dbFilename);
    
    // Initialize the new database (this creates the file and runs migrations)
    const targetDb = getTenantDb(id);
    const sourceDb = req.db; // The DB that made the request

    if (copyAreas) {
      const areas = sourceDb.prepare('SELECT * FROM areas').all();
      const insert = targetDb.prepare(`
        INSERT INTO areas (id, name, description, location, active, created_at, updated_at) 
        VALUES (@id, @name, @description, @location, @active, @created_at, @updated_at)
      `);
      targetDb.transaction((areas) => { for(const a of areas) insert.run(a); })(areas);
    }

    if (copyUsers) {
      const users = sourceDb.prepare('SELECT * FROM users').all();
      const insert = targetDb.prepare(`
        INSERT INTO users (id, name, email, password, role, area_id, phone, active, created_at, updated_at) 
        VALUES (@id, @name, @email, @password, @role, @area_id, @phone, @active, @created_at, @updated_at)
      `);
      targetDb.transaction((users) => {
        for(const u of users) {
          if (!copyAreas) u.area_id = null; // Prevent foreign key constraint fail if areas are not copied
          insert.run(u);
        }
      })(users);
    }

    if (copyCategories) {
      const categories = sourceDb.prepare('SELECT * FROM categories').all();
      const insert = targetDb.prepare(`
        INSERT INTO categories (id, name, type, description, active, created_at) 
        VALUES (@id, @name, @type, @description, @active, @created_at)
      `);
      targetDb.transaction((categories) => { for(const c of categories) insert.run(c); })(categories);
    }

    res.status(201).json({ id, name, message: 'Institución creada exitosamente' });
  } catch (error) {
    console.error('Error creating institution:', error);
    res.status(500).json({ error: 'Error al crear la institución: ' + error.message });
  }
};

const remove = (req, res) => {
  const mDb = getMasterDb();
  const id = req.params.id;
  if (id === 'default') return res.status(400).json({ error: 'No se puede eliminar la institución principal' });

  const inst = mDb.prepare('SELECT db_filename FROM institutions WHERE id = ?').get(id);
  if (!inst) return res.status(404).json({ error: 'Institución no encontrada' });

  mDb.prepare('DELETE FROM institutions WHERE id = ?').run(id);

  // Close DB connection to release lock on Windows
  closeTenantDb(id);

  // Optional: Delete the sqlite file to free space
  try {
    const dataDir = path.dirname(process.env.DB_PATH || './database.sqlite');
    const dbPath = path.join(dataDir, inst.db_filename);
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
    if (fs.existsSync(dbPath + '-wal')) fs.unlinkSync(dbPath + '-wal');
    if (fs.existsSync(dbPath + '-shm')) fs.unlinkSync(dbPath + '-shm');
  } catch(e) {
    console.error('Failed to delete DB files:', e);
  }

  res.json({ message: 'Institución eliminada' });
};

module.exports = { getAll, create, remove };
