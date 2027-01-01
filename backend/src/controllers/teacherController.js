const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs').promises;
const { Op } = require('sequelize');
const { User, TeacherDetail } = require('../models');
const sequelize = require('../config/database');

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '../../uploads');
fs.mkdir(uploadsDir, { recursive: true }).catch(console.error);

const generateTeacherId = async () => {
    try {
        const lastUser = await User.findOne({
            where: {
                id: {
                    [Op.like]: 'TCH_%'
                }
            },
            order: [['id', 'DESC']]
        });

        if (!lastUser) {
            return 'TCH_001';
        }

        // Extract the number part and handle invalid IDs
        const idParts = lastUser.id.split('_');
        const lastNumberStr = idParts[idParts.length - 1];
        const lastNumber = parseInt(lastNumberStr);
        
        // Check if parsing was successful
        if (isNaN(lastNumber)) {
            console.warn('Invalid teacher ID found:', lastUser.id, 'Starting from TCH_001');
            return 'TCH_001';
        }
        
        const nextNumber = lastNumber + 1;
        return `TCH_${nextNumber.toString().padStart(3, '0')}`;
    } catch (error) {
        console.error('Error generating teacher ID:', error);
        // Fallback to timestamp-based ID if there's an error
        const timestamp = Date.now();
        return `TCH_${timestamp}`;
    }
};

const { notifySubAdminAction } = require('../services/subAdminAuditNotificationService');

const normalizeInstituteShare = (body = {}, existing = null, forceOwner = false) => {
    if (forceOwner) {
        return {
            institute_share_type: 'owner',
            institute_share_percentage: 100,
            monthly_rental: 0,
        };
    }

    const rawType = String(
        body.institute_share_type ?? existing?.institute_share_type ?? 'percentage'
    ).trim().toLowerCase();
    const shareType = ['percentage', 'rental', 'both', 'owner'].includes(rawType) ? rawType : 'percentage';

    if (shareType === 'owner') {
        return {
            institute_share_type: 'owner',
            institute_share_percentage: 100,
            monthly_rental: 0,
        };
    }

    const rawPct = body.institute_share_percentage ?? existing?.institute_share_percentage ?? 20;
    const parsedPct = parseFloat(rawPct);
    const safePct = Number.isFinite(parsedPct) ? Math.min(100, Math.max(0, parsedPct)) : 20;

    const rawRental = body.monthly_rental ?? existing?.monthly_rental ?? 0;
    const parsedRental = parseFloat(rawRental);
    const safeRental = Number.isFinite(parsedRental) ? Math.max(0, parsedRental) : 0;

    return {
        institute_share_type: shareType,
        institute_share_percentage: shareType === 'rental' ? 0 : Math.round(safePct * 100) / 100,
        monthly_rental: shareType === 'percentage' ? 0 : Math.round(safeRental * 100) / 100,
    };
};

