const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const {
    User,
    Notification,
    Classes,
    AdminTeacherRelationship,
    StudentEnrollment,
    StudentDetail,
} = require('../models');
const { sendEmail } = require('./emailService');

const getRoleLabel = (role, customType) => {
    if (customType?.label) return customType.label;
    switch (role) {
        case 'superAdmin':
            return 'Super Admin';
        case 'subAdmin':
            return 'Sub Admin';
        case 'teachersAdmin':
            return "Teacher's Admin";
        case 'teacher':
            return 'Teacher';
        default:
            return role || 'Admin';
    }
};

const resolveActor = async (req) => {
    if (req?.user?.id) {
        return {
            id: req.user.id,
            name: req.user.name || 'Admin',
            email: req.user.email || null,
            role: req.user.role,
            roleLabel: getRoleLabel(req.user.role, req.user.customType),
        };
    }

    // Fallback: decode Bearer token on routes that don't mount authenticateToken
    try {
        const authHeader = req?.headers?.authorization;
        const token = authHeader && authHeader.split(' ')[1];
        if (!token) return null;
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
        if (!decoded?.id) return null;
        const dbUser = await User.findByPk(decoded.id, {
            attributes: ['id', 'name', 'email', 'role'],
        });
        if (!dbUser) return null;
        return {
            id: dbUser.id,
            name: dbUser.name || 'Admin',
            email: dbUser.email || null,
            role: dbUser.role,
            roleLabel: getRoleLabel(dbUser.role),
        };
    } catch {
        return null;
    }
};

// Helper: find all teacher user IDs related to a Teacher Admin, Class, or Student
const resolveRelatedTeacherIds = async ({
    teacherIds = [],
    teacherNames = [],
    teacherAdminId = null,
    classId = null,
    studentId = null,
} = {}) => {
    const idSet = new Set((teacherIds || []).filter(Boolean).map(String));
    const nameSet = new Set((teacherNames || []).filter(Boolean).map((n) => String(n).trim()));

    try {
        if (teacherAdminId) {
            const rels = await AdminTeacherRelationship.findAll({
                where: { admin_id: String(teacherAdminId) },
                attributes: ['teacher_id'],
            });
            rels.forEach((r) => {
                if (r.teacher_id) idSet.add(String(r.teacher_id));
            });
        }
    } catch (err) {
        console.warn('Could not resolve teachers for teacherAdminId:', err.message);
    }

    try {
        if (classId) {
            const cls = await Classes.findByPk(String(classId), {
                attributes: ['class_id', 'teacher_id', 'teacher_name'],
            });
            if (cls?.teacher_id) idSet.add(String(cls.teacher_id));
            if (cls?.teacher_name) nameSet.add(String(cls.teacher_name).trim());
        }
    } catch (err) {
        console.warn('Could not resolve teacher for classId:', err.message);
    }

    try {
        if (studentId) {
            const enrollments = await StudentEnrollment.findAll({
                where: { student_id: String(studentId) },
                include: [
                    {
                        model: Classes,
                        as: 'class',
                        attributes: ['class_id', 'teacher_id', 'teacher_name'],
                    },
                ],
            });
            enrollments.forEach((enr) => {
                if (enr.class?.teacher_id) idSet.add(String(enr.class.teacher_id));
                if (enr.class?.teacher_name) nameSet.add(String(enr.class.teacher_name).trim());
            });

            const detail = await StudentDetail.findOne({
                where: { user_id: String(studentId) },
                attributes: ['teacher_name', 'class_name'],
            });
            if (detail?.teacher_name) nameSet.add(String(detail.teacher_name).trim());
            if (detail?.class_name) {
                const matchedCls = await Classes.findOne({
                    where: {
                        [Op.or]: [
                            { class_name: detail.class_name },
                            { class_id: detail.class_name },
                        ],
                    },
                    attributes: ['teacher_id', 'teacher_name'],
                });
                if (matchedCls?.teacher_id) idSet.add(String(matchedCls.teacher_id));
                if (matchedCls?.teacher_name) nameSet.add(String(matchedCls.teacher_name).trim());
            }
        }
    } catch (err) {
        console.warn('Could not resolve teachers for studentId:', err.message);
    }

    // Resolve any teacher names to user IDs
    if (nameSet.size > 0) {
        try {
            const matchedTeachers = await User.findAll({
                where: {
                    role: 'teacher',
                    name: { [Op.in]: Array.from(nameSet) },
                },
                attributes: ['id'],
            });
            matchedTeachers.forEach((t) => idSet.add(String(t.id)));
        } catch (err) {
            console.warn('Could not match teacher names to users:', err.message);
        }
    }

    return Array.from(idSet);
};

