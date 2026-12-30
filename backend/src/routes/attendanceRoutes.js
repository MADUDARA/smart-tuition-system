const express = require('express');
const router = express.Router();
const {
    markAttendance,
    getClassAttendance,
    getAttendanceStats,
    updateAttendance,
    getTeacherAdminClassesWithAttendance,
    getMultiClassStudentAttendanceTracker
} = require('../controllers/attendanceController');
const { authenticateToken } = require('../middleware/auth');

// Apply authentication middleware to all routes
router.use(authenticateToken);

// Multi-class student attendance tracker (same teacher, multiple class types)
router.get('/student-tracker', getMultiClassStudentAttendanceTracker);

// Mark attendance via QR code scan
router.post('/mark', markAttendance);

// Get attendance for a specific class and date
router.get('/class/:class_id/:date?', getClassAttendance);

// Get attendance statistics for a class
router.get('/stats/:class_id', getAttendanceStats);

// Update attendance record
router.put('/:id', updateAttendance);

// Get all classes with attendance for teacher admin
router.get('/teacher-admin/classes', getTeacherAdminClassesWithAttendance);

module.exports = router; 