const { User, Notification } = require('../models');

// Helper function to send notification by email
const sendNotificationByEmail = async (req, userEmail, notificationData) => {
    try {
        // Find user by email
        const user = await User.findOne({ where: { email: userEmail } });
        if (!user) {
            throw new Error(`User with email ${userEmail} not found`);
        }

        // Get sender info if available
        let sender_email = null;
        let sender_id = null;
        if (req.user) {
            sender_email = req.user.email;
            sender_id = req.user.id;
        }

        // Save to database
        const notification = await Notification.create({
            user_id: user.id,
            title: notificationData.title,
            message: notificationData.message,
            type: notificationData.type || 'info',
            email_sent: notificationData.email_sent || false,
            sender_email: notificationData.sender_email || sender_email,
            sender_id: notificationData.sender_id || sender_id
        });

        // Send real-time notification using email as room
        const io = req.app.get('io');
        if (io) {
            io.to(userEmail).emit('notification', {
                ...notificationData,
                id: notification.id,
                created_at: notification.created_at,
                sender_email: notification.sender_email,
                sender_id: notification.sender_id
            });
        }

        return notification;
    } catch (error) {
        console.error('Error sending notification by email:', error);
        throw error;
    }
};

// Helper function to send notification to multiple users
const sendNotificationToMultipleUsers = async (req, userEmails, notificationData) => {
    const results = [];
    
    for (const email of userEmails) {
        try {
            const notification = await sendNotificationByEmail(req, email, notificationData);
            results.push({ email, success: true, notification });
        } catch (error) {
            results.push({ email, success: false, error: error.message });
        }
    }
    
    return results;
};

// Helper function to send notification to all super admins
const sendNotificationToAllSuperAdmins = async (req, notificationData) => {
    try {
        const superAdmins = await User.findAll({
            where: { role: 'superAdmin' },
            attributes: ['email']
        });
        
        const emails = superAdmins.map(admin => admin.email);
        return await sendNotificationToMultipleUsers(req, emails, notificationData);
    } catch (error) {
        console.error('Error sending notification to all super admins:', error);
        throw error;
    }
};

module.exports = {
    sendNotificationByEmail,
    sendNotificationToMultipleUsers,
    sendNotificationToAllSuperAdmins
}; 