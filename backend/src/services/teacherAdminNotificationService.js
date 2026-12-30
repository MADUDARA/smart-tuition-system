const { 
    Notification, 
    User, 
    Classes, 
    StudentEnrollment, 
    Attendance,
    ClassMaterial,
    TeacherAdminDetail 
} = require('../models');

// Automatically create notifications for Teacher Admin when events occur
class TeacherAdminNotificationService {
    
    // When a new student enrolls in their class
    static async notifyStudentEnrollment(classId, studentId, teacherAdminId) {
        try {
            const student = await User.findByPk(studentId, {
                include: [{ model: require('../models').StudentDetail, as: 'studentDetail' }]
            });
            
            const classInfo = await Classes.findByPk(classId);
            
            await Notification.create({
                title: '👥 New Student Enrollment',
                message: `${student.studentDetail?.full_name || student.username} has enrolled in ${classInfo.class_name}`,
                type: 'info',
                priority: 'normal',
                sender_id: null, // System generated
                sender_role: 'system',
                recipient_id: teacherAdminId,
                target_role: 'teacher_admin',
                class_id: classId,
                student_id: studentId,
                is_read: false,
                created_at: new Date()
            });
            
            console.log(`✅ Notification sent to Teacher Admin ${teacherAdminId} for new enrollment`);
        } catch (error) {
            console.error('Error creating enrollment notification:', error);
        }
    }

    // When attendance is marked for their class
    static async notifyAttendanceUpdate(classId, attendanceData, teacherAdminId) {
        try {
            const classInfo = await Classes.findByPk(classId);
            const presentCount = attendanceData.filter(a => a.status === 'present').length;
            const totalCount = attendanceData.length;
            
            await Notification.create({
                title: '📊 Attendance Updated',
                message: `Attendance marked for ${classInfo.class_name}: ${presentCount}/${totalCount} students present`,
                type: 'info',
                priority: 'normal',
                sender_id: null,
                sender_role: 'system',
                recipient_id: teacherAdminId,
                target_role: 'teacher_admin',
                class_id: classId,
                is_read: false,
                created_at: new Date()
            });
            
            // Alert for low attendance
            const attendanceRate = (presentCount / totalCount) * 100;
            if (attendanceRate < 60) {
                await Notification.create({
                    title: '⚠️ Low Attendance Alert',
                    message: `${classInfo.class_name} has low attendance (${attendanceRate.toFixed(1)}%). Consider reaching out to absent students.`,
                    type: 'warning',
                    priority: 'high',
                    sender_id: null,
                    sender_role: 'system',
                    recipient_id: teacherAdminId,
                    target_role: 'teacher_admin',
                    class_id: classId,
                    is_read: false,
                    created_at: new Date()
                });
            }
        } catch (error) {
            console.error('Error creating attendance notification:', error);
        }
    }

    // When new material is uploaded to their class
    static async notifyMaterialUpload(classId, materialId, teacherAdminId, uploaderName) {
        try {
            const classInfo = await Classes.findByPk(classId);
            const material = await ClassMaterial.findByPk(materialId);
            
            await Notification.create({
                title: '📚 New Material Uploaded',
                message: `New material "${material.title}" has been uploaded to ${classInfo.class_name} by ${uploaderName}`,
                type: 'success',
                priority: 'normal',
                sender_id: null,
                sender_role: 'system',
                recipient_id: teacherAdminId,
                target_role: 'teacher_admin',
                class_id: classId,
                material_id: materialId,
                is_read: false,
                created_at: new Date()
            });
        } catch (error) {
            console.error('Error creating material upload notification:', error);
        }
    }

    // When reports are generated for their classes
    static async notifyReportGeneration(teacherAdminId, reportType, reportData) {
        try {
            await Notification.create({
                title: '📊 Report Generated',
                message: `Your ${reportType} report is ready! Generated ${reportData.classCount} class reports and ${reportData.studentCount} student reports.`,
                type: 'success',
                priority: 'normal',
                sender_id: null,
                sender_role: 'system',
                recipient_id: teacherAdminId,
                target_role: 'teacher_admin',
                is_read: false,
                created_at: new Date()
            });
        } catch (error) {
            console.error('Error creating report notification:', error);
        }
    }

    // Daily summary notification
    static async sendDailySummary(teacherAdminId) {
        try {
            const teacherClasses = await Classes.findAll({
                where: { teacher_admin_id: teacherAdminId }
            });

            let summary = {
                totalClasses: teacherClasses.length,
                activeStudents: 0,
                pendingMaterials: 0,
                recentActivities: []
            };

            // Count active students across all classes
            for (const classItem of teacherClasses) {
                const enrollments = await StudentEnrollment.count({
                    where: { 
                        class_id: classItem.class_id,
                        enrollment_status: 'active'
                    }
                });
                summary.activeStudents += enrollments;
            }

            await Notification.create({
                title: '📈 Daily Summary',
                message: `Today's overview: ${summary.totalClasses} classes, ${summary.activeStudents} active students. Check your dashboard for detailed insights.`,
                type: 'info',
                priority: 'low',
                sender_id: null,
                sender_role: 'system',
                recipient_id: teacherAdminId,
                target_role: 'teacher_admin',
                is_read: false,
                created_at: new Date()
            });
        } catch (error) {
            console.error('Error creating daily summary:', error);
        }
    }

    // When Super Admin or Sub Admin sends notification to Teacher Admin
    static async sendAdminNotification(fromUserId, fromRole, toTeacherAdminId, title, message, type = 'info', priority = 'normal') {
        try {
            const sender = await User.findByPk(fromUserId);
            
            await Notification.create({
                title: `📢 ${title}`,
                message: `From ${fromRole.replace('_', ' ').toUpperCase()}: ${message}`,
                type: type,
                priority: priority,
                sender_id: fromUserId,
                sender_role: fromRole,
                recipient_id: toTeacherAdminId,
                target_role: 'teacher_admin',
                is_read: false,
                created_at: new Date()
            });

            console.log(`✅ Admin notification sent from ${fromRole} to Teacher Admin ${toTeacherAdminId}`);
        } catch (error) {
            console.error('Error sending admin notification:', error);
        }
    }

    // Get all notifications for a specific Teacher Admin
    static async getTeacherAdminNotifications(teacherAdminId, limit = 20) {
        try {
            return await Notification.findAll({
                where: { 
                    recipient_id: teacherAdminId,
                    target_role: 'teacher_admin'
                },
                include: [
                    {
                        model: User,
                        as: 'sender',
                        attributes: ['id', 'username', 'email'],
                        required: false
                    }
                ],
                order: [['created_at', 'DESC']],
                limit: limit
            });
        } catch (error) {
            console.error('Error fetching teacher admin notifications:', error);
            return [];
        }
    }

    // Mark notification as read
    static async markAsRead(notificationId, teacherAdminId) {
        try {
            await Notification.update(
                { is_read: true, read_at: new Date() },
                { 
                    where: { 
                        id: notificationId,
                        recipient_id: teacherAdminId 
                    } 
                }
            );
        } catch (error) {
            console.error('Error marking notification as read:', error);
        }
    }

    // Get unread count
    static async getUnreadCount(teacherAdminId) {
        try {
            return await Notification.count({
                where: { 
                    recipient_id: teacherAdminId,
                    target_role: 'teacher_admin',
                    is_read: false
                }
            });
        } catch (error) {
            console.error('Error getting unread count:', error);
            return 0;
        }
    }
}

module.exports = TeacherAdminNotificationService; 