const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const {
    generatePhysicalClassQR,
    getStudentPhysicalQRCodes,
    scanPhysicalClassQR,
    verifyAndScanStudentQR,
    getQRCodeHistory,
    cleanupOldPaymentData,
} = require('../controllers/physicalClassQRController');

// Generate / retrieve permanent QR pass (Student)
router.post('/generate/:payment_intent_id', authenticateToken, generatePhysicalClassQR);

// Get student's ONE permanent QR pass + payment month status across enrolled classes
router.get('/student', authenticateToken, getStudentPhysicalQRCodes);

// Scan a student's permanent QR pass (or Student ID Card QR) to inspect payment months & mark attendance
router.post(
    '/verify-scan',
    authenticateToken,
    authorizeRoles(['teachersAdmin', 'teacher', 'subAdmin', 'superAdmin']),
    verifyAndScanStudentQR
);

// Legacy scan endpoint by hash
router.post(
    '/scan/:qr_hash',
    authenticateToken,
    authorizeRoles(['teachersAdmin', 'teacher', 'subAdmin', 'superAdmin']),
    scanPhysicalClassQR
);

// Get QR code scanning history
router.get(
    '/history',
    authenticateToken,
    authorizeRoles(['teachersAdmin', 'teacher', 'subAdmin', 'superAdmin']),
    getQRCodeHistory
);

// Clean up old payment data (Super Admin only)
router.delete('/cleanup', authenticateToken, cleanupOldPaymentData);

module.exports = router;
