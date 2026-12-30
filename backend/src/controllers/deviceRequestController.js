const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const {
    User,
    StudentDetail,
    Classes,
    Notification,
    DeviceChangeRequest,
} = require('../models');
const {
    getManagedClassesForTeacherAdmin,
    getRelatedStudentsForClasses,
} = require('../utils/teacherAdminScope');
const {
    resolveRelatedTeacherIds,
    resolveRelatedTeacherAdminIds,
} = require('../services/subAdminAuditNotificationService');

const parseFallbackDeviceName = (userAgent = '') => {
    const ua = String(userAgent || '');
    let os = 'Unknown OS';
    if (/Windows NT/i.test(ua)) os = 'Windows';
    else if (/Android/i.test(ua)) os = 'Android';
    else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
    else if (/Mac OS X/i.test(ua)) os = 'macOS';
    else if (/Linux/i.test(ua)) os = 'Linux';

    let browser = 'Browser';
    if (/Edg\//i.test(ua)) browser = 'Edge';
    else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = 'Opera';
    else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
    else if (/Firefox\//i.test(ua)) browser = 'Firefox';
    else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

    return `${os} • ${browser}`;
};

const emitNotificationToUser = async (io, recipientUser, payload) => {
    if (!recipientUser?.id) return;
    try {
        const created = await Notification.create({
            user_id: recipientUser.id,
            title: payload.title,
            message: payload.message,
            type: payload.type || 'info',
            read_status: false,
            sender_id: payload.sender_id || null,
            sender_email: payload.sender_email || null,
        });

        if (io && recipientUser.email) {
            io.to(recipientUser.email).emit('new_notification', {
                id: created.id,
                title: created.title,
                message: created.message,
                type: created.type,
                created_at: created.created_at,
                read_status: false,
            });
        }
    } catch (err) {
        console.warn('Could not send notification to user', recipientUser.id, err.message);
    }
};

// Helper: resolve all student IDs that the logged-in admin/teacher has permission to manage
const resolveAuthorizedStudentMap = async (reqUser) => {
    if (!reqUser) return { allowAll: false, studentMap: new Map() };

    if (reqUser.role === 'superAdmin' || reqUser.role === 'subAdmin') {
        return { allowAll: true, studentMap: new Map() };
    }

    let managedClasses = [];
    if (reqUser.role === 'teachersAdmin' || reqUser.role === 'teacher_admin') {
        managedClasses = await getManagedClassesForTeacherAdmin(reqUser.id);
    } else if (reqUser.role === 'teacher') {
        managedClasses = await Classes.findAll({ where: { teacher_id: reqUser.id } });
    } else {
        return { allowAll: false, studentMap: new Map() };
    }

    const relatedStudents = await getRelatedStudentsForClasses(managedClasses);
    const studentMap = new Map();
    for (const s of relatedStudents) {
        const existing = studentMap.get(s.id);
        if (existing) {
            if (s.class_name && !existing.classNames.includes(s.class_name)) {
                existing.classNames.push(s.class_name);
            }
        } else {
            studentMap.set(s.id, {
                ...s,
                classNames: s.class_name ? [s.class_name] : [],
            });
        }
    }

    return { allowAll: false, studentMap };
};

/**
 * POST /api/device-requests/submit
 * Public endpoint used from Login page when a student's login is rejected due to single-device restriction.
 * Verifies student credentials (email + password) before creating the request.
 */
const submitDeviceChangeRequest = async (req, res) => {
    try {
        const { email, password, new_device_id, new_device_name, reason } = req.body || {};

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Email and password are required to submit a device change request.',
            });
        }

        const deviceId = String(new_device_id || '').trim();
        if (!deviceId) {
            return res.status(400).json({
                success: false,
                message: 'Device identifier is missing. Please refresh the page and try again.',
            });
        }

        const trimmedReason = String(reason || '').trim();
        if (trimmedReason.length < 5) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a brief reason for changing your device (at least 5 characters).',
            });
        }

        const normalizedEmail = String(email).trim().toLowerCase();
        const user = await User.findOne({
            where: User.sequelize.where(
                User.sequelize.fn('LOWER', User.sequelize.col('User.email')),
                normalizedEmail
            ),
        });

        if (!user || user.role !== 'student') {
            return res.status(401).json({
                success: false,
                message: 'Invalid student credentials.',
            });
        }

        const isValidPassword = await bcrypt.compare(password, user.password);
        if (!isValidPassword) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password.',
            });
        }

        if (user.status === 'blocked' || user.status === 'inactive') {
            return res.status(403).json({
                success: false,
                message: 'Your account is currently blocked or inactive. Please contact the institute.',
            });
        }

        const studentDetail = await StudentDetail.findOne({ where: { user_id: user.id } });
        if (!studentDetail) {
            return res.status(404).json({
                success: false,
                message: 'Student profile not found.',
            });
        }

        if (!studentDetail.registered_device_id || studentDetail.registered_device_id === deviceId) {
            return res.status(400).json({
                success: false,
                message: 'This device is already authorized for your account. You can sign in directly.',
            });
        }

        // Prevent duplicate pending request for the same student & device
        const existingPending = await DeviceChangeRequest.findOne({
            where: {
                student_id: user.id,
                status: 'pending',
            },
            order: [['created_at', 'DESC']],
        });

        const deviceName = String(new_device_name || '').trim() || parseFallbackDeviceName(req.get('User-Agent'));

        if (existingPending) {
            // Update the pending request if they submitted from the same new device or update device info
            existingPending.new_device_id = deviceId;
            existingPending.new_device_name = deviceName;
            existingPending.reason = trimmedReason;
            await existingPending.save();

            return res.status(200).json({
                success: true,
                alreadyPending: true,
                message: "Your pending device change request has been updated and sent to your Teacher's Admin for approval.",
                request: existingPending,
            });
        }

        const createdRequest = await DeviceChangeRequest.create({
            student_id: user.id,
            old_device_id: studentDetail.registered_device_id,
            old_device_name: studentDetail.registered_device_name || 'Registered Device',
            new_device_id: deviceId,
            new_device_name: deviceName,
            reason: trimmedReason,
            status: 'pending',
        });

        // Notify related Teacher's Admin(s), related Teacher(s), and Super Admin(s)
        try {
            const io = req.app.get('io');
            const teacherIds = await resolveRelatedTeacherIds({ studentId: user.id });
            const teacherAdminIds = await resolveRelatedTeacherAdminIds(teacherIds);
            const superAdmins = await User.findAll({
                where: { role: 'superAdmin', status: 'active' },
                attributes: ['id', 'email', 'name'],
            });

            const recipientIdSet = new Set([
                ...teacherAdminIds.map(String),
                ...teacherIds.map(String),
                ...superAdmins.map((u) => String(u.id)),
            ]);

            if (recipientIdSet.size > 0) {
                const recipients = await User.findAll({
                    where: {
                        id: { [Op.in]: Array.from(recipientIdSet) },
                        status: 'active',
                    },
                    attributes: ['id', 'email', 'name', 'role'],
                });

                const notifTitle = 'Student Device Change Request';
                const notifMsg = `${user.name} (${user.id}) requested to switch login device from "${studentDetail.registered_device_name || 'Previous Device'}" to "${deviceName}". Reason: ${trimmedReason}`;

                await Promise.all(
                    recipients.map((recipient) =>
                        emitNotificationToUser(io, recipient, {
                            title: notifTitle,
                            message: notifMsg,
                            type: 'warning',
                            sender_id: user.id,
                            sender_email: user.email,
                        })
                    )
                );
            }
        } catch (notifErr) {
            console.warn('Error notifying admins of device change request:', notifErr.message);
        }

        return res.status(201).json({
            success: true,
            message: "Device change request submitted! Once your Teacher's Admin approves it, you can sign in from this device.",
            request: createdRequest,
        });
    } catch (error) {
        console.error('Error submitting device change request:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to submit device change request. Please try again.',
        });
    }
};

