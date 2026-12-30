const { User, Notification } = require('../models');
const { sendNotificationByEmail } = require('../utils/notificationHelper');

// Handle Gmail webhook for incoming emails
const handleGmailWebhook = async (req, res) => {
    try {
        console.log('=== Gmail Webhook Received ===');
        console.log('Request body:', JSON.stringify(req.body, null, 2));

        // Extract email data from Gmail webhook
        const emailData = extractEmailFromGmailWebhook(req.body);
        
        if (!emailData) {
            console.log('No valid email data found in webhook');
            return res.status(400).json({ message: 'Invalid email data' });
        }

        console.log('Extracted email data:', emailData);

        // Process the incoming email
        const result = await processIncomingEmail(req, emailData);
        
        res.json({
            success: true,
            message: 'Email processed successfully',
            notificationId: result.notificationId
        });

    } catch (error) {
        console.error('Error processing Gmail webhook:', error);
        res.status(500).json({
            success: false,
            message: 'Error processing email',
            error: error.message
        });
    }
};

// Manual email import for testing
const importEmailManually = async (req, res) => {
    try {
        const { from, to, subject, message, timestamp } = req.body;

        if (!from || !subject || !message) {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields: from, subject, message'
            });
        }

        const emailData = {
            from: from,
            to: to || process.env.EMAIL_FROM,
            subject: subject,
            message: message,
            timestamp: timestamp || new Date().toISOString()
        };

        console.log('=== Manual Email Import ===');
        console.log('Email data:', emailData);

        const result = await processIncomingEmail(req, emailData);

        res.json({
            success: true,
            message: 'Email imported successfully',
            notificationId: result.notificationId
        });

    } catch (error) {
        console.error('Error importing email manually:', error);
        res.status(500).json({
            success: false,
            message: 'Error importing email',
            error: error.message
        });
    }
};

// Get all imported emails
const getImportedEmails = async (req, res) => {
    try {
        const notifications = await Notification.findAll({
            where: {
                type: 'incoming_email'
            },
            order: [['created_at', 'DESC']],
            limit: 50
        });

        res.json(notifications);
    } catch (error) {
        console.error('Error fetching imported emails:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching imported emails',
            error: error.message
        });
    }
};

// Mark imported email as read
const markImportedEmailAsRead = async (req, res) => {
    try {
        const { id } = req.params;
        
        const notification = await Notification.findByPk(id);
        if (!notification) {
            return res.status(404).json({
                success: false,
                message: 'Email not found'
            });
        }

        notification.read_status = true;
        await notification.save();

        res.json({
            success: true,
            message: 'Email marked as read'
        });
    } catch (error) {
        console.error('Error marking email as read:', error);
        res.status(500).json({
            success: false,
            message: 'Error marking email as read',
            error: error.message
        });
    }
};

// Delete imported email
const deleteImportedEmail = async (req, res) => {
    try {
        const { id } = req.params;
        
        const notification = await Notification.findByPk(id);
        if (!notification) {
            return res.status(404).json({
                success: false,
                message: 'Email not found'
            });
        }

        await notification.destroy();

        res.json({
            success: true,
            message: 'Email deleted successfully'
        });
    } catch (error) {
        console.error('Error deleting email:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting email',
            error: error.message
        });
    }
};

// Helper function to extract email data from Gmail webhook
const extractEmailFromGmailWebhook = (webhookData) => {
    try {
        // Gmail webhook format may vary, this is a basic implementation
        // You might need to adjust based on actual Gmail webhook format
        
        if (webhookData.message && webhookData.message.data) {
            // Decode base64 data
            const decodedData = Buffer.from(webhookData.message.data, 'base64').toString();
            const emailData = JSON.parse(decodedData);
            
            return {
                from: emailData.from || emailData.sender,
                to: emailData.to || emailData.recipient,
                subject: emailData.subject,
                message: emailData.body || emailData.text || emailData.html,
                timestamp: emailData.timestamp || new Date().toISOString()
            };
        }
        
        // Fallback for different webhook formats
        return {
            from: webhookData.from || webhookData.sender,
            to: webhookData.to || webhookData.recipient,
            subject: webhookData.subject,
            message: webhookData.body || webhookData.text || webhookData.html || webhookData.message,
            timestamp: webhookData.timestamp || new Date().toISOString()
        };
    } catch (error) {
        console.error('Error extracting email from webhook:', error);
        return null;
    }
};

// Process incoming email and create notification
const processIncomingEmail = async (req, emailData) => {
    try {
        // Find super admin users to notify
        const superAdmins = await User.findAll({
            where: { role: 'superAdmin' },
            attributes: ['id', 'email']
        });

        if (superAdmins.length === 0) {
            throw new Error('No super admin users found');
        }

        const results = [];

        // Create notifications for all super admins
        for (const admin of superAdmins) {
            const notificationData = {
                title: `New Email: ${emailData.subject}`,
                message: `From: ${emailData.from}\n\n${emailData.message}`,
                type: 'incoming_email',
                email_sent: false,
                sender_email: emailData.from,
                sender_id: null
            };

            // Create notification in database
            const notification = await Notification.create({
                user_id: admin.id,
                title: notificationData.title,
                message: notificationData.message,
                type: notificationData.type,
                email_sent: notificationData.email_sent,
                sender_email: notificationData.sender_email,
                sender_id: notificationData.sender_id
            });

            // Send real-time notification
            const io = req.app.get('io');
            if (io) {
                io.to(admin.email).emit('notification', {
                    ...notificationData,
                    id: notification.id,
                    created_at: notification.created_at,
                    sender_email: notification.sender_email,
                    sender_id: notification.sender_id
                });
            }

            results.push({
                adminEmail: admin.email,
                notificationId: notification.id
            });
        }

        console.log('Processed incoming email for super admins:', results);
        return { notificationId: results[0]?.notificationId };

    } catch (error) {
        console.error('Error processing incoming email:', error);
        throw error;
    }
};

module.exports = {
    handleGmailWebhook,
    importEmailManually,
    getImportedEmails,
    markImportedEmailAsRead,
    deleteImportedEmail
}; 