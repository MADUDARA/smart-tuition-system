const Activity = require('../models/Activity');

class ActivityService {
    static async logActivity({
        userId,
        userName,
        userRole,
        actionType,
        entityType,
        entityId = null,
        entityName = null,
        description,
        details = null,
        ipAddress = null,
        userAgent = null
    }) {
        try {
            const activity = await Activity.create({
                user_id: userId,
                user_name: userName,
                user_role: userRole,
                action_type: actionType,
                entity_type: entityType,
                entity_id: entityId,
                entity_name: entityName,
                description,
                details,
                ip_address: ipAddress,
                user_agent: userAgent
            });

            console.log(`Activity logged: ${actionType} ${entityType} by ${userName} (${userRole})`);
            return activity;
        } catch (error) {
            console.error('Error logging activity:', error);
            // Don't throw error to avoid breaking main functionality
            return null;
        }
    }

    // Helper methods for common activities
    static async logUserCreation(userId, userName, userRole, createdUserId, createdUserName, createdUserRole, ipAddress = null, userAgent = null) {
        return this.logActivity({
            userId,
            userName,
            userRole,
            actionType: 'create',
            entityType: 'user',
            entityId: createdUserId,
            entityName: createdUserName,
            description: `${userName} created a new ${createdUserRole}: ${createdUserName}`,
            details: { created_user_role: createdUserRole },
            ipAddress,
            userAgent
        });
    }

    static async logUserUpdate(userId, userName, userRole, updatedUserId, updatedUserName, updatedUserRole, ipAddress = null, userAgent = null) {
        return this.logActivity({
            userId,
            userName,
            userRole,
            actionType: 'update',
            entityType: 'user',
            entityId: updatedUserId,
            entityName: updatedUserName,
            description: `${userName} updated ${updatedUserRole}: ${updatedUserName}`,
            details: { updated_user_role: updatedUserRole },
            ipAddress,
            userAgent
        });
    }

    static async logUserDeletion(userId, userName, userRole, deletedUserId, deletedUserName, deletedUserRole, ipAddress = null, userAgent = null) {
        return this.logActivity({
            userId,
            userName,
            userRole,
            actionType: 'delete',
            entityType: 'user',
            entityId: deletedUserId,
            entityName: deletedUserName,
            description: `${userName} deleted ${deletedUserRole}: ${deletedUserName}`,
            details: { deleted_user_role: deletedUserRole },
            ipAddress,
            userAgent
        });
    }

    static async logClassCreation(userId, userName, userRole, classId, className, ipAddress = null, userAgent = null) {
        return this.logActivity({
            userId,
            userName,
            userRole,
            actionType: 'create',
            entityType: 'class',
            entityId: classId,
            entityName: className,
            description: `${userName} created a new class: ${className}`,
            ipAddress,
            userAgent
        });
    }

    static async logClassUpdate(userId, userName, userRole, classId, className, ipAddress = null, userAgent = null) {
        return this.logActivity({
            userId,
            userName,
            userRole,
            actionType: 'update',
            entityType: 'class',
            entityId: classId,
            entityName: className,
            description: `${userName} updated class: ${className}`,
            ipAddress,
            userAgent
        });
    }

    static async logClassDeletion(userId, userName, userRole, classId, className, ipAddress = null, userAgent = null) {
        return this.logActivity({
            userId,
            userName,
            userRole,
            actionType: 'delete',
            entityType: 'class',
            entityId: classId,
            entityName: className,
            description: `${userName} deleted class: ${className}`,
            ipAddress,
            userAgent
        });
    }

    static async logStudentRegistration(userId, userName, userRole, studentId, studentName, className, ipAddress = null, userAgent = null) {
        return this.logActivity({
            userId,
            userName,
            userRole,
            actionType: 'create',
            entityType: 'student',
            entityId: studentId,
            entityName: studentName,
            description: `${userName} registered student: ${studentName} in class: ${className}`,
            details: { class_name: className },
            ipAddress,
            userAgent
        });
    }