// Helper: find Teacher's Admin(s) linked to the given teacher IDs (falls back to active teachersAdmin users if no explicit link exists)
const resolveRelatedTeacherAdminIds = async (teacherIds = []) => {
    const adminIdSet = new Set();
    try {
        if (Array.isArray(teacherIds) && teacherIds.length > 0) {
            const rels = await AdminTeacherRelationship.findAll({
                where: {
                    teacher_id: { [Op.in]: teacherIds.map(String) },
                    status: 'active',
                },
                attributes: ['admin_id'],
            });
            rels.forEach((r) => {
                if (r.admin_id) adminIdSet.add(String(r.admin_id));
            });
        }
    } catch (err) {
        console.warn('Could not resolve teacher admins from relationships:', err.message);
    }

    if (adminIdSet.size === 0) {
        try {
            const fallbackAdmins = await User.findAll({
                where: { role: 'teachersAdmin', status: 'active' },
                attributes: ['id'],
            });
            fallbackAdmins.forEach((u) => adminIdSet.add(String(u.id)));
        } catch (err) {
            console.warn('Could not load fallback teacher admins:', err.message);
        }
    }

    return Array.from(adminIdSet);
};

const emitAndPersist = async ({ io, recipient, actor, title, message, type }) => {
    const notification = await Notification.create({
        user_id: recipient.id,
        title,
        message,
        type,
        read_status: false,
        email_sent: false,
        sender_id: actor.id,
        sender_email: actor.email,
    });

    if (io && recipient.email) {
        const payload = {
            id: notification.id,
            title: notification.title,
            message: notification.message,
            type: notification.type,
            created_at: notification.created_at,
            read_status: false,
            sender_id: actor.id,
            sender_email: actor.email,
        };
        io.to(recipient.email).emit('newNotification', payload);
        io.to(`user_${recipient.email}`).emit('newNotification', payload);
    }

    // Non-blocking email notification
    if (recipient.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient.email)) {
        const html = `
            <div style="font-family: 'Segoe UI', Arial, sans-serif; padding: 20px; max-width: 560px; margin: 0 auto; color: #0F172A;">
                <div style="border: 1px solid #E2E8F0; border-radius: 12px; overflow: hidden;">
                    <div style="background: #1E40AF; color: #FFFFFF; padding: 16px 20px;">
                        <h3 style="margin: 0; font-size: 16px;">${title}</h3>
                    </div>
                    <div style="padding: 20px; background: #FFFFFF;">
                        <p style="margin: 0 0 12px; font-size: 14px; line-height: 1.6;">${message}</p>
                        <p style="margin: 0; font-size: 12px; color: #64748B;">
                            Action by: <strong>${actor.name}</strong> (${actor.roleLabel}) &bull; ${new Date().toLocaleString()}
                        </p>
                    </div>
                </div>
            </div>
        `;
        sendEmail(recipient.email, title, html)
            .then((res) => {
                if (res?.success) {
                    notification.update({ email_sent: true }).catch(() => {});
                }
            })
            .catch(() => {});
    }

    return notification;
};

/**
 * Notify Super Admin(s), related Teacher(s), and (when notifyTeacherAdmins is true) related Teacher's Admin(s).
 * - For Sub Admin / Custom Admin actions: always notifies Super Admins + related Teachers (+ Teacher Admins if enabled).
 * - When notifyOnSuperAdmin is true (e.g. Student / Enrollment / Payment / Free Card changes):
 *   also fires when Super Admin or Teacher's Admin performs the action so related Teachers & Teacher Admins are notified.
 */
