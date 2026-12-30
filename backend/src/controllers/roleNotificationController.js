const { Op } = require('sequelize');
const { 
    User, 
    Notification, 
    TeacherAdminDetail,
    SubAdminDetail,
    SuperAdminDetail,
    Classes,
    StudentEnrollment
} = require('../models');

// Get notifications based on user role and organizational hierarchy
const getRoleBasedNotifications = async (req, res) => {
    try {
        const userId = req.user.id;
        const userRole = req.user.role;
        
        let notifications = [];
        let organizationContext = null;

        switch (userRole) {
            case 'super_admin':
                // Super Admin sees ALL notifications across entire system
                notifications = await getAllSystemNotifications();
                break;
                
            case 'sub_admin':
                // Sub Admin sees organization-level notifications
                const subAdminDetail = await SubAdminDetail.findOne({
                    where: { user_id: userId }
                });
                
                if (subAdminDetail) {
                    organizationContext = subAdminDetail.organization_id;
                    notifications = await getOrganizationNotifications(organizationContext);
                }
                break;
                
            case 'teacher_admin':
                // Teacher Admin sees only their class-related notifications
                notifications = await getTeacherAdminNotifications(userId);
                break;
                
            default:
                notifications = [];
        }

        res.json({
            success: true,
            data: {
                notifications,
                role: userRole,
                organizationContext,
                notificationSettings: await getNotificationSettings(userId, userRole)
            }
        });
    } catch (error) {
        console.error('Error fetching role-based notifications:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch notifications'
        });
    }
};

// Create role-specific notification
const createRoleBasedNotification = async (req, res) => {
    try {
        const { title, message, type, targetRole, targetUsers, priority, organizationId } = req.body;
        const senderUserId = req.user.id;
        const senderRole = req.user.role;

        // Validate sender permissions
        if (!await canSendToTargetRole(senderRole, targetRole)) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to send notifications to this role'
            });
        }

        let recipients = [];

        if (targetUsers && targetUsers.length > 0) {
            // Specific users targeted
            recipients = targetUsers;
        } else {
            // Role-based targeting
            recipients = await getUsersByRoleAndContext(targetRole, organizationId, senderUserId);
        }

        const notifications = await Promise.all(
            recipients.map(async (recipientId) => {
                return await Notification.create({
                    title,
                    message,
                    type: type || 'info',
                    priority: priority || 'normal',
                    sender_id: senderUserId,
                    sender_role: senderRole,
                    recipient_id: recipientId,
                    target_role: targetRole,
                    organization_id: organizationId,
                    is_read: false,
                    created_at: new Date()
                });
            })
        );

        // Send email notifications based on role hierarchy
        await sendEmailNotifications(notifications, targetRole);

        res.json({
            success: true,
            data: {
                notificationsSent: notifications.length,
                notifications
            }
        });
    } catch (error) {
        console.error('Error creating role-based notification:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create notification'
        });
    }
};

// Update notification settings for role
const updateNotificationSettings = async (req, res) => {
    try {
        const userId = req.user.id;
        const userRole = req.user.role;
        const { emailNotifications, pushNotifications, reportNotifications, classUpdates } = req.body;

        // Teacher Admin has limited notification settings (no organization email)
        const allowedSettings = getAllowedNotificationSettings(userRole);
        
        const settings = {
            user_id: userId,
            email_notifications: allowedSettings.email ? emailNotifications : false,
            push_notifications: pushNotifications,
            report_notifications: reportNotifications,
            class_updates: classUpdates,
            organization_emails: allowedSettings.organizationEmail,
            role_restrictions: allowedSettings.restrictions
        };

        // Save or update settings (assuming we have a NotificationSettings model)
        await saveNotificationSettings(userId, settings);

        res.json({
            success: true,
            data: settings
        });
    } catch (error) {
        console.error('Error updating notification settings:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update notification settings'
        });
    }
};

// Helper functions
const getAllSystemNotifications = async () => {
    return await Notification.findAll({
        include: [
            {
                model: User,
                as: 'sender',
                attributes: ['id', 'username', 'email']
            }
        ],
        order: [['created_at', 'DESC']],
        limit: 50
    });
};

