const { User, Notification, Classes, StudentEnrollment, Attendance, ClassMaterial } = require('../models');
const { sendEmail } = require('./emailService');

class ComprehensiveNotificationService {
    constructor(io = null) {
        this.io = io;
    }

    // ========================================
    // AUTHENTICATION & LOGIN NOTIFICATIONS
    // ========================================

    /**
     * Handle login notifications based on user role
     * - Super Admin login: Notify all sub admins
     * - Sub Admin login: Notify super admin
     * - Teacher Admin login: Notify super admin and sub admin
     * - Teacher login: Notify teacher admin and super admin
     * - Student login: Notify teacher admin and teacher
     */
    async handleLoginNotification(userId, userRole, userEmail) {
        try {
            const user = await User.findByPk(userId);
            if (!user) return;

            switch (userRole) {
                case 'superAdmin':
                    await this.notifySubAdminsOfSuperAdminLogin(user);
                    break;
                case 'subAdmin':
                    await this.notifySuperAdminOfSubAdminLogin(user);
                    break;
                case 'teachersAdmin':
                    await this.notifySuperAdminAndSubAdminOfTeacherAdminLogin(user);
                    break;
                case 'teacher':
                    await this.notifyTeacherAdminAndSuperAdminOfTeacherLogin(user);
                    break;
                case 'student':
                    await this.notifyTeacherAdminAndTeacherOfStudentLogin(user);
                    break;
            }
        } catch (error) {
            console.error('Error handling login notification:', error);
        }
    }

    async notifySubAdminsOfSuperAdminLogin(superAdmin) {
        const subAdmins = await User.findAll({
            where: { role: 'subAdmin' },
            attributes: ['id', 'email']
        });

        for (const subAdmin of subAdmins) {
            await this.createNotification(subAdmin.id, {
                title: '🔐 Super Admin Login',
                message: `Super Admin ${superAdmin.name} has logged into the system`,
                type: 'login',
                priority: 'low'
            });
        }
    }

    async notifySuperAdminOfSubAdminLogin(subAdmin) {
        const superAdmins = await User.findAll({
            where: { role: 'superAdmin' },
            attributes: ['id', 'email']
        });

        for (const superAdmin of superAdmins) {
            await this.createNotification(superAdmin.id, {
                title: '🔐 Sub Admin Login',
                message: `Sub Admin ${subAdmin.name} has logged into the system`,
                type: 'login',
                priority: 'low'
            });
        }
    }

    async notifySuperAdminAndSubAdminOfTeacherAdminLogin(teacherAdmin) {
        // Notify Super Admin
        const superAdmins = await User.findAll({
            where: { role: 'superAdmin' },
            attributes: ['id', 'email']
        });

        for (const superAdmin of superAdmins) {
            await this.createNotification(superAdmin.id, {
                title: '🔐 Teacher Admin Login',
                message: `Teacher Admin ${teacherAdmin.name} has logged into the system`,
                type: 'login',
                priority: 'low'
            });
        }

        // Notify Sub Admin (if teacher admin belongs to an organization)
        const teacherAdminDetail = await require('../models').TeacherAdminDetail.findOne({
            where: { user_id: teacherAdmin.id }
        });

        if (teacherAdminDetail?.organization_id) {
            const subAdmins = await User.findAll({
                include: [{
                    model: require('../models').SubAdminDetail,
                    as: 'subAdminDetail',
                    where: { organization_id: teacherAdminDetail.organization_id }
                }],
                attributes: ['id', 'email']
            });

            for (const subAdmin of subAdmins) {
                await this.createNotification(subAdmin.id, {
                    title: '🔐 Teacher Admin Login',
                    message: `Teacher Admin ${teacherAdmin.name} has logged into the system`,
                    type: 'login',
                    priority: 'low'
                });
            }
        }
    }

    async notifyTeacherAdminAndSuperAdminOfTeacherLogin(teacher) {
        // Notify Super Admin
        const superAdmins = await User.findAll({
            where: { role: 'superAdmin' },
            attributes: ['id', 'email']
        });

        for (const superAdmin of superAdmins) {
            await this.createNotification(superAdmin.id, {
                title: '🔐 Teacher Login',
                message: `Teacher ${teacher.name} has logged into the system`,
                type: 'login',
                priority: 'low'
            });
        }

        // Notify Teacher Admin
        if (teacher.teacher_admin_id) {
            await this.createNotification(teacher.teacher_admin_id, {
                title: '🔐 Teacher Login',
                message: `Teacher ${teacher.name} has logged into the system`,
                type: 'login',
                priority: 'low'
            });
        }
    }

