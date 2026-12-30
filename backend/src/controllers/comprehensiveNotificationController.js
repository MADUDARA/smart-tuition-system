const ComprehensiveNotificationService = require('../services/comprehensiveNotificationService');
const { User, Notification } = require('../models');

// Initialize notification service
let notificationService = null;

// Initialize the notification service
const initializeService = (io) => {
    notificationService = new ComprehensiveNotificationService(io);
};

// Get all notifications for the current user
const getNotifications = async (req, res) => {
    try {
        const userId = req.user.id;
        const { page = 1, limit = 50, type, read_status } = req.query;

        const whereClause = { user_id: userId };
        
        if (type) {
            whereClause.type = type;
        }
        
        if (read_status !== undefined) {
            whereClause.read_status = read_status === 'true';
        }

        const offset = (page - 1) * limit;

        const notifications = await Notification.findAndCountAll({
            where: whereClause,
            order: [['created_at', 'DESC']],
            limit: parseInt(limit),
            offset: parseInt(offset),
            include: [
                {
                    model: User,
                    as: 'sender',
                    attributes: ['id', 'name', 'email'],
                    required: false
                }
            ]
        });

        res.json({
            success: true,
            data: {
                notifications: notifications.rows,
                pagination: {
                    current_page: parseInt(page),
                    total_pages: Math.ceil(notifications.count / limit),
                    total_items: notifications.count,
                    items_per_page: parseInt(limit)
                }
            }
        });
    } catch (error) {
        console.error('Error fetching notifications:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching notifications',
            error: error.message
        });
    }
};

// Get unread notification count
const getUnreadCount = async (req, res) => {
    try {
        const userId = req.user.id;
        const count = await notificationService.getUnreadNotificationCount(userId);
        
        res.json({
            success: true,
            data: { unread_count: count }
        });
    } catch (error) {
        console.error('Error fetching unread count:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching unread count',
            error: error.message
        });
    }
};

// Mark notification as read
const markAsRead = async (req, res) => {
    try {
        const { notificationId } = req.params;
        const userId = req.user.id;

        await notificationService.markNotificationAsRead(notificationId, userId);
        
        res.json({
            success: true,
            message: 'Notification marked as read'
        });
    } catch (error) {
        console.error('Error marking notification as read:', error);
        res.status(500).json({
            success: false,
            message: 'Error marking notification as read',
            error: error.message
        });
    }
};

// Mark all notifications as read
const markAllAsRead = async (req, res) => {
    try {
        const userId = req.user.id;
        await notificationService.markAllNotificationsAsRead(userId);
        
        res.json({
            success: true,
            message: 'All notifications marked as read'
        });
    } catch (error) {
        console.error('Error marking all notifications as read:', error);
        res.status(500).json({
            success: false,
            message: 'Error marking all notifications as read',
            error: error.message
        });
    }
};

// Delete notification
const deleteNotification = async (req, res) => {
    try {
        const { notificationId } = req.params;
        const userId = req.user.id;

        const deleted = await Notification.destroy({
            where: {
                id: notificationId,
                user_id: userId
            }
        });

        if (deleted === 0) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found'
            });
        }

        res.json({
            success: true,
            message: 'Notification deleted successfully'
        });
    } catch (error) {
        console.error('Error deleting notification:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting notification',
            error: error.message
        });
    }
};

// Delete all notifications for user
const deleteAllNotifications = async (req, res) => {
    try {
        const userId = req.user.id;
        const { type } = req.query;

        const whereClause = { user_id: userId };
        if (type) {
            whereClause.type = type;
        }

        const deleted = await Notification.destroy({
            where: whereClause
        });

        res.json({
            success: true,
            message: `${deleted} notifications deleted successfully`
        });
    } catch (error) {
        console.error('Error deleting all notifications:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting notifications',
            error: error.message
        });
    }
};

