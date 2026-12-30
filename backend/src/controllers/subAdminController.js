const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs').promises;
const { User, SubAdminDetail, SubAdminBankAccount, Activity, Notification } = require('../models');
const sequelize = require('../config/database');
const { sendEmail, testEmailConfig, checkEnvironment } = require('../services/emailService');

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '../../uploads');
fs.mkdir(uploadsDir, { recursive: true }).catch(console.error);

// Function to generate a unique ID for users
const generateUserId = async () => {
    try {
        // Get the last sub-admin ID from the database
        const lastSubAdmin = await User.findOne({
            where: { role: 'subAdmin' },
            order: [['id', 'DESC']]
        });

        if (!lastSubAdmin) {
            return 'Gen_Sub-admin_001';
        }

        // Extract the number from the last ID
        const lastId = lastSubAdmin.id;
        const match = lastId.match(/Gen_Sub-admin_(\d+)/);

        if (!match) {
            return 'Gen_Sub-admin_001';
        }

        const lastNumber = parseInt(match[1]);
        const nextNumber = lastNumber + 1;
        return `Gen_Sub-admin_${nextNumber.toString().padStart(3, '0')}`;
    } catch (error) {
        console.error('Error generating user ID:', error);
        throw error;
    }
};

// Function to send welcome email
const sendWelcomeEmail = async (email, name, password) => {
    const subject = 'Welcome to Smart Tuition System - Your Account Details';
    const htmlContent = `
        <div style="font-family: Arial, sans-serif; padding: 30px; max-width: 600px; margin: 0 auto; background-color: #f9f9f9; border-radius: 10px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            <div style="text-align: center; margin-bottom: 30px;">
                <h1 style="color: #1976d2; margin: 0; font-size: 24px;">Smart Tuition System</h1>
                <p style="color: #666; margin-top: 10px;">Welcome to our platform!</p>
            </div>
            
            <div style="background-color: white; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
                <h2 style="color: #333; margin-top: 0;">Welcome, ${name}!</h2>
                <p style="color: #666; line-height: 1.6;">Your account has been successfully created. Below are your login credentials:</p>
                
                <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0;">
                    <p style="margin: 5px 0;"><strong style="color: #333;">Email:</strong> <span style="color: #1976d2;">${email}</span></p>
                    <p style="margin: 5px 0;"><strong style="color: #333;">Password:</strong> <span style="color: #1976d2;">${password}</span></p>
                </div>
                
                <p style="color: #666; line-height: 1.6;">For security reasons, please change your password after your first login.</p>
            </div>
            
            <div style="text-align: center; color: #666; font-size: 14px; margin-top: 30px;">
                <p style="margin: 5px 0;">This is an automated message, please do not reply.</p>
                <p style="margin: 5px 0;">If you have any questions, please contact the system administrator.</p>
            </div>
            
            <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
                <p style="color: #999; font-size: 12px;">© ${new Date().getFullYear()} Smart Tuition System. All rights reserved.</p>
            </div>
        </div>
    `;

    return sendEmail(email, subject, htmlContent);
};

