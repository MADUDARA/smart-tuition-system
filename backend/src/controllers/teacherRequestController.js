const { Op } = require('sequelize');
const sequelize = require('../config/database');
const {
    User,
    TeacherDetail,
    TeacherActionRequest,
    Notification,
    Classes,
    AdminTeacherRelationship,
    Activity,
    PaymentRequest,
    PhysicalClassQR,
    QRCode,
    ClassMaterial,
    Attendance,
} = require('../models');
const { sendEmail } = require('../services/emailService');

const generateTeacherId = async (transaction) => {
    const existing = await User.findAll({
        where: { id: { [Op.like]: 'TEA_%' } },
        attributes: ['id'],
        transaction,
    });
    let maxNum = 0;
    existing.forEach((u) => {
        const num = parseInt(String(u.id).replace(/^TEA_/i, ''), 10);
        if (!Number.isNaN(num) && num > maxNum) maxNum = num;
    });
    return `TEA_${String(maxNum + 1).padStart(3, '0')}`;
};

const notifyUser = async ({ io, recipient, title, message, type, senderId, senderEmail }) => {
    if (!recipient?.id) return null;
    try {
        const notif = await Notification.create({
            user_id: recipient.id,
            title,
            message,
            type: type || 'teacher_request',
            read_status: false,
            email_sent: false,
            sender_id: senderId || 'system',
            sender_email: senderEmail || null,
        });

        if (io && recipient.email) {
            const payload = {
                id: notif.id,
                title: notif.title,
                message: notif.message,
                type: notif.type,
                created_at: notif.created_at,
                read_status: false,
            };
            io.to(recipient.email).emit('newNotification', payload);
            io.to(`user_${recipient.email}`).emit('newNotification', payload);
        }

        if (recipient.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient.email)) {
            sendEmail(
                recipient.email,
                title,
                `<div style="font-family:'Segoe UI',Arial,sans-serif;padding:20px;max-width:560px;margin:0 auto;">
                    <h3 style="color:#1E40AF;margin:0 0 12px;">${title}</h3>
                    <p style="font-size:14px;color:#334155;line-height:1.6;">${message}</p>
                </div>`
            )
                .then((r) => {
                    if (r?.success) notif.update({ email_sent: true }).catch(() => {});
                })
                .catch(() => {});
        }

        return notif;
    } catch (err) {
        console.warn('Could not send teacher request notification:', err.message);
        return null;
    }
};

