const crypto = require('crypto');
require('dotenv').config();

const SECRET_KEY = process.env.CREDENTIALS_SECRET || 'a_very_secret_key_32_bytes_long_!@#'; // Fallback secret
const algorithm = 'aes-256-cbc';

// Helper for encryption
const encrypt = (text) => {
  const iv = crypto.randomBytes(16);
  const key = crypto.scryptSync(SECRET_KEY, 'salt', 32);
  const cipher = crypto.createCipheriv(algorithm, key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return `${iv.toString('hex')}:${encrypted}`;
};

// Helper for decryption
const decrypt = (hash) => {
  try {
    const [ivHex, encryptedText] = hash.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const key = crypto.scryptSync(SECRET_KEY, 'salt', 32);
    const decipher = crypto.createDecipheriv(algorithm, key, iv);
    let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (err) {
    return null;
  }
};

const getAll = (req, res) => {
  const db = req.db;
  const userId = req.user.id;
  const isAdmin = req.user.role === 'admin';

  let credentials;
  if (isAdmin) {
    // Admin sees all credentials
    credentials = db.prepare(`
      SELECT c.id, c.platform, c.url, c.username, c.notes, c.created_by, u.name as created_by_name
      FROM credentials c
      LEFT JOIN users u ON c.created_by = u.id
      ORDER BY c.created_at DESC
    `).all();
  } else {
    // Normal user sees credentials they created or were shared with them
    credentials = db.prepare(`
      SELECT DISTINCT c.id, c.platform, c.url, c.username, c.notes, c.created_by, u.name as created_by_name
      FROM credentials c
      LEFT JOIN users u ON c.created_by = u.id
      LEFT JOIN credential_users cu ON c.id = cu.credential_id
      WHERE c.created_by = ? OR cu.user_id = ?
      ORDER BY c.created_at DESC
    `).all(userId, userId);
  }

  // Also fetch assigned users for each credential (if admin)
  if (isAdmin) {
    const usersStmt = db.prepare(`
      SELECT cu.user_id, u.name 
      FROM credential_users cu 
      JOIN users u ON cu.user_id = u.id 
      WHERE cu.credential_id = ?
    `);
    credentials.forEach(cred => {
      cred.assigned_users = usersStmt.all(cred.id);
    });
  }

  res.json(credentials);
};

const create = (req, res) => {
  const db = req.db;
  const { platform, url, username, password, notes, assigned_users } = req.body;
  if (!platform || !username || !password) return res.status(400).json({ error: 'Plataforma, usuario y contraseña requeridos' });

  const encryptedPassword = encrypt(password);

  try {
    const doTx = db.transaction(() => {
      const result = db.prepare('INSERT INTO credentials (platform, url, username, password, notes, created_by) VALUES (?, ?, ?, ?, ?, ?)').run(
        platform, url || '', username, encryptedPassword, notes || '', req.user.id
      );
      
      const credId = result.lastInsertRowid;
      
      // Auto-assign to self
      db.prepare('INSERT INTO credential_users (credential_id, user_id) VALUES (?, ?)').run(credId, req.user.id);

      // Assign to others if provided (only for admins, but we can just check if array exists)
      if (assigned_users && Array.isArray(assigned_users)) {
        const assignStmt = db.prepare('INSERT OR IGNORE INTO credential_users (credential_id, user_id) VALUES (?, ?)');
        const notifStmt = db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)');
        
        assigned_users.forEach(uid => {
          if (uid !== req.user.id) {
            assignStmt.run(credId, uid);
            notifStmt.run(uid, 'Nueva Credencial Compartida', `Se te ha asignado acceso a la plataforma: ${platform}`);
          }
        });
      }
      return credId;
    });
    
    const id = doTx();
    res.status(201).json({ id, message: 'Credencial creada exitosamente' });
  } catch (err) {
    res.status(500).json({ error: 'Error al crear la credencial' });
  }
};

const update = (req, res) => {
  const db = req.db;
  const { id } = req.params;
  const { platform, url, username, password, notes, assigned_users } = req.body;
  
  // Verify ownership or admin
  const cred = db.prepare('SELECT created_by FROM credentials WHERE id = ?').get(id);
  if (!cred) return res.status(404).json({ error: 'Credencial no encontrada' });
  if (cred.created_by !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'No autorizado' });
  }

  try {
    const doTx = db.transaction(() => {
      if (password) {
        const encryptedPassword = encrypt(password);
        db.prepare('UPDATE credentials SET platform=?, url=?, username=?, password=?, notes=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(
          platform, url, username, encryptedPassword, notes, id
        );
      } else {
        db.prepare('UPDATE credentials SET platform=?, url=?, username=?, notes=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(
          platform, url, username, notes, id
        );
      }

      // Handle assigned_users
      if (assigned_users && Array.isArray(assigned_users) && req.user.role === 'admin') {
        const currentUsers = db.prepare('SELECT user_id FROM credential_users WHERE credential_id=?').all(id).map(r => r.user_id);
        const newUsers = assigned_users.map(Number);
        
        const toAdd = newUsers.filter(x => !currentUsers.includes(x));
        const toRemove = currentUsers.filter(x => !newUsers.includes(x) && x !== req.user.id && x !== cred.created_by);

        const insertStmt = db.prepare('INSERT INTO credential_users (credential_id, user_id) VALUES (?, ?)');
        const deleteStmt = db.prepare('DELETE FROM credential_users WHERE credential_id=? AND user_id=?');
        const notifStmt = db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)');

        toAdd.forEach(uid => {
          insertStmt.run(id, uid);
          notifStmt.run(uid, 'Nueva Credencial Compartida', `Se te ha asignado acceso a la plataforma: ${platform}`);
        });

        toRemove.forEach(uid => {
          deleteStmt.run(id, uid);
          notifStmt.run(uid, 'Acceso Revocado', `Se te ha revocado el acceso a la plataforma: ${platform}`);
        });
        
        // Notify existing users about update
        const existingToNotify = currentUsers.filter(x => newUsers.includes(x) && x !== req.user.id);
        existingToNotify.forEach(uid => {
          notifStmt.run(uid, 'Credencial Actualizada', `Se han actualizado los datos de acceso para: ${platform}`);
        });
      }
    });

    doTx();
    res.json({ message: 'Credencial actualizada' });
  } catch (err) {
    res.status(500).json({ error: 'Error al actualizar' });
  }
};

