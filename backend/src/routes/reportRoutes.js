const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const {
    getDashboardAnalytics,
    getClassesReport,
    getStudentsReport
} = require('../controllers/reportController');

// Dashboard analytics
router.get('/analytics', authenticateToken, getDashboardAnalytics);

// Classes report
router.get('/classes', authenticateToken, getClassesReport);

// Students report  
router.get('/students', authenticateToken, getStudentsReport);

module.exports = router; 