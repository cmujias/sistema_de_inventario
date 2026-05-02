const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const c = require('../controllers/assetsController');
const { authenticate, authorize } = require('../middleware/auth');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, process.env.UPLOAD_PATH || './uploads'),
  filename: (req, file, cb) => cb(null, `asset-${Date.now()}${path.extname(file.originalname)}`)
});
const upload = multer({ storage, limits:{ fileSize:5*1024*1024 }, fileFilter:(req,file,cb) => {
  if(file.mimetype.startsWith('image/')) cb(null,true); else cb(new Error('Solo imágenes'));
}});

router.use(authenticate);
router.get('/categories', c.getCategories);
router.get('/suppliers', c.getSuppliers);
router.get('/search', c.search);
router.get('/preview-code/:type', c.previewCode);
router.get('/', c.getAll);
router.get('/:id', c.getOne);
router.post('/', authorize('admin','almacen'), upload.single('image'), c.create);
router.put('/:id', authorize('admin','almacen'), upload.single('image'), c.update);
router.delete('/:id', authorize('admin'), c.remove);

module.exports = router;
