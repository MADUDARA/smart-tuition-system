const express = require('express');
const router = express.Router();
const stripePaymentController = require('../controllers/stripePaymentController');
const { authenticateToken } = require('../middleware/auth');

// Create payment intent
router.post('/create-payment-intent', authenticateToken, stripePaymentController.createPaymentIntent);

// Get payment history for a student
router.get('/payment-history', authenticateToken, stripePaymentController.getPaymentHistory);

// Stripe webhook endpoint (no auth needed)
router.post('/webhook', express.raw({type: 'application/json'}), stripePaymentController.handleWebhook);

// Confirm payment
router.post('/confirm-payment', authenticateToken, stripePaymentController.confirmPayment);

// Get payment details
router.get('/payment-details/:paymentIntentId', authenticateToken, stripePaymentController.getPaymentDetails);

// Send receipt to Sub-Admin for approval
router.post('/send-receipt-to-subadmin', authenticateToken, stripePaymentController.sendReceiptToSubAdmin);

// Sub-Admin approval/rejection routes
router.get('/pending-approvals', authenticateToken, stripePaymentController.getPendingApprovals);
router.post('/approve-payment/:paymentId', authenticateToken, stripePaymentController.approvePayment);
router.post('/reject-payment/:paymentId', authenticateToken, stripePaymentController.rejectPayment);

module.exports = router; 