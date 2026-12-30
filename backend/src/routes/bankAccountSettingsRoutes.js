const express = require('express');
const router = express.Router();
const { bankAccountSettingsController } = require('../controllers/bankAccountSettingsController');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

// Super Admin & Teacher: manage own bank accounts (Super Admin also sees teacher accounts)
router.get('/my', bankAccountSettingsController.getMyBankAccounts);
router.post('/', bankAccountSettingsController.createBankAccount);
router.put('/:id', bankAccountSettingsController.updateBankAccount);
router.delete('/:id', bankAccountSettingsController.deleteBankAccount);

// Students (and any authenticated role): view active institute & enrolled teacher bank accounts for transfers
router.get('/for-student', bankAccountSettingsController.getBankAccountsForStudent);

module.exports = router;