const getOrganizationNotifications = async (organizationId) => {
    return await Notification.findAll({
        where: {
            [Op.or]: [
                { organization_id: organizationId },
                { target_role: { [Op.in]: ['sub_admin', 'teacher_admin'] } }
            ]
        },
        include: [
            {
                model: User,
                as: 'sender',
                attributes: ['id', 'username', 'email']
            }
        ],
        order: [['created_at', 'DESC']],
        limit: 50
    });
};

const getTeacherAdminNotifications = async (teacherAdminId) => {
    // Get notifications related to teacher admin's classes and students
    const teacherClasses = await Classes.findAll({
        where: { teacher_admin_id: teacherAdminId },
        attributes: ['class_id']
    });

    const classIds = teacherClasses.map(c => c.class_id);

    return await Notification.findAll({
        where: {
            [Op.or]: [
                { recipient_id: teacherAdminId },
                { target_role: 'teacher_admin' },
                { 
                    type: 'class_update',
                    message: { [Op.like]: `%${classIds.join('%')}%` }
                }
            ]
        },
        include: [
            {
                model: User,
                as: 'sender',
                attributes: ['id', 'username', 'email']
            }
        ],
        order: [['created_at', 'DESC']],
        limit: 30
    });
};

const canSendToTargetRole = async (senderRole, targetRole) => {
    const roleHierarchy = {
        'super_admin': ['super_admin', 'sub_admin', 'teacher_admin', 'teacher', 'student'],
        'sub_admin': ['sub_admin', 'teacher_admin', 'teacher', 'student'],
        'teacher_admin': ['teacher', 'student']
    };

    return roleHierarchy[senderRole]?.includes(targetRole) || false;
};

const getUsersByRoleAndContext = async (targetRole, organizationId, senderUserId) => {
    let whereCondition = { role: targetRole };
    
    if (targetRole === 'teacher_admin' && organizationId) {
        // Filter teacher admins by organization
        const teacherAdmins = await TeacherAdminDetail.findAll({
            where: { organization: organizationId },
            attributes: ['user_id']
        });
        whereCondition.id = { [Op.in]: teacherAdmins.map(ta => ta.user_id) };
    }

    const users = await User.findAll({
        where: whereCondition,
        attributes: ['id']
    });

    return users.map(u => u.id);
};

const getNotificationSettings = async (userId, userRole) => {
    // Default settings based on role
    const defaultSettings = {
        super_admin: {
            emailNotifications: true,
            organizationEmails: true,
            pushNotifications: true,
            reportNotifications: true,
            systemAlerts: true
        },
        sub_admin: {
            emailNotifications: true,
            organizationEmails: true,
            pushNotifications: true,
            reportNotifications: true,
            systemAlerts: false
        },
        teacher_admin: {
            emailNotifications: false, // No organization email access
            organizationEmails: false,
            pushNotifications: true,
            reportNotifications: true,
            classUpdates: true
        }
    };

    return defaultSettings[userRole] || defaultSettings.teacher_admin;
};

const getAllowedNotificationSettings = (userRole) => {
    const settings = {
        super_admin: {
            email: true,
            organizationEmail: true,
            restrictions: []
        },
        sub_admin: {
            email: true,
            organizationEmail: true,
            restrictions: ['no_system_admin']
        },
        teacher_admin: {
            email: false, // Cannot access organization email
            organizationEmail: false,
            restrictions: ['no_organization_email', 'class_level_only']
        }
    };

    return settings[userRole] || settings.teacher_admin;
};

const sendEmailNotifications = async (notifications, targetRole) => {
    // Only send emails for Super Admin and Sub Admin roles
    const emailEnabledRoles = ['super_admin', 'sub_admin'];
    
    if (!emailEnabledRoles.includes(targetRole)) {
        console.log(`Email notifications disabled for role: ${targetRole}`);
        return;
    }

    // Email sending logic would go here
    console.log(`Sending email notifications to ${targetRole} users:`, notifications.length);
};

const saveNotificationSettings = async (userId, settings) => {
    // Save to database - assuming NotificationSettings model exists
    // This would be implemented based on your schema
    console.log(`Saving notification settings for user ${userId}:`, settings);
};

module.exports = {
    getRoleBasedNotifications,
    createRoleBasedNotification,
    updateNotificationSettings
}; 