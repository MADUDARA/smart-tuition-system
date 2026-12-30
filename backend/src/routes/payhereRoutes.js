const express = require('express');
const router = express.Router();
const { payhereController } = require('../controllers/payhereController');
const { authenticateToken } = require('../middleware/auth');

// PayHere configuration status (configured, sandbox vs live)
router.get('/config', authenticateToken, payhereController.getConfig);

// Create PayHere order + server-generated MD5 hash
router.post('/initiate', authenticateToken, payhereController.initiatePayment);

// Server-to-server PayHere notify_url webhook (application/x-www-form-urlencoded, no JWT)
router.post('/notify', express.urlencoded({ extended: true }), payhereController.handleNotify);

// Sandbox-only confirmation callback when running on localhost without public notify_url
router.post('/confirm-sandbox', authenticateToken, payhereController.confirmSandboxPayment);

// Mark dismissed / failed PayHere checkout
router.post('/cancel', authenticateToken, payhereController.cancelOrFailPayment);

module.exports = router;
