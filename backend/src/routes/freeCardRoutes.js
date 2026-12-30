const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeSubAdmin } = require('../middleware/auth');
const {
    listFreeCards,
    getStudentFreeCards,
    grantFreeCard,
    revokeFreeCard
} = require('../controllers/freeCardController');

// All free cards (Super Admin / Sub Admin / Teacher's Admin)
router.get('/', authenticateToken, authorizeSubAdmin, listFreeCards);

// A student's active free cards (the student themself or an admin)
router.get('/student/:student_id', authenticateToken, getStudentFreeCards);

// Give a free card
router.post('/', authenticateToken, authorizeSubAdmin, grantFreeCard);

// Remove a free card
router.delete('/:id', authenticateToken, authorizeSubAdmin, revokeFreeCard);

module.exports = router;
