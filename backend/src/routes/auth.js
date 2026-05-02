const express = require('express');
const router = express.Router();
const auth = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');

router.post('/login', auth.login);
router.get('/profile', authenticate, auth.getProfile);
router.put('/change-password', authenticate, auth.changePassword);

module.exports = router;
