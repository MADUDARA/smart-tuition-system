const db = require('../database/db');

class NotificationService {
    // Create a notification record in the database
    static async createNotification(userId, type, title, message, data = {}, priority = 'medium') {
        try {
            const query = `
                INSERT INTO notifications 
                (user_id, type, title, message, data, priority, created_at)
                VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
                RETURNING id, created_at
            `;
            
            const result = await db.query(query, [
                userId,
                type,
                title,
                message,
                JSON.stringify(data),
                priority
            ]);

            console.log(`✅ Notification created for user ${userId}: ${title}`);
            return result.rows[0];
        } catch (error) {
            console.error('❌ Error creating notification:', error);
            throw error;
        }
    }

    // Create payment approval notifications for all relevant parties
    static async createPaymentApprovalNotifications(paymentDetails, paymentId, studentId) {
        try {
            const notifications = [];

            // Get Sub-Admin
            const subAdminQuery = `
                SELECT id, name FROM users 
                WHERE role IN ('sub_admin', 'subAdmin') 
                ORDER BY created_at ASC 
                LIMIT 1
            `;
            const subAdminResult = await db.query(subAdminQuery);

            // Get Super Admin
            const superAdminQuery = `
                SELECT id, name FROM users 
                WHERE role IN ('superAdmin', 'super_admin') 
                ORDER BY created_at ASC 
                LIMIT 1
            `;
            const superAdminResult = await db.query(superAdminQuery);

            // Get Related Teacher
            const teacherQuery = `
                SELECT DISTINCT u.id, u.name 
                FROM users u
                JOIN student_enrollments se ON u.id = se.teacher_id
                WHERE se.student_id = $1 AND u.role IN ('teacher', 'teachersAdmin', 'teachers_admin')
                ORDER BY se.created_at DESC
                LIMIT 1
            `;
            const teacherResult = await db.query(teacherQuery, [studentId]);

            // 1. Notification for Sub-Admin (Action Required)
            if (subAdminResult.rows.length > 0) {
                const subAdmin = subAdminResult.rows[0];
                const classInfo = paymentDetails.classInfo && paymentDetails.classInfo.class_name !== 'Not specified' 
                    ? ` for ${paymentDetails.classInfo.class_name} (${paymentDetails.classInfo.subject})` 
                    : '';
                
                const notification = await this.createNotification(
                    subAdmin.id,
                    'payment_approval_required',
                    '🔔 Payment Approval Required',
                    `Payment receipt from ${paymentDetails.studentName}${classInfo} requires approval - Rs. ${(paymentDetails.amount / 100).toFixed(2)}`,
                    {
                        paymentId,
                        studentName: paymentDetails.studentName,
                        amount: paymentDetails.amount,
                        description: paymentDetails.description,
                        classInfo: paymentDetails.classInfo || {},
                        actionRequired: true,
                        approvalUrl: `/subadmin/payment-approvals`
                    },
                    'high'
                );
                notifications.push({ recipient: 'Sub-Admin', notificationId: notification.id });
            }

            // 2. Notification for Super Admin (Informational)
            if (superAdminResult.rows.length > 0) {
                const superAdmin = superAdminResult.rows[0];
                const classInfo = paymentDetails.classInfo && paymentDetails.classInfo.class_name !== 'Not specified' 
                    ? ` for ${paymentDetails.classInfo.class_name} (${paymentDetails.classInfo.subject})` 
                    : '';
                
                const notification = await this.createNotification(
                    superAdmin.id,
                    'payment_submission_info',
                    '📊 Payment Receipt Submitted',
                    `Student ${paymentDetails.studentName} submitted payment receipt${classInfo} - Rs. ${(paymentDetails.amount / 100).toFixed(2)}`,
                    {
                        paymentId,
                        studentName: paymentDetails.studentName,
                        amount: paymentDetails.amount,
                        description: paymentDetails.description,
                        classInfo: paymentDetails.classInfo || {},
                        actionRequired: false,
                        infoType: 'payment_submission'
                    },
                    'medium'
                );
                notifications.push({ recipient: 'Super Admin', notificationId: notification.id });
            }

            // 3. Notification for Related Teacher (Informational)
            if (teacherResult.rows.length > 0) {
                const teacher = teacherResult.rows[0];
                const classInfo = paymentDetails.classInfo && paymentDetails.classInfo.class_name !== 'Not specified' 
                    ? ` for ${paymentDetails.classInfo.class_name} (${paymentDetails.classInfo.subject})` 
                    : '';
                
                const notification = await this.createNotification(
                    teacher.id,
                    'student_payment_info',
                    '👨‍🏫 Student Payment Update',
                    `Your student ${paymentDetails.studentName} submitted a payment receipt${classInfo} - Rs. ${(paymentDetails.amount / 100).toFixed(2)}`,
                    {
                        paymentId,
                        studentId,
                        studentName: paymentDetails.studentName,
                        amount: paymentDetails.amount,
                        description: paymentDetails.description,
                        classInfo: paymentDetails.classInfo || {},
                        actionRequired: false,
                        infoType: 'student_update'
                    },
                    'low'
                );
                notifications.push({ recipient: 'Teacher', notificationId: notification.id });
            }

            console.log(`✅ Created ${notifications.length} payment approval notifications`);
            return notifications;

        } catch (error) {
            console.error('❌ Error creating payment approval notifications:', error);
            throw error;
        }
    }

