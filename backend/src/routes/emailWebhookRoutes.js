const express = require('express');
const router = express.Router();
const emailWebhookController = require('../controllers/emailWebhookController');

// Gmail webhook endpoint for receiving emails
router.post('/gmail-webhook', emailWebhookController.handleGmailWebhook);

// Manual email import endpoint (for testing)
router.post('/import-email', emailWebhookController.importEmailManually);

// Get all imported emails
router.get('/imported-emails', emailWebhookController.getImportedEmails);

// Mark imported email as read
router.put('/imported-emails/:id/read', emailWebhookController.markImportedEmailAsRead);

// Delete imported email
router.delete('/imported-emails/:id', emailWebhookController.deleteImportedEmail);

module.exports = router; 