const registerSubAdmin = async (req, res) => {
    const transaction = await sequelize.transaction();

    try {
        console.log('=== Starting Sub-Admin Registration ===');
        console.log('Received request body:', req.body);
        console.log('Received files:', req.files);

        const { name, email, password, phone, address } = req.body;

        // Validate required fields
        if (!name || !email || !password || !phone || !address) {
            await transaction.rollback();
            return res.status(400).json({ message: 'All fields are required' });
        }

        // Check if user already exists with any role
        console.log('Checking for existing user with email:', email);
        const existingUser = await User.findOne({
            where: { email },
            include: [{ model: SubAdminDetail, as: 'subAdminDetail' }],
            transaction
        });

        if (existingUser) {
            console.log('Found existing user:', {
                id: existingUser.id,
                email: existingUser.email,
                role: existingUser.role
            });
            await transaction.rollback();
            return res.status(400).json({
                message: `Email already registered as ${existingUser.role}`,
                existingRole: existingUser.role
            });
        }
        
        console.log('No existing user found, proceeding with registration');

        // Generate a unique ID for the user
        const userId = await generateUserId();
        console.log('Generated user ID:', userId);

        // Create user within transaction
        console.log('Creating user with data:', {
            id: userId,
            name,
            email,
            password: '***',
            role: 'subAdmin',
            phone
        });
        
        const user = await User.create({
            id: userId,
            name,
            email,
            password: password,
            role: 'subAdmin',
            phone
        }, { transaction });
        
        console.log('User created successfully:', user.id);

        // Check if sub-admin details already exist for this user
        const existingDetails = await SubAdminDetail.findOne({
            where: { user_id: userId },
            transaction
        });

        if (existingDetails) {
            await transaction.rollback();
            return res.status(400).json({
                message: 'Sub-admin details already exist for this user'
            });
        }

        // Handle file uploads
        let profilePicturePath = null;
        let idCardPath = null;

        if (req.files) {
            console.log('Files received:', Object.keys(req.files));
            
            // Handle profile picture
            if (req.files.profile_picture) {
                console.log('Profile picture received:', req.files.profile_picture[0].originalname);
                profilePicturePath = `uploads/${req.files.profile_picture[0].filename}`;
            }
            
            // Handle ID card
            if (req.files.id_card) {
                console.log('ID card received:', req.files.id_card[0].originalname);
                idCardPath = `uploads/${req.files.id_card[0].filename}`;
            } else {
                console.log('No ID card found in req.files');
            }
        } else {
            console.log('No files received in request');
        }

        // Create sub-admin details within transaction
        console.log('Creating sub-admin details with data:', {
            user_id: userId,
            address,
            profile_picture_path: profilePicturePath,
            id_card_path: idCardPath
        });
        
        const subAdminDetail = await SubAdminDetail.create({
            user_id: userId,
            address,
            profile_picture_path: profilePicturePath,
            id_card_path: idCardPath
        }, { transaction });
        
        console.log('Sub-admin details created successfully:', subAdminDetail.id);

        // Check email configuration
        console.log('\nChecking email configuration before sending welcome email...');
        const envCheck = checkEnvironment();

        if (!envCheck.hasApiKey || !envCheck.hasEmailFrom || !envCheck.isValidFormat) {
            console.error('Email configuration is invalid. Please check your .env file settings.');
        }

        // Send welcome email
        console.log('\nAttempting to send welcome email...');
        try {
            const emailResult = await sendWelcomeEmail(email, name, password);
            console.log('Welcome email result:', emailResult);

            if (!emailResult.success) {
                console.error('Failed to send welcome email:', emailResult.error);
                if (emailResult.details) {
                    console.error('Error details:', emailResult.details);
                }
            }
        } catch (emailError) {
            console.error('Error sending welcome email:', emailError);
            console.error('Error stack:', emailError.stack);
        }

        // Commit the transaction
        await transaction.commit();

        // Return the created sub-admin without sensitive information
        res.status(201).json({
            message: 'Sub-admin registered successfully',
            subAdmin: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                phone: user.phone,
                address: subAdminDetail.address,
                profile_picture_path: subAdminDetail.profile_picture_path,
                id_card_path: subAdminDetail.id_card_path
            }
        });
    } catch (error) {
        await transaction.rollback();
        console.error('=== ERROR REGISTERING SUB-ADMIN ===');
        console.error('Error type:', error.constructor.name);
        console.error('Error message:', error.message);
        console.error('Error stack:', error.stack);
        
        if (error.name === 'SequelizeValidationError') {
            console.error('Validation errors:', error.errors);
        }
        
        if (error.name === 'SequelizeUniqueConstraintError') {
            console.error('Unique constraint error:', error.fields);
        }
        
        res.status(500).json({
            message: 'Error registering sub-admin',
            error: error.message,
            details: error.name === 'SequelizeValidationError' ? error.errors : undefined,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};

const getSubAdmins = async (req, res) => {
    try {
        console.log('Fetching all sub-admins');
        const subAdmins = await User.findAll({
            where: { role: 'subAdmin' },
            include: [{
                model: SubAdminDetail,
                as: 'subAdminDetail'
            }],
            attributes: ['id', 'name', 'email', 'phone', 'created_at', 'updated_at']
        });

        console.log('Raw sub-admins data:', JSON.stringify(subAdmins, null, 2));

        const normalizeUploadPath = (rawPath) => {
            if (!rawPath) return null;
            const clean = String(rawPath).replace(/\\/g, '/');
            const idx = clean.toLowerCase().lastIndexOf('uploads/');
            return idx >= 0 ? clean.slice(idx) : clean.replace(/^\/+/, '');
        };

        // Format the data for the frontend
        const formattedSubAdmins = subAdmins.map(subAdmin => {
            const subAdminData = subAdmin.toJSON();
            const profilePic = normalizeUploadPath(subAdminData.subAdminDetail?.profile_picture_path);
            const idCard = normalizeUploadPath(subAdminData.subAdminDetail?.id_card_path);
            return {
                id: subAdminData.id,
                name: subAdminData.name,
                email: subAdminData.email,
                phone: subAdminData.phone || subAdminData.subAdminDetail?.phone || '',
                countryCode: '+94', // Default country code
                address: subAdminData.subAdminDetail?.address || '',
                created_at: subAdminData.created_at,
                updated_at: subAdminData.updated_at,
                profile_picture_path: profilePic,
                profile_picture: profilePic,
                id_card_path: idCard
            };
        });

        res.json(formattedSubAdmins);
    } catch (error) {
        console.error('Error fetching sub-admins:', error);
        res.status(500).json({
            message: 'Error fetching sub-admins',
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};

const updateSubAdmin = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, email, phone, address } = req.body;
        console.log('Updating sub-admin:', { id, name, email, phone, address });

        const user = await User.findOne({
            where: { id, role: 'subAdmin' },
            include: [{
                model: SubAdminDetail,
                as: 'subAdminDetail'
            }]
        });

        if (!user) {
            console.log('Sub-admin not found:', id);
            return res.status(404).json({ message: 'Sub-admin not found' });
        }

        // Update user details (only update password if a new non-empty password was provided)
        const userUpdatePayload = { name, email, phone };
        if (req.body.password && String(req.body.password).trim().length > 0) {
            userUpdatePayload.password = String(req.body.password).trim();
        }
        await user.update(userUpdatePayload);
        console.log('User details updated');

        // Handle file uploads
        let profilePicturePath = user.subAdminDetail.profile_picture_path;
        let idCardPath = user.subAdminDetail.id_card_path;

        if (req.files) {
            // Handle profile picture
            if (req.files.profile_picture) {
                profilePicturePath = `uploads/${req.files.profile_picture[0].filename}`;
            }
            
            // Handle ID card
            if (req.files.id_card) {
                idCardPath = `uploads/${req.files.id_card[0].filename}`;
            }
        }

        // Update sub-admin details
        await user.subAdminDetail.update({
            phone,
            address,
            profile_picture_path: profilePicturePath,
            id_card_path: idCardPath
        });
        console.log('Sub-admin details updated');

        res.json({
            message: 'Sub-admin updated successfully',
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                phone: user.subAdminDetail.phone,
                address: user.subAdminDetail.address,
                profile_picture_path: user.subAdminDetail.profile_picture_path,
                id_card_path: user.subAdminDetail.id_card_path
            }
        });
    } catch (error) {
        console.error('Error updating sub-admin:', error);
        res.status(500).json({
            message: 'Error updating sub-admin',
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};

const deleteSubAdmin = async (req, res) => {
    const transaction = await sequelize.transaction();

    try {
        const { id } = req.params;

        // Find the sub-admin
        const subAdmin = await User.findOne({
            where: { id, role: 'subAdmin' },
            include: [
                { model: SubAdminDetail, as: 'subAdminDetail' },
                { model: SubAdminBankAccount, as: 'subAdminBankAccount' }
            ],
            transaction
        });

        if (!subAdmin) {
            await transaction.rollback();
            return res.status(404).json({ message: 'Sub-admin not found' });
        }

        // Delete all related records in proper order to avoid foreign key constraints
        console.log(`Starting deletion process for sub-admin: ${id}`);
        
        // 1. Delete notification records
        const deletedNotifications = await Notification.destroy({
            where: { user_id: id },
            transaction
        });
        console.log(`Deleted ${deletedNotifications} notification records`);

        // 2. Delete activity records
        const deletedActivities = await Activity.destroy({
            where: { user_id: id },
            transaction
        });
        console.log(`Deleted ${deletedActivities} activity records`);

        // 3. Delete sub-admin bank account (if exists)
        if (subAdmin.subAdminBankAccount) {
            await subAdmin.subAdminBankAccount.destroy({ transaction });
            console.log('Deleted sub-admin bank account from association');
        }

        // Also delete any bank accounts that might not be loaded in the include
        const deletedBankAccounts = await SubAdminBankAccount.destroy({
            where: { user_id: id },
            transaction
        });
        console.log(`Deleted ${deletedBankAccounts} bank account records`);

        // 4. Delete sub-admin details
        if (subAdmin.subAdminDetail) {
            await subAdmin.subAdminDetail.destroy({ transaction });
            console.log('Deleted sub-admin details');
        }

        // 5. Finally, delete the user
        await subAdmin.destroy({ transaction });
        console.log(`Successfully deleted sub-admin user: ${id}`);

        await transaction.commit();

        res.json({ message: 'Sub-admin deleted successfully' });
    } catch (error) {
        await transaction.rollback();
        console.error('Error deleting sub-admin:', error);
        res.status(500).json({
            message: 'Error deleting sub-admin',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

const getDashboardStats = async (req, res) => {
    try {
        // Get counts from the database (only valid users with detail records)
        const totalStudents = await User.count({
            where: { role: 'student' },
            include: [{ model: sequelize.models.StudentDetail, as: 'studentDetail', required: true }],
            distinct: true
        });
        const totalTeachers = await User.count({
            where: { role: 'teacher' },
            include: [{ model: sequelize.models.TeacherDetail, as: 'teacherDetail', required: true }],
            distinct: true
        });
        const totalClasses = await sequelize.models.Classes.count();
        
        // Calculate total revenue (you may need to adjust this based on your financial model)
        const totalRevenue = 0; // Placeholder - implement based on your financial data structure

        res.json({
            totalStudents,
            totalTeachers,
            totalClasses,
            totalRevenue
        });
    } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        res.status(500).json({
            message: 'Error fetching dashboard stats',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

const getRecentActivities = async (req, res) => {
    try {
        console.log('Fetching recent activities for sub admin');

        // Get recent activities from the database (excluding super admin activities)
        const activities = await sequelize.query(`
            SELECT 
                a.id,
                a.user_name,
                a.user_role,
                a.action_type,
                a.entity_type,
                a.entity_name,
                a.description,
                a.created_at as timestamp
            FROM activities a
            WHERE a.created_at >= NOW() - INTERVAL '7 days'
            AND a.user_role != 'superAdmin'
            ORDER BY a.created_at DESC
            LIMIT 10
        `, {
            type: sequelize.QueryTypes.SELECT
        });

        // Format activities for frontend
        const formattedActivities = activities.map(activity => ({
            id: activity.id,
            title: getActivityTitle(activity.action_type, activity.entity_type, activity.user_name),
            description: activity.description,
            type: getActivityType(activity.action_type, activity.entity_type),
            timestamp: activity.timestamp,
            user_name: activity.user_name,
            user_role: activity.user_role,
            entity_name: activity.entity_name
        }));

        console.log('Recent activities found:', formattedActivities.length);

        res.json(formattedActivities);
    } catch (error) {
        console.error('Error fetching recent activities:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};

const getAllActivities = async (req, res) => {
    try {
        console.log('Fetching all activities for sub admin with filters');

        const { page = 1, limit = 20, userRole, actionType, entityType, dateRange = '7' } = req.query;
        const offset = (page - 1) * limit;

        // Build WHERE clause based on filters
        let whereClause = "WHERE a.user_role != 'superAdmin'";
        const params = [];

        if (userRole) {
            whereClause += " AND a.user_role = ?";
            params.push(userRole);
        }

        if (actionType) {
            whereClause += " AND a.action_type = ?";
            params.push(actionType);
        }

        if (entityType) {
            whereClause += " AND a.entity_type = ?";
            params.push(entityType);
        }

        if (dateRange && dateRange !== 'all') {
            whereClause += " AND a.created_at >= NOW() - INTERVAL ? DAYS";
            params.push(parseInt(dateRange));
        }

        // Get total count
        const countQuery = `
            SELECT COUNT(*) as total
            FROM activities a
            ${whereClause}
        `;
        
        const countResult = await sequelize.query(countQuery, {
            replacements: params,
            type: sequelize.QueryTypes.SELECT
        });
        
        const totalActivities = countResult[0].total;
        const totalPages = Math.ceil(totalActivities / limit);

        // Get activities with pagination
        const activitiesQuery = `
            SELECT 
                a.id,
                a.user_name,
                a.user_role,
                a.action_type,
                a.entity_type,
                a.entity_name,
                a.description,
                a.created_at as timestamp
            FROM activities a
            ${whereClause}
            ORDER BY a.created_at DESC
            LIMIT ? OFFSET ?
        `;

        const activities = await sequelize.query(activitiesQuery, {
            replacements: [...params, parseInt(limit), offset],
            type: sequelize.QueryTypes.SELECT
        });

        // Format activities for frontend
        const formattedActivities = activities.map(activity => ({
            id: activity.id,
            title: getActivityTitle(activity.action_type, activity.entity_type, activity.user_name),
            description: activity.description,
            type: getActivityType(activity.action_type, activity.entity_type),
            timestamp: activity.timestamp,
            user_name: activity.user_name,
            user_role: activity.user_role,
            entity_name: activity.entity_name
        }));

        console.log(`Activities found: ${formattedActivities.length} of ${totalActivities}`);

        res.json({
            activities: formattedActivities,
            totalActivities,
            totalPages,
            currentPage: parseInt(page),
            limit: parseInt(limit)
        });
    } catch (error) {
        console.error('Error fetching all activities:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};

// Helper function to generate activity titles
const getActivityTitle = (actionType, entityType, userName) => {
    const actionMap = {
        'create': 'Created',
        'update': 'Updated',
        'delete': 'Deleted',
        'login': 'Logged In',
        'logout': 'Logged Out',
        'approve': 'Approved',
        'reject': 'Rejected'
    };

    const entityMap = {
        'user': 'User',
        'class': 'Class',
        'student': 'Student',
        'teacher': 'Teacher',
        'material': 'Material',
        'attendance': 'Attendance',
        'payment': 'Payment',
        'question_paper': 'Question Paper'
    };

    const action = actionMap[actionType] || actionType;
    const entity = entityMap[entityType] || entityType;

    return `${action} ${entity}`;
};

// Helper function to determine activity type for UI styling
const getActivityType = (actionType, entityType) => {
    if (actionType === 'create') return 'registration';
    if (actionType === 'update') return 'class';
    if (actionType === 'delete') return 'delete';
    if (actionType === 'approve') return 'approval';
    if (actionType === 'reject') return 'rejection';
    if (actionType === 'login' || actionType === 'logout') return 'login';
    
    return 'general';
};

module.exports = {
    registerSubAdmin,
    getSubAdmins,
    updateSubAdmin,
    deleteSubAdmin,
    getDashboardStats,
    getRecentActivities,
    getAllActivities
}; 
