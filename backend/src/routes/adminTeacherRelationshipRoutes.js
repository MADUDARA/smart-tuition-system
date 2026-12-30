const express = require('express');
const router = express.Router();
const { 
    assignTeacherToAdmin, 
    removeTeacherFromAdmin, 
    getTeachersForAdmin, 
    getAdminsForTeacher, 
    getAllRelationships 
} = require('../controllers/adminTeacherRelationshipController');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

// Apply authentication middleware to all routes
router.use(authenticateToken);

// Assign teacher to admin (Super Admin and Sub Admin only)
router.post('/assign', 
    authorizeRoles(['superAdmin', 'subAdmin']), 
    assignTeacherToAdmin
);

// Remove teacher from admin (Super Admin and Sub Admin only)
router.delete('/:admin_id/:teacher_id', 
    authorizeRoles(['superAdmin', 'subAdmin']), 
    removeTeacherFromAdmin
);

// Get all teachers assigned to an admin
router.get('/admin/:admin_id/teachers', 
    authorizeRoles(['superAdmin', 'subAdmin', 'teachersAdmin']), 
    getTeachersForAdmin
);

// Get all admins for a teacher
router.get('/teacher/:teacher_id/admins', 
    authorizeRoles(['superAdmin', 'subAdmin', 'teachersAdmin', 'teacher']), 
    getAdminsForTeacher
);

// Get all admin-teacher relationships (Super Admin only)
router.get('/all', 
    authorizeRoles(['superAdmin']), 
    getAllRelationships
);

module.exports = router; 