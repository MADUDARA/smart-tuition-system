const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const TransactionCategory = require('../models/TransactionCategory');
const FinancialTransaction = require('../models/FinancialTransaction');
const { Sequelize } = require('sequelize');
const sequelize = require('../database/db');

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

        // Enhance transactions with class and student details
        const enhancedTransactions = await Promise.all(transactions.map(async (transaction) => {
            const transactionData = transaction.toJSON();
            
            // Try to get class details if class_id exists
            if (transactionData.class_id) {
                try {
                    const [classResult] = await sequelize.query(`
                        SELECT name, subject, teacher_name 
                        FROM classes 
                        WHERE id = $1
                    `, [transactionData.class_id]);
                    
                    if (classResult.length > 0) {
                        transactionData.class_name = classResult[0].name || classResult[0].subject;
                        transactionData.teacher_name = classResult[0].teacher_name;
                    }
                } catch (error) {
                    console.log('Error fetching class details:', error.message);
                }
            }

            // Try to get student details if student_id exists
            if (transactionData.student_id) {
                try {
                    const [studentResult] = await sequelize.query(`
                        SELECT name, email 
                        FROM student_details 
                        WHERE student_id = $1
                    `, [transactionData.student_id]);
                    
                    if (studentResult.length > 0) {
                        transactionData.student_name = studentResult[0].name;
                        transactionData.student_email = studentResult[0].email;
                    }
                } catch (error) {
                    console.log('Error fetching student details:', error.message);
                }
            }

            return transactionData;
        }));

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

// Get financial summary - Super Admin only
router.get('/summary', authenticateToken, requireSuperAdmin, async (req, res) => {
    try {

        const result = await sequelize.query(`
            SELECT 
                tc.type as category_type,
                tc.name as category_name,
                COUNT(*) as transaction_count,
                SUM(ft.amount) as total_amount
            FROM financial_transactions ft
            JOIN transaction_categories tc ON ft.category_id = tc.id
            GROUP BY tc.type, tc.name
            ORDER BY tc.type, tc.name
        `);

        const summary = {
            total_revenue: 0,
            total_expenses: 0,
            categories: result.rows
        };

        result.rows.forEach(row => {
            if (row.category_type === 'revenue') {
                summary.total_revenue += parseFloat(row.total_amount);
            } else {
                summary.total_expenses += parseFloat(row.total_amount);
            }
        });

        summary.net_income = summary.total_revenue - summary.total_expenses;

        res.json(summary);
    } catch (error) {
        console.error('Error fetching financial summary:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router; 