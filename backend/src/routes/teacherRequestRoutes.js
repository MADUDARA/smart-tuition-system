const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const {
  createTeacherRequest,
  listTeacherRequests,
  getMyTeacherRequests,
  approveTeacherRequest,
  rejectTeacherRequest,
  getPendingRequestsCount
} = require('../controllers/teacherRequestController');

// Sub Admin / Custom Admin routes
router.post('/create', authenticateToken, authorizeRoles(['subAdmin']), createTeacherRequest);
router.get('/my', authenticateToken, authorizeRoles(['subAdmin']), getMyTeacherRequests);

// Super Admin routes
router.get('/', authenticateToken, authorizeRoles(['superAdmin']), listTeacherRequests);
router.get('/pending-count', authenticateToken, authorizeRoles(['superAdmin']), getPendingRequestsCount);
router.post('/:id/approve', authenticateToken, authorizeRoles(['superAdmin']), approveTeacherRequest);
router.post('/:id/reject', authenticateToken, authorizeRoles(['superAdmin']), rejectTeacherRequest);

// Legacy compatibility endpoints
router.post('/approve', authenticateToken, authorizeRoles(['superAdmin']), approveTeacherRequest);
router.post('/reject', authenticateToken, authorizeRoles(['superAdmin']), rejectTeacherRequest);

module.exports = router;