// Sub Admin / Custom Admin submits a request to create, update, or delete a Teacher
const createTeacherRequest = async (req, res) => {
    try {
        const {
            action_type = 'create',
            target_teacher_id = null,
            teacherData = {},
            reason = '',
        } = req.body || {};

        if (!['create', 'update', 'delete'].includes(action_type)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid action_type. Must be create, update, or delete.',
            });
        }

        if (req.user.role === 'superAdmin') {
            return res.status(400).json({
                success: false,
                message: 'Super Admin can perform teacher actions directly without requesting permission.',
            });
        }

        let targetTeacherName = teacherData?.name || null;

        if (action_type === 'create') {
            if (!teacherData?.name || !teacherData?.email) {
                return res.status(400).json({
                    success: false,
                    message: 'Teacher name and email are required.',
                });
            }
            const existingEmail = await User.findOne({
                where: { email: String(teacherData.email).trim().toLowerCase() },
            });
            if (existingEmail) {
                return res.status(409).json({
                    success: false,
                    message: 'A user with this email already exists.',
                });
            }
        } else {
            if (!target_teacher_id) {
                return res.status(400).json({
                    success: false,
                    message: 'target_teacher_id is required for update or delete requests.',
                });
            }
            const existingTeacher = await User.findOne({
                where: { id: target_teacher_id, role: 'teacher' },
                attributes: ['id', 'name', 'email'],
            });
            if (!existingTeacher) {
                return res.status(404).json({
                    success: false,
                    message: 'Target teacher not found.',
                });
            }
            targetTeacherName = targetTeacherName || existingTeacher.name;

            // Prevent duplicate pending request of same action on same teacher
            const dup = await TeacherActionRequest.findOne({
                where: {
                    action_type,
                    target_teacher_id,
                    status: 'pending',
                },
            });
            if (dup) {
                return res.status(409).json({
                    success: false,
                    message: `A pending ${action_type} request for ${existingTeacher.name} is already awaiting Super Admin approval.`,
                });
            }
        }

        const record = await TeacherActionRequest.create({
            action_type,
            target_teacher_id: target_teacher_id || null,
            target_teacher_name: targetTeacherName,
            payload: teacherData || null,
            reason: reason ? String(reason).trim() : null,
            status: 'pending',
            requested_by_id: req.user.id,
            requested_by_name: req.user.name || 'Sub Admin',
            requested_by_role: req.user.customType?.label || req.user.role,
        });

        // Notify all Super Admins (DB + real-time Socket.IO + non-blocking email)
        const io = req.app.get('io');
        const superAdmins = await User.findAll({
            where: { role: 'superAdmin', status: 'active' },
            attributes: ['id', 'name', 'email'],
        });

        const verb = action_type === 'create' ? 'Add' : action_type === 'update' ? 'Edit' : 'Delete';
        const title = `Permission Required: ${verb} Teacher`;
        const message = `${record.requested_by_name} (${record.requested_by_role}) requested permission to ${verb.toLowerCase()} teacher "${targetTeacherName || target_teacher_id || 'New Teacher'}"${record.reason ? ` — Reason: ${record.reason}` : ''}. Open Teachers → Pending Approvals to approve or reject.`;

        for (const sa of superAdmins) {
            await notifyUser({
                io,
                recipient: sa,
                title,
                message,
                type: 'teacher_request',
                senderId: req.user.id,
                senderEmail: req.user.email,
            });
        }

        if (io) {
            const socketPayload = {
                type: 'teacher_request',
                requestId: record.id,
                action_type: record.action_type,
                target_teacher_id: record.target_teacher_id,
                target_teacher_name: record.target_teacher_name,
                requesterId: req.user.id,
                requesterName: req.user.name,
                requesterEmail: req.user.email,
                teacherData: record.payload,
                reason: record.reason,
                timestamp: record.created_at,
            };
            io.to('super_admin_room').emit('teacher_request', socketPayload);
            io.emit('teacher_request', socketPayload);
        }

        return res.status(201).json({
            success: true,
            message: `${verb} teacher request sent to Super Admin for approval.`,
            requestId: record.id,
            data: record,
        });
    } catch (error) {
        console.error('Error creating teacher request:', error);
        return res.status(500).json({
            success: false,
            message: 'Error sending teacher request',
            error: error.message,
        });
    }
};

// Super Admin: list all teacher action requests
const listTeacherRequests = async (req, res) => {
    try {
        const { status = 'pending' } = req.query;
        const where = {};
        if (status && status !== 'all') {
            where.status = status;
        }
        const requests = await TeacherActionRequest.findAll({
            where,
            order: [['created_at', 'DESC']],
        });
        const pendingCount = await TeacherActionRequest.count({ where: { status: 'pending' } });
        return res.json({
            success: true,
            pendingCount,
            data: requests,
        });
    } catch (error) {
        console.error('Error listing teacher requests:', error);
        return res.status(500).json({ success: false, message: 'Failed to load teacher requests' });
    }
};

// Sub Admin / Custom Admin: view their own submitted teacher requests
const getMyTeacherRequests = async (req, res) => {
    try {
        const requests = await TeacherActionRequest.findAll({
            where: { requested_by_id: req.user.id },
            order: [['created_at', 'DESC']],
            limit: 50,
        });
        return res.json({ success: true, data: requests });
    } catch (error) {
        console.error('Error loading user teacher requests:', error);
        return res.status(500).json({ success: false, message: 'Failed to load your requests' });
    }
};

// Super Admin: pending count badge
const getPendingRequestsCount = async (req, res) => {
    try {
        const pendingCount = await TeacherActionRequest.count({ where: { status: 'pending' } });
        return res.json({ success: true, pendingCount });
    } catch (error) {
        console.error('Error getting pending requests count:', error);
        return res.status(500).json({ success: false, message: 'Error getting pending count' });
    }
};