    async notifyTeacherAdminAndTeacherOfStudentLogin(student) {
        // Get student's enrolled classes
        const enrollments = await StudentEnrollment.findAll({
            where: { student_id: student.id },
            include: [{
                model: Classes,
                as: 'class',
                include: [{
                    model: User,
                    as: 'teacher',
                    attributes: ['id', 'email']
                }]
            }]
        });

        for (const enrollment of enrollments) {
            const classInfo = enrollment.class;
            
            // Notify Teacher Admin
            if (classInfo.teacher_admin_id) {
                await this.createNotification(classInfo.teacher_admin_id, {
                    title: '🔐 Student Login',
                    message: `Student ${student.name} has logged into the system`,
                    type: 'login',
                    priority: 'low'
                });
            }

            // Notify Teacher
            if (classInfo.teacher?.id) {
                await this.createNotification(classInfo.teacher.id, {
                    title: '🔐 Student Login',
                    message: `Student ${student.name} has logged into the system`,
                    type: 'login',
                    priority: 'low'
                });
            }
        }
    }

    // ========================================
    // USER MANAGEMENT NOTIFICATIONS
    // ========================================

    /**
     * Handle user creation notifications
     * - Student added: Notify teacher admin and teacher
     * - Teacher added: Notify teacher admin and super admin
     * - Teacher Admin added: Notify super admin and sub admin
     * - Sub Admin added: Notify super admin
     */
    async handleUserCreationNotification(newUser, userRole) {
        try {
            switch (userRole) {
                case 'student':
                    await this.notifyTeacherAdminAndTeacherOfStudentCreation(newUser);
                    break;
                case 'teacher':
                    await this.notifyTeacherAdminAndSuperAdminOfTeacherCreation(newUser);
                    break;
                case 'teachersAdmin':
                    await this.notifySuperAdminAndSubAdminOfTeacherAdminCreation(newUser);
                    break;
                case 'subAdmin':
                    await this.notifySuperAdminOfSubAdminCreation(newUser);
                    break;
            }
        } catch (error) {
            console.error('Error handling user creation notification:', error);
        }
    }

    async notifyTeacherAdminAndTeacherOfStudentCreation(student) {
        // Get student's enrolled classes
        const enrollments = await StudentEnrollment.findAll({
            where: { student_id: student.id },
            include: [{
                model: Classes,
                as: 'class',
                include: [{
                    model: User,
                    as: 'teacher',
                    attributes: ['id', 'email']
                }]
            }]
        });

        for (const enrollment of enrollments) {
            const classInfo = enrollment.class;
            
            // Notify Teacher Admin
            if (classInfo.teacher_admin_id) {
                await this.createNotification(classInfo.teacher_admin_id, {
                    title: '👥 New Student Added',
                    message: `Student ${student.name} has been added to ${classInfo.class_name}`,
                    type: 'user_creation',
                    priority: 'medium'
                });
            }

            // Notify Teacher
            if (classInfo.teacher?.id) {
                await this.createNotification(classInfo.teacher.id, {
                    title: '👥 New Student Added',
                    message: `Student ${student.name} has been added to ${classInfo.class_name}`,
                    type: 'user_creation',
                    priority: 'medium'
                });
            }
        }
    }

    async notifyTeacherAdminAndSuperAdminOfTeacherCreation(teacher) {
        // Notify Super Admin
        const superAdmins = await User.findAll({
            where: { role: 'superAdmin' },
            attributes: ['id', 'email']
        });

        for (const superAdmin of superAdmins) {
            await this.createNotification(superAdmin.id, {
                title: '👨‍🏫 New Teacher Added',
                message: `Teacher ${teacher.name} has been added to the system`,
                type: 'user_creation',
                priority: 'medium'
            });
        }

        // Notify Teacher Admin
        if (teacher.teacher_admin_id) {
            await this.createNotification(teacher.teacher_admin_id, {
                title: '👨‍🏫 New Teacher Added',
                message: `Teacher ${teacher.name} has been added to your team`,
                type: 'user_creation',
                priority: 'medium'
            });
        }
    }