    // Get notifications for a user
    static async getUserNotifications(userId, limit = 10, offset = 0) {
        try {
            const query = `
                SELECT id, type, title, message, data, priority, is_read, created_at
                FROM notifications 
                WHERE user_id = $1 
                ORDER BY created_at DESC 
                LIMIT $2 OFFSET $3
            `;
            
            const result = await db.query(query, [userId, limit, offset]);
            return result.rows;
        } catch (error) {
            console.error('❌ Error fetching user notifications:', error);
            throw error;
        }
    }

    // Mark notification as read
    static async markAsRead(notificationId, userId) {
        try {
            const query = `
                UPDATE notifications 
                SET is_read = TRUE, read_at = CURRENT_TIMESTAMP 
                WHERE id = $1 AND user_id = $2
                RETURNING id
            `;
            
            const result = await db.query(query, [notificationId, userId]);
            return result.rows.length > 0;
        } catch (error) {
            console.error('❌ Error marking notification as read:', error);
            throw error;
        }
    }

    // Get unread notification count for a user
    static async getUnreadCount(userId) {
        try {
            const query = `
                SELECT COUNT(*) as count 
                FROM notifications 
                WHERE user_id = $1 AND is_read = FALSE
            `;
            
            const result = await db.query(query, [userId]);
            return parseInt(result.rows[0].count);
        } catch (error) {
            console.error('❌ Error getting unread count:', error);
            return 0;
        }
    }

    // Create approval status update notifications
    static async createApprovalStatusNotification(paymentId, studentId, status, comments = '') {
        try {
            const statusText = status === 'approved' ? '✅ Approved' : '❌ Rejected';
            const statusIcon = status === 'approved' ? '✅' : '❌';
            
            const notification = await this.createNotification(
                studentId,
                'payment_approval_status',
                `${statusIcon} Payment ${status.charAt(0).toUpperCase() + status.slice(1)}`,
                `Your payment receipt has been ${status}${comments ? `. Comment: ${comments}` : ''}`,
                {
                    paymentId,
                    status,
                    comments,
                    actionRequired: false
                },
                status === 'approved' ? 'medium' : 'high'
            );

            console.log(`✅ Created approval status notification for student ${studentId}`);
            return notification;
        } catch (error) {
            console.error('❌ Error creating approval status notification:', error);
            throw error;
        }
    }
}

module.exports = NotificationService; 