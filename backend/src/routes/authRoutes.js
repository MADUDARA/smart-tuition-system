const express = require('express');
const router = express.Router();
const { login, logout } = require('../controllers/authController');
const { authenticateToken } = require('../middleware/auth');

// Login route
router.post('/login', login);

// Logout route (requires authentication)
router.post('/logout', authenticateToken, logout);

module.exports = router; 