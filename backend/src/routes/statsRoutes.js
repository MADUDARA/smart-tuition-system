const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const { User, StudentDetail, TeacherDetail, SubAdminDetail, TeacherAdminDetail, sequelize } = require('../models');
const { fetchLiveInstituteRevenue } = require('../services/instituteRevenueService');

// Public live aggregate statistics for the Landing Page (no PII exposed)
router.get('/public', async (req, res) => {
    try {
        const [rows] = await sequelize.query(`
            SELECT
                (SELECT COUNT(DISTINCT u.id)::int
                 FROM users u
                 INNER JOIN student_details sd ON sd.user_id = u.id
                 WHERE u.role = 'student' AND COALESCE(u.status, 'active') = 'active') AS active_students,
                (SELECT COUNT(DISTINCT u.id)::int
                 FROM users u
                 INNER JOIN teacher_details td ON td.user_id = u.id
                 WHERE (u.role = 'teacher' OR (u.role = 'superAdmin' AND COALESCE(td.status, 'active') = 'active'))
                   AND COALESCE(u.status, 'active') = 'active') AS expert_teachers,
                (SELECT COUNT(*)::int
                 FROM classes
                 WHERE COALESCE(status, 'active') = 'active') AS active_classes,
                (SELECT COUNT(*)::int
                 FROM mcq_test_results) AS total_exam_attempts,
                (SELECT ROUND(
                    (COUNT(*) FILTER (WHERE overall_score >= 50)::numeric * 100.0) / NULLIF(COUNT(*), 0)
                 )::int
                 FROM mcq_test_results) AS exam_pass_rate
        `);

        const stats = rows?.[0] || {};
        return res.json({
            success: true,
            activeStudents: Number(stats.active_students || 0),
            expertTeachers: Number(stats.expert_teachers || 0),
            activeClasses: Number(stats.active_classes || 0),
            totalExamAttempts: Number(stats.total_exam_attempts || 0),
            examPassRate: stats.exam_pass_rate !== null && stats.exam_pass_rate !== undefined
                ? Number(stats.exam_pass_rate)
                : null,
        });
    } catch (error) {
        console.error('Error getting public landing stats:', error);
        return res.status(500).json({
            success: false,
            message: 'Error getting public statistics',
        });
    }
});

// Get total students count (only valid students with student_details, matching Students page)
router.get('/students/total', authenticateToken, async (req, res) => {
    try {
        const total = await User.count({
            where: {
                role: 'student'
            },
            include: [{
                model: StudentDetail,
                as: 'studentDetail',
                required: true
            }],
            distinct: true
        });
        res.json({ total });
    } catch (error) {
        console.error('Error getting total students:', error);
        res.status(500).json({ message: 'Error getting total students count' });
    }
});

// Get total teachers count (matching Teachers page, including active Super Admin teacher profile)
router.get('/teachers/total', authenticateToken, async (req, res) => {
    try {
        const [rows] = await sequelize.query(`
            SELECT COUNT(DISTINCT u.id)::int AS total
            FROM users u
            INNER JOIN teacher_details td ON td.user_id = u.id
            WHERE u.role = 'teacher'
               OR (u.role = 'superAdmin' AND COALESCE(td.status, 'active') = 'active')
        `);
        res.json({ total: Number(rows?.[0]?.total || 0) });
    } catch (error) {
        console.error('Error getting total teachers:', error);
        res.status(500).json({ message: 'Error getting total teachers count' });
    }
});

// Get total sub admins count (matching Sub Admin page)
router.get('/sub-admins/total', authenticateToken, async (req, res) => {
    try {
        const total = await User.count({
            where: {
                role: 'subAdmin'
            },
            include: [{
                model: SubAdminDetail,
                as: 'subAdminDetail',
                required: true
            }],
            distinct: true
        });
        res.json({ total });
    } catch (error) {
        console.error('Error getting total sub admins:', error);
        res.status(500).json({ message: 'Error getting total sub admins count' });
    }
});

// Get total teachers admins count (matching Teacher Admin page)
router.get('/teachers-admins/total', authenticateToken, async (req, res) => {
    try {
        const total = await User.count({
            where: {
                role: 'teachersAdmin'
            },
            include: [{
                model: TeacherAdminDetail,
                as: 'teacherAdminDetail',
                required: true
            }],
            distinct: true
        });
        res.json({ total });
    } catch (error) {
        console.error('Error getting total teachers admins:', error);
        res.status(500).json({ message: 'Error getting total teachers admins count' });
    }
});

// Get live monthly Super Admin revenue (sum of all teachers' institute shares: percentage + monthly rental)
router.get('/revenue/monthly', authenticateToken, async (req, res) => {
    try {
        if (!['superAdmin', 'subAdmin'].includes(req.user?.role)) {
            return res.status(403).json({ message: 'Access denied' });
        }

        const monthsParam = Math.min(Math.max(parseInt(req.query.months, 10) || 6, 1), 24);
        const result = await fetchLiveInstituteRevenue({ months: monthsParam });

        res.json({
            success: true,
            monthly: result.monthly,
            summary: result.summary,
            teacherBreakdown: result.teacherBreakdown,
        });
    } catch (error) {
        console.error('Error getting monthly revenue:', error);
        res.status(500).json({ message: 'Error getting monthly revenue' });
    }
});

module.exports = router;