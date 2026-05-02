const express = require('express');
const router = express.Router();
const c = require('../controllers/credentialsController');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);
router.get('/', c.getAll);
router.post('/', c.create);
router.put('/:id', c.update);
router.delete('/:id', c.remove);
router.get('/:id/password', c.getPassword);

module.exports = router;
