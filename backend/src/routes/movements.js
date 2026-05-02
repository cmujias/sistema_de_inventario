const express = require('express');
const router = express.Router();
const c = require('../controllers/movementsController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.get('/', c.getAll);
router.get('/inventory/:area_id', c.getInventoryByArea);
router.post('/entrada', authorize('admin', 'almacen'), c.entrada);
router.post('/asignacion', authorize('admin', 'almacen'), c.asignacion);
router.post('/transferencia', authorize('admin', 'almacen'), c.transferencia);
router.post('/devolucion', authorize('admin', 'almacen'), c.devolucion);

module.exports = router;