// Safely execute approved teacher deletion inside a transaction
const executeTeacherDelete = async (teacherId, transaction) => {
    const user = await User.findOne({ where: { id: teacherId, role: 'teacher' }, transaction });
    if (!user) throw new Error('Teacher no longer exists');

    if (Classes) {
        await Classes.update({ teacher_id: null, teacher_name: null }, { where: { teacher_id: teacherId }, transaction });
        await Classes.update({ assigned_by: null }, { where: { assigned_by: teacherId }, transaction });
    }
    if (AdminTeacherRelationship) {
        await AdminTeacherRelationship.destroy({
            where: { [Op.or]: [{ teacher_id: teacherId }, { admin_id: teacherId }] },
            transaction,
        });
    }
    if (Notification) {
        await Notification.destroy({ where: { user_id: teacherId }, transaction });
        await Notification.update({ sender_id: null }, { where: { sender_id: teacherId }, transaction });
    }
    if (Activity) {
        await Activity.destroy({ where: { user_id: teacherId }, transaction });
    }
    if (PaymentRequest) {
        await PaymentRequest.update({ approved_by: null }, { where: { approved_by: teacherId }, transaction });
    }
    if (PhysicalClassQR) {
        await PhysicalClassQR.update({ used_by: null }, { where: { used_by: teacherId }, transaction });
    }
    if (QRCode) {
        await QRCode.update({ used_by: null }, { where: { used_by: teacherId }, transaction });
    }
    const superAdmin = await User.findOne({ where: { role: 'superAdmin' }, attributes: ['id'], transaction });
    if (superAdmin && superAdmin.id !== teacherId) {
        if (ClassMaterial) {
            await ClassMaterial.update({ teacher_admin_id: superAdmin.id }, { where: { teacher_admin_id: teacherId }, transaction });
        }
        if (Attendance) {
            await Attendance.update({ teacher_admin_id: superAdmin.id }, { where: { teacher_admin_id: teacherId }, transaction });
        }
    }

    await TeacherDetail.destroy({ where: { user_id: teacherId }, transaction });
    await user.destroy({ transaction });
    return user;
};

