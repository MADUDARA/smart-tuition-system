const express = require('express');
const router = express.Router();
const subAdminBankAccountController = require('../controllers/subAdminBankAccountController');
const { authenticateToken } = require('../middleware/auth');

// Apply authentication middleware to all routes
router.use(authenticateToken);

// Get all sub admin bank accounts (Super Admin only)
router.get('/', async (req, res) => {
    if (req.user.role !== 'superAdmin') {
        return res.status(403).json({
            success: false,
            message: 'Access denied. Super Admin only.'
        });
    }
    return subAdminBankAccountController.getAllSubAdminBankAccounts(req, res);
});

// Get sub admin bank account by ID (Super Admin only)
router.get('/:id', async (req, res) => {
    if (req.user.role !== 'superAdmin') {
        return res.status(403).json({
            success: false,
            message: 'Access denied. Super Admin only.'
        });
    }
    return subAdminBankAccountController.getSubAdminBankAccountById(req, res);
});

// Create sub admin bank account (Super Admin only)
router.post('/', async (req, res) => {
    if (req.user.role !== 'superAdmin') {
        return res.status(403).json({
            success: false,
            message: 'Access denied. Super Admin only.'
        });
    }
    return subAdminBankAccountController.createSubAdminBankAccount(req, res);
});

// Update sub admin bank account (Super Admin only)
router.put('/:id', async (req, res) => {
    if (req.user.role !== 'superAdmin') {
        return res.status(403).json({
            success: false,
            message: 'Access denied. Super Admin only.'
        });
    }
    return subAdminBankAccountController.updateSubAdminBankAccount(req, res);
});

// Delete sub admin bank account (Super Admin only)
router.delete('/:id', async (req, res) => {
    if (req.user.role !== 'superAdmin') {
        return res.status(403).json({
            success: false,
            message: 'Access denied. Super Admin only.'
        });
    }
    return subAdminBankAccountController.deleteSubAdminBankAccount(req, res);
});

// Verify sub admin bank account (Super Admin only)
router.patch('/:id/verify', async (req, res) => {
    if (req.user.role !== 'superAdmin') {
        return res.status(403).json({
            success: false,
            message: 'Access denied. Super Admin only.'
        });
    }
    return subAdminBankAccountController.verifySubAdminBankAccount(req, res);
});

// Get sub admin bank account statistics (Super Admin only)
router.get('/stats/overview', async (req, res) => {
    if (req.user.role !== 'superAdmin') {
        return res.status(403).json({
            success: false,
            message: 'Access denied. Super Admin only.'
        });
    }
    return subAdminBankAccountController.getSubAdminBankAccountStats(req, res);
});

module.exports = router; 