const remove = (req, res) => {
  const db = req.db;
  const { id } = req.params;
  
  const cred = db.prepare('SELECT created_by FROM credentials WHERE id = ?').get(id);
  if (!cred) return res.status(404).json({ error: 'Credencial no encontrada' });
  if (cred.created_by !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'No autorizado' });
  }

  db.prepare('DELETE FROM credentials WHERE id=?').run(id);
  res.json({ message: 'Credencial eliminada' });
};

const getPassword = (req, res) => {
  const db = req.db;
  const { id } = req.params;
  
  // Verify access
  let hasAccess = false;
  if (req.user.role === 'admin') {
    hasAccess = true;
  } else {
    const access = db.prepare('SELECT count(*) as count FROM credential_users WHERE credential_id=? AND user_id=?').get(id, req.user.id);
    const creator = db.prepare('SELECT created_by FROM credentials WHERE id=?').get(id);
    if ((access && access.count > 0) || (creator && creator.created_by === req.user.id)) {
      hasAccess = true;
    }
  }

  if (!hasAccess) return res.status(403).json({ error: 'No autorizado' });

  const cred = db.prepare('SELECT password FROM credentials WHERE id=?').get(id);
  if (!cred) return res.status(404).json({ error: 'Credencial no encontrada' });

  const decrypted = decrypt(cred.password);
  if (!decrypted) return res.status(500).json({ error: 'Error al desencriptar la contraseña' });

  res.json({ password: decrypted });
};

module.exports = { getAll, create, update, remove, getPassword };
