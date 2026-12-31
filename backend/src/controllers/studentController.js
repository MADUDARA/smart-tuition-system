const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs').promises;
const { User, StudentDetail, TeacherDetail, Classes } = require('../models');
const { Op } = require('sequelize');
const sequelize = require('../config/database');

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, '../../uploads');
fs.mkdir(uploadsDir, { recursive: true }).catch(console.error);

const generateUserId = async (transaction) => {
    try {
        console.log('Generating new user ID...');

        // First try to find the last student ID
        const lastUser = await User.findOne({
            where: {
                role: 'student'
            },
            order: [['id', 'DESC']],
            transaction
        });

        console.log('Last user found:', lastUser ? lastUser.id : 'No existing users');

        if (!lastUser || !lastUser.id) {
            console.log('No existing students found, starting with STU000001');
            return 'STU000001';
        }

        // Extract the numeric part and increment
        const lastNumber = parseInt(lastUser.id.substring(3));
        if (isNaN(lastNumber)) {
            console.log('Invalid last number, starting with STU000001');
            return 'STU000001';
        }

        const nextNumber = lastNumber + 1;
        const newId = `STU${nextNumber.toString().padStart(6, '0')}`;
        console.log('Generated new ID:', newId);
        return newId;
    } catch (error) {
        console.error('Error in generateUserId:', error);
        // Generate a timestamp-based ID that follows the same format
        const timestamp = Date.now().toString();
        const paddedNumber = timestamp.slice(-6).padStart(6, '0');
        const fallbackId = `STU${paddedNumber}`;
        console.log('Using fallback ID:', fallbackId);
        return fallbackId;
    }
};

const normalizeSriLankaPhone = (phone) => {
    if (!phone) return '';
    let digits = String(phone).replace(/\D/g, '');
    if (digits.startsWith('94') && digits.length === 11) {
        digits = digits.slice(2);
    } else if (digits.startsWith('0') && digits.length === 10) {
        digits = digits.slice(1);
    }
    return digits;
};

const {
    notifySubAdminAction,
    resolveRelatedTeacherIds,
    resolveRelatedTeacherAdminIds,
} = require('../services/subAdminAuditNotificationService');