    static async logStudentUpdate(userId, userName, userRole, studentId, studentName, className, ipAddress = null, userAgent = null) {
        return this.logActivity({
            userId,
            userName,
            userRole,
            actionType: 'update',
            entityType: 'student',
            entityId: studentId,
            entityName: studentName,
            description: `${userName} updated student: ${studentName} in class: ${className}`,
            details: { class_name: className },
            ipAddress,
            userAgent
        });
    }

    static async logStudentDeletion(userId, userName, userRole, studentId, studentName, className, ipAddress = null, userAgent = null) {
        return this.logActivity({
            userId,
            userName,
            userRole,
            actionType: 'delete',
            entityType: 'student',
            entityId: studentId,
            entityName: studentName,
            description: `${userName} deleted student: ${studentName} from class: ${className}`,
            details: { class_name: className },
            ipAddress,
            userAgent
        });
    }

    static async logMaterialUpload(userId, userName, userRole, materialId, materialName, className, ipAddress = null, userAgent = null) {
        return this.logActivity({
            userId,
            userName,
            userRole,
            actionType: 'create',
            entityType: 'material',
            entityId: materialId,
            entityName: materialName,
            description: `${userName} uploaded material: ${materialName} for class: ${className}`,
            details: { class_name: className },
            ipAddress,
            userAgent
        });
    }

    static async logMaterialDeletion(userId, userName, userRole, materialId, materialName, className, ipAddress = null, userAgent = null) {
        return this.logActivity({
            userId,
            userName,
            userRole,
            actionType: 'delete',
            entityType: 'material',
            entityId: materialId,
            entityName: materialName,
            description: `${userName} deleted material: ${materialName} from class: ${className}`,
            details: { class_name: className },
            ipAddress,
            userAgent
        });
    }

    static async logAttendanceMarking(userId, userName, userRole, classId, className, studentCount, ipAddress = null, userAgent = null) {
        return this.logActivity({
            userId,
            userName,
            userRole,
            actionType: 'update',
            entityType: 'attendance',
            entityId: classId,
            entityName: className,
            description: `${userName} marked attendance for ${studentCount} students in class: ${className}`,
            details: { student_count: studentCount },
            ipAddress,
            userAgent
        });
    }

    static async logPaymentApproval(userId, userName, userRole, paymentId, studentName, amount, ipAddress = null, userAgent = null) {
        return this.logActivity({
            userId,
            userName,
            userRole,
            actionType: 'approve',
            entityType: 'payment',
            entityId: paymentId,
            entityName: studentName,
            description: `${userName} approved payment of LKR ${amount} for student: ${studentName}`,
            details: { amount },
            ipAddress,
            userAgent
        });
    }

    static async logPaymentRejection(userId, userName, userRole, paymentId, studentName, amount, ipAddress = null, userAgent = null) {
        return this.logActivity({
            userId,
            userName,
            userRole,
            actionType: 'reject',
            entityType: 'payment',
            entityId: paymentId,
            entityName: studentName,
            description: `${userName} rejected payment of LKR ${amount} for student: ${studentName}`,
            details: { amount },
            ipAddress,
            userAgent
        });
    }

    static async logQuestionPaperUpload(userId, userName, userRole, paperId, paperName, className, ipAddress = null, userAgent = null) {
        return this.logActivity({
            userId,
            userName,
            userRole,
            actionType: 'create',
            entityType: 'question_paper',
            entityId: paperId,
            entityName: paperName,
            description: `${userName} uploaded question paper: ${paperName} for class: ${className}`,
            details: { class_name: className },
            ipAddress,
            userAgent
        });
    }

    static async logLogin(userId, userName, userRole, ipAddress = null, userAgent = null) {
        return this.logActivity({
            userId,
            userName,
            userRole,
            actionType: 'login',
            entityType: 'user',
            entityId: userId,
            entityName: userName,
            description: `${userName} logged into the system`,
            ipAddress,
            userAgent
        });
    }

    static async logLogout(userId, userName, userRole, ipAddress = null, userAgent = null) {
        return this.logActivity({
            userId,
            userName,
            userRole,
            actionType: 'logout',
            entityType: 'user',
            entityId: userId,
            entityName: userName,
            description: `${userName} logged out of the system`,
            ipAddress,
            userAgent
        });
    }
}

module.exports = ActivityService; 