const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const { User, StudentDetail, TeacherDetail, SubAdminDetail, TeacherAdminDetail, sequelize } = require('../models');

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

// Get total teachers count (matching Teachers page)
router.get('/teachers/total', authenticateToken, async (req, res) => {
    try {
        const total = await User.count({
            where: {
                role: 'teacher'
            },
            include: [{
                model: TeacherDetail,
                as: 'teacherDetail',
                required: true
            }],
            distinct: true
        });
        res.json({ total });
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

// Get live monthly revenue aggregated from real database payments
router.get('/revenue/monthly', authenticateToken, async (req, res) => {
    try {
        if (!['superAdmin', 'subAdmin'].includes(req.user?.role)) {
            return res.status(403).json({ message: 'Access denied' });
        }

        const monthsParam = Math.min(Math.max(parseInt(req.query.months, 10) || 6, 1), 24);

        const [rows] = await sequelize.query(`
            WITH all_revenue AS (
                SELECT
                    COALESCE(date, created_at) AS tx_date,
                    CAST(amount AS NUMERIC) AS amount
                FROM financial_transactions
                WHERE transaction_type = 'revenue'
                  AND status = 'completed'
                  AND amount IS NOT NULL
                  AND amount > 0
                UNION ALL
                SELECT
                    COALESCE(payment_date, approved_at, created_at) AS tx_date,
                    CAST(amount AS NUMERIC) AS amount
                FROM payment_requests
                WHERE status = 'approved'
                  AND amount IS NOT NULL
                  AND amount > 0
            )
            SELECT
                TO_CHAR(DATE_TRUNC('month', tx_date), 'YYYY-MM') AS month_key,
                COUNT(*)::INTEGER AS tx_count,
                COALESCE(SUM(amount), 0)::FLOAT AS total_revenue
            FROM all_revenue
            WHERE tx_date IS NOT NULL
            GROUP BY DATE_TRUNC('month', tx_date)
            ORDER BY DATE_TRUNC('month', tx_date) ASC
        `);

        const byMonthKey = new Map();
        let totalRevenue = 0;
        let transactionCount = 0;

        for (const row of rows) {
            const rev = Number(row.total_revenue || 0);
            const cnt = Number(row.tx_count || 0);
            byMonthKey.set(row.month_key, { revenue: rev, count: cnt });
            totalRevenue += rev;
            transactionCount += cnt;
        }

        const now = new Date();
        const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const monthFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' });

        // Build a continuous range of the last N months ending at the current month
        const monthKeys = new Set();
        for (let i = monthsParam - 1; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            monthKeys.add(key);
        }
        // Also include any months with actual revenue outside the default window
        for (const key of byMonthKey.keys()) {
            monthKeys.add(key);
        }

        const sortedKeys = Array.from(monthKeys).sort();
        const monthly = sortedKeys.map((key) => {
            const [yearStr, monthStr] = key.split('-');
            const labelDate = new Date(Number(yearStr), Number(monthStr) - 1, 1);
            const entry = byMonthKey.get(key) || { revenue: 0, count: 0 };
            return {
                monthKey: key,
                month: monthFormatter.format(labelDate),
                revenue: Math.round(entry.revenue * 100) / 100,
                count: entry.count,
            };
        });

        const currentMonthRevenue = byMonthKey.get(currentMonthKey)?.revenue || 0;

        res.json({
            success: true,
            monthly,
            summary: {
                totalRevenue: Math.round(totalRevenue * 100) / 100,
                currentMonthRevenue: Math.round(currentMonthRevenue * 100) / 100,
                transactionCount,
            },
        });
    } catch (error) {
        console.error('Error getting monthly revenue:', error);
        res.status(500).json({ message: 'Error getting monthly revenue' });
    }
});

module.exports = router;