const registerTeacher = async (req, res) => {
    const transaction = await sequelize.transaction();

    try {
        console.log('=== Starting Teacher Registration ===');
        console.log('Request details:', {
            method: req.method,
            url: req.url,
            headers: req.headers,
            body: req.body,
            file: req.file ? req.file.filename : 'No file'
        });

        const {
            name,
            email,
            password,
            phone,
            address,
            subjects,
            qualification,
            experience,
            description
        } = req.body;

        console.log('Extracted data:', {
            name,
            email,
            phone,
            address,
            subjects,
            qualification,
            experience,
            description
        });

        // Validate required fields
        if (!name || !email || !password || !phone || !address || !subjects || !qualification) {
            console.log('Missing fields:', {
                name: !name,
                email: !email,
                password: !password,
                phone: !phone,
                address: !address,
                subjects: !subjects,
                qualification: !qualification
            });
            await transaction.rollback();
            return res.status(400).json({
                message: 'All fields are required',
                missingFields: {
                    name: !name,
                    email: !email,
                    password: !password,
                    phone: !phone,
                    address: !address,
                    subjects: !subjects,
                    qualification: !qualification
                }
            });
        }

        // Validate subject
        const validSubjects = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'ICT', 'Business Studies', 'Accounting', 'Economics'];
        if (!validSubjects.includes(subjects)) {
            await transaction.rollback();
            return res.status(400).json({
                message: 'Invalid subject selected',
                validSubjects: validSubjects,
                receivedSubject: subjects
            });
        }

        // Check if user already exists
        const existingUser = await User.findOne({
            where: { email },
            transaction
        });

        if (existingUser) {
            await transaction.rollback();
            return res.status(400).json({
                message: `Email already registered as ${existingUser.role}`,
                existingRole: existingUser.role
            });
        }

        // Generate a unique ID for the user
        const userId = await generateTeacherId();
        console.log('Generated teacher ID:', userId);

        // Hash the password
        const hashedPassword = await bcrypt.hash(password, 10);
        console.log('Password hashed successfully');

        // Create user within transaction
        console.log('Creating user...');
        const user = await User.create({
            id: userId,
            name,
            email,
            password: hashedPassword,
            role: 'teacher',
            phone
        }, { transaction });
        console.log('User created successfully:', user.id);

        // Check if teacher details already exist
        const existingDetails = await TeacherDetail.findOne({
            where: { user_id: userId },
            transaction
        });

        if (existingDetails) {
            await transaction.rollback();
            return res.status(400).json({
                message: 'Teacher details already exist for this user'
            });
        }

        // Create teacher details within transaction
        console.log('Creating teacher details...');
        const shareTerms = normalizeInstituteShare(req.body);
        const teacherDetail = await TeacherDetail.create({
            user_id: userId,
            address,
            subjects,
            qualification,
            experience: parseInt(experience) || 0,
            description: description || '',
            status: 'active',
            profile_picture: req.file ? `uploads/${req.file.filename}` : null,
            ...shareTerms
        }, { transaction });
        console.log('Teacher details created successfully:', teacherDetail.id);

        // Commit the transaction
        await transaction.commit();
        console.log('Transaction committed successfully');

        // Notify Super Admin & teacher if created by Sub Admin
        await notifySubAdminAction(req, {
            action: 'created',
            entityType: 'Teacher',
            entityName: `${user.name} (${user.id})`,
            details: `Subjects: ${teacherDetail.subjects || '-'}`,
            teacherIds: [user.id],
        });

        // Return the created teacher without sensitive information
        res.status(201).json({
            message: 'Teacher registered successfully',
            teacher: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                phone: user.phone,
                address: teacherDetail.address,
                subjects: teacherDetail.subjects,
                qualification: teacherDetail.qualification,
                experience: teacherDetail.experience,
                description: teacherDetail.description,
                profile_picture: teacherDetail.profile_picture,
                institute_share_type: teacherDetail.institute_share_type,
                institute_share_percentage: parseFloat(teacherDetail.institute_share_percentage) || 0,
                monthly_rental: parseFloat(teacherDetail.monthly_rental) || 0
            }
        });
    } catch (error) {
        // Rollback the transaction in case of error
        await transaction.rollback();
        console.error('Error registering teacher:', error);
        console.error('Error stack:', error.stack);
        console.error('Error details:', {
            name: error.name,
            message: error.message,
            code: error.code,
            errno: error.errno,
            sqlMessage: error.sqlMessage,
            sqlState: error.sqlState,
            original: error.original
        });

        // Send more detailed error response
        res.status(500).json({
            message: 'Error registering teacher',
            error: error.message,
            details: process.env.NODE_ENV === 'development' ? {
                name: error.name,
                code: error.code,
                sqlMessage: error.sqlMessage,
                sqlState: error.sqlState,
                original: error.original
            } : undefined
        });
    }
};

