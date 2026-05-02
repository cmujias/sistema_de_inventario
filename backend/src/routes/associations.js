const express = require('express');
const router = express.Router({ mergeParams: true });
const c = require('../controllers/associationsController');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.get('/', c.getByAsset);
router.get('/search-available', c.searchAvailable);
router.post('/', authorize('admin','almacen'), c.addAssociation);
router.delete('/:assoc_id', authorize('admin','almacen'), c.removeAssociation);

module.exports = router;