/**
 * GET /api/device-requests
 * Lists device change requests visible to the logged-in Teacher's Admin, Teacher, Sub Admin, or Super Admin.
 */
const getDeviceChangeRequests = async (req, res) => {
    try {
        const { allowAll, studentMap } = await resolveAuthorizedStudentMap(req.user);

        if (!allowAll && studentMap.size === 0) {
            return res.json({
                success: true,
                requests: [],
                pendingCount: 0,
            });
        }

        const whereClause = {};
        if (!allowAll) {
            whereClause.student_id = { [Op.in]: Array.from(studentMap.keys()) };
        }
        if (req.query.status && ['pending', 'approved', 'rejected'].includes(req.query.status)) {
            whereClause.status = req.query.status;
        }

        const rows = await DeviceChangeRequest.findAll({
            where: whereClause,
            include: [
                {
                    model: User,
                    as: 'student',
                    attributes: ['id', 'name', 'email', 'status'],
                },
            ],
            order: [
                [DeviceChangeRequest.sequelize.literal("CASE WHEN \"DeviceChangeRequest\".\"status\" = 'pending' THEN 0 ELSE 1 END"), 'ASC'],
                ['created_at', 'DESC'],
            ],
        });

        // Enrich with student detail info
        const studentIds = [...new Set(rows.map((r) => r.student_id))];
        const details = studentIds.length
            ? await StudentDetail.findAll({
                where: { user_id: { [Op.in]: studentIds } },
                attributes: ['user_id', 'phone', 'class_name', 'registered_device_id', 'registered_device_name', 'device_registered_at'],
                raw: true,
            })
            : [];
        const detailMap = new Map(details.map((d) => [d.user_id, d]));

        const formatted = rows.map((row) => {
            const plain = row.toJSON();
            const scopedInfo = studentMap.get(plain.student_id);
            const detail = detailMap.get(plain.student_id);
            return {
                ...plain,
                student_name: plain.student?.name || scopedInfo?.name || 'Unknown Student',
                student_email: plain.student?.email || scopedInfo?.email || '',
                student_phone: detail?.phone || scopedInfo?.phone || '',
                class_names: scopedInfo?.classNames?.length
                    ? scopedInfo.classNames
                    : detail?.class_name
                        ? [detail.class_name]
                        : [],
                current_registered_device_id: detail?.registered_device_id || null,
                current_registered_device_name: detail?.registered_device_name || null,
            };
        });

        const pendingCount = formatted.filter((r) => r.status === 'pending').length;

        return res.json({
            success: true,
            requests: formatted,
            pendingCount,
        });
    } catch (error) {
        console.error('Error fetching device change requests:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to load device change requests.',
        });
    }
};