const getTeachers = async (req, res) => {
    try {
        console.log('Fetching all teachers');
        const teachers = await User.findAll({
            where: {
                role: { [Op.in]: ['teacher', 'superAdmin'] }
            },
            include: [{
                model: TeacherDetail,
                as: 'teacherDetail',
                required: false,
                attributes: [
                    'address',
                    'subjects',
                    'qualification',
                    'experience',
                    'description',
                    'status',
                    'profile_picture',
                    'institute_share_type',
                    'institute_share_percentage',
                    'monthly_rental'
                ]
            }],
            attributes: ['id', 'name', 'email', 'phone', 'role', 'status', 'created_at', 'updated_at']
        });

        // Include all regular teachers + any Super Admin who has enabled their active teaching profile
        const eligibleTeachers = teachers.filter((u) => {
            if (u.role === 'teacher') return true;
            if (u.role === 'superAdmin') {
                return Boolean(u.teacherDetail && String(u.teacherDetail.status || 'active').toLowerCase() === 'active');
            }
            return false;
        });

        // Format the data for the frontend
        const formattedTeachers = eligibleTeachers.map(teacher => {
            const details = teacher.teacherDetail || {};
            const isSuperAdminTeacher = teacher.role === 'superAdmin';
            const shareType = isSuperAdminTeacher
                ? 'owner'
                : (['percentage', 'rental', 'both', 'owner'].includes(details.institute_share_type)
                    ? details.institute_share_type
                    : 'percentage');
            const sharePercentage = shareType === 'owner'
                ? 100
                : (details.institute_share_percentage !== undefined && details.institute_share_percentage !== null
                    ? parseFloat(details.institute_share_percentage)
                    : (shareType === 'rental' ? 0 : 20));
            const monthlyRental = (shareType === 'owner' || shareType === 'percentage')
                ? 0
                : (details.monthly_rental !== undefined && details.monthly_rental !== null
                    ? parseFloat(details.monthly_rental)
                    : 0);
            return {
                id: teacher.id,
                name: teacher.name,
                email: teacher.email,
                phone: teacher.phone || '',
                role: teacher.role,
                is_super_admin_teacher: isSuperAdminTeacher,
                status: teacher.status,
                address: details.address || '',
                subjects: details.subjects || '',
                qualification: details.qualification || '',
                experience: details.experience || 0,
                description: details.description || '',
                profile_picture: details.profile_picture || null,
                institute_share_type: shareType,
                institute_share_percentage: Number.isFinite(sharePercentage) ? sharePercentage : 20,
                monthly_rental: Number.isFinite(monthlyRental) ? monthlyRental : 0,
                created_at: teacher.created_at,
                updated_at: teacher.updated_at
            };
        });

        console.log(`Found ${formattedTeachers.length} teachers`);
        res.json(formattedTeachers);
    } catch (error) {
        console.error('Error fetching teachers:', error);
        res.status(500).json({
            message: 'Error fetching teachers',
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};

// Get logged-in Super Admin's optional teaching profile (same account, 100% institute share)
const getSuperAdminTeacherProfile = async (req, res) => {
    try {
        const user = await User.findByPk(req.user.id, {
            attributes: ['id', 'name', 'email', 'phone', 'role', 'status'],
            include: [{
                model: TeacherDetail,
                as: 'teacherDetail',
                required: false,
            }]
        });
        if (!user) {
            return res.status(404).json({ success: false, message: 'Super Admin account not found' });
        }
        const detail = user.teacherDetail;
        const enabled = Boolean(detail && String(detail.status || 'active').toLowerCase() === 'active');
        res.json({
            success: true,
            enabled,
            profile: {
                id: user.id,
                name: user.name,
                email: user.email,
                phone: user.phone || '',
                address: detail?.address || '',
                subjects: detail?.subjects || '',
                qualification: detail?.qualification || '',
                experience: detail?.experience || 0,
                description: detail?.description || '',
                institute_share_type: 'owner',
                institute_share_percentage: 100,
                monthly_rental: 0,
            }
        });
    } catch (error) {
        console.error('Error fetching Super Admin teacher profile:', error);
        res.status(500).json({ success: false, message: 'Error fetching Super Admin teaching profile' });
    }
};

// Enable, update, or disable Super Admin self-teaching mode (reuses existing Super Admin account, 100% institute share)
const upsertSuperAdminTeacherProfile = async (req, res) => {
    try {
        const user = await User.findByPk(req.user.id);
        if (!user || user.role !== 'superAdmin') {
            return res.status(403).json({ success: false, message: 'Only Super Admin can configure this profile' });
        }

        const {
            enabled = true,
            subjects,
            qualification,
            experience = 0,
            address,
            description = '',
            phone,
        } = req.body || {};

        let detail = await TeacherDetail.findOne({ where: { user_id: user.id } });

        if (!enabled) {
            if (detail) {
                await detail.update({ status: 'inactive' });
            }
            return res.json({
                success: true,
                enabled: false,
                message: 'Super Admin teaching profile disabled. Past classes and revenue history are preserved.',
            });
        }

        const cleanSubjects = String(subjects || detail?.subjects || '').trim();
        const cleanQualification = String(qualification || detail?.qualification || 'Institute Owner / Lead Lecturer').trim();
        const cleanAddress = String(address || detail?.address || 'Institute Head Office').trim();

        if (!cleanSubjects) {
            return res.status(400).json({
                success: false,
                message: 'Please select a primary subject for your teaching profile.',
            });
        }

        if (phone !== undefined && String(phone).trim()) {
            await user.update({ phone: String(phone).trim() });
        }

        if (detail) {
            await detail.update({
                subjects: cleanSubjects,
                qualification: cleanQualification,
                experience: Math.max(0, parseInt(experience, 10) || 0),
                address: cleanAddress,
                description: String(description ?? detail.description ?? ''),
                status: 'active',
                institute_share_type: 'owner',
                institute_share_percentage: 100,
                monthly_rental: 0,
            });
        } else {
            detail = await TeacherDetail.create({
                user_id: user.id,
                subjects: cleanSubjects,
                qualification: cleanQualification,
                experience: Math.max(0, parseInt(experience, 10) || 0),
                address: cleanAddress,
                description: String(description || ''),
                status: 'active',
                institute_share_type: 'owner',
                institute_share_percentage: 100,
                monthly_rental: 0,
            });
        }

        return res.json({
            success: true,
            enabled: true,
            message: 'Super Admin teaching profile saved! 100% of fees from your classes now count as Institute Revenue.',
            profile: {
                id: user.id,
                name: user.name,
                email: user.email,
                phone: user.phone || '',
                address: detail.address,
                subjects: detail.subjects,
                qualification: detail.qualification,
                experience: detail.experience,
                description: detail.description,
                institute_share_type: 'owner',
                institute_share_percentage: 100,
                monthly_rental: 0,
            }
        });
    } catch (error) {
        console.error('Error saving Super Admin teacher profile:', error);
        res.status(500).json({ success: false, message: error.message || 'Error saving Super Admin teaching profile' });
    }
};

const updateTeacher = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            name,
            email,
            phone,
            address,
            subjects,
            qualification,
            experience
        } = req.body;

        // Validate subject
        const validSubjects = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'ICT', 'Business Studies', 'Accounting', 'Economics'];
        if (!validSubjects.includes(subjects)) {
            return res.status(400).json({ message: 'Invalid subject selected' });
        }

        // Find the user
        const user = await User.findOne({ where: { id } });
        if (!user) {
            return res.status(404).json({ message: 'Teacher not found' });
        }

        // Update user (only update password if a new non-empty password was provided)
        const userUpdatePayload = {
            name,
            email,
            phone
        };
        if (req.body.password && String(req.body.password).trim().length > 0) {
            userUpdatePayload.password = String(req.body.password).trim();
        }
        await user.update(userUpdatePayload);

        // Update teacher details
        const teacherDetail = await TeacherDetail.findOne({ where: { user_id: id } });
        const shareTerms = normalizeInstituteShare(req.body, teacherDetail, user.role === 'superAdmin');
        if (teacherDetail) {
            await teacherDetail.update({
                phone,
                address,
                subjects,
                qualification,
                experience: experience || 0,
                ...(req.body.description !== undefined ? { description: req.body.description } : {}),
                profile_picture: req.file ? `uploads/${req.file.filename}` : teacherDetail.profile_picture,
                ...shareTerms
            });
        }

        // Notify Super Admin & related teacher if edited by Sub Admin
        await notifySubAdminAction(req, {
            action: 'edited',
            entityType: 'Teacher',
            entityName: `${user.name} (${user.id})`,
            details: `Updated teacher profile (${teacherDetail?.subjects || ''})`,
            teacherIds: [user.id],
        });

        res.json({
            message: 'Teacher updated successfully',
            teacher: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                phone: teacherDetail.phone,
                address: teacherDetail.address,
                subjects: teacherDetail.subjects,
                qualification: teacherDetail.qualification,
                experience: teacherDetail.experience,
                profile_picture: teacherDetail.profile_picture,
                institute_share_type: teacherDetail.institute_share_type,
                institute_share_percentage: parseFloat(teacherDetail.institute_share_percentage) || 0,
                monthly_rental: parseFloat(teacherDetail.monthly_rental) || 0
            }
        });
    } catch (error) {
        console.error('Error updating teacher:', error);
        res.status(500).json({ message: 'Error updating teacher' });
    }
};