    async notifySuperAdminAndSubAdminOfTeacherAdminCreation(teacherAdmin) {
        // Notify Super Admin
        const superAdmins = await User.findAll({
            where: { role: 'superAdmin' },
            attributes: ['id', 'email']
        });

        for (const superAdmin of superAdmins) {
            await this.createNotification(superAdmin.id, {
                title: '👨‍💼 New Teacher Admin Added',
                message: `Teacher Admin ${teacherAdmin.name} has been added to the system`,
                type: 'user_creation',
                priority: 'high'
            });
        }

        // Notify Sub Admin (if teacher admin belongs to an organization)
        const teacherAdminDetail = await require('../models').TeacherAdminDetail.findOne({
            where: { user_id: teacherAdmin.id }
        });

        if (teacherAdminDetail?.organization_id) {
            const subAdmins = await User.findAll({
                include: [{
                    model: require('../models').SubAdminDetail,
                    as: 'subAdminDetail',
                    where: { organization_id: teacherAdminDetail.organization_id }
                }],
                attributes: ['id', 'email']
            });

            for (const subAdmin of subAdmins) {
                await this.createNotification(subAdmin.id, {
                    title: '👨‍💼 New Teacher Admin Added',
                    message: `Teacher Admin ${teacherAdmin.name} has been added to your organization`,
                    type: 'user_creation',
                    priority: 'high'
                });
            }
        }
    }

    async notifySuperAdminOfSubAdminCreation(subAdmin) {
        const superAdmins = await User.findAll({
            where: { role: 'superAdmin' },
            attributes: ['id', 'email']
        });

        for (const superAdmin of superAdmins) {
            await this.createNotification(superAdmin.id, {
                title: '👨‍💼 New Sub Admin Added',
                message: `Sub Admin ${subAdmin.name} has been added to the system`,
                type: 'user_creation',
                priority: 'high'
            });
        }
    }

    // ========================================
    // USER DELETION NOTIFICATIONS
    // ========================================

    /**
     * Handle user deletion notifications
     * - Student deleted: Notify teacher admin and teacher
     * - Teacher deleted: Notify teacher admin and super admin
     * - Teacher Admin deleted: Notify super admin and sub admin
     * - Sub Admin deleted: Notify super admin
     */
    async handleUserDeletionNotification(deletedUser, userRole, deletionDetails = {}) {
        try {
            switch (userRole) {
                case 'student':
                    await this.notifyTeacherAdminAndTeacherOfStudentDeletion(deletedUser, deletionDetails);
                    break;
                case 'teacher':
                    await this.notifyTeacherAdminAndSuperAdminOfTeacherDeletion(deletedUser, deletionDetails);
                    break;
                case 'teachersAdmin':
                    await this.notifySuperAdminAndSubAdminOfTeacherAdminDeletion(deletedUser, deletionDetails);
                    break;
                case 'subAdmin':
                    await this.notifySuperAdminOfSubAdminDeletion(deletedUser, deletionDetails);
                    break;
            }
        } catch (error) {
            console.error('Error handling user deletion notification:', error);
        }
    }

    async notifyTeacherAdminAndTeacherOfStudentDeletion(student, deletionDetails) {
        const message = `Student ${student.name} has been deleted from the system.`;
        const details = deletionDetails.classes ? ` Classes affected: ${deletionDetails.classes}` : '';

        // Notify Super Admin
        const superAdmins = await User.findAll({
            where: { role: 'superAdmin' },
            attributes: ['id', 'email']
        });

        for (const superAdmin of superAdmins) {
            await this.createNotification(superAdmin.id, {
                title: '🗑️ Student Deleted',
                message: message + details,
                type: 'user_deletion',
                priority: 'medium'
            });
        }

        // Notify Teacher Admin and Teacher (if we have the data)
        if (deletionDetails.teacherAdminId) {
            await this.createNotification(deletionDetails.teacherAdminId, {
                title: '🗑️ Student Deleted',
                message: message + details,
                type: 'user_deletion',
                priority: 'medium'
            });
        }

        if (deletionDetails.teacherId) {
            await this.createNotification(deletionDetails.teacherId, {
                title: '🗑️ Student Deleted',
                message: message + details,
                type: 'user_deletion',
                priority: 'medium'
            });
        }
    }