const registerStudent = async (req, res) => {
    const transaction = await sequelize.transaction();

    try {
        // Validate required fields (parent_email is optional)
        const requiredFields = [
            'name', 'email', 'phone', 'nic', 'gender', 'street', 'city', 'district',
            'birthday', 'shy_attempt', 'school_name', 'al_exam_year',
            'subjects', 'parent_name', 'parent_phone'
        ];

        for (const field of requiredFields) {
            if (!req.body[field]) {
                throw new Error(`Missing required field: ${field}`);
            }
        }

        const normalizedNic = String(req.body.nic || '').trim().toUpperCase();
        if (!/^(?:\d{9}[VX]|\d{12})$/.test(normalizedNic)) {
            throw new Error('Please enter a valid Sri Lankan NIC number (e.g., 200612345678 or 981234567V)');
        }
        const normalizedGender = String(req.body.gender || '').trim();
        if (!['Male', 'Female'].includes(normalizedGender)) {
            throw new Error('Gender must be either Male or Female');
        }

        const normalizedStudentPhone = normalizeSriLankaPhone(req.body.phone);
        const normalizedParentPhone = normalizeSriLankaPhone(req.body.parent_phone);
        if (normalizedStudentPhone && normalizedParentPhone && normalizedStudentPhone === normalizedParentPhone) {
            throw new Error('Parent phone number cannot be the same as the student phone number');
        }

        // Prevent re-inserting an existing or blocked student by email or phone
        const normalizedEmail = req.body.email.trim().toLowerCase();
        const existingEmailUser = await User.findOne({
            where: { email: normalizedEmail },
            transaction
        });
        if (existingEmailUser) {
            await transaction.rollback();
            const isBlockedUser = existingEmailUser.status === 'blocked' || existingEmailUser.status === 'inactive';
            return res.status(isBlockedUser ? 403 : 400).json({
                success: false,
                blocked: isBlockedUser,
                message: isBlockedUser
                    ? 'This email belongs to a blocked student account and cannot be registered into the system.'
                    : 'A user with this email already exists.'
            });
        }

        if (normalizedStudentPhone) {
            const blockedStudents = await sequelize.query(`
                SELECT u.id, u.name, COALESCE(sd.phone, u.phone) AS phone
                FROM users u
                LEFT JOIN student_details sd ON sd.user_id = u.id
                WHERE u.role = 'student' AND u.status IN ('blocked', 'inactive')
            `, { type: sequelize.QueryTypes.SELECT, transaction });

            const matchedBlockedByPhone = blockedStudents.find(
                (st) => normalizeSriLankaPhone(st.phone) === normalizedStudentPhone
            );
            if (matchedBlockedByPhone) {
                await transaction.rollback();
                return res.status(403).json({
                    success: false,
                    blocked: true,
                    message: 'This phone number belongs to a blocked student account and cannot be registered into the system.'
                });
            }
        }

        // Generate user ID
        const userId = await generateUserId();
        console.log('Generated user ID:', userId);

        // Create user record
        console.log('Creating user record');
        const userData = {
            id: userId,
            name: req.body.name,
            email: req.body.email.toLowerCase(),
            password: req.body.password,
            role: 'student',
            phone: req.body.phone,
            street: req.body.street,
            city: req.body.city,
            district: req.body.district,
            country: req.body.country || 'Sri Lanka'
        };

        let user;
        try {
            user = await User.create(userData, {
                transaction
            });
            console.log('User created successfully:', {
                id: user.id,
                name: user.name,
                email: user.email
            });
        } catch (error) {
            console.error('Error creating user:', error);
            throw new Error('Failed to create user: ' + error.message);
        }

        // Resolve one or multiple selected classes (supports multiple subjects, teachers & classes per student)
        const parseRequestedClassIds = (body) => {
            const ids = [];
            const pushUnique = (val) => {
                const s = String(val || '').trim();
                if (s && !ids.includes(s)) ids.push(s);
            };
            if (body.class_enrollments) {
                try {
                    const parsed = typeof body.class_enrollments === 'string'
                        ? JSON.parse(body.class_enrollments)
                        : body.class_enrollments;
                    if (Array.isArray(parsed)) {
                        parsed.forEach((item) => pushUnique(item?.class_id || item?.classId));
                    }
                } catch {}
            }
            if (body.class_ids) {
                try {
                    const parsed = typeof body.class_ids === 'string'
                        ? JSON.parse(body.class_ids)
                        : body.class_ids;
                    if (Array.isArray(parsed)) {
                        parsed.forEach((cid) => pushUnique(cid));
                    }
                } catch {}
            }
            if (ids.length === 0 && body.class_id) {
                pushUnique(body.class_id);
            }
            return ids;
        };

        const requestedClassIds = parseRequestedClassIds(req.body);
        const { Classes, StudentEnrollment } = require('../models');
        let matchedClasses = [];
        if (requestedClassIds.length > 0) {
            const foundClasses = await Classes.findAll({
                where: { class_id: { [Op.in]: requestedClassIds } },
                transaction
            });
            const byId = new Map(foundClasses.map((c) => [String(c.class_id), c]));
            matchedClasses = requestedClassIds.map((cid) => byId.get(String(cid))).filter(Boolean);
        }

        const uniqueSubjects = Array.from(new Set(
            matchedClasses.map((c) => String(c.subject || '').trim()).filter(Boolean)
        ));
        const uniqueTeachers = Array.from(new Set(
            matchedClasses.map((c) => String(c.teacher_name || '').trim()).filter(Boolean)
        ));
        const uniqueClassNames = Array.from(new Set(
            matchedClasses.map((c) => String(c.class_name || c.class_id || '').trim()).filter(Boolean)
        ));

        const primaryClass = matchedClasses[0] || null;
        const resolvedClassId = primaryClass ? primaryClass.class_id : (requestedClassIds[0] || null);
        const className = uniqueClassNames.length > 0
            ? uniqueClassNames.join(', ')
            : (req.body.class_name || req.body.class_id || null);
        const resolvedTeacherName = uniqueTeachers.length > 0
            ? uniqueTeachers.join(', ')
            : (req.body.teacher_name || null);
        const resolvedSubjects = uniqueSubjects.length > 0
            ? uniqueSubjects.join(', ')
            : (req.body.subjects || '');

        const uploadedImageRelPath = req.file ? `uploads/${req.file.filename}` : null;

        // Create student details record
        console.log('Creating student details record');
        const studentData = {
            user_id: userId,
            phone: req.body.phone,
            street: req.body.street,
            city: req.body.city,
            district: req.body.district,
            country: req.body.country || 'Sri Lanka',
            birthday: req.body.birthday,
            nic: normalizedNic,
            gender: normalizedGender,
            shy_attempt: req.body.shy_attempt,
            school_name: req.body.school_name,
            al_exam_year: parseInt(req.body.al_exam_year),
            subjects: resolvedSubjects,
            parent_name: req.body.parent_name,
            parent_phone: req.body.parent_phone,
            parent_email: req.body.parent_email && String(req.body.parent_email).trim()
                ? String(req.body.parent_email).trim().toLowerCase()
                : null,
            teacher_name: resolvedTeacherName,
            class_name: className,
            student_type: String(req.body.student_type || '').trim().toLowerCase() === 'online' ? 'online' : 'physical',
            id_card_path: uploadedImageRelPath,
            profile_picture: uploadedImageRelPath || req.body.profile_picture || null
        };

        console.log('studentData being saved:', studentData);

        let studentDetail;
        try {
            studentDetail = await StudentDetail.create(studentData, {
                transaction
            });
            console.log('Student details created successfully');
        } catch (error) {
            console.error('Error creating student details:', error);
            throw new Error('Failed to create student details: ' + error.message);
        }

        // Automatically create active enrollments for ALL selected classes
        for (const cls of matchedClasses) {
            await StudentEnrollment.findOrCreate({
                where: {
                    student_id: userId,
                    class_id: cls.class_id
                },
                defaults: {
                    enrollment_status: 'active',
                    enrollment_type: 'regular',
                    enrollment_date: new Date()
                },
                transaction
            });
        }

        // Log the activity (with safety check for req.user)
        const ActivityService = require('../services/activityService');
        if (req.user) {
            await ActivityService.logStudentRegistration(
                req.user.id,
                req.user.name,
                req.user.role,
                user.id,
                user.name,
                className,
                req.ip,
                req.get('User-Agent')
            );
        } else {
            // Fallback for when user info is not available
            await ActivityService.logStudentRegistration(
                'system',
                'System',
                'system',
                user.id,
                user.name,
                className,
                req.ip,
                req.get('User-Agent')
            );
        }

        // Commit the transaction
        await transaction.commit();
        console.log('Transaction committed successfully');

        // Notify Super Admin, related Teacher(s), and related Teacher's Admin(s)
        await notifySubAdminAction(req, {
            action: 'registered',
            entityType: 'Student',
            entityName: `${user.name} (${user.id})`,
            details: className ? `Classes: ${className}` : '',
            classId: resolvedClassId || req.body.class_id || null,
            teacherNames: uniqueTeachers.length > 0 ? uniqueTeachers : (resolvedTeacherName ? [resolvedTeacherName] : []),
            notifyTeacherAdmins: true,
            notifyOnSuperAdmin: true,
        });

        // Return success response
        res.status(201).json({
            success: true,
            message: 'Student registered successfully',
            data: {
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email
                },
                student: {
                    id: studentDetail.id,
                    user_id: studentDetail.user_id,
                    phone: studentDetail.phone,
                    school_name: studentDetail.school_name,
                    shy_attempt: studentDetail.shy_attempt
                },
                enrolled_classes: matchedClasses.map((c) => ({
                    class_id: c.class_id,
                    class_name: c.class_name || `${c.subject} - ${c.al_year}`,
                    subject: c.subject,
                    teacher_name: c.teacher_name,
                    class_fees: parseFloat(c.class_fees) || 0,
                }))
            }
        });
    } catch (error) {
        // Rollback transaction on error
        await transaction.rollback();
        console.error('Error in registerStudent:', error);

        res.status(400).json({
            success: false,
            message: error.message || 'Failed to register student',
            error: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};

const getStudents = async (req, res) => {
    try {
        console.log('=== Starting getStudents function ===');
        console.log('Request headers:', req.headers);

        // Get all students from the student_details table with full address, teacher, and class resolution
        const students = await sequelize.query(`
            SELECT DISTINCT ON (sd.user_id)
                sd.*,
                u.name as user_name,
                u.email as user_email,
                u.status as user_status,
                COALESCE(c_enrolled.class_id, c_by_name.class_id, c_by_id.class_id, c_by_subj.class_id) as resolved_class_id,
                COALESCE(NULLIF(sd.teacher_name, ''), c_enrolled.teacher_name, c_by_name.teacher_name, c_by_id.teacher_name, c_by_subj.teacher_name) as resolved_teacher_name,
                COALESCE(NULLIF(sd.class_name, ''), c_enrolled.class_name, c_by_name.class_name, c_by_id.class_name, c_by_subj.class_name) as resolved_class_name
            FROM student_details sd
            LEFT JOIN users u ON sd.user_id = u.id
            LEFT JOIN student_enrollments se ON se.student_id = sd.user_id AND se.enrollment_status = 'active'
            LEFT JOIN classes c_enrolled ON se.class_id = c_enrolled.class_id
            LEFT JOIN classes c_by_name ON sd.class_name IS NOT NULL AND sd.class_name <> '' AND c_by_name.class_name = sd.class_name
            LEFT JOIN classes c_by_id ON sd.class_name IS NOT NULL AND sd.class_name <> '' AND c_by_id.class_id = sd.class_name
            LEFT JOIN classes c_by_subj ON sd.subjects IS NOT NULL AND LOWER(c_by_subj.subject) = LOWER(sd.subjects)
                AND (sd.al_exam_year IS NULL OR c_by_subj.al_year = sd.al_exam_year)
            WHERE u.role = 'student'
            ORDER BY sd.user_id, se.created_at DESC NULLS LAST
        `, { type: sequelize.QueryTypes.SELECT });

        // Fetch all active class enrollments for every student in one query
        const allEnrollments = await sequelize.query(`
            SELECT
                se.student_id,
                c.class_id,
                c.class_name,
                c.subject,
                c.teacher_id,
                c.teacher_name,
                c.al_year,
                c.class_type,
                c.class_fees
            FROM student_enrollments se
            INNER JOIN classes c ON c.class_id = se.class_id
            WHERE se.enrollment_status = 'active'
            ORDER BY se.created_at ASC, se.id ASC
        `, { type: sequelize.QueryTypes.SELECT });

        const enrollmentsByStudent = new Map();
        for (const row of allEnrollments) {
            const sid = String(row.student_id);
            if (!enrollmentsByStudent.has(sid)) enrollmentsByStudent.set(sid, []);
            const list = enrollmentsByStudent.get(sid);
            if (!list.some((item) => String(item.class_id) === String(row.class_id))) {
                list.push({
                    class_id: row.class_id,
                    class_name: row.class_name || `${row.subject || ''} - ${row.al_year || ''}`.trim(),
                    subject: row.subject || '',
                    teacher_id: row.teacher_id || '',
                    teacher_name: row.teacher_name || '',
                    al_year: row.al_year || null,
                    class_type: row.class_type || '',
                    class_fees: parseFloat(row.class_fees) || 0,
                });
            }
        }

        const normalizeUploadPath = (rawPath) => {
            if (!rawPath) return null;
            const clean = String(rawPath).replace(/\\/g, '/');
            const idx = clean.toLowerCase().lastIndexOf('uploads/');
            return idx >= 0 ? clean.slice(idx) : clean.replace(/^\/+/, '');
        };

        // Format the data for the frontend
        const formattedStudents = students.map(student => {
            const stuEnrollments = enrollmentsByStudent.get(String(student.user_id)) || [];
            const enrolledSubjects = Array.from(new Set(stuEnrollments.map((e) => e.subject).filter(Boolean)));
            const enrolledTeachers = Array.from(new Set(stuEnrollments.map((e) => e.teacher_name).filter(Boolean)));
            const enrolledClassNames = Array.from(new Set(stuEnrollments.map((e) => e.class_name).filter(Boolean)));

            return {
                id: student.user_id,
                name: student.user_name,
                email: student.user_email,
                status: student.user_status,
                phone: student.phone || '',
                street: student.street || '',
                city: student.city || '',
                district: student.district || '',
                country: student.country || 'Sri Lanka',
                address: [
                    student.street,
                    student.city,
                    student.district,
                    student.country
                ].filter(Boolean).join(', '),
                birthday: student.birthday,
                nic: student.nic || '',
                gender: student.gender || '',
                shy_attempt: student.shy_attempt || '',
                school_name: student.school_name || '',
                al_exam_year: student.al_exam_year || '',
                subjects: enrolledSubjects.length > 0 ? enrolledSubjects.join(', ') : (student.subjects || ''),
                teacher_name: enrolledTeachers.length > 0 ? enrolledTeachers.join(', ') : (student.resolved_teacher_name || ''),
                parentName: student.parent_name || '',
                parentPhone: student.parent_phone || '',
                parentEmail: student.parent_email || '',
                class_id: stuEnrollments[0]?.class_id || student.resolved_class_id || '',
                class_ids: stuEnrollments.map((e) => e.class_id),
                class_name: enrolledClassNames.length > 0 ? enrolledClassNames.join(', ') : (student.resolved_class_name || ''),
                enrolled_classes: stuEnrollments,
                student_type: student.student_type === 'online' ? 'online' : 'physical',
                profile_picture: normalizeUploadPath(student.profile_picture),
                id_card_path: normalizeUploadPath(student.id_card_path)
            };
        });

        console.log(`Found ${formattedStudents.length} students after formatting`);

        // Check if we have any data to send
        if (formattedStudents.length === 0) {
            console.log('No students found after formatting');
            return res.json([]); // Return empty array instead of error
        }

        res.json(formattedStudents);
    } catch (error) {
        console.error('Error in getStudents:', error);
        console.error('Error stack:', error.stack);
        res.status(500).json({
            message: 'Error fetching students',
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};

const updateStudent = async (req, res) => {
    const transaction = await sequelize.transaction();

    try {
        const { id } = req.params;
        const {
            name,
            email,
            phone,
            country,
            street,
            city,
            district,
            birthday,
            nic,
            gender,
            shy_attempt,
            school_name,
            al_exam_year,
            subjects,
            parent_name,
            parent_phone,
            parent_email,
            class_name
        } = req.body;

        // Validate required fields (parent_email is optional)
        const requiredFields = [
            'name', 'email', 'phone', 'nic', 'gender', 'street', 'city', 'district',
            'birthday', 'shy_attempt', 'school_name', 'al_exam_year',
            'subjects', 'parent_name', 'parent_phone'
        ];

        for (const field of requiredFields) {
            if (!req.body[field]) {
                throw new Error(`Missing required field: ${field}`);
            }
        }

        const normalizedNic = String(req.body.nic || '').trim().toUpperCase();
        if (!/^(?:\d{9}[VX]|\d{12})$/.test(normalizedNic)) {
            throw new Error('Please enter a valid Sri Lankan NIC number (e.g., 200612345678 or 981234567V)');
        }
        const normalizedGender = String(req.body.gender || '').trim();
        if (!['Male', 'Female'].includes(normalizedGender)) {
            throw new Error('Gender must be either Male or Female');
        }

        const normalizedStudentPhone = normalizeSriLankaPhone(phone);
        const normalizedParentPhone = normalizeSriLankaPhone(parent_phone);
        if (normalizedStudentPhone && normalizedParentPhone && normalizedStudentPhone === normalizedParentPhone) {
            throw new Error('Parent phone number cannot be the same as the student phone number');
        }

        // Validate shy_attempt value
        const validShyAttempts = ['First Shy', 'Second Shy', 'Third Shy'];
        if (!validShyAttempts.includes(shy_attempt)) {
            throw new Error('Invalid shy attempt value');
        }

        // Find the user
        const user = await User.findOne({
            where: { id },
            transaction
        });

        if (!user) {
            throw new Error('Student not found');
        }

        // Update user (only update password if a new non-empty password was provided)
        const userUpdatePayload = {
            name,
            email: email.toLowerCase(),
            phone,
            street,
            city,
            district,
            country: country || 'Sri Lanka'
        };
        if (req.body.password && String(req.body.password).trim().length > 0) {
            userUpdatePayload.password = String(req.body.password).trim();
        }
        await user.update(userUpdatePayload, { transaction });

        // Resolve one or multiple selected classes (supports multiple subjects, teachers & classes per student)
        const hasEnrollmentUpdate =
            req.body.class_enrollments !== undefined ||
            req.body.class_ids !== undefined ||
            (req.body.class_id !== undefined && String(req.body.class_id).trim() !== '');

        const requestedUpdateClassIds = [];
        const pushUniqueUpdateId = (val) => {
            const s = String(val || '').trim();
            if (s && !requestedUpdateClassIds.includes(s)) requestedUpdateClassIds.push(s);
        };
        if (req.body.class_enrollments) {
            try {
                const parsed = typeof req.body.class_enrollments === 'string'
                    ? JSON.parse(req.body.class_enrollments)
                    : req.body.class_enrollments;
                if (Array.isArray(parsed)) {
                    parsed.forEach((item) => pushUniqueUpdateId(item?.class_id || item?.classId));
                }
            } catch {}
        }
        if (req.body.class_ids) {
            try {
                const parsed = typeof req.body.class_ids === 'string'
                    ? JSON.parse(req.body.class_ids)
                    : req.body.class_ids;
                if (Array.isArray(parsed)) {
                    parsed.forEach((cid) => pushUniqueUpdateId(cid));
                }
            } catch {}
        }
        if (requestedUpdateClassIds.length === 0 && req.body.class_id) {
            pushUniqueUpdateId(req.body.class_id);
        }

        const { Classes, StudentEnrollment } = require('../models');
        let matchedUpdateClasses = [];
        if (requestedUpdateClassIds.length > 0) {
            const foundClasses = await Classes.findAll({
                where: { class_id: { [Op.in]: requestedUpdateClassIds } },
                transaction
            });
            const byId = new Map(foundClasses.map((c) => [String(c.class_id), c]));
            matchedUpdateClasses = requestedUpdateClassIds.map((cid) => byId.get(String(cid))).filter(Boolean);
        }

        const uniqueUpdateSubjects = Array.from(new Set(
            matchedUpdateClasses.map((c) => String(c.subject || '').trim()).filter(Boolean)
        ));
        const uniqueUpdateTeachers = Array.from(new Set(
            matchedUpdateClasses.map((c) => String(c.teacher_name || '').trim()).filter(Boolean)
        ));
        const uniqueUpdateClassNames = Array.from(new Set(
            matchedUpdateClasses.map((c) => String(c.class_name || c.class_id || '').trim()).filter(Boolean)
        ));

        let className = uniqueUpdateClassNames.length > 0
            ? uniqueUpdateClassNames.join(', ')
            : (req.body.class_name || req.body.class_id || null);
        let resolvedTeacherName = uniqueUpdateTeachers.length > 0
            ? uniqueUpdateTeachers.join(', ')
            : (req.body.teacher_name || null);
        const resolvedUpdateSubjects = uniqueUpdateSubjects.length > 0
            ? uniqueUpdateSubjects.join(', ')
            : subjects;

        // Update student details
        const studentDetail = await StudentDetail.findOne({
            where: { user_id: id },
            transaction
        });

        if (!studentDetail) {
            throw new Error('Student details not found');
        }

        const uploadedImageRelPath = req.file ? `uploads/${req.file.filename}` : null;

        const normalizedUpdateNic = nic !== undefined && String(nic).trim()
            ? String(nic).trim().toUpperCase()
            : studentDetail.nic;
        if (normalizedUpdateNic && !/^(?:\d{9}[VX]|\d{12})$/.test(normalizedUpdateNic)) {
            throw new Error('Please enter a valid Sri Lankan NIC number (e.g., 200612345678 or 981234567V)');
        }
        const normalizedUpdateGender = gender !== undefined && String(gender).trim()
            ? String(gender).trim()
            : studentDetail.gender;
        if (normalizedUpdateGender && !['Male', 'Female'].includes(normalizedUpdateGender)) {
            throw new Error('Gender must be either Male or Female');
        }

        await studentDetail.update({
            phone,
            street,
            city,
            district,
            ...(req.body.student_type !== undefined
                ? { student_type: String(req.body.student_type).trim().toLowerCase() === 'online' ? 'online' : 'physical' }
                : {}),
            country: country || 'Sri Lanka',
            birthday,
            nic: normalizedUpdateNic || null,
            gender: normalizedUpdateGender || null,
            shy_attempt,
            school_name,
            al_exam_year: parseInt(al_exam_year),
            subjects: resolvedUpdateSubjects,
            parent_name,
            parent_phone,
            parent_email: parent_email && String(parent_email).trim()
                ? String(parent_email).trim().toLowerCase()
                : null,
            teacher_name: resolvedTeacherName || studentDetail.teacher_name,
            class_name: className || studentDetail.class_name,
            id_card_path: uploadedImageRelPath || studentDetail.id_card_path,
            profile_picture: uploadedImageRelPath || req.body.profile_picture || studentDetail.profile_picture
        }, { transaction });

        // Sync StudentEnrollment rows when classes were edited
        if (hasEnrollmentUpdate && matchedUpdateClasses.length > 0) {
            const targetIds = matchedUpdateClasses.map((c) => c.class_id);
            const targetIdSet = new Set(targetIds.map(String));

            const existingEnrollments = await StudentEnrollment.findAll({
                where: { student_id: id },
                transaction
            });
            const existingByClass = new Map(existingEnrollments.map((e) => [String(e.class_id), e]));

            // Activate or create all selected classes
            for (const cid of targetIds) {
                const existing = existingByClass.get(String(cid));
                if (existing) {
                    if (existing.enrollment_status !== 'active') {
                        await existing.update({ enrollment_status: 'active' }, { transaction });
                    }
                } else {
                    await StudentEnrollment.create({
                        student_id: id,
                        class_id: cid,
                        enrollment_status: 'active',
                        enrollment_type: 'regular',
                        enrollment_date: new Date()
                    }, { transaction });
                }
            }

            // Deactivate enrollments that were explicitly removed in the multi-class editor
            if (req.body.class_enrollments !== undefined || req.body.class_ids !== undefined) {
                for (const enr of existingEnrollments) {
                    if (!targetIdSet.has(String(enr.class_id)) && enr.enrollment_status === 'active') {
                        await enr.update({ enrollment_status: 'inactive' }, { transaction });
                    }
                }
            }
        }

        // Commit the transaction
        await transaction.commit();

        await notifySubAdminAction(req, {
            action: 'edited',
            entityType: 'Student',
            entityName: `${user.name} (${user.id})`,
            details: `Updated student profile (${className || studentDetail.class_name || ''})`,
            studentId: user.id,
            classId: matchedUpdateClasses[0]?.class_id || req.body.class_id || null,
            teacherNames: uniqueUpdateTeachers.length > 0
                ? uniqueUpdateTeachers
                : ((resolvedTeacherName || studentDetail.teacher_name)
                    ? [resolvedTeacherName || studentDetail.teacher_name]
                    : []),
            notifyTeacherAdmins: true,
            notifyOnSuperAdmin: true,
        });

        res.json({
            success: true,
            message: 'Student updated successfully',
            data: {
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email
                },
                student: {
                    id: studentDetail.id,
                    user_id: studentDetail.user_id,
                    phone: studentDetail.phone,
                    school_name: studentDetail.school_name,
                    shy_attempt: studentDetail.shy_attempt
                }
            }
        });
    } catch (error) {
        // Rollback transaction on error
        await transaction.rollback();
        console.error('Error updating student:', error);

        res.status(400).json({
            success: false,
            message: error.message || 'Failed to update student',
            error: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};

// Get student deletion impact information
const getStudentDeletionImpact = async (studentId) => {
    try {
        const {
            StudentEnrollment,
            Attendance,
            PaymentRequest,
            FinancialTransaction,
            Notification,
            MCQTestResult,
            PhysicalClassQR,
            QRCode,
            Activity
        } = require('../models');

        const safeCount = async (model, where) => {
            if (!model) return 0;
            try {
                return await model.count({ where });
            } catch (err) {
                console.warn(`Warning counting ${model.name}:`, err.message);
                return 0;
            }
        };

        const [
            enrollmentCount,
            attendanceCount,
            paymentRequestCount,
            financialTxCount,
            notificationCount,
            mcqResultCount,
            physicalQrCount,
            qrCodeCount,
            activityCount
        ] = await Promise.all([
            safeCount(StudentEnrollment, { student_id: studentId }),
            safeCount(Attendance, { student_id: studentId }),
            safeCount(PaymentRequest, { student_id: studentId }),
            safeCount(FinancialTransaction, { student_id: studentId }),
            safeCount(Notification, { user_id: studentId }),
            safeCount(MCQTestResult, { student_id: studentId }),
            safeCount(PhysicalClassQR, { student_id: studentId }),
            safeCount(QRCode, { student_id: studentId }),
            safeCount(Activity, { user_id: studentId }),
        ]);

        const paymentCount = paymentRequestCount + financialTxCount;
        const totalRecords =
            enrollmentCount +
            attendanceCount +
            paymentCount +
            notificationCount +
            mcqResultCount +
            physicalQrCount +
            qrCodeCount +
            activityCount;

        return {
            enrollments: enrollmentCount,
            attendanceRecords: attendanceCount,
            payments: paymentCount,
            notifications: notificationCount,
            mcqResults: mcqResultCount,
            qrCodes: physicalQrCount + qrCodeCount,
            activities: activityCount,
            totalRecords
        };
    } catch (error) {
        console.error('Error getting student deletion impact:', error);
        return {
            enrollments: 0,
            attendanceRecords: 0,
            payments: 0,
            notifications: 0,
            totalRecords: 0
        };
    }
};

const deleteStudent = async (req, res) => {
    const transaction = await sequelize.transaction();
    try {
        const { id } = req.params;
        const ActivityService = require('../services/activityService');
        const {
            StudentEnrollment,
            Attendance,
            PaymentRequest,
            FinancialTransaction,
            MCQTestResult,
            PhysicalClassQR,
            QRCode,
            Notification,
            Activity
        } = require('../models');

        // Find the user
        const user = await User.findOne({ where: { id }, transaction });
        if (!user) {
            await transaction.rollback();
            return res.status(404).json({ message: 'Student not found' });
        }

        // Find all student detail rows (handles any duplicate detail records too)
        const studentDetails = await StudentDetail.findAll({
            where: { user_id: id },
            transaction
        });
        const className = studentDetails[0]?.class_name || 'Unknown Class';

        // Capture related teachers and teacher admins before dependent rows are deleted
        const preDeleteTeacherIds = await resolveRelatedTeacherIds({
            studentId: id,
            teacherNames: studentDetails.map((d) => d.teacher_name).filter(Boolean),
        });
        const preDeleteTeacherAdminIds = await resolveRelatedTeacherAdminIds(preDeleteTeacherIds);

        // Get deletion impact information before removing dependent rows
        const deletionImpact = await getStudentDeletionImpact(id);

        // Delete dependent records in FK-safe order
        if (PhysicalClassQR) {
            await PhysicalClassQR.destroy({ where: { student_id: id }, transaction });
            await PhysicalClassQR.update({ used_by: null }, { where: { used_by: id }, transaction });
        }
        if (QRCode) {
            await QRCode.destroy({ where: { student_id: id }, transaction });
            await QRCode.update({ used_by: null }, { where: { used_by: id }, transaction });
        }
        if (MCQTestResult) {
            await MCQTestResult.destroy({ where: { student_id: id }, transaction });
        }
        if (Attendance) {
            await Attendance.destroy({ where: { student_id: id }, transaction });
        }
        if (PaymentRequest) {
            await PaymentRequest.destroy({ where: { student_id: id }, transaction });
        }
        if (FinancialTransaction) {
            // Preserve ledger history while detaching the deleted student reference
            await FinancialTransaction.update(
                { student_id: null },
                { where: { student_id: id }, transaction }
            );
        }
        if (StudentEnrollment) {
            await StudentEnrollment.destroy({ where: { student_id: id }, transaction });
        }
        if (Notification) {
            await Notification.destroy({ where: { user_id: id }, transaction });
            await Notification.update({ sender_id: null }, { where: { sender_id: id }, transaction });
        }
        if (Activity) {
            await Activity.destroy({ where: { user_id: id }, transaction });
        }

        // Clean up any optional legacy tables referencing users(id) if they exist in Postgres
        const [[tableCheck]] = await sequelize.query(
            `SELECT to_regclass('public.students') AS students_tbl,
                    to_regclass('public.payment_approvals') AS payment_approvals_tbl`,
            { transaction }
        );
        if (tableCheck?.students_tbl) {
            await sequelize.query(
                `DELETE FROM students WHERE user_id = :id OR student_id = :id`,
                { replacements: { id }, transaction }
            );
        }
        if (tableCheck?.payment_approvals_tbl) {
            await sequelize.query(
                `DELETE FROM payment_approvals WHERE student_id = :id`,
                { replacements: { id }, transaction }
            );
        }

        // Delete student detail records
        await StudentDetail.destroy({ where: { user_id: id }, transaction });

        // Delete the user record
        await user.destroy({ transaction });

        await transaction.commit();

        // Remove uploaded files after successful commit
        const filesToRemove = new Set();
        for (const detail of studentDetails) {
            if (detail.id_card_path) filesToRemove.add(detail.id_card_path);
        }
        if (user.profile_picture) filesToRemove.add(user.profile_picture);

        for (const filePath of filesToRemove) {
            try {
                await fs.unlink(filePath);
            } catch (fileErr) {
                if (fileErr.code !== 'ENOENT') {
                    console.warn('Could not delete student file:', filePath, fileErr.message);
                }
            }
        }

        // Log the deletion activity by the acting admin
        try {
            if (req.user) {
                await ActivityService.logStudentDeletion(
                    req.user.id,
                    req.user.name,
                    req.user.role,
                    user.id,
                    user.name,
                    className,
                    req.ip,
                    req.get('User-Agent')
                );
            }
        } catch (activityErr) {
            console.warn('Failed to log student deletion activity:', activityErr.message);
        }

        await notifySubAdminAction(req, {
            action: 'deleted',
            entityType: 'Student',
            entityName: `${user.name || id} (${id})`,
            details: `Class: ${className}`,
            teacherIds: preDeleteTeacherIds,
            teacherAdminIds: preDeleteTeacherAdminIds,
            notifyTeacherAdmins: true,
            notifyOnSuperAdmin: true,
        });

        res.json({ 
            message: 'Student deleted successfully',
            details: deletionImpact
        });
    } catch (error) {
        if (!transaction.finished) {
            await transaction.rollback();
        }
        console.error('Error deleting student:', error);
        res.status(500).json({ message: error.message || 'Error deleting student' });
    }
};

// Get student deletion impact (for confirmation dialog)
const getStudentDeletionImpactInfo = async (req, res) => {
    try {
        const { id } = req.params;
        
        // Find the user to get student name
        const user = await User.findOne({ where: { id } });
        if (!user) {
            return res.status(404).json({ message: 'Student not found' });
        }

        // Get deletion impact
        const impact = await getStudentDeletionImpact(id);
        
        res.json({
            studentName: user.name,
            studentEmail: user.email,
            impact: impact
        });
    } catch (error) {
        console.error('Error getting student deletion impact:', error);
        res.status(500).json({ message: 'Error getting deletion impact' });
    }
};

// Get student profile by user ID
const getStudentProfile = async (req, res) => {
    try {
        const { id } = req.params;
        
        const student = await sequelize.query(`
            SELECT 
                u.id,
                u.name,
                u.email,
                u.phone,
                sd.street,
                sd.city,
                sd.district,
                sd.country,
                u.status,
                sd.birthday,
                sd.nic,
                sd.gender,
                sd.shy_attempt,
                sd.school_name,
                sd.al_exam_year,
                sd.subjects,
                sd.parent_name,
                sd.parent_phone,
                sd.parent_email,
                sd.class_name,
                sd.profile_picture
            FROM users u
            LEFT JOIN student_details sd ON u.id = sd.user_id
            WHERE u.id = ? AND u.role = 'student'
        `, {
            replacements: [id],
            type: sequelize.QueryTypes.SELECT
        });

        if (student.length === 0) {
            return res.status(404).json({ message: 'Student not found' });
        }

        res.json(student[0]);
    } catch (error) {
        console.error('Error getting student profile:', error);
        res.status(500).json({ message: 'Error fetching student profile' });
    }
};

// Get student profile (current user)
const getCurrentStudentProfile = async (req, res) => {
    try {
        const userId = req.user.id;
        
        const student = await sequelize.query(`
            SELECT 
                u.id,
                u.name,
                u.email,
                u.phone,
                sd.street,
                sd.city,
                sd.district,
                sd.country,
                u.status,
                sd.birthday,
                sd.nic,
                sd.gender,
                sd.shy_attempt,
                sd.school_name,
                sd.al_exam_year,
                sd.subjects,
                sd.parent_name,
                sd.parent_phone,
                sd.parent_email,
                sd.class_name,
                sd.profile_picture
            FROM users u
            LEFT JOIN student_details sd ON u.id = sd.user_id
            WHERE u.id = ? AND u.role = 'student'
        `, {
            replacements: [userId],
            type: sequelize.QueryTypes.SELECT
        });

        if (student.length === 0) {
            return res.status(404).json({ message: 'Student not found' });
        }

        res.json(student[0]);
    } catch (error) {
        console.error('Error getting current student profile:', error);
        res.status(500).json({ message: 'Error fetching student profile' });
    }
};

// Get student's enrolled classes
const getStudentClasses = async (req, res) => {
    try {
        const { id } = req.params;
        
        // Check if student exists
        const student = await User.findOne({
            where: { 
                id: id,
                role: 'student'
            }
        });

        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        // Get active enrollments AND auto-sync any classes linked via completed payments, active free cards, or manual access
        const {
            StudentEnrollment,
            FinancialTransaction,
            FreeCard,
            StudentClassAccess,
        } = require('../models');

        const [existingEnrollments, paidTxs, freeCards, manualGrants] = await Promise.all([
            StudentEnrollment.findAll({
                where: { student_id: String(id), enrollment_status: 'active' },
                attributes: ['class_id'],
                raw: true,
            }),
            FinancialTransaction
                ? FinancialTransaction.findAll({
                    where: {
                        student_id: String(id),
                        class_id: { [Op.ne]: null },
                        status: 'completed',
                    },
                    attributes: ['class_id', 'date', 'created_at'],
                    raw: true,
                })
                : [],
            FreeCard
                ? FreeCard.findAll({
                    where: { student_id: String(id), status: 'active' },
                    attributes: ['class_id', 'created_at'],
                    raw: true,
                })
                : [],
            StudentClassAccess
                ? StudentClassAccess.findAll({
                    where: { student_id: String(id), access_mode: 'manual_grant' },
                    attributes: ['class_id', 'created_at'],
                    raw: true,
                })
                : [],
        ]);

        const enrolledSet = new Set(existingEnrollments.map((e) => String(e.class_id)));
        const missingClassIds = new Set();

        for (const tx of paidTxs) {
            if (tx.class_id && !enrolledSet.has(String(tx.class_id))) {
                missingClassIds.add(String(tx.class_id));
            }
        }
        for (const fc of freeCards) {
            if (fc.class_id && !enrolledSet.has(String(fc.class_id))) {
                missingClassIds.add(String(fc.class_id));
            }
        }
        for (const mg of manualGrants) {
            if (mg.class_id && !enrolledSet.has(String(mg.class_id))) {
                missingClassIds.add(String(mg.class_id));
            }
        }

        // Backfill missing active enrollments so LMS, live sessions, and question papers work seamlessly for all paid/granted classes
        if (missingClassIds.size > 0) {
            const validClasses = await Classes.findAll({
                where: { class_id: { [Op.in]: Array.from(missingClassIds) } },
                attributes: ['class_id'],
                raw: true,
            });
            for (const vc of validClasses) {
                try {
                    await StudentEnrollment.findOrCreate({
                        where: {
                            student_id: String(id),
                            class_id: String(vc.class_id),
                            enrollment_status: 'active',
                        },
                        defaults: {
                            enrollment_date: new Date(),
                            enrollment_type: 'regular',
                        },
                    });
                } catch (syncErr) {
                    console.warn('Note backfilling student enrollment:', syncErr.message);
                }
            }
        }

        const enrollments = await StudentEnrollment.findAll({
            where: {
                student_id: String(id),
                enrollment_status: 'active'
            },
            include: [{
                model: Classes,
                as: 'class',
                include: [{
                    model: User,
                    as: 'teacher',
                    attributes: ['name']
                }, {
                    model: User,
                    as: 'assignedBy',
                    attributes: ['name']
                }]
            }],
            order: [['enrollment_date', 'DESC']]
        });

        const { evaluateStudentClassAccess } = require('../utils/studentClassAccessHelper');
        const activeEnrollments = enrollments.filter(enrollment => enrollment.class);

        const formattedClasses = await Promise.all(
            activeEnrollments.map(async (enrollment) => {
                let accessInfo = {
                    has_access: true,
                    access_source: 'paid',
                    access_label: 'Access Open',
                    payment_status: 'paid',
                    target_month_label: '',
                    manual_override: null,
                };
                try {
                    accessInfo = await evaluateStudentClassAccess(id, enrollment.class);
                } catch (accErr) {
                    console.warn('Could not evaluate class access:', accErr.message);
                }
                return {
                    enrollment_id: enrollment.id,
                    class_id: enrollment.class.class_id,
                    class_name: enrollment.class.class_name,
                    subject: enrollment.class.subject,
                    al_year: enrollment.class.al_year,
                    class_type: enrollment.class.class_type || 'Regular',
                    class_fees: enrollment.class.class_fees,
                    cover_image: enrollment.class.cover_image || null,
                    allow_student_screenshots: Boolean(enrollment.class.allow_student_screenshots),
                    allow_student_recording: Boolean(enrollment.class.allow_student_recording),
                    teacher_name: enrollment.class.teacher ? enrollment.class.teacher.name : (enrollment.class.teacher_name || 'Not assigned'),
                    teacher_admin_name: enrollment.class.assignedBy ? enrollment.class.assignedBy.name : 'Not assigned',
                    status: enrollment.class.status,
                    schedule: enrollment.class.schedule,
                    enrollment_date: enrollment.enrollment_date,
                    enrollment_type: enrollment.enrollment_type,
                    has_access: accessInfo.has_access,
                    access_source: accessInfo.access_source,
                    access_label: accessInfo.access_label,
                    payment_status: accessInfo.payment_status,
                    target_month_label: accessInfo.target_month_label,
                    manual_override: accessInfo.manual_override,
                };
            })
        );

        res.json(formattedClasses);
    } catch (error) {
        console.error('Error getting student classes:', error);
        res.status(500).json({ message: 'Error fetching student classes' });
    }
};

// Get student's real attendance records across all class types (Theory, Revision, Paper Class, etc.)
const getStudentAttendance = async (req, res) => {
    try {
        const { id } = req.params;
        const { Attendance } = require('../models');

        const records = await Attendance.findAll({
            where: { student_id: String(id) },
            include: [
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name', 'class_type', 'subject', 'al_year'],
                },
            ],
            order: [
                ['attendance_date', 'DESC'],
                ['check_in_time', 'DESC'],
            ],
        });

        const formatted = records.map((rec) => ({
            id: rec.id,
            class_id: rec.class_id,
            class_name: rec.class?.class_name || rec.class_id,
            class_type: rec.class?.class_type || 'Regular',
            subject: rec.class?.subject || '',
            al_year: rec.class?.al_year || '',
            attendance_date: rec.attendance_date,
            status: String(rec.status || 'present').toLowerCase(),
            check_in_time: rec.check_in_time,
            check_out_time: rec.check_out_time,
            notes: rec.notes || '',
        }));

        res.json(formatted);
    } catch (error) {
        console.error('Error getting student attendance:', error);
        res.status(500).json({ message: 'Error fetching student attendance' });
    }
};

// Get students for teacher admin or teacher (students from classes they manage/teach)
const getStudentsForTeacherAdmin = async (req, res) => {
    try {
        const userId = req.user.id;
        console.log(`Fetching students for ${req.user.role}:`, userId);

        const {
            getManagedClassesForTeacherAdmin,
            getRelatedStudentsForClasses
        } = require('../utils/teacherAdminScope');

        let managedClasses = [];
        if (req.user.role === 'teacher') {
            managedClasses = await Classes.findAll({
                where: { teacher_id: userId },
                attributes: ['class_id', 'class_name', 'subject', 'teacher_id', 'teacher_name']
            });
        } else {
            managedClasses = await getManagedClassesForTeacherAdmin(userId, {
                attributes: ['class_id', 'class_name', 'subject', 'teacher_id', 'teacher_name']
            });
        }

        if (managedClasses.length === 0) {
            console.log(`No classes found for ${req.user.role}`);
            return res.json([]);
        }

        const formattedStudents = await getRelatedStudentsForClasses(managedClasses);
        console.log(`Found ${formattedStudents.length} related students for ${req.user.role} ${userId}`);

        res.json(formattedStudents);
    } catch (error) {
        console.error('Error getting students for teacher admin:', error);
        res.status(500).json({
            message: 'Error fetching students for teacher admin',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

const AUTO_BLOCK_NOTE_TAG = '[AUTO_BLOCKED]';

const toggleStudentBlockStatus = async (req, res) => {
    const transaction = await sequelize.transaction();
    try {
        const { id } = req.params;
        const requestedStatus = req.body?.status;

        const user = await User.findOne({
            where: { id, role: 'student' },
            transaction
        });

        if (!user) {
            await transaction.rollback();
            return res.status(404).json({
                success: false,
                message: 'Student not found'
            });
        }

        const currentlyBlocked = user.status === 'blocked' || user.status === 'inactive';
        const nextStatus = requestedStatus && ['active', 'blocked', 'inactive'].includes(requestedStatus)
            ? requestedStatus
            : (currentlyBlocked ? 'active' : 'blocked');

        await user.update({ status: nextStatus }, { transaction });

        const { StudentEnrollment } = require('../models');
        let affectedEnrollments = 0;

        if (nextStatus === 'blocked' || nextStatus === 'inactive') {
            // Suspend all active class enrollments across the entire system
            const activeEnrollments = await StudentEnrollment.findAll({
                where: {
                    student_id: id,
                    enrollment_status: 'active'
                },
                transaction
            });

            for (const enrollment of activeEnrollments) {
                const existingNotes = enrollment.notes ? String(enrollment.notes).trim() : '';
                const updatedNotes = existingNotes.includes(AUTO_BLOCK_NOTE_TAG)
                    ? existingNotes
                    : (existingNotes ? `${existingNotes}\n${AUTO_BLOCK_NOTE_TAG}` : AUTO_BLOCK_NOTE_TAG);
                await enrollment.update({
                    enrollment_status: 'inactive',
                    notes: updatedNotes
                }, { transaction });
                affectedEnrollments += 1;
            }
        } else {
            // Restore only enrollments that were automatically suspended when blocking this student
            const autoBlockedEnrollments = await StudentEnrollment.findAll({
                where: {
                    student_id: id,
                    enrollment_status: 'inactive',
                    notes: { [Op.like]: `%${AUTO_BLOCK_NOTE_TAG}%` }
                },
                transaction
            });

            for (const enrollment of autoBlockedEnrollments) {
                const cleanedNotes = String(enrollment.notes || '')
                    .replace(AUTO_BLOCK_NOTE_TAG, '')
                    .trim();
                await enrollment.update({
                    enrollment_status: 'active',
                    notes: cleanedNotes || null
                }, { transaction });
                affectedEnrollments += 1;
            }
        }

        await transaction.commit();

        // Notify any active student session in real time so they are immediately signed out
        if (nextStatus === 'blocked' || nextStatus === 'inactive') {
            const io = req.app && req.app.get('io');
            if (io && user.email) {
                const payload = {
                    userId: user.id,
                    email: user.email,
                    status: nextStatus,
                    message: 'Your account has been blocked by the administrator. Please contact support.'
                };
                io.to(user.email).emit('account_blocked', payload);
                io.to(`user_${user.email}`).emit('account_blocked', payload);
            }
        }

        await notifySubAdminAction(req, {
            action: nextStatus === 'active' ? 'unblocked' : 'blocked',
            entityType: 'Student',
            entityName: `${user.name} (${user.id})`,
            details: `Account status changed to ${nextStatus}`,
            studentId: user.id,
            notifyTeacherAdmins: true,
            notifyOnSuperAdmin: true,
        });

        res.json({
            success: true,
            message: nextStatus === 'active'
                ? 'Student unblocked successfully'
                : 'Student blocked successfully across the entire system',
            affectedEnrollments,
            student: {
                id: user.id,
                name: user.name,
                status: user.status
            }
        });
    } catch (error) {
        if (!transaction.finished) {
            await transaction.rollback();
        }
        console.error('Error toggling student block status:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update student status',
            error: error.message
        });
    }
};

/**
 * GET /api/students/public-registration-options
 * Public endpoint returning active classes, teachers, and subjects for online student self-registration.
 */
const getPublicRegistrationOptions = async (req, res) => {
    try {
        const activeClasses = await Classes.findAll({
            where: { status: 'active' },
            include: [
                {
                    model: User,
                    as: 'teacher',
                    attributes: ['id', 'name'],
                    required: false,
                },
            ],
            order: [['subject', 'ASC'], ['class_name', 'ASC']],
        });

        const formattedClasses = activeClasses.map((cls) => {
            const plain = cls.toJSON();
            const slots = Array.isArray(plain.schedule?.slots)
                ? plain.schedule.slots
                : Array.isArray(plain.schedule)
                    ? plain.schedule
                    : [];
            const scheduleText = slots.length > 0
                ? slots
                      .map((s) => `${s.day || ''} ${s.startTime || ''}${s.endTime ? ` - ${s.endTime}` : ''}`.trim())
                      .filter(Boolean)
                      .join(', ')
                : 'Schedule TBA';
            return {
                class_id: plain.class_id,
                class_name: plain.class_name || `${plain.subject} - ${plain.al_year}`,
                subject: plain.subject || '',
                class_type: plain.class_type || 'Regular',
                al_year: plain.al_year || null,
                class_fees: parseFloat(plain.class_fees) || 0,
                teacher_id: plain.teacher_id || null,
                teacher_name: plain.teacher?.name || plain.teacher_name || '',
                schedule_text: scheduleText,
            };
        });

        const subjects = Array.from(
            new Set(formattedClasses.map((c) => String(c.subject || '').trim()).filter(Boolean))
        ).sort();

        const teacherMap = new Map();
        formattedClasses.forEach((c) => {
            if (!c.teacher_name) return;
            const key = c.teacher_name.toLowerCase();
            if (!teacherMap.has(key)) {
                teacherMap.set(key, {
                    id: c.teacher_id || c.teacher_name,
                    name: c.teacher_name,
                    subjects: new Set(),
                });
            }
            if (c.subject) teacherMap.get(key).subjects.add(c.subject);
        });

        const teachers = Array.from(teacherMap.values()).map((t) => ({
            id: t.id,
            name: t.name,
            subjects: Array.from(t.subjects),
        }));

        return res.json({
            success: true,
            classes: formattedClasses,
            subjects,
            teachers,
        });
    } catch (error) {
        console.error('Error loading public registration options:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to load available classes for registration',
        });
    }
};

/**
 * POST /api/students/public-register
 * Public online student self-registration endpoint.
 * Creates an active student account, enrolls in selected class(es), logs activity, and notifies admins/teachers.
 */
const publicRegisterStudent = async (req, res) => {
    const transaction = await sequelize.transaction();

    try {
        const requiredFields = [
            'name', 'email', 'password', 'phone', 'nic', 'gender',
            'street', 'city', 'district', 'birthday', 'shy_attempt',
            'school_name', 'al_exam_year', 'subjects', 'parent_name', 'parent_phone',
        ];

        for (const field of requiredFields) {
            if (!req.body[field] || !String(req.body[field]).trim()) {
                await transaction.rollback();
                return res.status(400).json({
                    success: false,
                    message: `Missing required field: ${field.replace(/_/g, ' ')}`,
                });
            }
        }

        const rawPassword = String(req.body.password || '');
        if (rawPassword.length < 6) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 6 characters long.',
            });
        }

        const normalizedEmail = String(req.body.email || '').trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'Please enter a valid email address.',
            });
        }

        const normalizedNic = String(req.body.nic || '').trim().toUpperCase();
        if (!/^(?:\d{9}[VX]|\d{12})$/.test(normalizedNic)) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'Please enter a valid Sri Lankan NIC number (e.g., 200612345678 or 981234567V).',
            });
        }

        const normalizedGender = String(req.body.gender || '').trim();
        if (!['Male', 'Female'].includes(normalizedGender)) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'Gender must be either Male or Female.',
            });
        }

        const normalizedStudentPhone = normalizeSriLankaPhone(req.body.phone);
        const normalizedParentPhone = normalizeSriLankaPhone(req.body.parent_phone);
        if (!normalizedStudentPhone || normalizedStudentPhone.length < 9) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'Please enter a valid student phone number.',
            });
        }
        if (!normalizedParentPhone || normalizedParentPhone.length < 9) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'Please enter a valid parent/guardian phone number.',
            });
        }
        if (normalizedStudentPhone === normalizedParentPhone) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'Parent phone number cannot be the same as the student phone number.',
            });
        }

        // Check duplicate or blocked email
        const existingEmailUser = await User.findOne({
            where: { email: normalizedEmail },
            transaction,
        });
        if (existingEmailUser) {
            await transaction.rollback();
            const isBlockedUser = existingEmailUser.status === 'blocked' || existingEmailUser.status === 'inactive';
            return res.status(isBlockedUser ? 403 : 400).json({
                success: false,
                blocked: isBlockedUser,
                message: isBlockedUser
                    ? 'This email belongs to a blocked student account and cannot be registered.'
                    : 'An account with this email already exists. Please sign in instead.',
            });
        }

        // Check duplicate NIC
        const existingNic = await StudentDetail.findOne({
            where: { nic: normalizedNic },
            transaction,
        });
        if (existingNic) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'A student account with this NIC number is already registered.',
            });
        }

        // Check blocked phone
        const blockedStudents = await sequelize.query(`
            SELECT u.id, u.name, COALESCE(sd.phone, u.phone) AS phone
            FROM users u
            LEFT JOIN student_details sd ON sd.user_id = u.id
            WHERE u.role = 'student' AND u.status IN ('blocked', 'inactive')
        `, { type: sequelize.QueryTypes.SELECT, transaction });

        const matchedBlockedByPhone = blockedStudents.find(
            (st) => normalizeSriLankaPhone(st.phone) === normalizedStudentPhone
        );
        if (matchedBlockedByPhone) {
            await transaction.rollback();
            return res.status(403).json({
                success: false,
                blocked: true,
                message: 'This phone number belongs to a blocked student account and cannot be registered.',
            });
        }

        // Resolve requested class(es) (supports class_enrollments, class_ids, or single class_id)
        let requestedClassIds = [];
        const addReqId = (val) => {
            const s = String(val || '').trim();
            if (s && !requestedClassIds.includes(s)) requestedClassIds.push(s);
        };
        if (req.body.class_enrollments) {
            try {
                const parsed = typeof req.body.class_enrollments === 'string'
                    ? JSON.parse(req.body.class_enrollments)
                    : req.body.class_enrollments;
                if (Array.isArray(parsed)) {
                    parsed.forEach((item) => addReqId(item?.class_id || item?.classId));
                }
            } catch {}
        }
        if (req.body.class_ids) {
            try {
                const parsed = typeof req.body.class_ids === 'string'
                    ? JSON.parse(req.body.class_ids)
                    : req.body.class_ids;
                if (Array.isArray(parsed)) {
                    parsed.forEach((cid) => addReqId(cid));
                }
            } catch {
                // fallback below
            }
        }
        if (requestedClassIds.length === 0 && req.body.class_id) {
            addReqId(req.body.class_id);
        }

        let matchedClasses = [];
        if (requestedClassIds.length > 0) {
            const found = await Classes.findAll({
                where: {
                    class_id: { [Op.in]: requestedClassIds },
                    status: 'active',
                },
                transaction,
            });
            const byId = new Map(found.map((c) => [String(c.class_id), c]));
            matchedClasses = requestedClassIds.map((cid) => byId.get(String(cid))).filter(Boolean);
        }

        const primaryClass = matchedClasses[0] || null;
        const uniqueOnlineSubjects = Array.from(new Set(matchedClasses.map((c) => String(c.subject || '').trim()).filter(Boolean)));
        const uniqueOnlineTeachers = Array.from(new Set(matchedClasses.map((c) => String(c.teacher_name || '').trim()).filter(Boolean)));
        const uniqueOnlineClassNames = Array.from(new Set(matchedClasses.map((c) => String(c.class_name || c.class_id || '').trim()).filter(Boolean)));

        const className = uniqueOnlineClassNames.length > 0
            ? uniqueOnlineClassNames.join(', ')
            : (req.body.class_name || null);
        const resolvedTeacherName = uniqueOnlineTeachers.length > 0
            ? uniqueOnlineTeachers.join(', ')
            : ((req.body.teacher_name && String(req.body.teacher_name).trim()) || null);
        const resolvedOnlineSubjects = uniqueOnlineSubjects.length > 0
            ? uniqueOnlineSubjects.join(', ')
            : String(req.body.subjects || '').trim();

        const userId = await generateUserId(transaction);

        const user = await User.create(
            {
                id: userId,
                name: String(req.body.name).trim(),
                email: normalizedEmail,
                password: rawPassword,
                role: 'student',
                status: 'active',
                phone: String(req.body.phone).trim(),
            },
            { transaction }
        );

        const uploadedImageRelPath = req.file ? `uploads/${req.file.filename}` : null;

        await StudentDetail.create(
            {
                user_id: userId,
                phone: String(req.body.phone).trim(),
                street: String(req.body.street).trim(),
                city: String(req.body.city).trim(),
                district: String(req.body.district).trim(),
                country: req.body.country ? String(req.body.country).trim() : 'Sri Lanka',
                birthday: req.body.birthday,
                nic: normalizedNic,
                gender: normalizedGender,
                shy_attempt: String(req.body.shy_attempt).trim(),
                school_name: String(req.body.school_name).trim(),
                al_exam_year: parseInt(req.body.al_exam_year, 10),
                subjects: resolvedOnlineSubjects,
                parent_name: String(req.body.parent_name).trim(),
                parent_phone: String(req.body.parent_phone).trim(),
                parent_email: req.body.parent_email && String(req.body.parent_email).trim()
                    ? String(req.body.parent_email).trim().toLowerCase()
                    : null,
                teacher_name: resolvedTeacherName,
                class_name: className,
                student_type: 'online',
                id_card_path: uploadedImageRelPath,
                profile_picture: uploadedImageRelPath || null,
            },
            { transaction }
        );

        // Create active enrollments for all selected active classes
        const { StudentEnrollment } = require('../models');
        for (const cls of matchedClasses) {
            await StudentEnrollment.findOrCreate({
                where: {
                    student_id: userId,
                    class_id: cls.class_id,
                },
                defaults: {
                    enrollment_status: 'active',
                    enrollment_type: 'regular',
                    enrollment_date: new Date(),
                },
                transaction,
            });
        }

        // Log registration activity
        try {
            const ActivityService = require('../services/activityService');
            await ActivityService.logStudentRegistration(
                user.id,
                `${user.name} (Online Self-Registration)`,
                'student',
                user.id,
                user.name,
                className,
                req.ip,
                req.get('User-Agent')
            );
        } catch (actErr) {
            console.warn('Note logging online student registration activity:', actErr.message);
        }

        await transaction.commit();

        // Notify admins, teacher, and teacher's admin
        try {
            await notifySubAdminAction(req, {
                action: 'registered (Online)',
                entityType: 'Student',
                entityName: `${user.name} (${user.id})`,
                details: className ? `Online self-registration • Class: ${className}` : 'Online self-registration',
                classId: primaryClass?.class_id || null,
                teacherNames: uniqueOnlineTeachers.length > 0 ? uniqueOnlineTeachers : (resolvedTeacherName ? [resolvedTeacherName] : []),
                notifyTeacherAdmins: true,
                notifyOnSuperAdmin: true,
            });
        } catch (notifErr) {
            console.warn('Note notifying online student registration:', notifErr.message);
        }

        return res.status(201).json({
            success: true,
            message: 'Registration successful! You can now sign in to your Student Portal.',
            data: {
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                },
                enrolled_classes: matchedClasses.map((c) => ({
                    class_id: c.class_id,
                    class_name: c.class_name || `${c.subject} - ${c.al_year}`,
                    subject: c.subject,
                    class_fees: parseFloat(c.class_fees) || 0,
                })),
            },
        });
    } catch (error) {
        if (!transaction.finished) {
            await transaction.rollback();
        }
        console.error('Error in publicRegisterStudent:', error);
        return res.status(500).json({
            success: false,
            message: error.message || 'Registration failed. Please try again.',
        });
    }
};

module.exports = {
    registerStudent,
    publicRegisterStudent,
    getPublicRegistrationOptions,
    getStudents,
    updateStudent,
    deleteStudent,
    toggleStudentBlockStatus,
    getStudentDeletionImpactInfo,
    getStudentProfile,
    getCurrentStudentProfile,
    getStudentClasses,
    getStudentAttendance,
    getStudentsForTeacherAdmin
}; 