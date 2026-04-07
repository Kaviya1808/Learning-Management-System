// routes/auth.js
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { optionalAuth } = require('../middleware/auth');

router.get('/login', optionalAuth, authController.getLogin);
router.get('/register', optionalAuth, authController.getRegister);
router.post('/login', authController.login);
router.post('/register', authController.register);
router.get('/logout', authController.logout);

// API routes
router.post('/api/login', authController.apiLogin);

module.exports = router;