    async notifyTeacherAdminAndSuperAdminOfTeacherDeletion(teacher, deletionDetails) {
        const message = `Teacher ${teacher.name} has been deleted from the system.`;
        const details = deletionDetails.classes ? ` Classes affected: ${deletionDetails.classes}` : '';

        // Notify Super Admin
        const superAdmins = await User.findAll({
            where: { role: 'superAdmin' },
            attributes: ['id', 'email']
        });

        for (const superAdmin of superAdmins) {
            await this.createNotification(superAdmin.id, {
                title: '🗑️ Teacher Deleted',
                message: message + details,
                type: 'user_deletion',
                priority: 'high'
            });
        }

        // Notify Teacher Admin
        if (teacher.teacher_admin_id) {
            await this.createNotification(teacher.teacher_admin_id, {
                title: '🗑️ Teacher Deleted',
                message: message + details,
                type: 'user_deletion',
                priority: 'high'
            });
        }
    }

    async notifySuperAdminAndSubAdminOfTeacherAdminDeletion(teacherAdmin, deletionDetails) {
        const message = `Teacher Admin ${teacherAdmin.name} has been deleted from the system.`;
        const details = deletionDetails.reassignedClasses ? 
            ` Classes reassigned: ${deletionDetails.reassignedClasses}, Materials: ${deletionDetails.reassignedMaterials || 0}` : '';

        // Notify Super Admin
        const superAdmins = await User.findAll({
            where: { role: 'superAdmin' },
            attributes: ['id', 'email']
        });

        for (const superAdmin of superAdmins) {
            await this.createNotification(superAdmin.id, {
                title: '🗑️ Teacher Admin Deleted',
                message: message + details,
                type: 'user_deletion',
                priority: 'high'
            });
        }

        // Notify Sub Admin (if teacher admin belonged to an organization)
        const teacherAdminDetail = await require('../models').TeacherAdminDetail.findOne({
            where: { user_id: teacherAdmin.id }
        });

        if (teacherAdminDetail?.organization_id) {
            const subAdmins = await User.findAll({
                include: [{
                    model: require('../models').SubAdminDetail,
                    as: 'subAdminDetail',
                    where: { organization_id: teacherAdminDetail.organization_id }
                }],
                attributes: ['id', 'email']
            });

            for (const subAdmin of subAdmins) {
                await this.createNotification(subAdmin.id, {
                    title: '🗑️ Teacher Admin Deleted',
                    message: message + details,
                    type: 'user_deletion',
                    priority: 'high'
                });
            }
        }
    }

    async notifySuperAdminOfSubAdminDeletion(subAdmin, deletionDetails) {
        const message = `Sub Admin ${subAdmin.name} has been deleted from the system.`;
        const details = deletionDetails.organization ? ` Organization affected: ${deletionDetails.organization}` : '';

        const superAdmins = await User.findAll({
            where: { role: 'superAdmin' },
            attributes: ['id', 'email']
        });

        for (const superAdmin of superAdmins) {
            await this.createNotification(superAdmin.id, {
                title: '🗑️ Sub Admin Deleted',
                message: message + details,
                type: 'user_deletion',
                priority: 'high'
            });
        }
    }

    // ========================================
    // CLASS & ENROLLMENT NOTIFICATIONS
    // ========================================

    async handleClassCreationNotification(classData, createdBy) {
        try {
            // Notify Super Admin
            const superAdmins = await User.findAll({
                where: { role: 'superAdmin' },
                attributes: ['id', 'email']
            });

            for (const superAdmin of superAdmins) {
                await this.createNotification(superAdmin.id, {
                    title: '📚 New Class Created',
                    message: `Class "${classData.class_name}" has been created by ${createdBy.name}`,
                    type: 'class_creation',
                    priority: 'medium'
                });
            }

            // Notify Teacher Admin
            if (classData.teacher_admin_id) {
                await this.createNotification(classData.teacher_admin_id, {
                    title: '📚 New Class Created',
                    message: `Class "${classData.class_name}" has been created in your organization`,
                    type: 'class_creation',
                    priority: 'medium'
                });
            }
        } catch (error) {
            console.error('Error handling class creation notification:', error);
        }
    }

