const { User, Classes, Notification, StudentClassAccess } = require('../models');
const { hasAccessToClass } = require('../utils/teacherAdminScope');
const {
    evaluateStudentClassAccess,
    getCurrentMonthKey,
    formatMonthLabel,
} = require('../utils/studentClassAccessHelper');

const notifyStudentOfAccessChange = async (io, studentUser, classObj, payload) => {
    if (!studentUser?.id) return;
    try {
        const created = await Notification.create({
            user_id: studentUser.id,
            title: payload.title,
            message: payload.message,
            type: payload.type || 'info',
            read_status: false,
            sender_id: payload.sender_id || null,
            sender_email: payload.sender_email || null,
        });

        if (io && studentUser.email) {
            io.to(studentUser.email).emit('new_notification', {
                id: created.id,
                title: created.title,
                message: created.message,
                type: created.type,
                created_at: created.created_at,
                read_status: false,
            });
            io.to(studentUser.email).emit('class:access-updated', {
                class_id: classObj.class_id,
                class_name: classObj.class_name,
                has_access: payload.has_access,
                access_source: payload.access_source,
                access_label: payload.access_label,
                message: payload.message,
            });
        }
    } catch (err) {
        console.warn('Could not notify student of class access change:', err.message);
    }
};

/**
 * PUT /api/student-access/grant
 * Manually grants a student access to a class even if they haven't paid for the current month.
 */
const grantManualClassAccess = async (req, res) => {
    try {
        const { student_id, class_id, scope = 'current_month', reason = '' } = req.body || {};

        if (!student_id || !class_id) {
            return res.status(400).json({
                success: false,
                message: 'student_id and class_id are required.',
            });
        }

        const classRecord = await hasAccessToClass(req.user, class_id);
        if (!classRecord) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to manage student access for this class.',
            });
        }

        const studentUser = await User.findOne({
            where: { id: String(student_id), role: 'student' },
            attributes: ['id', 'name', 'email', 'status'],
        });
        if (!studentUser) {
            return res.status(404).json({ success: false, message: 'Student not found.' });
        }

        const currentMonth = getCurrentMonthKey();
        const billingMonth = scope === 'ongoing' ? null : currentMonth;
        const trimmedReason = String(reason || '').trim() || 'Manual access granted by instructor';

        const [record, created] = await StudentClassAccess.findOrCreate({
            where: {
                student_id: String(student_id),
                class_id: String(class_id),
            },
            defaults: {
                access_mode: 'manual_grant',
                billing_month: billingMonth,
                reason: trimmedReason,
                updated_by: req.user.id,
                updated_by_name: req.user.name || "Teacher's Admin",
            },
        });

        if (!created) {
            await record.update({
                access_mode: 'manual_grant',
                billing_month: billingMonth,
                reason: trimmedReason,
                updated_by: req.user.id,
                updated_by_name: req.user.name || "Teacher's Admin",
            });
        }

        const accessState = await evaluateStudentClassAccess(student_id, classRecord, currentMonth);
        const io = req.app.get('io');
        const scopeText = billingMonth ? `for ${formatMonthLabel(billingMonth)}` : '(ongoing until revoked)';

        await notifyStudentOfAccessChange(io, studentUser, classRecord, {
            title: 'Class Access Granted',
            message: `${req.user.name || "Your Teacher's Admin"} manually granted you access to "${classRecord.class_name}" ${scopeText}.${trimmedReason ? ` Note: ${trimmedReason}` : ''}`,
            type: 'success',
            sender_id: req.user.id,
            sender_email: req.user.email,
            has_access: accessState.has_access,
            access_source: accessState.access_source,
            access_label: accessState.access_label,
        });

        return res.json({
            success: true,
            message: `Manual access granted to ${studentUser.name} for ${classRecord.class_name} ${scopeText}.`,
            access: accessState,
        });
    } catch (error) {
        console.error('Error granting manual class access:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to grant manual class access.',
        });
    }
};

/**
 * PUT /api/student-access/revoke
 * Removes manual access (back to 'auto' payment check) OR explicitly locks access ('manual_revoke').
 */
const revokeClassAccess = async (req, res) => {
    try {
        const { student_id, class_id, mode = 'auto', reason = '' } = req.body || {};

        if (!student_id || !class_id) {
            return res.status(400).json({
                success: false,
                message: 'student_id and class_id are required.',
            });
        }

        const classRecord = await hasAccessToClass(req.user, class_id);
        if (!classRecord) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to manage student access for this class.',
            });
        }

        const studentUser = await User.findOne({
            where: { id: String(student_id), role: 'student' },
            attributes: ['id', 'name', 'email', 'status'],
        });
        if (!studentUser) {
            return res.status(404).json({ success: false, message: 'Student not found.' });
        }

        const targetMode = mode === 'manual_revoke' ? 'manual_revoke' : 'auto';
        const trimmedReason = String(reason || '').trim() || null;

        const [record, created] = await StudentClassAccess.findOrCreate({
            where: {
                student_id: String(student_id),
                class_id: String(class_id),
            },
            defaults: {
                access_mode: targetMode,
                billing_month: null,
                reason: trimmedReason,
                updated_by: req.user.id,
                updated_by_name: req.user.name || "Teacher's Admin",
            },
        });

        if (!created) {
            await record.update({
                access_mode: targetMode,
                billing_month: null,
                reason: trimmedReason,
                updated_by: req.user.id,
                updated_by_name: req.user.name || "Teacher's Admin",
            });
        }

        const currentMonth = getCurrentMonthKey();
        const accessState = await evaluateStudentClassAccess(student_id, classRecord, currentMonth);
        const io = req.app.get('io');

        await notifyStudentOfAccessChange(io, studentUser, classRecord, {
            title: accessState.has_access ? 'Class Access Restored to Automatic' : 'Class Access Locked',
            message: accessState.has_access
                ? `Your access to "${classRecord.class_name}" is now managed automatically based on your payment status.`
                : `Your access to "${classRecord.class_name}" was locked by ${req.user.name || "your Teacher's Admin"}.${trimmedReason ? ` Reason: ${trimmedReason}` : ' Please settle your monthly payment or contact your instructor.'}`,
            type: accessState.has_access ? 'info' : 'warning',
            sender_id: req.user.id,
            sender_email: req.user.email,
            has_access: accessState.has_access,
            access_source: accessState.access_source,
            access_label: accessState.access_label,
        });

        return res.json({
            success: true,
            message:
                targetMode === 'manual_revoke'
                    ? `Access locked for ${studentUser.name} in ${classRecord.class_name}.`
                    : `Manual access removed for ${studentUser.name} in ${classRecord.class_name}.`,
            access: accessState,
        });
    } catch (error) {
        console.error('Error revoking class access:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to update student class access.',
        });
    }
};

module.exports = {
    grantManualClassAccess,
    revokeClassAccess,
};
