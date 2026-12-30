const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const {
    initializeService,
    getNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    deleteAllNotifications,
    sendManualNotification,
    getNotificationStats,
    getNotificationsByUser,
    testNotification
} = require('../controllers/comprehensiveNotificationController');

// Initialize the notification service
const initializeNotificationRoutes = (io) => {
    initializeService(io);
};

// ========================================
// NOTIFICATION MANAGEMENT ROUTES
// ========================================

// Get all notifications for current user
router.get('/', authenticateToken, getNotifications);

// Get unread notification count
router.get('/unread-count', authenticateToken, getUnreadCount);

// Mark notification as read
router.patch('/:notificationId/read', authenticateToken, markAsRead);

// Mark all notifications as read
router.patch('/mark-all-read', authenticateToken, markAllAsRead);

// Delete specific notification
router.delete('/:notificationId', authenticateToken, deleteNotification);

// Delete all notifications for user
router.delete('/', authenticateToken, deleteAllNotifications);

// ========================================
// SUPER ADMIN ONLY ROUTES
// ========================================

// Send manual notification (super admin only)
router.post('/send', authenticateToken, sendManualNotification);

// Get notification statistics (super admin only)
router.get('/stats', authenticateToken, getNotificationStats);

// Get notifications by user (super admin only)
router.get('/user/:userId', authenticateToken, getNotificationsByUser);

// ========================================
// DEVELOPMENT ROUTES
// ========================================

// Test notification endpoint (development only)
router.post('/test', authenticateToken, testNotification);

module.exports = {
    router,
    initializeNotificationRoutes
}; 