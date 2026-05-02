const { getDb } = require('../config/database');

const tenantMiddleware = (req, res, next) => {
  const tenantId = req.headers['x-institution-id'] || 'default';
  try {
    req.db = getDb(tenantId);
    req.tenantId = tenantId;
    next();
  } catch (error) {
    console.error('Tenant DB error:', error);
    res.status(400).json({ error: 'Institución no válida o no encontrada' });
  }
};

module.exports = tenantMiddleware;
