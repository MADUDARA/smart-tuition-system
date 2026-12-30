const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const {
    getRoleBasedNotifications,
    createRoleBasedNotification,
    updateNotificationSettings
} = require('../controllers/roleNotificationController');

// Get notifications based on user role and organizational hierarchy
router.get('/role-based', authenticateToken, getRoleBasedNotifications);

// Create role-specific notification (with hierarchy validation)
router.post('/send', authenticateToken, createRoleBasedNotification);

// Update notification settings for current user role
router.put('/settings', authenticateToken, updateNotificationSettings);

// Mark notification as read
router.patch('/:notificationId/read', authenticateToken, async (req, res) => {
    try {
        const { notificationId } = req.params;
        const userId = req.user.id;
        
        const { Notification } = require('../models');
        
        await Notification.update(
            { is_read: true, read_at: new Date() },
            { 
                where: { 
                    id: notificationId,
                    recipient_id: userId 
                } 
            }
        );
        
        res.json({ success: true, message: 'Notification marked as read' });
    } catch (error) {
        console.error('Error marking notification as read:', error);
        res.status(500).json({ success: false, message: 'Failed to mark notification as read' });
    }
});

// Test route removed to prevent hardcoded notifications

module.exports = router; 