    async handleStudentEnrollmentNotification(enrollmentData) {
        try {
            const classInfo = await Classes.findByPk(enrollmentData.class_id, {
                include: [
                    { model: User, as: 'teacher', attributes: ['id', 'email'] }
                ]
            });

            if (!classInfo) return;

            // Notify Teacher Admin
            if (classInfo.teacher_admin_id) {
                await this.createNotification(classInfo.teacher_admin_id, {
                    title: '👥 Student Enrolled',
                    message: `A new student has enrolled in "${classInfo.class_name}"`,
                    type: 'enrollment',
                    priority: 'medium'
                });
            }

            // Notify Teacher
            if (classInfo.teacher?.id) {
                await this.createNotification(classInfo.teacher.id, {
                    title: '👥 Student Enrolled',
                    message: `A new student has enrolled in "${classInfo.class_name}"`,
                    type: 'enrollment',
                    priority: 'medium'
                });
            }

            // Notify Super Admin
            const superAdmins = await User.findAll({
                where: { role: 'superAdmin' },
                attributes: ['id', 'email']
            });

            for (const superAdmin of superAdmins) {
                await this.createNotification(superAdmin.id, {
                    title: '👥 Student Enrolled',
                    message: `A new student has enrolled in "${classInfo.class_name}"`,
                    type: 'enrollment',
                    priority: 'low'
                });
            }
        } catch (error) {
            console.error('Error handling enrollment notification:', error);
        }
    }

    // ========================================
    // ATTENDANCE NOTIFICATIONS
    // ========================================

    async handleAttendanceNotification(attendanceData) {
        try {
            const classInfo = await Classes.findByPk(attendanceData.class_id, {
                include: [
                    { model: User, as: 'teacher', attributes: ['id', 'email'] }
                ]
            });

            if (!classInfo) return;

            // Notify Teacher Admin about attendance
            if (classInfo.teacher_admin_id) {
                await this.createNotification(classInfo.teacher_admin_id, {
                    title: '📊 Attendance Updated',
                    message: `Attendance has been updated for "${classInfo.class_name}"`,
                    type: 'attendance',
                    priority: 'low'
                });
            }

            // Notify Super Admin (only for significant attendance events)
            if (attendanceData.absent_count > 5) { // Threshold for significant absences
                const superAdmins = await User.findAll({
                    where: { role: 'superAdmin' },
                    attributes: ['id', 'email']
                });

                for (const superAdmin of superAdmins) {
                    await this.createNotification(superAdmin.id, {
                        title: '⚠️ High Absence Rate',
                        message: `High absence rate detected in "${classInfo.class_name}"`,
                        type: 'attendance_alert',
                        priority: 'medium'
                    });
                }
            }
        } catch (error) {
            console.error('Error handling attendance notification:', error);
        }
    }

    // ========================================
    // MATERIAL & CONTENT NOTIFICATIONS
    // ========================================

    async handleMaterialUploadNotification(materialData, uploadedBy) {
        try {
            const classInfo = await Classes.findByPk(materialData.class_id, {
                include: [
                    { model: User, as: 'teacher', attributes: ['id', 'email'] }
                ]
            });

            if (!classInfo) return;

            // Notify Teacher Admin
            if (classInfo.teacher_admin_id) {
                await this.createNotification(classInfo.teacher_admin_id, {
                    title: '📄 New Material Uploaded',
                    message: `New material "${materialData.title}" has been uploaded to "${classInfo.class_name}"`,
                    type: 'material_upload',
                    priority: 'medium'
                });
            }

            // Notify Super Admin
            const superAdmins = await User.findAll({
                where: { role: 'superAdmin' },
                attributes: ['id', 'email']
            });

            for (const superAdmin of superAdmins) {
                await this.createNotification(superAdmin.id, {
                    title: '📄 New Material Uploaded',
                    message: `New material "${materialData.title}" has been uploaded to "${classInfo.class_name}"`,
                    type: 'material_upload',
                    priority: 'low'
                });
            }
        } catch (error) {
            console.error('Error handling material upload notification:', error);
        }
    }

    // ========================================
    // PAYMENT & FINANCIAL NOTIFICATIONS
    // ========================================

    async handlePaymentNotification(paymentData) {
        try {
            // Notify Super Admin about all payments
            const superAdmins = await User.findAll({
                where: { role: 'superAdmin' },
                attributes: ['id', 'email']
            });

            for (const superAdmin of superAdmins) {
                await this.createNotification(superAdmin.id, {
                    title: '💰 Payment Received',
                    message: `Payment of ${paymentData.amount} received from ${paymentData.student_name}`,
                    type: 'payment',
                    priority: 'medium'
                });
            }

            // Notify Sub Admin (if payment is for their organization)
            if (paymentData.organization_id) {
                const subAdmins = await User.findAll({
                    include: [{
                        model: require('../models').SubAdminDetail,
                        as: 'subAdminDetail',
                        where: { organization_id: paymentData.organization_id }
                    }],
                    attributes: ['id', 'email']
                });

                for (const subAdmin of subAdmins) {
                    await this.createNotification(subAdmin.id, {
                        title: '💰 Payment Received',
                        message: `Payment of ${paymentData.amount} received from ${paymentData.student_name}`,
                        type: 'payment',
                        priority: 'medium'
                    });
                }
            }
        } catch (error) {
            console.error('Error handling payment notification:', error);
        }
    }

