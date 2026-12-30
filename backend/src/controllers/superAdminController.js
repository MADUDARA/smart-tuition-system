const bcrypt = require('bcryptjs');
const { User, SuperAdminDetail, Notification } = require('../models');
const sequelize = require('../config/database');
const path = require('path');
const { sendNotificationByEmail } = require('../utils/notificationHelper');

// Function to generate a unique ID for super admin users
const generateSuperAdminId = async () => {
    try {
        // Get the last super admin ID from the database
        const lastSuperAdmin = await User.findOne({
            where: { role: 'superAdmin' },
            order: [['id', 'DESC']]
        });

        if (!lastSuperAdmin) {
            return 'Gen_Super-admin_001';
        }

        // Extract the number from the last ID
        const lastId = lastSuperAdmin.id;
        const match = lastId.match(/Gen_Super-admin_(\d+)/);

        if (!match) {
            return 'Gen_Super-admin_001';
        }

        const lastNumber = parseInt(match[1]);
        const nextNumber = lastNumber + 1;
        return `Gen_Super-admin_${nextNumber.toString().padStart(3, '0')}`;
    } catch (error) {
        console.error('Error generating super admin ID:', error);
        throw error;
    }
};

// Register a new super admin
const registerSuperAdmin = async (req, res) => {
    const transaction = await sequelize.transaction();

    try {
        console.log('=== Starting Super Admin Registration ===');
        console.log('Received request body:', req.body);
        console.log('Received file:', req.file);

        const { name, email, password, phone, address } = req.body;

        // Validate required fields
        if (!name || !email || !password || !phone || !address) {
            await transaction.rollback();
            return res.status(400).json({ message: 'All fields are required' });
        }

        // Check if user already exists with any role
        const existingUser = await User.findOne({
            where: { email },
            include: [{ model: SuperAdminDetail, as: 'superAdminDetail' }],
            transaction
        });

        if (existingUser) {
            await transaction.rollback();
            return res.status(400).json({
                message: `Email already registered as ${existingUser.role}`,
                existingRole: existingUser.role
            });
        }

        // Generate a unique ID for the user
        const userId = await generateSuperAdminId();

        // Hash the password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create user within transaction
        const user = await User.create({
            id: userId,
            name,
            email,
            password: hashedPassword,
            role: 'superAdmin',
            phone
        }, { transaction });

        // Create super admin details
        const superAdminDetail = await SuperAdminDetail.create({
            user_id: userId,
            address,
            id_card_path: req.file ? path.join('uploads', req.file.filename) : null,
            access_level: 'full'
        }, { transaction });

        await transaction.commit();

        console.log('Super admin created successfully:', {
            id: user.id,
            email: user.email,
            role: user.role
        });

        res.status(201).json({
            message: 'Super admin registered successfully',
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                phone: user.phone,
                address: superAdminDetail.address,
                id_card_path: superAdminDetail.id_card_path,
                access_level: superAdminDetail.access_level
            }
        });
    } catch (error) {
        await transaction.rollback();
        console.error('Error registering super admin:', error);
        res.status(500).json({
            message: 'Error registering super admin',
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};

// Get all super admins
const getSuperAdmins = async (req, res) => {
    try {
        console.log('Fetching all super admins');
        const superAdmins = await User.findAll({
            where: { role: 'superAdmin' },
            include: [{
                model: SuperAdminDetail,
                as: 'superAdminDetail'
            }],
            attributes: ['id', 'name', 'email', 'phone', 'created_at', 'updated_at']
        });

        console.log('Raw super admins data:', JSON.stringify(superAdmins, null, 2));

        // Format the data for the frontend
        const formattedSuperAdmins = superAdmins.map(superAdmin => {
            const superAdminData = superAdmin.toJSON();
            return {
                id: superAdminData.id,
                name: superAdminData.name,
                email: superAdminData.email,
                phone: superAdminData.phone || '',
                countryCode: '+94', // Default country code
                address: superAdminData.superAdminDetail?.address || '',
                created_at: superAdminData.created_at,
                updated_at: superAdminData.updated_at,
                id_card_path: superAdminData.superAdminDetail?.id_card_path || null,
                access_level: superAdminData.superAdminDetail?.access_level || 'full'
            };
        });

        res.json(formattedSuperAdmins);
    } catch (error) {
        console.error('Error fetching super admins:', error);
        res.status(500).json({
            message: 'Error fetching super admins',
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};

// Update super admin
const updateSuperAdmin = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, email, phone, address } = req.body;
        console.log('Updating super admin:', { id, name, email, phone, address });

        const user = await User.findOne({
            where: { id, role: 'superAdmin' },
            include: [{
                model: SuperAdminDetail,
                as: 'superAdminDetail'
            }]
        });

        if (!user) {
            console.log('Super admin not found:', id);
            return res.status(404).json({ message: 'Super admin not found' });
        }

        // Update user details
        await user.update({ name, email });
        console.log('User details updated');

        // Update super admin details
        await user.superAdminDetail.update({
            address,
            id_card_path: req.file ? path.join('uploads', req.file.filename) : user.superAdminDetail.id_card_path
        });
        console.log('Super admin details updated');

        res.json({
            message: 'Super admin updated successfully',
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                phone: user.phone,
                address: user.superAdminDetail.address,
                id_card_path: user.superAdminDetail.id_card_path,
                access_level: user.superAdminDetail.access_level
            }
        });
    } catch (error) {
        console.error('Error updating super admin:', error);
        res.status(500).json({
            message: 'Error updating super admin',
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};

// Delete super admin
const deleteSuperAdmin = async (req, res) => {
    const transaction = await sequelize.transaction();

    try {
        const { id } = req.params;

        // Find the super admin
        const superAdmin = await User.findOne({
            where: { id, role: 'superAdmin' },
            include: [{ model: SuperAdminDetail, as: 'superAdminDetail' }],
            transaction
        });

        if (!superAdmin) {
            await transaction.rollback();
            return res.status(404).json({ message: 'Super admin not found' });
        }

        // Delete super admin details first
        if (superAdmin.superAdminDetail) {
            await superAdmin.superAdminDetail.destroy({ transaction });
        }

        // Delete the user
        await superAdmin.destroy({ transaction });

        await transaction.commit();

        res.json({ message: 'Super admin deleted successfully' });
    } catch (error) {
        await transaction.rollback();
        console.error('Error deleting super admin:', error);
        res.status(500).json({
            message: 'Error deleting super admin',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Get dashboard stats for super admin
const getDashboardStats = async (req, res) => {
    try {
        const totalSuperAdmins = await User.count({
            where: { role: 'superAdmin' }
        });

        const activeSuperAdmins = await User.count({
            where: { 
                role: 'superAdmin',
                status: 'active'
            }
        });

        res.json({
            totalSuperAdmins,
            activeSuperAdmins,
            inactiveSuperAdmins: totalSuperAdmins - activeSuperAdmins
        });
    } catch (error) {
        console.error('Error fetching super admin dashboard stats:', error);
        res.status(500).json({
            message: 'Error fetching dashboard stats',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

// Get all notifications for a user
const getNotifications = async (req, res) => {
    try {
        // Get user ID from JWT token
        const userId = req.user?.id;
        
        if (!userId) {
            return res.status(401).json({
                message: 'User not authenticated'
            });
        }
        
        const notifications = await Notification.findAll({
            where: { user_id: userId },
            order: [['created_at', 'DESC']],
            limit: 50 // Get last 50 notifications
        });

        res.json(notifications);
    } catch (error) {
        console.error('Error fetching notifications:', error);
        res.status(500).json({
            message: 'Error fetching notifications',
            error: error.message
        });
    }
};

// Mark notification as read
const markNotificationAsRead = async (req, res) => {
    try {
        const { notificationId } = req.params;
        const userId = req.user?.id;

        if (!userId) {
            return res.status(401).json({
                message: 'User not authenticated'
            });
        }

        const notification = await Notification.findOne({
            where: { id: notificationId, user_id: userId }
        });

        if (!notification) {
            return res.status(404).json({ message: 'Notification not found' });
        }

        notification.read_status = true;
        await notification.save();

        res.json({ message: 'Notification marked as read' });
    } catch (error) {
        console.error('Error marking notification as read:', error);
        res.status(500).json({
            message: 'Error marking notification as read',
            error: error.message
        });
    }
};

// Mark all notifications as read
const markAllNotificationsAsRead = async (req, res) => {
    try {
        const userId = req.user?.id;

        if (!userId) {
            return res.status(401).json({
                message: 'User not authenticated'
            });
        }

        await Notification.update(
            { read_status: true },
            { where: { user_id: userId, read_status: false } }
        );

        res.json({ message: 'All notifications marked as read' });
    } catch (error) {
        console.error('Error marking all notifications as read:', error);
        res.status(500).json({
            message: 'Error marking all notifications as read',
            error: error.message
        });
    }
};

// Send notification function that saves to database and emits real-time
const sendNotification = async (req, userEmail, notificationData) => {
    return await sendNotificationByEmail(req, userEmail, notificationData);
};

// Test notification endpoint removed to prevent hardcoded notifications

// Get notifications by email (for testing purposes)
const getNotificationsByEmail = async (req, res) => {
    try {
        const { email } = req.params;
        
        // Find user by email
        const user = await User.findOne({ where: { email } });
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        
        const notifications = await Notification.findAll({
            where: { user_id: user.id },
            order: [['created_at', 'DESC']],
            limit: 50
        });

        res.json(notifications);
    } catch (error) {
        console.error('Error fetching notifications by email:', error);
        res.status(500).json({
            message: 'Error fetching notifications',
            error: error.message
        });
    }
};

module.exports = {
    registerSuperAdmin,
    getSuperAdmins,
    updateSuperAdmin,
    deleteSuperAdmin,
    getDashboardStats,
    getNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    sendNotification,
    getNotificationsByEmail
}; 