/**
 * PUT /api/device-requests/:id/approve
 * Approves a pending request, binds the student's account to the new device,
 * immediately kicks the previous device session, and notifies the student.
 */
const approveDeviceChangeRequest = async (req, res) => {
    try {
        const requestId = req.params.id;
        const reviewerNote = String(req.body?.note || '').trim() || null;

        const deviceReq = await DeviceChangeRequest.findByPk(requestId);
        if (!deviceReq) {
            return res.status(404).json({ success: false, message: 'Device change request not found.' });
        }

        if (deviceReq.status !== 'pending') {
            return res.status(400).json({
                success: false,
                message: `This request has already been ${deviceReq.status}.`,
            });
        }

        const { allowAll, studentMap } = await resolveAuthorizedStudentMap(req.user);
        if (!allowAll && !studentMap.has(deviceReq.student_id)) {
            return res.status(403).json({
                success: false,
                message: 'You are not authorized to approve device requests for this student.',
            });
        }

        const studentDetail = await StudentDetail.findOne({ where: { user_id: deviceReq.student_id } });
        if (!studentDetail) {
            return res.status(404).json({ success: false, message: 'Student profile not found.' });
        }

        const studentUser = await User.findByPk(deviceReq.student_id, {
            attributes: ['id', 'name', 'email'],
        });

        // Switch the bound device and invalidate any older session
        studentDetail.registered_device_id = deviceReq.new_device_id;
        studentDetail.registered_device_name = deviceReq.new_device_name;
        studentDetail.device_registered_at = new Date();
        studentDetail.active_session_id = null;
        await studentDetail.save();

        // Mark request approved
        deviceReq.status = 'approved';
        deviceReq.reviewed_by = req.user.id;
        deviceReq.reviewer_name = req.user.name || 'Admin';
        deviceReq.reviewer_note = reviewerNote;
        deviceReq.reviewed_at = new Date();
        await deviceReq.save();

        // Reject any other older pending requests for the same student
        await DeviceChangeRequest.update(
            {
                status: 'rejected',
                reviewed_by: req.user.id,
                reviewer_name: req.user.name || 'Admin',
                reviewer_note: 'Superseded by another approved device request.',
                reviewed_at: new Date(),
            },
            {
                where: {
                    student_id: deviceReq.student_id,
                    status: 'pending',
                    id: { [Op.ne]: deviceReq.id },
                },
            }
        );

        const io = req.app.get('io');
        if (studentUser) {
            // Immediately sign out the old device if currently connected
            if (io && studentUser.email) {
                io.to(studentUser.email).emit('account_blocked', {
                    deviceRevoked: true,
                    approvedDeviceId: deviceReq.new_device_id,
                    message: `Your account was switched to your newly approved device (${deviceReq.new_device_name}). Please sign in on that device.`,
                });
            }

            await emitNotificationToUser(io, studentUser, {
                title: 'Device Change Request Approved',
                message: `Your request to switch to "${deviceReq.new_device_name}" was approved by ${req.user.name || "your Teacher's Admin"}. You can now log in from your new device.${reviewerNote ? ` Note: ${reviewerNote}` : ''}`,
                type: 'success',
                sender_id: req.user.id,
                sender_email: req.user.email,
            });
        }

        return res.json({
            success: true,
            message: `Approved! ${studentUser?.name || 'Student'} can now log in from ${deviceReq.new_device_name}.`,
            request: deviceReq,
        });
    } catch (error) {
        console.error('Error approving device change request:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to approve device change request.',
        });
    }
};

