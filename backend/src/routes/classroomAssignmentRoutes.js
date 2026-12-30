const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const {
  assignClassroom,
  getClassroomAssignment,
  getAllClassroomAssignments,
  releaseClassroom
} = require('../controllers/classroomAssignmentController');

// Sub Admin & Super Admin routes
router.post('/assign', authenticateToken, authorizeRoles(['subAdmin', 'superAdmin']), assignClassroom);
router.get('/class/:classId', authenticateToken, getClassroomAssignment);
router.get('/all', authenticateToken, getAllClassroomAssignments);

// Manual classroom release - accessible by sub admins and super admins
router.post('/release/:classId', authenticateToken, authorizeRoles(['subAdmin', 'superAdmin']), releaseClassroom);

module.exports = router; 