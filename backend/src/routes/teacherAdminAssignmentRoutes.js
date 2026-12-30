const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const {
  assignTeacherAdminToTeacher,
  removeTeacherAdminFromTeacher,
  getAllTeacherAdminAssignments,
  getTeacherAssignments,
  getTeacherAdminAssignments,
  getAvailableTeachers,
  getAvailableTeacherAdmins
} = require('../controllers/teacherAdminAssignmentController');

// Assign teacher admin to teacher
router.post('/assign', authenticateToken, authorizeRoles(['subAdmin', 'superAdmin']), assignTeacherAdminToTeacher);

// Remove teacher admin assignment
router.delete('/remove/:relationshipId', authenticateToken, authorizeRoles(['subAdmin', 'superAdmin']), removeTeacherAdminFromTeacher);

// Get all teacher admin assignments
router.get('/all', authenticateToken, getAllTeacherAdminAssignments);

// Get assignments for a specific teacher
router.get('/teacher/:teacherId', authenticateToken, getTeacherAssignments);

// Get assignments for a specific teacher admin
router.get('/teacher-admin/:teacherAdminId', authenticateToken, getTeacherAdminAssignments);

// Get available teachers (not assigned to any teacher admin)
router.get('/available-teachers', authenticateToken, authorizeRoles(['subAdmin', 'superAdmin']), getAvailableTeachers);

// Get available teacher admins
router.get('/available-teacher-admins', authenticateToken, authorizeRoles(['subAdmin', 'superAdmin']), getAvailableTeacherAdmins);

module.exports = router; 