/**
 * PUT /api/device-requests/:id/reject
 * Rejects a pending device change request and notifies the student.
 */
const rejectDeviceChangeRequest = async (req, res) => {
    try {
        const requestId = req.params.id;
        const reviewerNote = String(req.body?.note || '').trim() || null;

        const deviceReq = await DeviceChangeRequest.findByPk(requestId);
        if (!deviceReq) {
            return res.status(404).json({ success: false, message: 'Device change request not found.' });
        }

        if (deviceReq.status !== 'pending') {
            return res.status(400).json({
                success: false,
                message: `This request has already been ${deviceReq.status}.`,
            });
        }

        const { allowAll, studentMap } = await resolveAuthorizedStudentMap(req.user);
        if (!allowAll && !studentMap.has(deviceReq.student_id)) {
            return res.status(403).json({
                success: false,
                message: 'You are not authorized to reject device requests for this student.',
            });
        }

        deviceReq.status = 'rejected';
        deviceReq.reviewed_by = req.user.id;
        deviceReq.reviewer_name = req.user.name || 'Admin';
        deviceReq.reviewer_note = reviewerNote;
        deviceReq.reviewed_at = new Date();
        await deviceReq.save();

        const studentUser = await User.findByPk(deviceReq.student_id, {
            attributes: ['id', 'name', 'email'],
        });

        const io = req.app.get('io');
        if (studentUser) {
            await emitNotificationToUser(io, studentUser, {
                title: 'Device Change Request Rejected',
                message: `Your request to switch to "${deviceReq.new_device_name}" was rejected by ${req.user.name || "your Teacher's Admin"}.${reviewerNote ? ` Reason: ${reviewerNote}` : ''}`,
                type: 'warning',
                sender_id: req.user.id,
                sender_email: req.user.email,
            });
        }

        return res.json({
            success: true,
            message: 'Device change request rejected.',
            request: deviceReq,
        });
    } catch (error) {
        console.error('Error rejecting device change request:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to reject device change request.',
        });
    }
};

/**
 * POST /api/device-requests/reset/:student_id
 * Resets/unbinds a student's registered device so their next login automatically binds their new device.
 */
const resetStudentDevice = async (req, res) => {
    try {
        const studentId = req.params.student_id;

        const { allowAll, studentMap } = await resolveAuthorizedStudentMap(req.user);
        if (!allowAll && !studentMap.has(studentId)) {
            return res.status(403).json({
                success: false,
                message: 'You are not authorized to reset the device for this student.',
            });
        }

        const studentDetail = await StudentDetail.findOne({ where: { user_id: studentId } });
        if (!studentDetail) {
            return res.status(404).json({ success: false, message: 'Student profile not found.' });
        }

        const studentUser = await User.findByPk(studentId, {
            attributes: ['id', 'name', 'email'],
        });

        studentDetail.registered_device_id = null;
        studentDetail.registered_device_name = null;
        studentDetail.device_registered_at = null;
        studentDetail.active_session_id = null;
        await studentDetail.save();

        const io = req.app.get('io');
        if (studentUser) {
            if (io && studentUser.email) {
                io.to(studentUser.email).emit('account_blocked', {
                    deviceRevoked: true,
                    message: "Your registered device was reset by your Teacher's Admin. Please sign in again on your new device.",
                });
            }

            await emitNotificationToUser(io, studentUser, {
                title: 'Registered Device Reset',
                message: `Your registered device lock was reset by ${req.user.name || "your Teacher's Admin"}. Your next login will register your new device.`,
                type: 'info',
                sender_id: req.user.id,
                sender_email: req.user.email,
            });
        }

        return res.json({
            success: true,
            message: `Device lock reset for ${studentUser?.name || studentId}. Their next login will register the new device.`,
        });
    } catch (error) {
        console.error('Error resetting student device:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to reset student device.',
        });
    }
};

module.exports = {
    submitDeviceChangeRequest,
    getDeviceChangeRequests,
    approveDeviceChangeRequest,
    rejectDeviceChangeRequest,
    resetStudentDevice,
};
