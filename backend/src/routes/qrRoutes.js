const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeStudent, authorizeTeacherAdmin } = require('../middleware/auth');
const {
    generateQRCode,
    getStudentQRCodes,
    validateQRCode,
    getQRCodeHistory
} = require('../controllers/qrController');

// Student routes
router.get('/student', authenticateToken, authorizeStudent, getStudentQRCodes);
router.post('/generate/:payment_request_id', authenticateToken, authorizeStudent, generateQRCode);

// Teacher admin routes
router.post('/validate', authenticateToken, authorizeTeacherAdmin, validateQRCode);
router.get('/history', authenticateToken, authorizeTeacherAdmin, getQRCodeHistory);

module.exports = router; 