// Super Admin: approve a pending teacher action request (create / update / delete)
const approveTeacherRequest = async (req, res) => {
    const transaction = await sequelize.transaction();
    try {
        const requestId = req.params.id || req.body.requestId;
        const reviewNote = req.body?.adminResponse || req.body?.review_note || '';

        const record = await TeacherActionRequest.findByPk(requestId, { transaction });
        if (!record) {
            await transaction.rollback();
            return res.status(404).json({ success: false, message: 'Teacher request not found' });
        }
        if (record.status !== 'pending') {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: `Request has already been ${record.status}`,
            });
        }

        const data = record.payload || {};
        let resultTeacher = null;

        if (record.action_type === 'create') {
            const cleanEmail = String(data.email || '').trim().toLowerCase();
            const existing = await User.findOne({ where: { email: cleanEmail }, transaction });
            if (existing) {
                await transaction.rollback();
                return res.status(409).json({
                    success: false,
                    message: 'A user with this email already exists',
                });
            }

            const newId = await generateTeacherId(transaction);
            const newUser = await User.create(
                {
                    id: newId,
                    name: String(data.name || '').trim(),
                    email: cleanEmail,
                    password: String(data.password || 'password123'),
                    role: 'teacher',
                    phone: data.phone || null,
                    status: 'active',
                },
                { transaction }
            );

            const shareType = ['percentage', 'rental', 'both', 'owner'].includes(String(data.institute_share_type || '').toLowerCase())
                ? String(data.institute_share_type).toLowerCase()
                : 'percentage';
            const parsedPct = parseFloat(data.institute_share_percentage);
            const parsedRental = parseFloat(data.monthly_rental);
            await TeacherDetail.create(
                {
                    user_id: newUser.id,
                    address: data.address || '',
                    subjects: data.subjects || '',
                    qualification: data.qualification || '',
                    experience: parseInt(data.experience, 10) || 0,
                    description: data.description || '',
                    status: 'active',
                    profile_picture: data.profile_picture || null,
                    institute_share_type: shareType,
                    institute_share_percentage:
                        shareType === 'owner'
                            ? 100
                            : shareType === 'rental'
                                ? 0
                                : (Number.isFinite(parsedPct) ? Math.min(100, Math.max(0, parsedPct)) : 20),
                    monthly_rental:
                        shareType === 'owner' || shareType === 'percentage'
                            ? 0
                            : (Number.isFinite(parsedRental) ? Math.max(0, parsedRental) : 0),
                },
                { transaction }
            );

            resultTeacher = { id: newUser.id, name: newUser.name, email: newUser.email, role: newUser.role };
        } else if (record.action_type === 'update') {
            const user = await User.findOne({
                where: { id: record.target_teacher_id, role: 'teacher' },
                transaction,
            });
            if (!user) {
                await transaction.rollback();
                return res.status(404).json({ success: false, message: 'Target teacher no longer exists' });
            }

            const userUpdates = {};
            if (data.name) userUpdates.name = String(data.name).trim();
            if (data.email) userUpdates.email = String(data.email).trim().toLowerCase();
            if (data.phone !== undefined) userUpdates.phone = data.phone;
            if (data.password && String(data.password).trim()) {
                userUpdates.password = String(data.password).trim();
            }
            await user.update(userUpdates, { transaction });

            const detail = await TeacherDetail.findOne({ where: { user_id: user.id }, transaction });
            if (detail) {
                const shareUpdates = {};
                if (data.institute_share_type !== undefined || data.institute_share_percentage !== undefined || data.monthly_rental !== undefined) {
                    const shareType = ['percentage', 'rental', 'both', 'owner'].includes(String(data.institute_share_type ?? detail.institute_share_type ?? 'percentage').toLowerCase())
                        ? String(data.institute_share_type ?? detail.institute_share_type ?? 'percentage').toLowerCase()
                        : 'percentage';
                    const parsedPct = parseFloat(data.institute_share_percentage ?? detail.institute_share_percentage ?? 20);
                    const parsedRental = parseFloat(data.monthly_rental ?? detail.monthly_rental ?? 0);
                    shareUpdates.institute_share_type = shareType;
                    shareUpdates.institute_share_percentage =
                        shareType === 'owner'
                            ? 100
                            : shareType === 'rental'
                                ? 0
                                : (Number.isFinite(parsedPct) ? Math.min(100, Math.max(0, parsedPct)) : 20);
                    shareUpdates.monthly_rental =
                        shareType === 'owner' || shareType === 'percentage'
                            ? 0
                            : (Number.isFinite(parsedRental) ? Math.max(0, parsedRental) : 0);
                }
                await detail.update(
                    {
                        ...(data.address !== undefined ? { address: data.address } : {}),
                        ...(data.subjects !== undefined ? { subjects: data.subjects } : {}),
                        ...(data.qualification !== undefined ? { qualification: data.qualification } : {}),
                        ...(data.experience !== undefined ? { experience: parseInt(data.experience, 10) || 0 } : {}),
                        ...(data.description !== undefined ? { description: data.description } : {}),
                        ...shareUpdates,
                    },
                    { transaction }
                );
            }

            if (data.name && Classes) {
                await Classes.update(
                    { teacher_name: String(data.name).trim() },
                    { where: { teacher_id: user.id }, transaction }
                );
            }

            resultTeacher = { id: user.id, name: user.name, email: user.email, role: user.role };
        } else if (record.action_type === 'delete') {
            const deleted = await executeTeacherDelete(record.target_teacher_id, transaction);
            resultTeacher = { id: deleted.id, name: deleted.name, email: deleted.email };
        }

        await record.update(
            {
                status: 'approved',
                reviewed_by_id: req.user.id,
                reviewed_by_name: req.user.name || 'Super Admin',
                review_note: reviewNote ? String(reviewNote).trim() : null,
                reviewed_at: new Date(),
            },
            { transaction }
        );

        await transaction.commit();

        // Notify requester + teacher (for create/update)
        const io = req.app.get('io');
        const verb =
            record.action_type === 'create'
                ? 'add'
                : record.action_type === 'update'
                    ? 'edit'
                    : 'delete';

        const requester = await User.findByPk(record.requested_by_id, {
            attributes: ['id', 'name', 'email'],
        });
        if (requester) {
            await notifyUser({
                io,
                recipient: requester,
                title: `Teacher Request Approved (${verb.toUpperCase()})`,
                message: `Super Admin ${req.user.name} approved your request to ${verb} teacher "${record.target_teacher_name || resultTeacher?.name || ''}".${reviewNote ? ` Note: ${reviewNote}` : ''}`,
                type: 'teacher_request_approved',
                senderId: req.user.id,
                senderEmail: req.user.email,
            });
            if (io) {
                const responsePayload = {
                    type: 'teacher_request_approved',
                    requestId: record.id,
                    action_type: record.action_type,
                    adminName: req.user.name,
                    adminEmail: req.user.email,
                    teacher: resultTeacher,
                    timestamp: new Date(),
                };
                io.to(`user_${requester.id}`).emit('teacher_request_response', responsePayload);
                io.to(`user_${requester.email}`).emit('teacher_request_response', responsePayload);
                io.to(requester.email).emit('teacher_request_response', responsePayload);
            }
        }

        if (record.action_type !== 'delete' && resultTeacher?.id) {
            const teacherUser = await User.findByPk(resultTeacher.id, {
                attributes: ['id', 'name', 'email'],
            });
            if (teacherUser) {
                await notifyUser({
                    io,
                    recipient: teacherUser,
                    title:
                        record.action_type === 'create'
                            ? 'Teacher Account Approved'
                            : 'Teacher Profile Updated',
                    message:
                        record.action_type === 'create'
                            ? `Your teacher account has been approved by Super Admin ${req.user.name}.`
                            : `Your teacher profile was updated (requested by ${record.requested_by_name} and approved by Super Admin ${req.user.name}).`,
                    type: 'teacher_update',
                    senderId: req.user.id,
                    senderEmail: req.user.email,
                });
            }
        }

        return res.json({
            success: true,
            message: `Teacher ${verb} request approved and applied successfully.`,
            data: record,
            teacher: resultTeacher,
        });
    } catch (error) {
        if (!transaction.finished) {
            await transaction.rollback();
        }
        console.error('Error approving teacher request:', error);
        return res.status(500).json({
            success: false,
            message: error.message || 'Error approving teacher request',
        });
    }
};