const deleteTeacher = async (req, res) => {
    const transaction = await sequelize.transaction();
    try {
        const { id } = req.params;
        const {
            Classes,
            AdminTeacherRelationship,
            Notification,
            Activity,
            PaymentRequest,
            PhysicalClassQR,
            QRCode,
            ClassMaterial,
            Attendance,
        } = require('../models');

        // Find the user
        const user = await User.findOne({ where: { id }, transaction });
        if (!user) {
            await transaction.rollback();
            return res.status(404).json({ message: 'Teacher not found' });
        }
        if (user.role === 'superAdmin') {
            await transaction.rollback();
            return res.status(400).json({
                message: 'Super Admin account cannot be deleted here. Turn off "Super Admin Also Teaches" to remove yourself from the teachers list.',
            });
        }

        // Collect uploaded files for removal after commit
        const teacherDetails = await TeacherDetail.findAll({
            where: { user_id: id },
            transaction,
        });

        // 1. Unassign teacher from any classes (preserves classes & student enrollments)
        if (Classes) {
            await Classes.update(
                { teacher_id: null, teacher_name: null },
                { where: { teacher_id: id }, transaction }
            );
            await Classes.update(
                { assigned_by: null },
                { where: { assigned_by: id }, transaction }
            );
        }

        // 2. Remove admin-teacher relationships
        if (AdminTeacherRelationship) {
            await AdminTeacherRelationship.destroy({
                where: { [Op.or]: [{ teacher_id: id }, { admin_id: id }] },
                transaction,
            });
        }

        // 3. Clean up notifications & activities
        if (Notification) {
            await Notification.destroy({ where: { user_id: id }, transaction });
            await Notification.update({ sender_id: null }, { where: { sender_id: id }, transaction });
        }
        if (Activity) {
            await Activity.destroy({ where: { user_id: id }, transaction });
        }

        // 4. Nullify optional references on payments & QR codes
        if (PaymentRequest) {
            await PaymentRequest.update({ approved_by: null }, { where: { approved_by: id }, transaction });
        }
        if (PhysicalClassQR) {
            await PhysicalClassQR.update({ used_by: null }, { where: { used_by: id }, transaction });
        }
        if (QRCode) {
            await QRCode.update({ used_by: null }, { where: { used_by: id }, transaction });
        }

        // 5. Reassign any non-nullable material/attendance ownership if present
        const superAdmin = await User.findOne({
            where: { role: 'superAdmin' },
            attributes: ['id'],
            transaction,
        });
        if (superAdmin && superAdmin.id !== id) {
            if (ClassMaterial) {
                await ClassMaterial.update(
                    { teacher_admin_id: superAdmin.id },
                    { where: { teacher_admin_id: id }, transaction }
                );
            }
            if (Attendance) {
                await Attendance.update(
                    { teacher_admin_id: superAdmin.id },
                    { where: { teacher_admin_id: id }, transaction }
                );
            }
        }

        // 6. Clean up optional tables if they exist in Postgres
        const [[tableCheck]] = await sequelize.query(
            `SELECT to_regclass('public.teacher_requests') AS teacher_requests_tbl,
                    to_regclass('public.teacher_admin_assignments') AS assignments_tbl`,
            { transaction }
        );
        if (tableCheck?.teacher_requests_tbl) {
            await sequelize.query(
                `DELETE FROM teacher_requests WHERE teacher_id = :id`,
                { replacements: { id }, transaction }
            );
        }
        if (tableCheck?.assignments_tbl) {
            await sequelize.query(
                `DELETE FROM teacher_admin_assignments WHERE teacher_id = :id`,
                { replacements: { id }, transaction }
            );
        }

        // 7. Delete teacher details & user
        await TeacherDetail.destroy({ where: { user_id: id }, transaction });
        await user.destroy({ transaction });

        await transaction.commit();

        // Remove uploaded files after successful commit
        const filesToRemove = new Set();
        for (const detail of teacherDetails) {
            if (detail.id_card_path) filesToRemove.add(detail.id_card_path);
            if (detail.profile_picture) filesToRemove.add(detail.profile_picture);
        }
        if (user.profile_picture) filesToRemove.add(user.profile_picture);

        for (const filePath of filesToRemove) {
            try {
                await fs.unlink(filePath);
            } catch (fileErr) {
                if (fileErr.code !== 'ENOENT') {
                    console.warn('Could not delete teacher file:', filePath, fileErr.message);
                }
            }
        }

        await notifySubAdminAction(req, {
            action: 'deleted',
            entityType: 'Teacher',
            entityName: `${user.name || id} (${id})`,
            details: user.email ? `Email: ${user.email}` : '',
        });

        res.json({ message: 'Teacher deleted successfully' });
    } catch (error) {
        if (!transaction.finished) {
            await transaction.rollback();
        }
        console.error('Error deleting teacher:', error);
        res.status(500).json({ message: error.message || 'Error deleting teacher' });
    }
};

module.exports = {
    registerTeacher,
    getTeachers,
    updateTeacher,
    deleteTeacher,
    getSuperAdminTeacherProfile,
    upsertSuperAdminTeacherProfile
}; 