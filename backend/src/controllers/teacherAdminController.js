const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs').promises;
const { User, TeacherAdminDetail, Notification } = require('../models');
const sequelize = require('../config/database');
const { sendEmail, testEmailConfig, checkEnvironment } = require('../services/emailService');

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '../../uploads');
fs.mkdir(uploadsDir, { recursive: true }).catch(console.error);

// Function to generate a unique ID for teacher admins
const generateUserId = async () => {
    try {
        // Get the last teacher admin ID from the database
        const lastTeacherAdmin = await User.findOne({
            where: { role: 'teachersAdmin' },
            order: [['id', 'DESC']]
        });

        if (!lastTeacherAdmin) {
            return 'Gen_Teacher-admin_001';
        }

        // Extract the number from the last ID
        const lastId = lastTeacherAdmin.id;
        const match = lastId.match(/Gen_Teacher-admin_(\d+)/);

        if (!match) {
            return 'Gen_Teacher-admin_001';
        }

        const lastNumber = parseInt(match[1]);
        const nextNumber = lastNumber + 1;
        return `Gen_Teacher-admin_${nextNumber.toString().padStart(3, '0')}`;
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
                <p style="color: #666; line-height: 1.6;">Your Teacher Admin account has been successfully created. Below are your login credentials:</p>
                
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

const ORG_EMAIL = process.env.ORG_EMAIL || 'org@example.com';

// Send confirmation email to teacher and org
const sendConfirmationEmail = async (teacherAdmin, confirmUrl, rejectUrl) => {
    const subject = 'Teacher Admin Confirmation Request';
    const htmlContent = `
        <div style="font-family: Arial, sans-serif; padding: 30px; max-width: 600px; margin: 0 auto; background-color: #f9f9f9; border-radius: 10px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            <h2 style="color: #1976d2;">Teacher Admin Confirmation Needed</h2>
            <p>A new Teacher Admin has been added and requires your confirmation:</p>
            <ul>
                <li><strong>Name:</strong> ${teacherAdmin.name}</li>
                <li><strong>Email:</strong> ${teacherAdmin.email}</li>
                <li><strong>Phone:</strong> ${teacherAdmin.phone}</li>
            </ul>
            <div style="margin: 30px 0; text-align: center;">
                <a href="${confirmUrl}" style="background: #2e7d32; color: #fff; padding: 10px 20px; border-radius: 5px; text-decoration: none; margin-right: 10px;">Confirm</a>
                <a href="${rejectUrl}" style="background: #d32f2f; color: #fff; padding: 10px 20px; border-radius: 5px; text-decoration: none;">Reject</a>
            </div>
            <p style="color: #888; font-size: 12px;">This is an automated message from Smart Tuition System.</p>
        </div>
    `;
    // Send to teacher's email
    await sendEmail(teacherAdmin.email, subject, htmlContent);
    // Optionally, also send to org email
    if (ORG_EMAIL && ORG_EMAIL !== teacherAdmin.email) {
        await sendEmail(ORG_EMAIL, subject, htmlContent);
    }
};

const { notifySubAdminAction, resolveRelatedTeacherIds } = require('../services/subAdminAuditNotificationService');

const registerTeacherAdmin = async (req, res) => {
    try {
        console.log('=== Starting Teacher Admin Registration ===');
        console.log('Received request body:', req.body);
        console.log('Received file:', req.file);

        const { name, email, password, phone, address } = req.body;

        // Validate required fields
        if (!name || !email || !password || !phone || !address) {
            return res.status(400).json({ message: 'All fields are required' });
        }

        // Check if user already exists with any role
        const existingUser = await User.findOne({ where: { email } });
        if (existingUser) {
            return res.status(400).json({
                message: `Email already registered as ${existingUser.role}`,
                existingRole: existingUser.role
            });
        }

        // Generate a unique ID for the user
        const userId = await generateUserId();

        // Create user
        const user = await User.create({
            id: userId,
            name,
            email,
            password, // Pass plain password, let Sequelize hash it
            phone,
            role: 'teachersAdmin'
        });

        // Handle file uploads
        let profilePicturePath = null;
        let idCardPath = null;
        if (req.files) {
            if (req.files.profile_picture && req.files.profile_picture[0]) {
                profilePicturePath = `uploads/${req.files.profile_picture[0].filename}`;
            }
            if (req.files.id_card && req.files.id_card[0]) {
                idCardPath = `uploads/${req.files.id_card[0].filename}`;
            }
        }

        // Create teacher admin details
        const teacherAdminDetail = await TeacherAdminDetail.create({
            user_id: userId,
            address,
            teachers_name: req.user?.role === 'teacher' ? req.user.name : (req.body.teachers_name || null),
            id_card_path: idCardPath,
            profile_picture_path: profilePicturePath,
            status: 'active' // Teacher admins should be active immediately, not pending
        });

        // If created by a Teacher, automatically link this new Teacher's Admin to that Teacher
        if (req.user?.role === 'teacher') {
            try {
                const { AdminTeacherRelationship } = require('../models');
                await AdminTeacherRelationship.findOrCreate({
                    where: {
                        admin_id: userId,
                        teacher_id: req.user.id
                    },
                    defaults: {
                        admin_id: userId,
                        teacher_id: req.user.id,
                        relationship_type: 'direct',
                        status: 'active',
                        assigned_at: new Date()
                    }
                });
                console.log(`✅ Auto-linked Teacher's Admin ${userId} to Teacher ${req.user.id}`);
            } catch (linkErr) {
                console.error('Error linking teacher admin to teacher:', linkErr);
            }
        }

        // Teacher admins are active immediately, no confirmation needed
        // Send welcome email directly

        // Check email configuration
        console.log('\nChecking email configuration before sending welcome email...');
        const envCheck = checkEnvironment();

        if (!envCheck.hasApiKey || !envCheck.hasEmailFrom || !envCheck.isValidFormat) {
            console.error('Email configuration is invalid. Please check your .env file settings.');
            // Continue with registration but log the error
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

        // Send notification to super admin about new teacher admin registration
        try {
            console.log('\nSending notification to super admin...');
            
            // Find all super admins
            const superAdmins = await User.findAll({
                where: { role: 'superAdmin' },
                attributes: ['id', 'email', 'name']
            });

            if (superAdmins.length > 0) {
                const notificationData = {
                    title: '👨‍💼 New Teacher Admin Added',
                    message: `A new teacher admin "${name}" (${email}) has been successfully added to the system by ${req.user?.name || 'Sub Admin'}. The teacher admin is now active and can manage classes.`,
                    type: 'admin_registration',
                    priority: 'high',
                    sender_id: req.user?.id || 'system',
                    sender_role: req.user?.role || 'subAdmin'
                };

                // Send notifications to all super admins
                for (const superAdmin of superAdmins) {
                    await Notification.create({
                        user_id: superAdmin.id,
                        title: notificationData.title,
                        message: notificationData.message,
                        type: notificationData.type,
                        read_status: false,
                        email_sent: false,
                        sender_id: notificationData.sender_id,
                        sender_email: req.user?.email || null
                    });

                    console.log(`✅ Notification sent to super admin: ${superAdmin.email}`);
                }

                // Send real-time notification via Socket.IO if available
                const io = req.app.get('io');
                if (io) {
                    for (const superAdmin of superAdmins) {
                        io.to(superAdmin.email).emit('newNotification', {
                            title: notificationData.title,
                            message: notificationData.message,
                            type: notificationData.type,
                            created_at: new Date(),
                            read_status: false
                        });
                    }
                    console.log('✅ Real-time notifications sent to super admins');
                }
            } else {
                console.log('⚠️ No super admin users found to notify');
            }
        } catch (notificationError) {
            console.error('Error sending super admin notification:', notificationError);
            // Don't fail the registration if notification fails
        }

        // Notify Super Admin & related Teacher if created by Sub Admin
        await notifySubAdminAction(req, {
            action: 'created',
            entityType: 'Teacher Admin',
            entityName: `${user.name} (${user.id})`,
            details: `Email: ${user.email}`,
            teacherAdminId: user.id,
            teacherNames: teacherAdminDetail?.teachers_name ? [teacherAdminDetail.teachers_name] : [],
        });

        // Return the created teacher admin without sensitive information
        res.status(201).json({
            message: 'Teacher admin created successfully and is now active.',
            teacherAdmin: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                phone: user.phone,
                address: teacherAdminDetail.address,
                teachers_name: teacherAdminDetail.teachers_name,
                class: teacherAdminDetail.class,
                id_card_path: teacherAdminDetail.id_card_path,
                profile_picture_path: teacherAdminDetail.profile_picture_path,
                status: teacherAdminDetail.status
            }
        });
    } catch (error) {
        console.error('Error registering teacher admin:', error);
        console.error('Error stack:', error.stack);
        res.status(500).json({
            message: 'Error registering teacher admin',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

const getTeacherAdmins = async (req, res) => {
    try {
        console.log(`Fetching teacher admins for ${req.user?.role || 'admin'} (${req.user?.id || 'unknown'})`);
        const userWhere = { role: 'teachersAdmin' };

        // When a Teacher views Teacher's Admins, scope strictly to their own assigned Teacher's Admins
        if (req.user?.role === 'teacher') {
            const { AdminTeacherRelationship } = require('../models');
            const { Op } = require('sequelize');
            const relationships = await AdminTeacherRelationship.findAll({
                where: {
                    teacher_id: req.user.id,
                    status: 'active'
                },
                attributes: ['admin_id']
            });
            const assignedAdminIds = [...new Set(relationships.map((r) => r.admin_id).filter(Boolean))];
            if (assignedAdminIds.length === 0) {
                return res.json([]);
            }
            userWhere.id = { [Op.in]: assignedAdminIds };
        }

        const teacherAdmins = await User.findAll({
            where: userWhere,
            include: [{
                model: TeacherAdminDetail,
                as: 'teacherAdminDetail',
                attributes: ['address', 'profile_picture_path', 'id_card_path', 'status']
            }],
            attributes: ['id', 'name', 'email', 'phone', 'created_at', 'updated_at']
        });

        console.log('Raw teacher admins data:', JSON.stringify(teacherAdmins, null, 2));

        const normalizeUploadPath = (rawPath) => {
            if (!rawPath) return null;
            const clean = String(rawPath).replace(/\\/g, '/');
            const idx = clean.toLowerCase().lastIndexOf('uploads/');
            return idx >= 0 ? clean.slice(idx) : clean.replace(/^\/+/, '');
        };

        // Format the data for the frontend
        const formattedTeacherAdmins = teacherAdmins.map(teacherAdmin => {
            const details = teacherAdmin.teacherAdminDetail || {};
            const profilePic = normalizeUploadPath(details.profile_picture_path);
            const idCard = normalizeUploadPath(details.id_card_path);
            const formatted = {
                id: teacherAdmin.id,
                name: teacherAdmin.name,
                email: teacherAdmin.email,
                phone: teacherAdmin.phone || '',
                countryCode: '+94', // Default country code
                address: details.address || '',
                profile_picture_path: profilePic,
                profile_picture: profilePic,
                id_card_path: idCard,
                status: details.status || 'unknown',
                created_at: teacherAdmin.created_at,
                updated_at: teacherAdmin.updated_at
            };
            console.log('Formatted teacher admin:', formatted);
            return formatted;
        });

        console.log(`Found ${formattedTeacherAdmins.length} teacher admins`);

        // Ensure we're sending an array
        if (!Array.isArray(formattedTeacherAdmins)) {
            throw new Error('Data formatting error: result is not an array');
        }

        res.json(formattedTeacherAdmins);
    } catch (error) {
        console.error('Error fetching teacher admins:', error);
        res.status(500).json({
            message: 'Error fetching teacher admins',
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};

const updateTeacherAdmin = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, email, phone, address } = req.body;
        console.log('Updating teacher admin:', { id, name, email, phone, address });

        const user = await User.findOne({
            where: { id, role: 'teachersAdmin' },
            include: [{
                model: TeacherAdminDetail,
                as: 'teacherAdminDetail'
            }]
        });

        if (!user) {
            console.log('Teacher admin not found:', id);
            return res.status(404).json({ message: 'Teacher admin not found' });
        }

        // Teachers may only edit Teacher's Admins assigned to them
        if (req.user?.role === 'teacher') {
            const { AdminTeacherRelationship } = require('../models');
            const ownsAdmin = await AdminTeacherRelationship.findOne({
                where: {
                    admin_id: id,
                    teacher_id: req.user.id,
                    status: 'active'
                }
            });
            if (!ownsAdmin) {
                return res.status(403).json({
                    message: "Access denied. You can only manage your own assigned Teacher's Admins."
                });
            }
        }

        // Update user details (only update password if a new non-empty password was provided)
        const userUpdatePayload = { name, email, phone };
        if (req.body.password && String(req.body.password).trim().length > 0) {
            userUpdatePayload.password = String(req.body.password).trim();
        }
        await user.update(userUpdatePayload);
        console.log('User details updated');

        // Handle file uploads for update
        let profilePicturePath = user.teacherAdminDetail.profile_picture_path;
        let idCardPath = user.teacherAdminDetail.id_card_path;
        if (req.files) {
            if (req.files.profile_picture && req.files.profile_picture[0]) {
                profilePicturePath = `uploads/${req.files.profile_picture[0].filename}`;
            }
            if (req.files.id_card && req.files.id_card[0]) {
                idCardPath = `uploads/${req.files.id_card[0].filename}`;
            }
        }

        // Update teacher admin details
        await user.teacherAdminDetail.update({
            address,
            id_card_path: idCardPath,
            profile_picture_path: profilePicturePath
        });
        console.log('Teacher admin details updated');

        // Notify Super Admin & related Teacher(s) if edited by Sub Admin
        await notifySubAdminAction(req, {
            action: 'edited',
            entityType: 'Teacher Admin',
            entityName: `${user.name} (${user.id})`,
            details: `Updated profile details (Email: ${user.email}, Phone: ${user.phone || '-'})`,
            teacherAdminId: user.id,
            teacherNames: user.teacherAdminDetail?.teachers_name ? [user.teacherAdminDetail.teachers_name] : [],
        });

        res.json({
            message: 'Teacher admin updated successfully',
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                phone: user.phone,
                address: user.teacherAdminDetail.address,
                teachers_name: user.teacherAdminDetail.teachers_name,
                class: user.teacherAdminDetail.class,
                id_card_path: user.teacherAdminDetail.id_card_path,
                profile_picture_path: user.teacherAdminDetail.profile_picture_path
            }
        });
    } catch (error) {
        console.error('Error updating teacher admin:', error);
        res.status(500).json({
            message: 'Error updating teacher admin',
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};

const deleteTeacherAdmin = async (req, res) => {
    try {
        const { id } = req.params;
        console.log('Deleting teacher admin:', id);

        const user = await User.findOne({
            where: { id, role: 'teachersAdmin' },
            include: [{
                model: TeacherAdminDetail,
                as: 'teacherAdminDetail'
            }]
        });

        if (!user) {
            console.log('Teacher admin not found:', id);
            return res.status(404).json({ message: 'Teacher admin not found' });
        }

        // Teachers may only delete Teacher's Admins assigned to them
        if (req.user?.role === 'teacher') {
            const { AdminTeacherRelationship } = require('../models');
            const ownsAdmin = await AdminTeacherRelationship.findOne({
                where: {
                    admin_id: id,
                    teacher_id: req.user.id,
                    status: 'active'
                }
            });
            if (!ownsAdmin) {
                return res.status(403).json({
                    message: "Access denied. You can only manage your own assigned Teacher's Admins."
                });
            }
        }

        // Capture related teachers before relationships are removed during deletion
        const deletedName = user.name || user.id;
        const deletedEmail = user.email || '';
        const preDeleteTeacherIds = await resolveRelatedTeacherIds({
            teacherAdminId: user.id,
            teacherNames: user.teacherAdminDetail?.teachers_name ? [user.teacherAdminDetail.teachers_name] : [],
        });

        // Get deletion impact details before deletion
        let deletionDetails = {
            reassignedClasses: 0,
            reassignedMaterials: 0,
            reassignedAttendance: 0,
            deletedActivities: 0,
            notifiedTeachers: 0,
            preservedTeachers: 0,
            preservedStudents: 0
        };

        try {
            // Count classes that will be reassigned to Super Admin
            const classesCount = await sequelize.models.Classes.count({
                where: { teacher_admin_id: id }
            });
            deletionDetails.reassignedClasses = classesCount;

            // Count materials that will be reassigned to Super Admin
            const materialsCount = await sequelize.models.ClassMaterial.count({
                where: { teacher_admin_id: id }
            });
            deletionDetails.reassignedMaterials = materialsCount;

            // Count attendance records that will be reassigned to Super Admin
            const attendanceCount = await sequelize.models.Attendance.count({
                where: { teacher_admin_id: id }
            });
            deletionDetails.reassignedAttendance = attendanceCount;

            // Count activities that will be deleted
            const activitiesCount = await sequelize.models.Activity.count({
                where: { user_id: id }
            });
            deletionDetails.deletedActivities = activitiesCount;

            // Count teachers that will be preserved (not affected by deletion)
            const teachersCount = await sequelize.models.User.count({
                where: { role: 'teacher' }
            });
            deletionDetails.preservedTeachers = teachersCount;

            // Count students that will be preserved (not affected by deletion)
            const studentsCount = await sequelize.models.User.count({
                where: { role: 'student' }
            });
            deletionDetails.preservedStudents = studentsCount;

            // Find teachers who will be notified (teachers in classes managed by this teacher admin)
            const affectedClasses = await sequelize.models.Classes.findAll({
                where: { teacher_admin_id: id },
                attributes: ['class_id', 'class_name', 'teacher_id', 'teacher_name', 'subject'],
                include: [{
                    model: sequelize.models.User,
                    as: 'teacher',
                    where: { role: 'teacher' },
                    attributes: ['id', 'name', 'email']
                }]
            });

            const uniqueTeachers = new Map();
            affectedClasses.forEach(cls => {
                if (cls.teacher && !uniqueTeachers.has(cls.teacher.id)) {
                    uniqueTeachers.set(cls.teacher.id, {
                        id: cls.teacher.id,
                        name: cls.teacher.name,
                        email: cls.teacher.email
                    });
                }
            });
            deletionDetails.notifiedTeachers = uniqueTeachers.size;

            // Find a Super Admin to receive reassigned non-nullable records
            const superAdmin = await User.findOne({
                where: { role: 'superAdmin' },
                order: [['id', 'ASC']]
            });
            const superAdminId = superAdmin ? superAdmin.id : null;

            // Reassign classes to Super Admin (set teacher_admin_id to null)
            if (classesCount > 0) {
                await sequelize.models.Classes.update(
                    { 
                        teacher_admin_id: null,
                        teacher_admin_name: null
                    },
                    { where: { teacher_admin_id: id } }
                );
                console.log(`Reassigned ${classesCount} classes to Super Admin`);
            }

            // Reassign materials to Super Admin (teacher_admin_id is NOT NULL)
            if (materialsCount > 0) {
                if (superAdminId) {
                    await sequelize.models.ClassMaterial.update(
                        { teacher_admin_id: superAdminId },
                        { where: { teacher_admin_id: id } }
                    );
                } else {
                    await sequelize.models.ClassMaterial.destroy({
                        where: { teacher_admin_id: id }
                    });
                }
                console.log(`Reassigned ${materialsCount} materials to Super Admin`);
            }

            // Reassign attendance records to Super Admin (teacher_admin_id is NOT NULL)
            if (attendanceCount > 0) {
                if (superAdminId) {
                    await sequelize.models.Attendance.update(
                        { teacher_admin_id: superAdminId },
                        { where: { teacher_admin_id: id } }
                    );
                } else {
                    await sequelize.models.Attendance.destroy({
                        where: { teacher_admin_id: id }
                    });
                }
                console.log(`Reassigned ${attendanceCount} attendance records to Super Admin`);
            }

            // Delete admin-teacher relationships for this teacher admin
            if (sequelize.models.AdminTeacherRelationship) {
                const deletedRels = await sequelize.models.AdminTeacherRelationship.destroy({
                    where: { admin_id: id }
                });
                console.log(`Deleted ${deletedRels} admin-teacher relationships`);
            }

            // Delete activities
            if (activitiesCount > 0) {
                await sequelize.models.Activity.destroy({
                    where: { user_id: id }
                });
                console.log(`Deleted ${activitiesCount} activities`);
            }

            // Delete notifications addressed to this teacher admin
            if (sequelize.models.Notification) {
                await sequelize.models.Notification.destroy({
                    where: { user_id: id }
                });
            }

            // Clear nullable foreign keys on payment requests and QR tables
            if (sequelize.models.PaymentRequest) {
                await sequelize.models.PaymentRequest.update(
                    { approved_by: null },
                    { where: { approved_by: id } }
                );
            }
            if (sequelize.models.PhysicalClassQR) {
                await sequelize.models.PhysicalClassQR.update(
                    { used_by: null },
                    { where: { used_by: id } }
                );
            }
            if (sequelize.models.QRCode) {
                await sequelize.models.QRCode.update(
                    { used_by: null },
                    { where: { used_by: id } }
                );
            }

            // Send notifications to affected teachers
            if (uniqueTeachers.size > 0) {
                const { Notification } = require('../models');
                const notifications = Array.from(uniqueTeachers.values()).map(teacher => ({
                    user_id: teacher.id,
                    title: 'Teacher Admin Removed',
                    message: `The teacher admin "${user.name}" who was managing your classes has been removed. Your classes are now managed by Super Admin.`,
                    type: 'admin_update',
                    sender_id: 'system'
                }));

                await Notification.bulkCreate(notifications);
                console.log(`Sent notifications to ${uniqueTeachers.size} teachers`);
            }

        } catch (impactError) {
            console.error('Error calculating deletion impact:', impactError);
            // Still ensure critical FK references are cleaned before deleting user
            if (sequelize.models.AdminTeacherRelationship) {
                await sequelize.models.AdminTeacherRelationship.destroy({ where: { admin_id: id } }).catch(() => {});
            }
            if (sequelize.models.Notification) {
                await sequelize.models.Notification.destroy({ where: { user_id: id } }).catch(() => {});
            }
            if (sequelize.models.Activity) {
                await sequelize.models.Activity.destroy({ where: { user_id: id } }).catch(() => {});
            }
        }

        // Check if teacher admin details exist before trying to access them
        if (user.teacherAdminDetail) {
            // Delete the ID card file if it exists
            if (user.teacherAdminDetail.id_card_path) {
                try {
                    // Check if the path already contains the full path
                    let filePath = user.teacherAdminDetail.id_card_path;
                    if (!path.isAbsolute(filePath)) {
                        filePath = path.join(__dirname, '../../', filePath);
                    }
                    console.log('Attempting to delete file:', filePath);
                    await fs.unlink(filePath);
                    console.log('ID card file deleted successfully');
                } catch (error) {
                    console.error('Error deleting ID card file:', error);
                    // Continue with deletion even if file deletion fails
                }
            }

            // Delete the teacher admin details
            await user.teacherAdminDetail.destroy();
            console.log('Teacher admin details deleted');
        }

        // Delete the user
        await user.destroy();
        console.log('User deleted');

        // Notify Super Admin & related Teacher(s) if deleted by Sub Admin
        await notifySubAdminAction(req, {
            action: 'deleted',
            entityType: 'Teacher Admin',
            entityName: `${deletedName} (${id})`,
            details: deletedEmail ? `Email: ${deletedEmail}` : '',
            teacherIds: preDeleteTeacherIds,
        });

        res.json({ 
            message: 'Teacher admin deleted successfully - all data safely reassigned to Super Admin',
            details: {
                ...deletionDetails,
                reassignedTo: 'Super Admin',
                teacherAdminDeleted: true,
                teachersPreserved: true,
                studentsPreserved: true
            }
        });
    } catch (error) {
        console.error('Error deleting teacher admin:', error);
        res.status(500).json({
            message: 'Error deleting teacher admin',
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};

// Confirm endpoint
const confirmTeacherAdmin = async (req, res) => {
    try {
        const { id } = req.params;
        const user = await User.findOne({ where: { id, role: 'teachersAdmin' }, include: [{ model: TeacherAdminDetail, as: 'teacherAdminDetail' }] });
        if (!user || !user.teacherAdminDetail) return res.status(404).send('Teacher Admin not found.');
        await user.teacherAdminDetail.update({ status: 'active' });
        res.send('Teacher Admin confirmed and activated.');
    } catch (error) {
        res.status(500).send('Error confirming Teacher Admin.');
    }
};

// Reject endpoint
const rejectTeacherAdmin = async (req, res) => {
    try {
        const { id } = req.params;
        const user = await User.findOne({ where: { id } });
        if (!user) {
            return res.status(404).json({ message: 'Teacher Admin not found' });
        }
        await user.update({ status: 'rejected' });
        res.json({ message: 'Teacher Admin rejected successfully' });
    } catch (error) {
        console.error('Error rejecting teacher admin:', error);
        res.status(500).json({ message: 'Error rejecting teacher admin' });
    }
};

// Reassign teacher admin function
const reassignTeacherAdmin = async (req, res) => {
    try {
        const { id } = req.params;
        const { newRole, newPermissions } = req.body;

        const user = await User.findOne({ where: { id } });
        if (!user) {
            return res.status(404).json({ message: 'Teacher Admin not found' });
        }

        // Update user role and permissions
        const updateData = {};
        if (newRole) updateData.role = newRole;
        
        await user.update(updateData);

        // Update teacher admin details if needed
        if (newPermissions) {
            const teacherAdminDetail = await TeacherAdminDetail.findOne({ where: { user_id: id } });
            if (teacherAdminDetail) {
                await teacherAdminDetail.update({ permissions: newPermissions });
            }
        }

        res.json({ 
            message: 'Teacher Admin reassigned successfully',
            teacherAdmin: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                status: user.status
            }
        });
    } catch (error) {
        console.error('Error reassigning teacher admin:', error);
        res.status(500).json({ message: 'Error reassigning teacher admin' });
    }
};

// Dashboard controller functions
const getDashboardStats = async (req, res) => {
    try {
        const teacherAdminId = req.user.id;
        console.log('Fetching dashboard stats for teacher admin:', teacherAdminId);

        // Get all teachers assigned to this teacher admin
        const { AdminTeacherRelationship, Classes, User, StudentEnrollment } = require('../models');
        const teacherAssignments = await AdminTeacherRelationship.findAll({
            where: {
                admin_id: teacherAdminId,
                status: 'active'
            },
            attributes: ['teacher_id']
        });
        
        // Extract teacher IDs
        const assignedTeacherIds = teacherAssignments.map(assignment => assignment.teacher_id);
        
        if (assignedTeacherIds.length === 0) {
            // If no teachers are assigned, return zero stats
            const stats = {
                totalStudents: 0,
                totalClasses: 0,
                activeClasses: 0,
                pendingApprovals: 0,
                totalAssessments: 0
            };
            console.log('No teachers assigned - returning zero stats:', stats);
            return res.json(stats);
        }

        // Get classes for assigned teachers only
        const managedClasses = await Classes.findAll({
            where: { 
                teacher_id: assignedTeacherIds
            },
            attributes: ['class_id', 'class_name', 'subject', 'status']
        });

        const managedClassNames = managedClasses.map(cls => cls.class_name);

        console.log('Managed classes from assigned teachers:', managedClassNames);

        // Get distinct active students related to managed classes (enrollments, class assignments, free cards, payments)
        const { getRelatedStudentsForClasses } = require('../utils/teacherAdminScope');
        const relatedStudents = await getRelatedStudentsForClasses(managedClasses);
        const totalStudents = new Set(relatedStudents.map(s => s.id)).size;

        // Get total classes managed by this teacher admin
        const totalClasses = managedClasses.length;
        
        // Get active classes managed by this teacher admin
        const activeClasses = managedClasses.filter(cls => cls.status === 'active').length;

        // Get pending approvals (teacher admin details with pending status)
        const pendingApprovals = await TeacherAdminDetail.count({
            where: { status: 'pending' }
        });

        // Get total assessments (placeholder for now)
        const totalAssessments = 0;

        const stats = {
            totalStudents: totalStudents || 0,
            totalClasses,
            activeClasses,
            pendingApprovals,
            totalAssessments
        };

        console.log(`Teacher admin ${req.user.name} dashboard stats:`, stats);

        res.json(stats);
    } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        res.status(500).json({ 
            message: 'Internal server error',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

const getRecentActivities = async (req, res) => {
    try {
        const teacherAdminId = req.user.id;
        console.log('Fetching recent activities for teacher admin:', teacherAdminId);

        // Get all teachers assigned to this teacher admin
        const { AdminTeacherRelationship, User } = require('../models');
        const teacherAssignments = await AdminTeacherRelationship.findAll({
            where: {
                admin_id: teacherAdminId,
                status: 'active'
            },
            attributes: ['teacher_id']
        });
        
        // Extract teacher IDs
        const assignedTeacherIds = teacherAssignments.map(assignment => assignment.teacher_id);
        
        if (assignedTeacherIds.length === 0) {
            // If no teachers are assigned, return empty activities
            console.log('No teachers assigned - returning empty activities');
            return res.json([]);
        }

        // Get assigned teacher names for filtering
        const assignedTeachers = await User.findAll({
            where: { id: assignedTeacherIds },
            attributes: ['name']
        });
        const assignedTeacherNames = assignedTeachers.map(teacher => teacher.name);

        // Get recent activities from the database (filtered by assigned teachers)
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
            AND (
                a.user_name = ANY(:assignedTeacherNames)
                OR a.entity_name = ANY(:assignedTeacherNames)
                OR a.user_role = 'teacher' AND a.user_name = ANY(:assignedTeacherNames)
            )
            ORDER BY a.created_at DESC
            LIMIT 10
        `, {
            replacements: { 
                assignedTeacherNames: assignedTeacherNames
            },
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

        console.log(`Teacher admin ${req.user.name} recent activities found:`, formattedActivities.length);

        res.json(formattedActivities);
    } catch (error) {
        console.error('Error fetching recent activities:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};

const getAllActivities = async (req, res) => {
    try {
        const teacherAdminId = req.user.id;
        console.log('Fetching all activities for teacher admin with filters:', teacherAdminId);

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

const getUpcomingClasses = async (req, res) => {
    try {
        const teacherAdminId = req.user.id;
        console.log('Fetching today\'s upcoming classes for teacher admin:', teacherAdminId);

        // Get today's day name
        const today = new Date();
        const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const todayDayName = dayNames[today.getDay()];
        
        console.log('Today is:', todayDayName);

        // Get all teachers assigned to this teacher admin
        const { AdminTeacherRelationship, Classes, User, StudentEnrollment } = require('../models');
        const teacherAssignments = await AdminTeacherRelationship.findAll({
            where: {
                admin_id: teacherAdminId,
                status: 'active'
            },
            attributes: ['teacher_id']
        });
        
        // Extract teacher IDs
        const assignedTeacherIds = teacherAssignments.map(assignment => assignment.teacher_id);
        
        if (assignedTeacherIds.length === 0) {
            // If no teachers are assigned, return empty array
            console.log('No teachers assigned to this teacher admin');
            return res.json([]);
        }

        // Get classes for assigned teachers that are scheduled for today
        const classes = await Classes.findAll({
            where: {
                teacher_id: assignedTeacherIds,
                status: 'active'
            },
            include: [
                {
                    model: User,
                    as: 'teacher',
                    attributes: ['name', 'email']
                }
            ],
            order: [['created_at', 'DESC']]
        });

        // Filter classes that have today's schedule
        const todayClasses = classes.filter(cls => {
            if (!cls.schedule || !cls.schedule.slots) return false;
            return cls.schedule.slots.some(slot => {
                return slot.day === todayDayName;
            });
        });

        // Get student counts for each class
        const classesWithStudentCounts = await Promise.all(
            todayClasses.map(async (cls) => {
                const studentCount = await StudentEnrollment.count({
                    where: {
                        class_id: cls.class_id,
                        enrollment_status: 'active'
                    }
                });

                // Get today's schedule for this class
                const todaySchedule = cls.schedule.slots.find(slot => slot.day === todayDayName);
                
                return {
                    class_id: cls.class_id,
                    subject: cls.class_name || cls.subject,
                    teacher_name: cls.teacher ? cls.teacher.name : 'N/A',
                    teacher_email: cls.teacher ? cls.teacher.email : 'N/A',
                    student_count: studentCount,
                    schedule: todaySchedule ? {
                        day: todaySchedule.day,
                        startTime: todaySchedule.startTime,
                        endTime: todaySchedule.endTime
                    } : null
                };
            })
        );

        // Sort by start time
        const sortedClasses = classesWithStudentCounts
            .filter(cls => cls.schedule) // Only include classes with valid schedule
            .sort((a, b) => {
                if (!a.schedule || !b.schedule) return 0;
                return a.schedule.startTime.localeCompare(b.schedule.startTime);
            });

        console.log(`Teacher admin ${req.user.name} has ${sortedClasses.length} upcoming classes today from assigned teachers`);

        res.json(sortedClasses);
    } catch (error) {
        console.error('Error fetching today\'s upcoming classes:', error);
        res.status(500).json({ 
            message: 'Internal server error',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

module.exports = {
    registerTeacherAdmin,
    getTeacherAdmins,
    updateTeacherAdmin,
    deleteTeacherAdmin,
    confirmTeacherAdmin,
    rejectTeacherAdmin,
    reassignTeacherAdmin,
    getDashboardStats,
    getRecentActivities,
    getAllActivities,
    getUpcomingClasses
}; 