const notifySubAdminAction = async (
    req,
    {
        action = 'updated',
        entityType = 'Record',
        entityName = '',
        details = '',
        teacherIds = [],
        teacherNames = [],
        teacherAdminId = null,
        teacherAdminIds = [],
        classId = null,
        studentId = null,
        notifyTeacherAdmins = false,
        notifyOnSuperAdmin = false,
        type = 'sub_admin_action',
    } = {}
) => {
    try {
        const actor = await resolveActor(req);
        if (!actor) return [];

        const isSubOrCustomAdmin = actor.role === 'subAdmin' || actor.role === 'customAdmin';
        const isSuperOrTeacherAdmin = actor.role === 'superAdmin' || actor.role === 'teachersAdmin';

        if (!isSubOrCustomAdmin && !(notifyOnSuperAdmin && isSuperOrTeacherAdmin)) {
            return [];
        }

        const io = req?.app?.get ? req.app.get('io') : null;
        const recipientMap = new Map();

        // 1. Super Admins (notified whenever a non-superAdmin takes an action)
        let superAdminCount = 0;
        if (actor.role !== 'superAdmin') {
            const superAdmins = await User.findAll({
                where: { role: 'superAdmin', status: 'active' },
                attributes: ['id', 'name', 'email', 'role'],
            });
            superAdmins.forEach((u) => {
                if (u?.id && String(u.id) !== String(actor.id)) {
                    recipientMap.set(String(u.id), u);
                    superAdminCount++;
                }
            });
        }

        // 2. Related Teacher(s)
        const resolvedTeacherIds = await resolveRelatedTeacherIds({
            teacherIds,
            teacherNames,
            teacherAdminId,
            classId,
            studentId,
        });

        let teacherCount = 0;
        if (resolvedTeacherIds.length > 0) {
            const relatedTeachers = await User.findAll({
                where: {
                    id: { [Op.in]: resolvedTeacherIds },
                    status: 'active',
                },
                attributes: ['id', 'name', 'email', 'role'],
            });
            relatedTeachers.forEach((u) => {
                if (u?.id && String(u.id) !== String(actor.id) && !recipientMap.has(String(u.id))) {
                    recipientMap.set(String(u.id), u);
                    teacherCount++;
                }
            });
        }

        // 3. Related Teacher's Admin(s)
        let teacherAdminCount = 0;
        if (notifyTeacherAdmins) {
            const explicitAdminIds = (teacherAdminIds || []).filter(Boolean).map(String);
            const resolvedAdminIds =
                explicitAdminIds.length > 0
                    ? explicitAdminIds
                    : await resolveRelatedTeacherAdminIds(resolvedTeacherIds);

            if (resolvedAdminIds.length > 0) {
                const relatedTeacherAdmins = await User.findAll({
                    where: {
                        id: { [Op.in]: resolvedAdminIds },
                        status: 'active',
                    },
                    attributes: ['id', 'name', 'email', 'role'],
                });
                relatedTeacherAdmins.forEach((u) => {
                    if (u?.id && String(u.id) !== String(actor.id) && !recipientMap.has(String(u.id))) {
                        recipientMap.set(String(u.id), u);
                        teacherAdminCount++;
                    }
                });
            }
        }

        if (recipientMap.size === 0) return [];

        const actionLabel = action.charAt(0).toUpperCase() + action.slice(1);
        const title = `${actor.roleLabel} ${actionLabel} ${entityType}`;
        const targetText = entityName ? ` "${entityName}"` : '';
        const extraText = details ? ` — ${details}` : '';
        const message = `${actor.roleLabel} ${actor.name} (${actor.id}) ${action} ${entityType}${targetText}${extraText}.`;

        const results = [];
        for (const recipient of recipientMap.values()) {
            try {
                const notif = await emitAndPersist({
                    io,
                    recipient,
                    actor,
                    title,
                    message,
                    type,
                });
                results.push(notif);
            } catch (err) {
                console.error(`Failed to notify ${recipient.id}:`, err.message);
            }
        }

        console.log(
            `🔔 Action notifications sent (${results.length} total: ${superAdminCount} superAdmin, ${teacherCount} teacher, ${teacherAdminCount} teacherAdmin): ${title}`
        );
        return results;
    } catch (error) {
        console.error('Error in notifySubAdminAction:', error);
        return [];
    }
};

module.exports = {
    notifySubAdminAction,
    resolveRelatedTeacherIds,
    resolveRelatedTeacherAdminIds,
};
