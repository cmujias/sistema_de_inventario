const express = require('express');
const router = express.Router();
const c = require('../controllers/maintenanceController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.get('/', c.getAll);
router.get('/:id', c.getOne);
router.post('/', authorize('admin', 'almacen'), c.create);
router.put('/:id', authorize('admin', 'almacen'), c.update);
router.delete('/:id', authorize('admin'), c.remove);

module.exports = router;
