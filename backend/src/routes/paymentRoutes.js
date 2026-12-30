const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeStudent, authorizeTeacherAdmin } = require('../middleware/auth');
const {
    processPayment,
    getDemoCards,
    createPaymentIntent,
    confirmPaymentIntent,
    getPaymentHistory,
    validateCard,
    getPaymentStats,
    getStudentPaymentRequests
} = require('../controllers/paymentController');

// Demo payment routes
router.post('/process', authenticateToken, authorizeStudent, processPayment);
router.get('/demo-cards', getDemoCards);
router.post('/validate-card', validateCard);

// Payment intent routes (similar to Stripe)
router.post('/create-intent', authenticateToken, authorizeStudent, createPaymentIntent);
router.post('/confirm-intent', authenticateToken, authorizeStudent, confirmPaymentIntent);

// Payment history and stats
router.get('/history', authenticateToken, authorizeStudent, getPaymentHistory);
router.get('/stats', authenticateToken, authorizeStudent, getPaymentStats);
router.get('/student', authenticateToken, authorizeStudent, getStudentPaymentRequests);

module.exports = router; 