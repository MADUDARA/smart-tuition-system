const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const TransactionCategory = require('../models/TransactionCategory');
const FinancialTransaction = require('../models/FinancialTransaction');
const { Sequelize } = require('sequelize');
const sequelize = require('../database/db');
const {
    round2,
    normalizeTeacherShareConfig,
    getDefaultInstituteShare,
    fetchLiveInstituteRevenue,
} = require('../services/instituteRevenueService');

// Financial reports & ledger endpoints are restricted to Super Admin
const requireSuperAdmin = (req, res, next) => {
    if (req.user?.role !== 'superAdmin') {
        return res.status(403).json({
            error: 'Access denied. Financial reports and transactions are restricted to Super Admin.'
        });
    }
    next();
};

// Get all financial transactions (Super Admin only)
router.get('/transactions', authenticateToken, requireSuperAdmin, async (req, res) => {
    try {
        const transactions = await FinancialTransaction.findAll({
            include: [
                {
                    model: TransactionCategory,
                    as: 'category',
                    attributes: ['name', 'type']
                }
            ],
            order: [['created_at', 'DESC']]
        });

        // Batch-load class, teacher institute share, and student details instead of N+1 queries
        const defaultShare = await getDefaultInstituteShare();
        const plainTransactions = transactions.map((transaction) => transaction.toJSON());
        const classIds = [...new Set(plainTransactions.map((tx) => tx.class_id).filter(Boolean))];
        const studentIds = [...new Set(plainTransactions.map((tx) => tx.student_id).filter(Boolean))];

        const classMap = new Map();
        const teacherShareMap = new Map();
        if (classIds.length > 0) {
            try {
                const classResult = await sequelize.query(
                    `SELECT
                        c.class_id,
                        c.class_name,
                        c.subject,
                        c.teacher_id,
                        c.teacher_name,
                        tu.role AS teacher_role,
                        CASE
                            WHEN tu.role = 'superAdmin' THEN 'owner'
                            ELSE COALESCE(td.institute_share_type, 'percentage')
                        END AS institute_share_type,
                        CASE
                            WHEN tu.role = 'superAdmin' THEN 100
                            ELSE COALESCE(td.institute_share_percentage, $2)
                        END AS institute_share_percentage,
                        CASE
                            WHEN tu.role = 'superAdmin' THEN 0
                            ELSE COALESCE(td.monthly_rental, 0)
                        END AS monthly_rental
                     FROM classes c
                     LEFT JOIN users tu ON tu.id = c.teacher_id
                     LEFT JOIN teacher_details td ON td.user_id = c.teacher_id
                     WHERE c.class_id = ANY($1::text[])`,
                    [classIds, defaultShare]
                );
                for (const row of classResult.rows || []) {
                    classMap.set(row.class_id, row);
                    if (row.teacher_id) {
                        teacherShareMap.set(
                            row.teacher_id,
                            normalizeTeacherShareConfig({ ...row, role: row.teacher_role }, defaultShare)
                        );
                    }
                }
            } catch (error) {
                console.log('Error batch-fetching class details:', error.message);
            }
        }

        const studentMap = new Map();
        if (studentIds.length > 0) {
            try {
                const studentResult = await sequelize.query(
                    `SELECT id, name, email
                     FROM users
                     WHERE id = ANY($1::text[])`,
                    [studentIds]
                );
                for (const row of studentResult.rows || []) {
                    studentMap.set(row.id, row);
                }
            } catch (error) {
                console.log('Error batch-fetching student details:', error.message);
            }
        }

        const enhancedTransactions = plainTransactions.map((transactionData) => {
            const grossAmount = round2(Math.abs(parseFloat(transactionData.amount) || 0));
            const txType = String(transactionData.transaction_type || transactionData.category?.type || '').toLowerCase();
            const isRevenue = ['revenue', 'income', 'payment', 'credit'].includes(txType);

            if (transactionData.class_id && classMap.has(transactionData.class_id)) {
                const cls = classMap.get(transactionData.class_id);
                transactionData.class_name = cls.class_name || cls.subject;
                transactionData.teacher_id = cls.teacher_id || null;
                transactionData.teacher_name = cls.teacher_name;
                const shareCfg = cls.teacher_id && teacherShareMap.has(cls.teacher_id)
                    ? teacherShareMap.get(cls.teacher_id)
                    : normalizeTeacherShareConfig(cls, defaultShare);
                transactionData.institute_share_type = shareCfg.institute_share_type;
                transactionData.institute_share_percentage = shareCfg.institute_share_percentage;
                transactionData.monthly_rental = shareCfg.monthly_rental;
                if (isRevenue) {
                    const instShare =
                        shareCfg.institute_share_type === 'owner'
                            ? grossAmount
                            : shareCfg.institute_share_type === 'rental'
                                ? 0
                                : round2(grossAmount * (shareCfg.institute_share_percentage / 100));
                    transactionData.gross_amount = grossAmount;
                    transactionData.institute_share_amount = instShare;
                    transactionData.teacher_payout_amount = round2(Math.max(0, grossAmount - instShare));
                }
            } else if (isRevenue) {
                const isStudentFee = ['student_payment', 'payhere_payment', 'stripe_payment', 'payment_request'].includes(
                    String(transactionData.source || '').toLowerCase()
                );
                const instShare = isStudentFee ? round2(grossAmount * (defaultShare / 100)) : grossAmount;
                transactionData.gross_amount = grossAmount;
                transactionData.institute_share_type = isStudentFee ? 'percentage' : 'direct';
                transactionData.institute_share_percentage = isStudentFee ? defaultShare : 100;
                transactionData.monthly_rental = 0;
                transactionData.institute_share_amount = instShare;
                transactionData.teacher_payout_amount = round2(Math.max(0, grossAmount - instShare));
            }

            if (transactionData.student_id && studentMap.has(transactionData.student_id)) {
                const student = studentMap.get(transactionData.student_id);
                transactionData.student_name = student.name;
                transactionData.student_email = student.email;
            }
            return transactionData;
        });

        res.json(enhancedTransactions);
    } catch (error) {
        console.error('Error fetching transactions:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get transaction categories - Super Admin only
router.get('/categories', authenticateToken, requireSuperAdmin, async (req, res) => {
    try {

        let categories = await TransactionCategory.findAll({ order: [['type'], ['name']] });
        if (!categories || categories.length === 0) {
            // Insert default categories if none exist
            await TransactionCategory.bulkCreate([
                { name: 'Tuition Fees', type: 'revenue', description: 'Student tuition payments' },
                { name: 'Registration Fees', type: 'revenue', description: 'New student registration fees' },
                { name: 'Exam Fees', type: 'revenue', description: 'Examination related fees' },
                { name: 'Other Income', type: 'revenue', description: 'Miscellaneous income' },
                { name: 'Teacher Salaries', type: 'expense', description: 'Payments to teachers' },
                { name: 'Staff Salaries', type: 'expense', description: 'Payments to administrative staff' },
                { name: 'Rent', type: 'expense', description: 'Office/classroom rent' },
                { name: 'Utilities', type: 'expense', description: 'Electricity, water, internet, etc.' },
                { name: 'Supplies', type: 'expense', description: 'Teaching materials and office supplies' },
                { name: 'Marketing', type: 'expense', description: 'Advertising and promotional expenses' },
                { name: 'Maintenance', type: 'expense', description: 'Building and equipment maintenance' },
                { name: 'Other Expenses', type: 'expense', description: 'Miscellaneous expenses' },
            ]);
            categories = await TransactionCategory.findAll({ order: [['type'], ['name']] });
        }
        res.json(categories);
    } catch (error) {
        console.error('Error fetching categories:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Add new transaction - Super Admin only
router.post('/transactions', authenticateToken, requireSuperAdmin, async (req, res) => {
    const {
        category_id,
        amount,
        transaction_type,
        payment_method,
        description
    } = req.body;

    try {
        const result = await sequelize.query(`
            INSERT INTO financial_transactions 
            (category_id, amount, transaction_type, payment_method, description)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *
        `, [category_id, amount, transaction_type, payment_method, description]);

        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error('Error adding transaction:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Update transaction - Super Admin only
router.put('/transactions/:id', authenticateToken, requireSuperAdmin, async (req, res) => {
    const { id } = req.params;
    const {
        category_id,
        amount,
        transaction_type,
        payment_method,
        description,
        status
    } = req.body;

    try {
        const result = await sequelize.query(`
            UPDATE financial_transactions 
            SET category_id = $1,
                amount = $2, 
                transaction_type = $3, 
                payment_method = $4, 
                description = $5, 
                status = $6,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $7
            RETURNING *
        `, [category_id, amount, transaction_type, payment_method, description, status, id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Transaction not found' });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error('Error updating transaction:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Delete transaction - Super Admin only
router.delete('/transactions/:id', authenticateToken, requireSuperAdmin, async (req, res) => {
    const { id } = req.params;

    try {
        const result = await sequelize.query(`
            DELETE FROM financial_transactions 
            WHERE id = $1
            RETURNING *
        `, [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Transaction not found' });
        }

        res.json({ message: 'Transaction deleted successfully' });
    } catch (error) {
        console.error('Error deleting transaction:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get Super Admin institute-share revenue breakdown (percentage share + monthly rentals across all teachers)
router.get('/institute-revenue', authenticateToken, requireSuperAdmin, async (req, res) => {
    try {
        const months = Math.min(Math.max(parseInt(req.query.months, 10) || 12, 1), 24);
        const year = req.query.year ? parseInt(req.query.year, 10) : null;
        const revenueData = await fetchLiveInstituteRevenue({ months, year: Number.isFinite(year) ? year : null });

        let totalExpenses = 0;
        try {
            const expQuery = Number.isFinite(year)
                ? await sequelize.query(
                      `SELECT COALESCE(SUM(ABS(amount)), 0)::FLOAT AS total_expenses
                       FROM financial_transactions
                       WHERE LOWER(COALESCE(transaction_type, '')) IN ('expense', 'refund')
                         AND EXTRACT(YEAR FROM COALESCE(date, created_at)) = $1`,
                      [year]
                  )
                : await sequelize.query(
                      `SELECT COALESCE(SUM(ABS(amount)), 0)::FLOAT AS total_expenses
                       FROM financial_transactions
                       WHERE LOWER(COALESCE(transaction_type, '')) IN ('expense', 'refund')`
                  );
            totalExpenses = round2(expQuery.rows?.[0]?.total_expenses || 0);
        } catch (expErr) {
            console.warn('Could not compute total expenses:', expErr.message);
        }

        const totalInstituteRevenue = revenueData.summary.totalInstituteRevenue;
        res.json({
            success: true,
            monthly: revenueData.monthly,
            teacherBreakdown: revenueData.teacherBreakdown,
            summary: {
                ...revenueData.summary,
                totalExpenses,
                netIncome: round2(totalInstituteRevenue - totalExpenses),
            },
        });
    } catch (error) {
        console.error('Error fetching institute revenue breakdown:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get financial summary - Super Admin only (uses Institute Share revenue, not whole student fees)
router.get('/summary', authenticateToken, requireSuperAdmin, async (req, res) => {
    try {
        const [result, instituteData] = await Promise.all([
            sequelize.query(`
                SELECT 
                    tc.type as category_type,
                    tc.name as category_name,
                    COUNT(*) as transaction_count,
                    SUM(ft.amount) as total_amount
                FROM financial_transactions ft
                JOIN transaction_categories tc ON ft.category_id = tc.id
                GROUP BY tc.type, tc.name
                ORDER BY tc.type, tc.name
            `),
            fetchLiveInstituteRevenue({ months: 12 }),
        ]);

        let totalExpenses = 0;
        result.rows.forEach((row) => {
            if (row.category_type === 'expense') {
                totalExpenses += Math.abs(parseFloat(row.total_amount) || 0);
            }
        });

        const totalInstituteRevenue = instituteData.summary.totalInstituteRevenue;
        const summary = {
            total_revenue: totalInstituteRevenue,
            institute_revenue: totalInstituteRevenue,
            gross_student_fees: instituteData.summary.grossStudentFees,
            percentage_share_total: instituteData.summary.percentageShareTotal,
            rental_share_total: instituteData.summary.rentalShareTotal,
            total_expenses: round2(totalExpenses),
            net_income: round2(totalInstituteRevenue - totalExpenses),
            categories: result.rows,
            teacher_breakdown: instituteData.teacherBreakdown,
        };

        res.json(summary);
    } catch (error) {
        console.error('Error fetching financial summary:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router; 