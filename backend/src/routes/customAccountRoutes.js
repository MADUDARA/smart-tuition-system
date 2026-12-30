const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const {
    listCustomAccounts,
    createCustomAccount,
    updateCustomAccount,
    toggleCustomAccountStatus,
    deleteCustomAccount,
} = require('../controllers/customAccountController');

router.get('/:category/:typeKey', authenticateToken, authorizeRoles(['superAdmin']), listCustomAccounts);
router.post('/:category/:typeKey', authenticateToken, authorizeRoles(['superAdmin']), createCustomAccount);
router.put('/:id', authenticateToken, authorizeRoles(['superAdmin']), updateCustomAccount);
router.patch('/:id/status', authenticateToken, authorizeRoles(['superAdmin']), toggleCustomAccountStatus);
router.delete('/:id', authenticateToken, authorizeRoles(['superAdmin']), deleteCustomAccount);

module.exports = router;
