
const getAll = (req, res) => {
  const db = req.db;
  const categories = db.prepare('SELECT * FROM categories ORDER BY name ASC').all();
  res.json(categories);
};

const create = (req, res) => {
  const db = req.db;
  const { name, type, description, active } = req.body;
  if (!name || !type) return res.status(400).json({ error: 'Nombre y tipo requeridos' });
  
  try {
    const result = db.prepare('INSERT INTO categories (name, type, description, active) VALUES (?, ?, ?, ?)').run(
      name, type, description || '', active !== undefined ? active : 1
    );
    res.status(201).json({ id: result.lastInsertRowid, message: 'Categoría creada' });
  } catch (err) {
    res.status(500).json({ error: 'Error al crear la categoría' });
  }
};

const update = (req, res) => {
  const db = req.db;
  const { name, type, description, active } = req.body;
  const { id } = req.params;
  
  try {
    db.prepare('UPDATE categories SET name=?, type=?, description=?, active=? WHERE id=?').run(
      name, type, description || '', active !== undefined ? active : 1, id
    );
    res.json({ message: 'Categoría actualizada' });
  } catch (err) {
    res.status(500).json({ error: 'Error al actualizar la categoría' });
  }
};

const remove = (req, res) => {
  const db = req.db;
  const { id } = req.params;
  
  try {
    // Check if category is in use
    const inUse = db.prepare('SELECT count(*) as count FROM assets WHERE category_id=?').get(id);
    if (inUse.count > 0) {
      return res.status(400).json({ error: 'No se puede eliminar la categoría porque está en uso por activos' });
    }
    db.prepare('DELETE FROM categories WHERE id=?').run(id);
    res.json({ message: 'Categoría eliminada' });
  } catch (err) {
    res.status(500).json({ error: 'Error al eliminar la categoría' });
  }
};

module.exports = { getAll, create, update, remove };
