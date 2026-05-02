const express = require('express');
const router = express.Router();
const multer = require('multer');
const c = require('../controllers/usersController');
const { authenticate, authorize } = require('../middleware/auth');
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5*1024*1024 } });

router.use(authenticate);
router.get('/', authorize('admin', 'almacen'), c.getAll);
router.get('/:id', c.getOne);
router.post('/', authorize('admin'), c.create);
router.put('/:id', authorize('admin'), c.update);
router.put('/:id/reset-password', authorize('admin'), c.resetPassword);
router.delete('/:id', authorize('admin'), c.remove);
router.get('/import/template', authorize('admin'), c.getUsersTemplate);
router.post('/import', authorize('admin'), upload.single('file'), c.importUsers);

module.exports = router;

