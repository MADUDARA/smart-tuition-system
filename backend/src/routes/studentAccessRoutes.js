const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const {
    grantManualClassAccess,
    revokeClassAccess,
} = require('../controllers/studentAccessController');

router.put(
    '/grant',
    authenticateToken,
    authorizeRoles(['teachersAdmin', 'teacher', 'subAdmin', 'superAdmin']),
    grantManualClassAccess
);

router.put(
    '/revoke',
    authenticateToken,
    authorizeRoles(['teachersAdmin', 'teacher', 'subAdmin', 'superAdmin']),
    revokeClassAccess
);

module.exports = router;
