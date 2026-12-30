const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeSubAdmin } = require('../middleware/auth');
const {
    processStudentPayment,
    getStudentPaymentHistory,
    getAllStudentPayments,
    getPaymentReceipt,
    emailPaymentReceipt,
    getStudentPaymentStats,
    refundStudentPayment
} = require('../controllers/studentPaymentController');

// Process / record student payment
router.post('/process', authenticateToken, processStudentPayment);

// Get student's own payment history
router.get('/history/:student_id', authenticateToken, getStudentPaymentHistory);

// Get single receipt details
router.get('/receipt/:id', authenticateToken, getPaymentReceipt);

// Email a receipt to the student (Super Admin / Sub Admin)
router.post('/receipt/:id/email', authenticateToken, authorizeSubAdmin, emailPaymentReceipt);

// Get all student payments (Super Admin / Sub Admin)
router.get('/all', authenticateToken, authorizeSubAdmin, getAllStudentPayments);

// Get student payment statistics (Super Admin / Sub Admin)
router.get('/stats', authenticateToken, authorizeSubAdmin, getStudentPaymentStats);

// Refund student payment (Super Admin / Sub Admin)
router.post('/refund', authenticateToken, authorizeSubAdmin, refundStudentPayment);

module.exports = router; 