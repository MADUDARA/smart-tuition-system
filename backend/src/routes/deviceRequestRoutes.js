const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const {
    submitDeviceChangeRequest,
    getDeviceChangeRequests,
    approveDeviceChangeRequest,
    rejectDeviceChangeRequest,
    resetStudentDevice,
} = require('../controllers/deviceRequestController');

// Public (credential-verified inside controller) endpoint for students blocked by single-device lock on Login page
router.post('/submit', submitDeviceChangeRequest);

// Authenticated endpoints for Teacher's Admin, Teacher, Sub Admin, and Super Admin
router.get(
    '/',
    authenticateToken,
    authorizeRoles(['teachersAdmin', 'teacher', 'subAdmin', 'superAdmin']),
    getDeviceChangeRequests
);

router.put(
    '/:id/approve',
    authenticateToken,
    authorizeRoles(['teachersAdmin', 'teacher', 'subAdmin', 'superAdmin']),
    approveDeviceChangeRequest
);

router.put(
    '/:id/reject',
    authenticateToken,
    authorizeRoles(['teachersAdmin', 'teacher', 'subAdmin', 'superAdmin']),
    rejectDeviceChangeRequest
);

router.post(
    '/reset/:student_id',
    authenticateToken,
    authorizeRoles(['teachersAdmin', 'teacher', 'subAdmin', 'superAdmin']),
    resetStudentDevice
);

module.exports = router;