// Send manual notification (for super admin only)
const sendManualNotification = async (req, res) => {
    try {
        const { targetUsers, targetRole, title, message, type = 'info', priority = 'medium' } = req.body;
        const senderId = req.user.id;

        // Check if user is super admin
        if (req.user.role !== 'superAdmin') {
            return res.status(403).json({
                success: false,
                message: 'Only super admins can send manual notifications'
            });
        }

        let recipients = [];

        if (targetUsers && targetUsers.length > 0) {
            // Specific users targeted
            recipients = targetUsers;
        } else if (targetRole === 'all') {
            const users = await User.findAll({
                where: { status: 'active' },
                attributes: ['id']
            });
            recipients = users.map(user => user.id).filter(id => id !== senderId);
        } else if (targetRole) {
            // Role-based targeting
            const users = await User.findAll({
                where: { role: targetRole, status: 'active' },
                attributes: ['id']
            });
            recipients = users.map(user => user.id);
        } else {
            return res.status(400).json({
                success: false,
                message: 'Either targetUsers or targetRole must be specified'
            });
        }

        if (!title || !message) {
            return res.status(400).json({
                success: false,
                message: 'Title and message are required'
            });
        }

        const notifications = [];

        for (const recipientId of recipients) {
            const notification = await notificationService.createNotification(recipientId, {
                title,
                message,
                type,
                priority,
                sender_id: senderId,
                sender_email: req.user.email || null
            });
            notifications.push(notification);
        }

        res.json({
            success: true,
            message: `Notification sent to ${notifications.length} recipients`,
            data: {
                notifications_sent: notifications.length,
                notifications
            }
        });
    } catch (error) {
        console.error('Error sending manual notification:', error);
        res.status(500).json({
            success: false,
            message: 'Error sending notification',
            error: error.message
        });
    }
};

// Get notification statistics (for super admin only)
const getNotificationStats = async (req, res) => {
    try {
        // Check if user is super admin
        if (req.user.role !== 'superAdmin') {
            return res.status(403).json({
                success: false,
                message: 'Only super admins can view notification statistics'
            });
        }

        const stats = await Notification.findAll({
            attributes: [
                'type',
                [Notification.sequelize.fn('COUNT', Notification.sequelize.col('id')), 'count'],
                [Notification.sequelize.fn('COUNT', Notification.sequelize.literal('CASE WHEN read_status = false THEN 1 END')), 'unread_count']
            ],
            group: ['type'],
            raw: true
        });

        const totalNotifications = await Notification.count();
        const totalUnread = await Notification.count({ where: { read_status: false } });

        res.json({
            success: true,
            data: {
                total_notifications: totalNotifications,
                total_unread: totalUnread,
                by_type: stats
            }
        });
    } catch (error) {
        console.error('Error fetching notification statistics:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching notification statistics',
            error: error.message
        });
    }
};

// Get notifications by user (for super admin only)
const getNotificationsByUser = async (req, res) => {
    try {
        const { userId } = req.params;
        const { page = 1, limit = 20 } = req.query;

        // Check if user is super admin
        if (req.user.role !== 'superAdmin') {
            return res.status(403).json({
                success: false,
                message: 'Only super admins can view other users\' notifications'
            });
        }

        const offset = (page - 1) * limit;

        const notifications = await Notification.findAndCountAll({
            where: { user_id: userId },
            order: [['created_at', 'DESC']],
            limit: parseInt(limit),
            offset: parseInt(offset),
            include: [
                {
                    model: User,
                    as: 'sender',
                    attributes: ['id', 'name', 'email'],
                    required: false
                }
            ]
        });

        res.json({
            success: true,
            data: {
                notifications: notifications.rows,
                pagination: {
                    current_page: parseInt(page),
                    total_pages: Math.ceil(notifications.count / limit),
                    total_items: notifications.count,
                    items_per_page: parseInt(limit)
                }
            }
        });
    } catch (error) {
        console.error('Error fetching notifications by user:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching notifications',
            error: error.message
        });
    }
};

// Test notification endpoint (for development only)
const testNotification = async (req, res) => {
    try {
        if (process.env.NODE_ENV === 'production') {
            return res.status(403).json({
                success: false,
                message: 'Test notifications are not allowed in production'
            });
        }

        const userId = req.user.id;
        const { title, message, type = 'test' } = req.body;

        const notification = await notificationService.createNotification(userId, {
            title: title || '🧪 Test Notification',
            message: message || 'This is a test notification',
            type: type,
            priority: 'low'
        });

        res.json({
            success: true,
            message: 'Test notification sent successfully',
            data: notification
        });
    } catch (error) {
        console.error('Error sending test notification:', error);
        res.status(500).json({
            success: false,
            message: 'Error sending test notification',
            error: error.message
        });
    }
};

module.exports = {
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
}; 