// Super Admin: reject a pending teacher action request
const rejectTeacherRequest = async (req, res) => {
    try {
        const requestId = req.params.id || req.body.requestId;
        const reason = String(req.body?.reason || req.body?.review_note || '').trim();

        const record = await TeacherActionRequest.findByPk(requestId);
        if (!record) {
            return res.status(404).json({ success: false, message: 'Teacher request not found' });
        }
        if (record.status !== 'pending') {
            return res.status(400).json({
                success: false,
                message: `Request has already been ${record.status}`,
            });
        }

        await record.update({
            status: 'rejected',
            reviewed_by_id: req.user.id,
            reviewed_by_name: req.user.name || 'Super Admin',
            review_note: reason || 'Rejected by Super Admin',
            reviewed_at: new Date(),
        });

        const io = req.app.get('io');
        const verb =
            record.action_type === 'create'
                ? 'add'
                : record.action_type === 'update'
                    ? 'edit'
                    : 'delete';

        const requester = await User.findByPk(record.requested_by_id, {
            attributes: ['id', 'name', 'email'],
        });
        if (requester) {
            await notifyUser({
                io,
                recipient: requester,
                title: `Teacher Request Rejected (${verb.toUpperCase()})`,
                message: `Super Admin ${req.user.name} rejected your request to ${verb} teacher "${record.target_teacher_name || ''}". Reason: ${reason || 'Not specified'}`,
                type: 'teacher_request_rejected',
                senderId: req.user.id,
                senderEmail: req.user.email,
            });
            if (io) {
                const rejectionPayload = {
                    type: 'teacher_request_rejected',
                    requestId: record.id,
                    action_type: record.action_type,
                    adminName: req.user.name,
                    adminEmail: req.user.email,
                    reason: reason || 'Rejected by Super Admin',
                    timestamp: new Date(),
                };
                io.to(`user_${requester.id}`).emit('teacher_request_response', rejectionPayload);
                io.to(`user_${requester.email}`).emit('teacher_request_response', rejectionPayload);
                io.to(requester.email).emit('teacher_request_response', rejectionPayload);
            }
        }

        return res.json({
            success: true,
            message: 'Teacher request rejected.',
            data: record,
        });
    } catch (error) {
        console.error('Error rejecting teacher request:', error);
        return res.status(500).json({
            success: false,
            message: 'Error rejecting teacher request',
        });
    }
};

module.exports = {
    createTeacherRequest,
    listTeacherRequests,
    getMyTeacherRequests,
    approveTeacherRequest,
    rejectTeacherRequest,
    getPendingRequestsCount,
};