    // ========================================
    // SYSTEM & MAINTENANCE NOTIFICATIONS
    // ========================================

    async handleSystemMaintenanceNotification(maintenanceData) {
        try {
            // Notify all users about system maintenance
            const allUsers = await User.findAll({
                attributes: ['id', 'email', 'role']
            });

            for (const user of allUsers) {
                await this.createNotification(user.id, {
                    title: '🔧 System Maintenance',
                    message: maintenanceData.message,
                    type: 'system_maintenance',
                    priority: 'high'
                });
            }
        } catch (error) {
            console.error('Error handling system maintenance notification:', error);
        }
    }

    async handleErrorNotification(errorData) {
        try {
            // Notify Super Admin about system errors
            const superAdmins = await User.findAll({
                where: { role: 'superAdmin' },
                attributes: ['id', 'email']
            });

            for (const superAdmin of superAdmins) {
                await this.createNotification(superAdmin.id, {
                    title: '⚠️ System Error',
                    message: `System error: ${errorData.message}`,
                    type: 'system_error',
                    priority: 'high'
                });
            }
        } catch (error) {
            console.error('Error handling error notification:', error);
        }
    }

    // ========================================
    // CORE NOTIFICATION CREATION
    // ========================================

    async createNotification(userId, notificationData) {
        try {
            const notification = await Notification.create({
                user_id: userId,
                title: notificationData.title,
                message: notificationData.message,
                type: notificationData.type || 'info',
                read_status: false,
                email_sent: false,
                sender_id: notificationData.sender_id || 'system',
                sender_email: notificationData.sender_email || null
            });

            // Send real-time notification if Socket.IO is available
            if (this.io) {
                const user = await User.findByPk(userId);
                if (user) {
                    const payload = {
                        id: notification.id,
                        user_id: notification.user_id,
                        title: notification.title,
                        message: notification.message,
                        type: notification.type,
                        sender_id: notification.sender_id,
                        sender_email: notification.sender_email,
                        created_at: notification.created_at,
                        read_status: notification.read_status
                    };
                    this.io.to(user.email).emit('newNotification', payload);
                    this.io.to(`user_${user.email}`).emit('newNotification', payload);
                }
            }

            // Send email notification for high priority notifications
            if (notificationData.priority === 'high' || notificationData.type === 'system_error') {
                await this.sendEmailNotification(userId, notification);
            }

            console.log(`✅ Notification created for user ${userId}: ${notificationData.title}`);
            return notification;
        } catch (error) {
            console.error('Error creating notification:', error);
            throw error;
        }
    }

    async sendEmailNotification(userId, notification) {
        try {
            const user = await User.findByPk(userId);
            if (!user || !user.email) return;

            const emailResult = await sendEmail(
                user.email,
                notification.title,
                `
                <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 600px; margin: 0 auto;">
                    <h2 style="color: #333;">Smart Tuition System Notification</h2>
                    <p style="color: #666;">${notification.message}</p>
                    <p style="color: #999; font-size: 12px;">This is an automated message, please do not reply.</p>
                </div>
                `
            );

            if (emailResult.success) {
                await notification.update({ email_sent: true });
            }
        } catch (error) {
            console.error('Error sending email notification:', error);
        }
    }

    // ========================================
    // UTILITY METHODS
    // ========================================

    async getUnreadNotificationCount(userId) {
        try {
            const count = await Notification.count({
                where: { 
                    user_id: userId,
                    read_status: false
                }
            });
            return count;
        } catch (error) {
            console.error('Error getting unread notification count:', error);
            return 0;
        }
    }

    async markNotificationAsRead(notificationId, userId) {
        try {
            await Notification.update(
                { read_status: true },
                { 
                    where: { 
                        id: notificationId,
                        user_id: userId 
                    } 
                }
            );
        } catch (error) {
            console.error('Error marking notification as read:', error);
        }
    }

    async markAllNotificationsAsRead(userId) {
        try {
            await Notification.update(
                { read_status: true },
                { where: { user_id: userId } }
            );
        } catch (error) {
            console.error('Error marking all notifications as read:', error);
        }
    }
}

module.exports = ComprehensiveNotificationService; 