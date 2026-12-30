const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const {
    enrollStudent,
    getStudentEnrollments,
    updateEnrollmentStatus,
    getClassEnrollments,
    bulkEnrollStudents
} = require('../controllers/enrollmentController');

// Enroll a student in a class
router.post('/enroll', authenticateToken, enrollStudent);

// Get all enrollments for a specific student
router.get('/student/:student_id', authenticateToken, getStudentEnrollments);

// Update enrollment status
router.put('/:enrollment_id/status', authenticateToken, updateEnrollmentStatus);

// Get all students enrolled in a specific class
router.get('/class/:class_id', authenticateToken, getClassEnrollments);

// Bulk enroll multiple students in a class
router.post('/bulk-enroll', authenticateToken, bulkEnrollStudents);

module.exports = router; 