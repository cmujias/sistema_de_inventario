const express = require('express');
const router = express.Router();
const c = require('../controllers/notificationsController');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);
router.get('/', c.getMyNotifications);
router.put('/:id/read', c.markAsRead);
router.put('/read-all', c.markAllAsRead);

module.exports = router;
