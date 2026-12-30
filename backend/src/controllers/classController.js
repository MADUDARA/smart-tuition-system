const { Classes } = require('../models');
const { Op } = require('sequelize');
const { User } = require('../models');
const sequelize = require('../config/database');
const { autoReleaseClassroom } = require('./classroomAssignmentController');

const { notifySubAdminAction } = require('../services/subAdminAuditNotificationService');

// Create a new class
const createClass = async (req, res) => {
    try {
        console.log('Received request body:', req.body);
        console.log('Received file:', req.file);

        const {
            class_id,
            al_year,
            subject,
            class_type,
            teacher_id,
            teacher_name,
            teacher_admin_id,
            teacher_admin_name,
            class_fees,
            schedule,
            cover_image,
            whatsapp_number,
            online_material_access,
            physical_material_access,
            status
        } = req.body;

        // Validate required fields
        const requiredFields = {
            class_id,
            al_year,
            subject,
            teacher_id,
            teacher_name
        };

        console.log('Validating fields:', requiredFields);

        const missingFields = Object.entries(requiredFields)
            .filter(([_, value]) => !value)
            .map(([key]) => key);

        if (missingFields.length > 0) {
            console.log('Missing required fields:', missingFields);
            return res.status(400).json({
                message: 'Please fill in all required fields',
                missingFields
            });
        }

        // Check if class ID already exists
        const existingClass = await Classes.findOne({ where: { class_id } });
        if (existingClass) {
            console.log('Class ID already exists:', class_id);
            return res.status(400).json({ message: 'Class ID already exists' });
        }

        // Handle file upload
        let finalCoverImage = cover_image;
        if (req.file) {
            finalCoverImage = `/uploads/${req.file.filename}`;
        }

        // Parse and validate schedule
        let parsedSchedule = schedule;
        if (typeof schedule === 'string') {
            try {
                parsedSchedule = JSON.parse(schedule);
            } catch (error) {
                console.error('Error parsing schedule:', error);
                return res.status(400).json({ message: 'Invalid schedule format' });
            }
        }

        // Ensure schedule has the correct structure
        if (!parsedSchedule || typeof parsedSchedule !== 'object') {
            parsedSchedule = { slots: [] };
        }
        if (!Array.isArray(parsedSchedule.slots)) {
            parsedSchedule.slots = [];
        }

        // Generate class_name automatically
        const generatedClassName = `${subject} - ${class_type}  ${al_year}`;

        // Create the class
        const classData = {
            class_id,
            al_year: parseInt(al_year),
            subject,
            class_name: generatedClassName, // Auto-generated
            class_type,
            teacher_id,
            teacher_name,
            teacher_admin_id: teacher_admin_id || null,
            teacher_admin_name: teacher_admin_name || null,
            class_fees: parseFloat(class_fees) || 0.00,
            schedule: parsedSchedule,
            cover_image: finalCoverImage || null,
            whatsapp_number: whatsapp_number !== undefined ? String(whatsapp_number || '').trim() || null : null,
            online_material_access: ['none', 'view', 'download'].includes(String(online_material_access || '').toLowerCase())
                ? String(online_material_access).toLowerCase()
                : 'download',
            physical_material_access: ['none', 'view', 'download'].includes(String(physical_material_access || '').toLowerCase())
                ? String(physical_material_access).toLowerCase()
                : 'view',
            status: status || 'active'
        };

        console.log('Creating class with data:', JSON.stringify(classData, null, 2));

        const newClass = await Classes.create(classData);

        // Log the activity (with safety check for req.user)
        const ActivityService = require('../services/activityService');
        if (req.user) {
            await ActivityService.logClassCreation(
                req.user.id,
                req.user.name,
                req.user.role,
                newClass.class_id,
                newClass.class_name,
                req.ip,
                req.get('User-Agent')
            );
        } else {
            // Fallback for when user info is not available
            await ActivityService.logClassCreation(
                'system',
                'System',
                'system',
                newClass.class_id,
                newClass.class_name,
                req.ip,
                req.get('User-Agent')
            );
        }

        console.log('Class created successfully:', JSON.stringify(newClass.toJSON(), null, 2));

        await notifySubAdminAction(req, {
            action: 'created',
            entityType: 'Class',
            entityName: newClass.class_name || `${newClass.subject} (${newClass.al_year})`,
            details: `Fee: LKR ${Number(newClass.class_fees || 0).toFixed(2)}`,
            teacherIds: newClass.teacher_id ? [newClass.teacher_id] : [],
            teacherNames: newClass.teacher_name ? [newClass.teacher_name] : [],
        });

        res.status(201).json({
            message: 'Class created successfully',
            class: newClass
        });
    } catch (error) {
        console.error('Error creating class:', error);
        console.error('Error stack:', error.stack);

        // Handle specific database errors
        if (error.name === 'SequelizeValidationError') {
            return res.status(400).json({
                message: 'Validation error',
                errors: error.errors.map(e => ({
                    field: e.path,
                    message: e.message
                }))
            });
        }

        if (error.name === 'SequelizeUniqueConstraintError') {
            return res.status(400).json({
                message: 'A class with this ID already exists'
            });
        }

        res.status(500).json({
            message: 'Error creating class',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get all classes
const getClasses = async (req, res) => {
    try {
        console.log('Fetching all classes...');

        const { TeacherDetail } = require('../models');
        const classes = await Classes.findAll({
            include: [{
                model: User,
                as: 'teacher',
                attributes: ['id', 'name']
            }],
            order: [['created_at', 'DESC']]
        });

        const teacherIds = [...new Set(classes.map((c) => c.teacher_id).filter(Boolean))];
        const teacherDetails = teacherIds.length && TeacherDetail
            ? await TeacherDetail.findAll({
                where: { user_id: teacherIds },
                attributes: ['user_id', 'profile_picture'],
                raw: true
            })
            : [];
        const teacherPhotoById = new Map(
            teacherDetails.map((td) => [String(td.user_id), td.profile_picture || null])
        );

        const formattedClasses = classes.map(c => {
            const rawPhoto = teacherPhotoById.get(String(c.teacher_id)) || null;
            const cleanPhoto = rawPhoto ? String(rawPhoto).replace(/\\/g, '/').replace(/^\/+/, '') : null;
            return {
                ...c.toJSON(),
                teacher_name: c.teacher ? c.teacher.name : (c.teacher_name || 'N/A'),
                teacher_profile_picture: cleanPhoto,
                teacher_admin_name: 'N/A' // Since we removed teacher admin assignment
            };
        });

        console.log(`Successfully fetched ${classes.length} classes`);

        res.json(formattedClasses);
    } catch (error) {
        console.error('Error fetching classes:', error);
        console.error('Error stack:', error.stack);

        // Handle specific database errors
        if (error.name === 'SequelizeConnectionError') {
            return res.status(500).json({
                message: 'Database connection error',
                error: 'Unable to connect to the database'
            });
        }

        if (error.name === 'SequelizeDatabaseError') {
            return res.status(500).json({
                message: 'Database error',
                error: 'Error accessing the database'
            });
        }

        res.status(500).json({
            message: 'Error fetching classes',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Update a class
const updateClass = async (req, res) => {
    try {
        const { class_id } = req.params;
        const {
            al_year,
            subject,
            class_type,
            teacher_id,
            teacher_name,
            class_fees,
            schedule,
            cover_image,
            whatsapp_number,
            online_material_access,
            physical_material_access,
            status
        } = req.body;

        console.log('Updating class with class_id:', class_id);
        console.log('Update data:', req.body);

        const classToUpdate = await Classes.findByPk(class_id);
        if (!classToUpdate) {
            console.log('Class not found with class_id:', class_id);
            return res.status(404).json({ message: 'Class not found' });
        }

        // Handle file upload
        let finalCoverImage = cover_image;
        if (req.file) {
            finalCoverImage = `/uploads/${req.file.filename}`;
        }

        // Parse and validate schedule
        let parsedSchedule = schedule;
        if (typeof schedule === 'string') {
            try {
                parsedSchedule = JSON.parse(schedule);
            } catch (error) {
                console.error('Error parsing schedule:', error);
                return res.status(400).json({ message: 'Invalid schedule format' });
            }
        }

        // Ensure schedule has the correct structure
        if (!parsedSchedule || typeof parsedSchedule !== 'object') {
            parsedSchedule = { slots: [] };
        }
        if (!Array.isArray(parsedSchedule.slots)) {
            parsedSchedule.slots = [];
        }

        // Generate class_name automatically for update
        const updatedClassName = `${subject} - ${class_type}  ${al_year}`;

        // Check if status is being changed to 'finished'
        const isStatusChangedToFinished = status === 'finished' && classToUpdate.status !== 'finished';

        // Update the class
        await classToUpdate.update({
            al_year: parseInt(al_year),
            subject,
            class_name: updatedClassName, // Auto-generated
            class_type,
            teacher_id,
            teacher_name,
            class_fees: parseFloat(class_fees) || 0.00,
            schedule: parsedSchedule,
            cover_image: finalCoverImage,
            ...(whatsapp_number !== undefined
                ? { whatsapp_number: String(whatsapp_number || '').trim() || null }
                : {}),
            ...(online_material_access !== undefined && ['none', 'view', 'download'].includes(String(online_material_access).toLowerCase())
                ? { online_material_access: String(online_material_access).toLowerCase() }
                : {}),
            ...(physical_material_access !== undefined && ['none', 'view', 'download'].includes(String(physical_material_access).toLowerCase())
                ? { physical_material_access: String(physical_material_access).toLowerCase() }
                : {}),
            status
        });

        // Auto-release classroom if status changed to 'finished'
        if (isStatusChangedToFinished) {
            try {
                await autoReleaseClassroom(class_id, 'Class marked as finished');
                console.log(`Classroom automatically released for class ${class_id}`);
            } catch (error) {
                console.error('Error auto-releasing classroom:', error);
                // Don't fail the class update if classroom release fails
            }
        }

        await notifySubAdminAction(req, {
            action: 'edited',
            entityType: 'Class',
            entityName: classToUpdate.class_name || class_id,
            details: `Status: ${classToUpdate.status}, Fee: LKR ${Number(classToUpdate.class_fees || 0).toFixed(2)}`,
            teacherIds: classToUpdate.teacher_id ? [classToUpdate.teacher_id] : [],
            teacherNames: classToUpdate.teacher_name ? [classToUpdate.teacher_name] : [],
        });

        res.json({
            message: 'Class updated successfully',
            class: classToUpdate,
            classroomReleased: isStatusChangedToFinished
        });
    } catch (error) {
        console.error('Error updating class:', error);
        res.status(500).json({
            message: 'Error updating class',
            error: error.message
        });
    }
};

// Delete a class (Safe deletion - preserves teachers and students)
const deleteClass = async (req, res) => {
    const transaction = await sequelize.transaction();
    
    try {
        const { class_id } = req.params;
        console.log('Deleting class:', class_id);

        const classToDelete = await Classes.findByPk(class_id, { transaction });

        if (!classToDelete) {
            await transaction.rollback();
            return res.status(404).json({ message: 'Class not found' });
        }

        // Get deletion impact details before deletion
        let deletionDetails = {
            preservedTeachers: 0,
            preservedStudents: 0,
            deletedMaterials: 0,
            deletedAttendance: 0,
            deletedEnrollments: 0
        };

        try {
            // Count teachers that will be preserved (not affected)
            const teacherCount = await User.count({
                where: { 
                    id: classToDelete.teacher_id,
                    role: 'teacher'
                },
                transaction
            });
            deletionDetails.preservedTeachers = teacherCount;

            // Count students that will be preserved (not affected)
            const { StudentEnrollment } = require('../models');
            const studentEnrollments = await StudentEnrollment.findAll({
                where: { class_id },
                include: [{
                    model: User,
                    as: 'student',
                    where: { role: 'student' },
                    attributes: ['id']
                }],
                transaction
            });
            deletionDetails.preservedStudents = studentEnrollments.length;

            // Count materials that will be deleted
            const materialsCount = await sequelize.models.ClassMaterial.count({
                where: { class_id },
                transaction
            });
            deletionDetails.deletedMaterials = materialsCount;

            // Count attendance records that will be deleted
            const attendanceCount = await sequelize.models.Attendance.count({
                where: { class_id },
                transaction
            });
            deletionDetails.deletedAttendance = attendanceCount;

            // Count enrollments that will be deleted
            const enrollmentsCount = await StudentEnrollment.count({
                where: { class_id },
                transaction
            });
            deletionDetails.deletedEnrollments = enrollmentsCount;

            // Delete related data in proper order
            // 1. Delete attendance records
            if (attendanceCount > 0) {
                await sequelize.models.Attendance.destroy({
                    where: { class_id },
                    transaction
                });
                console.log(`Deleted ${attendanceCount} attendance records`);
            }

            // 2. Delete class materials
            if (materialsCount > 0) {
                await sequelize.models.ClassMaterial.destroy({
                    where: { class_id },
                    transaction
                });
                console.log(`Deleted ${materialsCount} class materials`);
            }

            // 3. Delete student enrollments
            if (enrollmentsCount > 0) {
                await StudentEnrollment.destroy({
                    where: { class_id },
                    transaction
                });
                console.log(`Deleted ${enrollmentsCount} student enrollments`);
            }

            // 4. Delete the class itself
            await classToDelete.destroy({ transaction });
            console.log('Class deleted successfully');

            // Send notifications to affected users
            const affectedUsers = [];
            
            // Add teacher to notifications if exists
            if (classToDelete.teacher_id) {
                affectedUsers.push(classToDelete.teacher_id);
            }

            // Add enrolled students to notifications
            const studentIds = studentEnrollments.map(enrollment => enrollment.student.id);
            affectedUsers.push(...studentIds);

            // Send notifications
            if (affectedUsers.length > 0) {
                const { Notification } = require('../models');
                const notifications = affectedUsers.map(userId => ({
                    user_id: userId,
                    title: 'Class Removed',
                    message: `The class "${classToDelete.class_name || classToDelete.subject}" has been removed from the system.`,
                    type: 'class_update',
                    sender_id: req.user.id
                }));

                await Notification.bulkCreate(notifications, { transaction });
                console.log(`Sent notifications to ${affectedUsers.length} users`);
            }

        } catch (impactError) {
            console.error('Error calculating deletion impact:', impactError);
            // Continue with deletion even if impact calculation fails
        }

        await transaction.commit();

        await notifySubAdminAction(req, {
            action: 'deleted',
            entityType: 'Class',
            entityName: classToDelete.class_name || classToDelete.subject || class_id,
            details: `Teacher: ${classToDelete.teacher_name || '-'}`,
            teacherIds: classToDelete.teacher_id ? [classToDelete.teacher_id] : [],
            teacherNames: classToDelete.teacher_name ? [classToDelete.teacher_name] : [],
        });

        res.json({ 
            message: 'Class deleted successfully - teachers and students preserved',
            details: deletionDetails
        });
    } catch (error) {
        await transaction.rollback();
        console.error('Error deleting class:', error);
        res.status(500).json({
            message: 'Error deleting class',
            error: error.message
        });
    }
};

// Get ongoing classes
const getOngoingClasses = async (req, res) => {
    try {
        const now = new Date();
        const daysOfWeek = [
            'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
        ];
        const today = daysOfWeek[now.getDay()];
        const currentTime = now.toTimeString().slice(0, 5); // 'HH:MM'

        const classes = await Classes.findAll({
            where: { status: 'active' },
            include: [{
                model: User,
                as: 'teacher',
                attributes: ['name']
            }],
            order: [['created_at', 'DESC']]
        });

        const ongoingClasses = classes.filter(cls => {
            const schedule = cls.schedule && cls.schedule.slots ? cls.schedule.slots : [];
            return schedule.some(slot => {
                if (!slot.day || !slot.startTime || !slot.endTime) return false;
                if (slot.day !== today) return false;
                return slot.startTime <= currentTime && currentTime <= slot.endTime;
            });
        }).map(cls => ({
            ...cls.toJSON(),
            teacher_name: cls.teacher ? cls.teacher.name : 'N/A'
        }));

        res.json(ongoingClasses);
    } catch (error) {
        console.error('Error fetching ongoing classes:', error);
        res.status(500).json({
            message: 'Error fetching ongoing classes',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get ongoing classes for teacher admin (only for assigned teachers)
const getOngoingClassesForTeacherAdmin = async (req, res) => {
    try {
        const teacherAdminId = req.user.id;
        const now = new Date();
        const daysOfWeek = [
            'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
        ];
        const today = daysOfWeek[now.getDay()];
        const currentTime = now.toTimeString().slice(0, 5); // 'HH:MM'

        let assignedTeacherIds = [];
        if (req.user.role === 'teacher') {
            assignedTeacherIds = [req.user.id];
        } else {
            // Get all teachers assigned to this teacher admin
            const { AdminTeacherRelationship } = require('../models');
            const teacherAssignments = await AdminTeacherRelationship.findAll({
                where: {
                    admin_id: teacherAdminId,
                    status: 'active'
                },
                attributes: ['teacher_id']
            });
            assignedTeacherIds = teacherAssignments.map(assignment => assignment.teacher_id);
        }
        
        if (assignedTeacherIds.length === 0) {
            // If no teachers are assigned, return empty array
            return res.json([]);
        }

        const classes = await Classes.findAll({
            where: { 
                status: 'active',
                teacher_id: assignedTeacherIds
            },
            include: [{
                model: User,
                as: 'teacher',
                attributes: ['name', 'email']
            }],
            order: [['created_at', 'DESC']]
        });

        const ongoingClasses = classes.filter(cls => {
            const schedule = cls.schedule && cls.schedule.slots ? cls.schedule.slots : [];
            return schedule.some(slot => {
                if (!slot.day || !slot.startTime || !slot.endTime) return false;
                if (slot.day !== today) return false;
                return slot.startTime <= currentTime && currentTime <= slot.endTime;
            });
        }).map(cls => ({
            ...cls.toJSON(),
            teacher_name: cls.teacher ? cls.teacher.name : 'N/A',
            teacher_email: cls.teacher ? cls.teacher.email : 'N/A'
        }));

        console.log(`Teacher admin ${req.user.name} has ${ongoingClasses.length} ongoing classes from assigned teachers`);

        res.json(ongoingClasses);
    } catch (error) {
        console.error('Error fetching ongoing classes for teacher admin:', error);
        res.status(500).json({
            message: 'Error fetching ongoing classes for teacher admin',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get classes for the logged-in teacher admin or teacher
const getClassesForTeacherAdmin = async (req, res) => {
    try {
        const teacherAdminId = req.user.id;
        let assignedTeacherIds = [];

        if (req.user.role === 'teacher') {
            assignedTeacherIds = [req.user.id];
        } else {
            // Get all teachers assigned to this teacher admin
            const { AdminTeacherRelationship } = require('../models');
            const teacherAssignments = await AdminTeacherRelationship.findAll({
                where: {
                    admin_id: teacherAdminId,
                    status: 'active'
                },
                attributes: ['teacher_id']
            });
            assignedTeacherIds = teacherAssignments.map(assignment => assignment.teacher_id);
        }
        
        if (assignedTeacherIds.length === 0) {
            // If no teachers are assigned, return empty array
            return res.json([]);
        }
        
        // Get classes for assigned teachers only
        const { TeacherDetail } = require('../models');
        const classes = await Classes.findAll({
            where: {
                teacher_id: assignedTeacherIds
            },
            include: [{
                model: User,
                as: 'teacher',
                attributes: ['id', 'name', 'email']
            }],
            order: [['created_at', 'DESC']]
        });

        const teacherDetails = TeacherDetail
            ? await TeacherDetail.findAll({
                where: { user_id: assignedTeacherIds },
                attributes: ['user_id', 'profile_picture'],
                raw: true
            })
            : [];
        const teacherPhotoById = new Map(
            teacherDetails.map((td) => [String(td.user_id), td.profile_picture || null])
        );
        
        const formattedClasses = classes.map(c => {
            const rawPhoto = teacherPhotoById.get(String(c.teacher_id)) || null;
            const cleanPhoto = rawPhoto ? String(rawPhoto).replace(/\\/g, '/').replace(/^\/+/, '') : null;
            return {
                ...c.toJSON(),
                teacher_name: c.teacher ? c.teacher.name : (c.teacher_name || 'N/A'),
                teacher_email: c.teacher ? c.teacher.email : 'N/A',
                teacher_profile_picture: cleanPhoto,
                teacher_admin_name: req.user.role === 'teacher' ? (c.teacher_admin_name || 'N/A') : req.user.name
            };
        });
        
        console.log(`${req.user.role} ${req.user.name} (${teacherAdminId}) can see ${classes.length} classes`);
        
        res.json(formattedClasses);
    } catch (error) {
        console.error('Error fetching teacher admin classes:', error);
        res.status(500).json({ 
            message: 'Error fetching classes for teacher admin',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get classes for the logged-in student
const getClassesForStudent = async (req, res) => {
    try {
        const studentId = req.user.id;
        
        // Get active enrollments for the student using the new enrollment system
        const { StudentEnrollment } = require('../models');
        const enrollments = await StudentEnrollment.findAll({
            where: {
                student_id: studentId,
                enrollment_status: 'active'
            },
            include: [{
                model: Classes,
                as: 'class',
                where: { status: 'active' },
                include: [{
                    model: User,
                    as: 'teacher',
                    attributes: ['name']
                }]
            }],
            order: [['enrollment_date', 'DESC']]
        });

        const formattedClasses = enrollments.map(enrollment => ({
            ...enrollment.class.toJSON(),
            teacher_name: enrollment.class.teacher ? enrollment.class.teacher.name : 'N/A',
            teacher_admin_name: 'N/A', // Since we removed teacher admin assignment
            enrollment_id: enrollment.id,
            enrollment_date: enrollment.enrollment_date,
            enrollment_type: enrollment.enrollment_type
        }));

        res.json(formattedClasses);
    } catch (error) {
        console.error('Error fetching student classes:', error);
        res.status(500).json({ 
            message: 'Error fetching classes for student',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get public classes for landing page (no authentication required)
const getPublicClasses = async (req, res) => {
    try {
        console.log('Fetching public classes for landing page...');

        const classes = await Classes.findAll({
            where: { status: 'active' }, // Only show active classes
            include: [{
                model: User,
                as: 'teacher',
                attributes: ['name']
            }],
            order: [['created_at', 'DESC']],
            limit: 10 // Limit to 10 classes for landing page
        });

        const formattedClasses = classes.map(c => {
            // Format schedule from JSONB
            let formattedSchedule = 'Schedule TBA';
            if (c.schedule && c.schedule.slots && c.schedule.slots.length > 0) {
                const firstSlot = c.schedule.slots[0];
                if (firstSlot.day && firstSlot.startTime) {
                    formattedSchedule = `${firstSlot.day} - ${firstSlot.startTime}`;
                    if (c.schedule.slots.length > 1) {
                        formattedSchedule += ` (+${c.schedule.slots.length - 1} more)`;
                    }
                }
            }

            // Generate description based on actual data
            let description = `Advanced ${c.subject} course`;
            if (c.al_year) {
                description += ` for A/L Year ${c.al_year}`;
            }
            if (c.class_type) {
                description += ` - ${c.class_type} class`;
            }

            // Generate realistic fee based on subject and AL year
            let fee = 'Contact for pricing';
            if (c.subject && c.al_year) {
                // Base pricing logic
                const baseFees = {
                    'Mathematics': 18000,
                    'Physics': 16000,
                    'Chemistry': 17000,
                    'Biology': 15000,
                    'English': 12000,
                    'Sinhala': 10000,
                    'History': 11000,
                    'Geography': 11000,
                    'Economics': 13000,
                    'Business Studies': 13000,
                    'Accounting': 14000,
                    'Art': 12000,
                    'IT': 15000,
                    'Science': 14000
                };
                
                const subjectFee = baseFees[c.subject] || 12000;
                fee = `Rs. ${subjectFee.toLocaleString()}`;
            }

            return {
                id: c.class_id,
                class_id: c.class_id,
                class_name: c.class_name || c.subject,
                name: c.class_name || c.subject,
                subject: c.subject,
                description: description,
                teacher_name: c.teacher ? c.teacher.name : c.teacher_name,
                schedule: formattedSchedule,
                fee: fee,
                price: fee,
                al_year: c.al_year,
                class_type: c.class_type,
                status: c.status,
                teacher_admin_name: c.teacherAdmin ? c.teacherAdmin.name : c.teacher_admin_name
            };
        });

        console.log(`Successfully fetched ${classes.length} public classes`);
        res.json(formattedClasses);
    } catch (error) {
        console.error('Error fetching public classes:', error);
        res.status(500).json({
            message: 'Error fetching classes',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get full LMS overview bundle for a specific class (Teacher's Admin / Super Admin / Sub Admin / Teacher / Enrolled Student)
const getClassLmsOverview = async (req, res) => {
    try {
        const { class_id } = req.params;
        const { hasAccessToClass, getRelatedStudentsForClasses } = require('../utils/teacherAdminScope');
        const { ClassMaterial, ClassLmsSection, OnlineClassSession, Attendance, StudentEnrollment } = require('../models');

        const isStudent = req.user?.role === 'student';
        let classRecord = null;

        if (isStudent) {
            let enrollment = await StudentEnrollment.findOne({
                where: {
                    student_id: String(req.user.id),
                    class_id,
                    enrollment_status: 'active'
                }
            });
            if (!enrollment) {
                const { FinancialTransaction, FreeCard, StudentClassAccess } = require('../models');
                const [hasTx, hasFc, hasGrant] = await Promise.all([
                    FinancialTransaction
                        ? FinancialTransaction.findOne({
                            where: { student_id: String(req.user.id), class_id, status: 'completed' },
                            attributes: ['id'],
                            raw: true,
                        })
                        : null,
                    FreeCard
                        ? FreeCard.findOne({
                            where: { student_id: String(req.user.id), class_id, status: 'active' },
                            attributes: ['id'],
                            raw: true,
                        })
                        : null,
                    StudentClassAccess
                        ? StudentClassAccess.findOne({
                            where: { student_id: String(req.user.id), class_id, access_mode: 'manual_grant' },
                            attributes: ['id'],
                            raw: true,
                        })
                        : null,
                ]);
                if (hasTx || hasFc || hasGrant) {
                    const [created] = await StudentEnrollment.findOrCreate({
                        where: { student_id: String(req.user.id), class_id, enrollment_status: 'active' },
                        defaults: { enrollment_date: new Date(), enrollment_type: 'regular' },
                    });
                    enrollment = created;
                }
            }
            if (enrollment) {
                classRecord = await Classes.findOne({ where: { class_id } });
            }
        } else {
            classRecord = await hasAccessToClass(req.user, class_id);
        }

        if (!classRecord) {
            return res.status(403).json({
                success: false,
                message: 'Class not found or you do not have access to this class LMS'
            });
        }

        // Enforce monthly payment / free card / Teacher's Admin manual access for students
        if (isStudent) {
            const { evaluateStudentClassAccess } = require('../utils/studentClassAccessHelper');
            const accessState = await evaluateStudentClassAccess(req.user.id, classRecord);
            if (!accessState.has_access) {
                let lockedTeacherName = classRecord.teacher_name || 'Instructor';
                if (classRecord.teacher_id) {
                    const t = await User.findByPk(classRecord.teacher_id, { attributes: ['name'] });
                    if (t?.name) lockedTeacherName = t.name;
                }
                return res.status(403).json({
                    success: false,
                    accessLocked: true,
                    access: accessState,
                    class: {
                        class_id: classRecord.class_id,
                        class_name: classRecord.class_name,
                        subject: classRecord.subject,
                        al_year: classRecord.al_year,
                        class_fees: classRecord.class_fees,
                        cover_image: classRecord.cover_image || null,
                        teacher_name: lockedTeacherName,
                    },
                    message:
                        accessState.access_source === 'manual_revoke'
                            ? "Your access to this class is currently locked by your Teacher's Admin. Please contact them for assistance."
                            : `Your payment for ${accessState.target_month_label} has not been recorded yet. Please settle your monthly class fee or ask your Teacher's Admin to grant manual access.`,
                });
            }
        }

        // Load teacher details for class
        let teacherInfo = null;
        if (classRecord.teacher_id) {
            teacherInfo = await User.findByPk(classRecord.teacher_id, {
                attributes: ['id', 'name', 'email', 'phone']
            });
        }

        const classData = {
            ...classRecord.toJSON(),
            teacher_name: teacherInfo?.name || classRecord.teacher_name || 'N/A',
            teacher_email: teacherInfo?.email || null,
            teacher_phone: teacherInfo?.phone || null
        };

        const materialWhere = { class_id, status: 'active' };
        if (isStudent) {
            materialWhere.is_public = true;
        }

        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const [sections, allMaterials, students, recentAttendance, onlineSessions] = await Promise.all([
            ClassLmsSection.findAll({
                where: { class_id },
                order: [
                    ['section_date', 'DESC'],
                    ['sort_order', 'ASC'],
                    ['created_at', 'DESC']
                ]
            }),
            ClassMaterial.findAll({
                where: materialWhere,
                include: [
                    {
                        model: User,
                        as: 'teacherAdmin',
                        attributes: ['id', 'name']
                    }
                ],
                order: [
                    ['material_date', 'DESC'],
                    ['created_at', 'DESC']
                ]
            }),
            isStudent ? Promise.resolve([]) : getRelatedStudentsForClasses([classRecord]),
            isStudent
                ? Promise.resolve([])
                : Attendance.findAll({
                      where: {
                          class_id,
                          attendance_date: { [Op.gte]: thirtyDaysAgo }
                      },
                      attributes: ['id', 'student_id', 'attendance_date', 'status', 'check_in_time', 'notes'],
                      order: [['attendance_date', 'DESC']]
                  }),
            OnlineClassSession
                ? OnlineClassSession.findAll({
                      where: { class_id },
                      order: [['started_at', 'DESC']],
                      limit: 20
                  })
                : Promise.resolve([])
        ]);

        let studentType = null;
        const purchaseByMaterialId = new Map();
        const purchaseBySectionId = new Map();
        if (isStudent) {
            const { StudentDetail, MaterialPurchase } = require('../models');
            const [sd, studentPurchases] = await Promise.all([
                StudentDetail
                    ? StudentDetail.findOne({
                          where: { user_id: String(req.user.id) },
                          attributes: ['student_type'],
                          raw: true,
                      })
                    : null,
                MaterialPurchase
                    ? MaterialPurchase.findAll({
                          where: { student_id: String(req.user.id), class_id },
                          order: [['purchased_at', 'DESC']],
                          raw: true,
                      })
                    : [],
            ]);
            studentType = sd?.student_type === 'online' ? 'online' : 'physical';
            (studentPurchases || []).forEach((p) => {
                if (p.item_scope === 'section' && p.section_id) {
                    const sid = Number(p.section_id);
                    if (!purchaseBySectionId.has(sid)) {
                        purchaseBySectionId.set(sid, p);
                    }
                } else if (p.material_id) {
                    const mid = Number(p.material_id);
                    if (!purchaseByMaterialId.has(mid)) {
                        purchaseByMaterialId.set(mid, p);
                    }
                }
            });
        }

        const { resolveMaterialAccessMode, pickEffectivePurchase } = require('./materialController');
        const sectionById = new Map();
        const enrichedSections = sections.map((sec) => {
            const plain = typeof sec.toJSON === 'function' ? sec.toJSON() : sec;
            sectionById.set(Number(plain.id), plain);
            const secPrice = parseFloat(plain.price) || 0;
            if (!isStudent) {
                return {
                    ...plain,
                    price: secPrice,
                    online_access_mode: plain.online_access_mode || 'class_default',
                    physical_access_mode: plain.physical_access_mode || 'class_default',
                };
            }
            const secPurchase = purchaseBySectionId.get(Number(plain.id)) || null;
            const secApproval = secPurchase ? String(secPurchase.approval_status || 'pending').toLowerCase() : null;
            const secApproved = secApproval === 'approved';
            const secPending = secApproval === 'pending';
            const secRejected = secApproval === 'rejected';
            const secEffectiveAccess = resolveMaterialAccessMode({
                material: null,
                section: plain,
                classRecord,
                purchase: secPurchase,
                studentType,
            });
            return {
                ...plain,
                price: secPrice,
                online_access_mode: plain.online_access_mode || 'class_default',
                physical_access_mode: plain.physical_access_mode || 'class_default',
                effective_access_mode: secEffectiveAccess,
                student_type: studentType,
                is_purchased: secApproved,
                is_pending_approval: secPending,
                is_rejected: secRejected,
                purchase_approval_status: secApproval,
                purchase: secPurchase,
                can_buy: !secApproved && !secPending,
            };
        });

        const enrichedMaterials = allMaterials
            .filter(m => m.material_type !== 'mcq_paper')
            .map((m) => {
                const plain = typeof m.toJSON === 'function' ? m.toJSON() : m;
                if (!isStudent) {
                    return {
                        ...plain,
                        price: parseFloat(plain.price) || 0,
                        online_access_mode: plain.online_access_mode || 'class_default',
                        physical_access_mode: plain.physical_access_mode || 'class_default',
                    };
                }
                const parentSection = plain.section_id ? (sectionById.get(Number(plain.section_id)) || null) : null;
                const isVideo = plain.material_type === 'video';
                const isSectionVideo = isVideo && Boolean(plain.section_id);
                const directPurchase = purchaseByMaterialId.get(Number(plain.id)) || null;
                const sectionPurchase = plain.section_id ? (purchaseBySectionId.get(Number(plain.section_id)) || null) : null;
                // Videos inside a section require Full Section package purchase;
                // non-video materials can be bought individually OR unlocked via Full Section purchase.
                const purchase = isSectionVideo
                    ? sectionPurchase
                    : pickEffectivePurchase(directPurchase, sectionPurchase);
                const approvalStatus = purchase ? String(purchase.approval_status || 'pending').toLowerCase() : null;
                const isApproved = approvalStatus === 'approved';
                const isPendingApproval = approvalStatus === 'pending';
                const isRejected = approvalStatus === 'rejected';
                const effectiveAccessMode = resolveMaterialAccessMode({
                    material: plain,
                    section: parentSection,
                    classRecord,
                    purchase,
                    studentType,
                });
                return {
                    ...plain,
                    price: parseFloat(plain.price) || 0,
                    online_access_mode: plain.online_access_mode || 'class_default',
                    physical_access_mode: plain.physical_access_mode || 'class_default',
                    class_online_material_access: classRecord.online_material_access || 'download',
                    class_physical_material_access: classRecord.physical_material_access || 'view',
                    effective_access_mode: effectiveAccessMode,
                    student_type: studentType,
                    requires_full_section: isSectionVideo,
                    is_purchased: isApproved,
                    unlocked_via_section: Boolean(isApproved && purchase?.item_scope === 'section'),
                    is_pending_approval: isPendingApproval,
                    is_rejected: isRejected,
                    purchase_approval_status: approvalStatus,
                    purchase,
                    can_buy: !isApproved && !isPendingApproval,
                    can_view: isApproved && effectiveAccessMode !== 'none',
                    can_download: !isVideo && isApproved && effectiveAccessMode === 'download',
                    is_access_disabled: effectiveAccessMode === 'none',
                };
            });

        const materials = enrichedMaterials;
        const questionPapers = allMaterials.filter(m => m.material_type === 'mcq_paper');
        const activeSession = onlineSessions.find(s => s.status === 'live') || null;
        const recentSessions = onlineSessions;

        const totalAttendance = recentAttendance.length;
        const presentOrLate = recentAttendance.filter(a => ['present', 'late'].includes(String(a.status).toLowerCase())).length;
        const attendanceRate = totalAttendance > 0 ? Math.round((presentOrLate / totalAttendance) * 100) : 0;

        res.json({
            success: true,
            student_type: studentType,
            can_join_live_class: !isStudent || studentType === 'online' || Boolean(classRecord.allow_physical_live_classes),
            class: classData,
            sections: enrichedSections,
            students,
            materials,
            questionPapers,
            activeSession,
            recentSessions,
            stats: {
                totalStudents: students.length,
                totalSections: sections.length,
                totalMaterials: materials.length,
                totalQuestionPapers: questionPapers.length,
                attendanceRate,
                totalAttendanceRecords: totalAttendance
            }
        });
    } catch (error) {
        console.error('Error fetching class LMS overview:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching class LMS data',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Create an LMS section (Topic + Date) for a class
const createLmsSection = async (req, res) => {
    try {
        const { class_id } = req.params;
        const { topic, section_date, description, sort_order, price, online_access_mode, physical_access_mode } = req.body;
        const { hasAccessToClass } = require('../utils/teacherAdminScope');
        const { ClassLmsSection } = require('../models');
        const { normalizeMaterialAccessOverride } = require('./materialController');

        const classRecord = await hasAccessToClass(req.user, class_id);
        if (!classRecord) {
            return res.status(403).json({ success: false, message: 'You do not have access to manage this class' });
        }

        if (!topic || !String(topic).trim()) {
            return res.status(400).json({ success: false, message: 'Section topic is required' });
        }

        const parsedPrice = price !== undefined && price !== '' && !Number.isNaN(Number(price))
            ? Math.max(0, Number(price))
            : 0;

        const section = await ClassLmsSection.create({
            class_id,
            topic: String(topic).trim(),
            section_date: section_date ? String(section_date).trim() : null,
            description: description ? String(description).trim() : null,
            sort_order: Number(sort_order) || 0,
            price: parsedPrice,
            online_access_mode: normalizeMaterialAccessOverride(online_access_mode),
            physical_access_mode: normalizeMaterialAccessOverride(physical_access_mode),
            created_by: req.user.id
        });

        res.status(201).json({ success: true, message: 'Section created successfully', section });
    } catch (error) {
        console.error('Error creating LMS section:', error);
        res.status(500).json({ success: false, message: 'Error creating section' });
    }
};

// Update an LMS section (and sync topic/date onto materials linked to it)
const updateLmsSection = async (req, res) => {
    try {
        const { class_id, section_id } = req.params;
        const { topic, section_date, description, sort_order, price, online_access_mode, physical_access_mode } = req.body;
        const { hasAccessToClass } = require('../utils/teacherAdminScope');
        const { ClassLmsSection, ClassMaterial } = require('../models');
        const { normalizeMaterialAccessOverride } = require('./materialController');

        const classRecord = await hasAccessToClass(req.user, class_id);
        if (!classRecord) {
            return res.status(403).json({ success: false, message: 'You do not have access to manage this class' });
        }

        const section = await ClassLmsSection.findOne({ where: { id: section_id, class_id } });
        if (!section) {
            return res.status(404).json({ success: false, message: 'Section not found' });
        }

        const updates = {};
        if (topic !== undefined && String(topic).trim()) updates.topic = String(topic).trim();
        if (section_date !== undefined) updates.section_date = section_date ? String(section_date).trim() : null;
        if (description !== undefined) updates.description = description ? String(description).trim() : null;
        if (sort_order !== undefined) updates.sort_order = Number(sort_order) || 0;
        if (price !== undefined && price !== '' && !Number.isNaN(Number(price))) {
            updates.price = Math.max(0, Number(price));
        }
        if (online_access_mode !== undefined) {
            updates.online_access_mode = normalizeMaterialAccessOverride(online_access_mode);
        }
        if (physical_access_mode !== undefined) {
            updates.physical_access_mode = normalizeMaterialAccessOverride(physical_access_mode);
        }

        await section.update(updates);

        // Keep materials in this section synced with the updated section topic & date
        const matSync = {};
        if (updates.topic !== undefined) matSync.topic = updates.topic;
        if (updates.section_date !== undefined) matSync.material_date = updates.section_date;
        if (Object.keys(matSync).length > 0) {
            await ClassMaterial.update(matSync, { where: { section_id: section.id, class_id } });
        }

        res.json({ success: true, message: 'Section updated successfully', section });
    } catch (error) {
        console.error('Error updating LMS section:', error);
        res.status(500).json({ success: false, message: 'Error updating section' });
    }
};

// Delete an LMS section (detaches materials safely without deleting files)
const deleteLmsSection = async (req, res) => {
    try {
        const { class_id, section_id } = req.params;
        const { hasAccessToClass } = require('../utils/teacherAdminScope');
        const { ClassLmsSection, ClassMaterial } = require('../models');

        const classRecord = await hasAccessToClass(req.user, class_id);
        if (!classRecord) {
            return res.status(403).json({ success: false, message: 'You do not have access to manage this class' });
        }

        const section = await ClassLmsSection.findOne({ where: { id: section_id, class_id } });
        if (!section) {
            return res.status(404).json({ success: false, message: 'Section not found' });
        }

        await ClassMaterial.update({ section_id: null }, { where: { section_id: section.id, class_id } });
        await section.destroy();

        res.json({ success: true, message: 'Section deleted successfully' });
    } catch (error) {
        console.error('Error deleting LMS section:', error);
        res.status(500).json({ success: false, message: 'Error deleting section' });
    }
};

// Start a live online class session (Built-in Live Stream is the default; third-party links are secondary)
const startOnlineSession = async (req, res) => {
    try {
        const { class_id } = req.params;
        const {
            title,
            provider = 'builtin',
            meeting_url,
            meeting_code,
            passcode,
            notes,
            notify_students = true
        } = req.body;

        const { hasAccessToClass, getRelatedStudentsForClasses } = require('../utils/teacherAdminScope');
        const { OnlineClassSession, Notification } = require('../models');
        const { notifySessionEnded, notifySessionStarted } = require('../services/liveStreamSignaling');

        const classRecord = await hasAccessToClass(req.user, class_id);
        if (!classRecord) {
            return res.status(403).json({ success: false, message: 'You do not have access to manage this class' });
        }

        const safeProvider = ['builtin', 'jitsi', 'zoom', 'google_meet', 'custom'].includes(provider)
            ? provider
            : 'builtin';
        let finalUrl = meeting_url ? String(meeting_url).trim() : '';

        if (safeProvider === 'builtin') {
            finalUrl = `/live-session/${class_id}`;
        } else if (!finalUrl) {
            if (safeProvider === 'jitsi') {
                const slug = String(class_id).replace(/[^a-zA-Z0-9]/g, '');
                const suffix = Date.now().toString(36).slice(-5).toUpperCase();
                finalUrl = `https://meet.jit.si/SmartTuition-${slug}-${suffix}`;
            } else {
                return res.status(400).json({
                    success: false,
                    message: 'Please enter the meeting link for the selected third-party platform'
                });
            }
        } else if (!/^https?:\/\//i.test(finalUrl)) {
            finalUrl = `https://${finalUrl}`;
        }

        const io = req.app?.get?.('io') || global.io;

        // End any previously live sessions for this class and notify their live rooms
        const previousLive = await OnlineClassSession.findAll({
            where: { class_id, status: 'live' }
        });
        if (previousLive.length > 0) {
            await OnlineClassSession.update(
                { status: 'ended', ended_at: new Date(), ended_by: req.user.id },
                { where: { class_id, status: 'live' } }
            );
            previousLive.forEach((prev) => notifySessionEnded(io, prev.id, class_id));
        }

        const sessionTitle =
            (title && String(title).trim()) ||
            `${classRecord.class_name || classRecord.subject} — Live Online Session`;

        const session = await OnlineClassSession.create({
            class_id,
            title: sessionTitle,
            provider: safeProvider,
            meeting_url: finalUrl,
            meeting_code: meeting_code ? String(meeting_code).trim() : null,
            passcode: passcode ? String(passcode).trim() : null,
            notes: notes ? String(notes).trim() : null,
            status: 'live',
            started_by: req.user.id,
            started_by_name: req.user.name || 'Instructor',
            started_at: new Date()
        });

        // Broadcast to any students/admins currently on this class LMS page
        notifySessionStarted(io, class_id, session);

        // Notify enrolled students in-app & via Socket.IO
        let notifiedCount = 0;
        if (notify_students !== false && notify_students !== 'false') {
            try {
                const enrolledStudents = await getRelatedStudentsForClasses([classRecord]);
                const uniqueStudentIds = [...new Set(enrolledStudents.map(s => s.id).filter(Boolean))];

                for (const studentId of uniqueStudentIds) {
                    const notif = await Notification.create({
                        user_id: studentId,
                        title: `🔴 Live Class Started: ${classRecord.class_name || classRecord.subject}`,
                        message: `${sessionTitle} is now live! Open your Class LMS to watch and join immediately.${passcode ? ` Passcode: ${passcode}` : ''}`,
                        type: 'info',
                        read_status: false,
                        sender_id: req.user.id,
                        sender_email: req.user.email || null
                    });
                    notifiedCount += 1;
                    if (io) {
                        io.emit('newNotification', { userId: studentId, notification: notif });
                    }
                }
            } catch (notifyErr) {
                console.warn('Non-blocking error notifying students of live session:', notifyErr.message);
            }
        }

        res.status(201).json({
            success: true,
            message: 'Online class session started',
            session,
            notifiedStudents: notifiedCount
        });
    } catch (error) {
        console.error('Error starting online class session:', error);
        res.status(500).json({ success: false, message: 'Error starting online class session' });
    }
};

// End an active online class session
const endOnlineSession = async (req, res) => {
    try {
        const { class_id, session_id } = req.params;
        const { hasAccessToClass } = require('../utils/teacherAdminScope');
        const { OnlineClassSession } = require('../models');
        const { notifySessionEnded } = require('../services/liveStreamSignaling');

        const classRecord = await hasAccessToClass(req.user, class_id);
        if (!classRecord) {
            return res.status(403).json({ success: false, message: 'You do not have access to manage this class' });
        }

        const session = await OnlineClassSession.findOne({ where: { id: session_id, class_id } });
        if (!session) {
            return res.status(404).json({ success: false, message: 'Online session not found' });
        }

        await session.update({
            status: 'ended',
            ended_at: new Date(),
            ended_by: req.user.id
        });

        const io = req.app?.get?.('io') || global.io;
        notifySessionEnded(io, session.id, class_id);

        res.json({ success: true, message: 'Online class session ended', session });
    } catch (error) {
        console.error('Error ending online class session:', error);
        res.status(500).json({ success: false, message: 'Error ending online class session' });
    }
};

// Student joins a live online session (auto-marks today's attendance as present if not already marked)
const joinOnlineSession = async (req, res) => {
    try {
        const { class_id, session_id } = req.params;
        const { OnlineClassSession, StudentEnrollment, Attendance } = require('../models');
        const { hasAccessToClass } = require('../utils/teacherAdminScope');

        const session = await OnlineClassSession.findOne({ where: { id: session_id, class_id } });
        if (!session) {
            return res.status(404).json({ success: false, message: 'Online session not found' });
        }
        if (session.status !== 'live') {
            return res.status(400).json({ success: false, message: 'This online class session has already ended' });
        }

        const isStudent = req.user?.role === 'student';
        let attendanceMarked = false;

        if (isStudent) {
            const enrollment = await StudentEnrollment.findOne({
                where: {
                    student_id: String(req.user.id),
                    class_id,
                    enrollment_status: 'active'
                }
            });
            if (!enrollment) {
                return res.status(403).json({ success: false, message: 'You are not enrolled in this class' });
            }

            const classForAccess = await Classes.findOne({ where: { class_id } });
            if (classForAccess) {
                // Physical students cannot join online live classes unless explicitly enabled by Super Admin, Sub Admin, Teacher's Admin, or Teacher
                const { StudentDetail } = require('../models');
                const sd = StudentDetail
                    ? await StudentDetail.findOne({
                          where: { user_id: String(req.user.id) },
                          attributes: ['student_type'],
                          raw: true,
                      })
                    : null;
                const studentType = sd?.student_type === 'online' ? 'online' : 'physical';

                if (studentType !== 'online' && !classForAccess.allow_physical_live_classes) {
                    return res.status(403).json({
                        success: false,
                        physicalLiveRestricted: true,
                        student_type: 'physical',
                        message:
                            'Online live classes are disabled for physical students in this class. Please ask your Teacher, Teacher\'s Admin, Sub Admin, or Super Admin to enable access.',
                    });
                }

                const { evaluateStudentClassAccess } = require('../utils/studentClassAccessHelper');
                const accessState = await evaluateStudentClassAccess(req.user.id, classForAccess);
                if (!accessState.has_access) {
                    return res.status(403).json({
                        success: false,
                        accessLocked: true,
                        access: accessState,
                        message:
                            accessState.access_source === 'manual_revoke'
                                ? "Your access to this class is currently locked by your Teacher's Admin."
                                : `Payment for ${accessState.target_month_label} is required to join this live session (or ask your Teacher's Admin for manual access).`,
                    });
                }
            }

            // Auto-mark attendance for today if not already marked
            try {
                const today = new Date().toISOString().split('T')[0];
                const existing = await Attendance.findOne({
                    where: { class_id, student_id: String(req.user.id), attendance_date: today }
                });
                if (!existing) {
                    await Attendance.create({
                        class_id,
                        student_id: String(req.user.id),
                        teacher_admin_id: session.started_by || String(req.user.id),
                        attendance_date: today,
                        status: 'present',
                        check_in_time: new Date(),
                        notes: `Joined live online session: ${session.title}`
                    });
                    attendanceMarked = true;
                }
            } catch (attErr) {
                console.warn('Non-blocking error auto-marking online attendance:', attErr.message);
            }
        } else {
            const allowed = await hasAccessToClass(req.user, class_id);
            if (!allowed) {
                return res.status(403).json({ success: false, message: 'You do not have access to this class' });
            }
        }

        res.json({
            success: true,
            provider: session.provider,
            session,
            meeting_url: session.meeting_url,
            passcode: session.passcode,
            attendanceMarked
        });
    } catch (error) {
        console.error('Error joining online class session:', error);
        res.status(500).json({ success: false, message: 'Error joining online class session' });
    }
};

// Upload a live class chat attachment (document, image, or video)
const uploadLiveChatAttachment = async (req, res) => {
    try {
        const { class_id, session_id } = req.params;
        const { OnlineClassSession, StudentEnrollment } = require('../models');
        const { hasAccessToClass } = require('../utils/teacherAdminScope');
        const { canUploadAttachmentInSession } = require('../services/liveStreamSignaling');

        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No file selected to upload' });
        }

        const session = await OnlineClassSession.findOne({ where: { id: session_id, class_id } });
        if (!session || session.status !== 'live') {
            return res.status(404).json({ success: false, message: 'Active live session not found' });
        }

        const isStudent = req.user?.role === 'student';
        if (isStudent) {
            const enrollment = await StudentEnrollment.findOne({
                where: {
                    student_id: String(req.user.id),
                    class_id,
                    enrollment_status: 'active'
                }
            });
            if (!enrollment) {
                return res.status(403).json({ success: false, message: 'You are not enrolled in this class' });
            }

            const classForAccess = await Classes.findOne({ where: { class_id } });
            if (classForAccess) {
                // Physical students cannot join online live classes unless explicitly enabled by Super Admin, Sub Admin, Teacher's Admin, or Teacher
                const { StudentDetail } = require('../models');
                const sd = StudentDetail
                    ? await StudentDetail.findOne({
                          where: { user_id: String(req.user.id) },
                          attributes: ['student_type'],
                          raw: true,
                      })
                    : null;
                const studentType = sd?.student_type === 'online' ? 'online' : 'physical';

                if (studentType !== 'online' && !classForAccess.allow_physical_live_classes) {
                    return res.status(403).json({
                        success: false,
                        physicalLiveRestricted: true,
                        student_type: 'physical',
                        message:
                            'Online live classes are disabled for physical students in this class. Please ask your Teacher, Teacher\'s Admin, Sub Admin, or Super Admin to enable access.',
                    });
                }

                const { evaluateStudentClassAccess } = require('../utils/studentClassAccessHelper');
                const accessState = await evaluateStudentClassAccess(req.user.id, classForAccess);
                if (!accessState.has_access) {
                    return res.status(403).json({
                        success: false,
                        accessLocked: true,
                        access: accessState,
                        message:
                            accessState.access_source === 'manual_revoke'
                                ? "Your access to this class is currently locked by your Teacher's Admin."
                                : `Payment for ${accessState.target_month_label} is required to join this live session (or ask your Teacher's Admin for manual access).`,
                    });
                }
            }
        } else {
            const allowed = await hasAccessToClass(req.user, class_id);
            if (!allowed) {
                return res.status(403).json({ success: false, message: 'You do not have access to this class' });
            }
        }

        const permCheck = canUploadAttachmentInSession(session.id, req.user?.role);
        if (!permCheck.allowed) {
            return res.status(403).json({ success: false, message: permCheck.reason || 'Uploading attachments is currently disabled' });
        }

        const mime = String(req.file.mimetype || '');
        const kind = mime.startsWith('image/')
            ? 'image'
            : mime.startsWith('video/')
                ? 'video'
                : 'document';

        const relativeUrl = `/uploads/live-chat/${req.file.filename}`;
        return res.status(201).json({
            success: true,
            attachment: {
                url: relativeUrl,
                name: req.file.originalname,
                mimeType: mime || 'application/octet-stream',
                size: req.file.size || 0,
                kind
            }
        });
    } catch (error) {
        console.error('Error uploading live chat attachment:', error);
        res.status(500).json({ success: false, message: 'Error uploading chat attachment' });
    }
};

// Delete a single online class session history record
const deleteOnlineSession = async (req, res) => {
    try {
        const { class_id, session_id } = req.params;
        const { hasAccessToClass } = require('../utils/teacherAdminScope');
        const { OnlineClassSession } = require('../models');
        const { notifySessionEnded } = require('../services/liveStreamSignaling');

        const classRecord = await hasAccessToClass(req.user, class_id);
        if (!classRecord) {
            return res.status(403).json({ success: false, message: 'You do not have access to manage this class' });
        }

        const session = await OnlineClassSession.findOne({ where: { id: session_id, class_id } });
        if (!session) {
            return res.status(404).json({ success: false, message: 'Online session not found' });
        }

        if (session.status === 'live') {
            const io = req.app?.get?.('io') || global.io;
            notifySessionEnded(io, session.id, class_id);
        }

        await session.destroy();
        return res.json({ success: true, message: 'Online class session deleted' });
    } catch (error) {
        console.error('Error deleting online class session:', error);
        return res.status(500).json({ success: false, message: 'Error deleting online class session' });
    }
};

// Clear all ended online class session history records for a class
const clearEndedOnlineSessions = async (req, res) => {
    try {
        const { class_id } = req.params;
        const { hasAccessToClass } = require('../utils/teacherAdminScope');
        const { OnlineClassSession } = require('../models');

        const classRecord = await hasAccessToClass(req.user, class_id);
        if (!classRecord) {
            return res.status(403).json({ success: false, message: 'You do not have access to manage this class' });
        }

        const deletedCount = await OnlineClassSession.destroy({
            where: { class_id, status: 'ended' }
        });

        return res.json({
            success: true,
            message: `Cleared ${deletedCount} ended session record(s)`,
            deletedCount
        });
    } catch (error) {
        console.error('Error clearing ended online sessions:', error);
        return res.status(500).json({ success: false, message: 'Error clearing session history' });
    }
};

// Upload a built-in live class recording and publish it directly into the chosen Class LMS section & save path
const uploadSessionRecording = async (req, res) => {
    try {
        const path = require('path');
        const fs = require('fs');
        const { class_id, session_id } = req.params;
        const {
            title,
            part_label,
            save_path,
            section_mode = 'existing',
            section_id,
            new_section_topic,
            new_section_date,
            new_section_description,
            publish_to_lms = 'true',
            is_public = 'true'
        } = req.body || {};
        const { hasAccessToClass } = require('../utils/teacherAdminScope');
        const { OnlineClassSession, ClassMaterial, ClassLmsSection } = require('../models');

        const classRecord = await hasAccessToClass(req.user, class_id);
        if (!classRecord) {
            return res.status(403).json({ success: false, message: 'You do not have access to manage this class' });
        }

        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No recording video file provided' });
        }

        const session = await OnlineClassSession.findOne({ where: { id: session_id, class_id } });
        if (!session) {
            return res.status(404).json({ success: false, message: 'Online class session not found' });
        }

        // Only built-in live streams support native in-app recording
        if (session.provider !== 'builtin') {
            return res.status(400).json({
                success: false,
                message: 'Built-in recording is only supported for native in-app live streams.'
            });
        }

        // Sanitize custom server save_path (prevent path traversal) and relocate recording cleanly
        const recordingsRoot = path.join(__dirname, '../../uploads/recordings');
        const rawSegments = String(save_path || '')
            .replace(/\\/g, '/')
            .split('/')
            .map((seg) => seg.trim().replace(/[^a-zA-Z0-9._ -]/g, '').replace(/^\.+$/, ''))
            .filter(Boolean)
            .slice(0, 5);

        let finalDiskPath = req.file.path;
        let recordingUrl = `/uploads/recordings/${req.file.filename}`;

        if (rawSegments.length > 0) {
            const targetDir = path.join(recordingsRoot, ...rawSegments);
            if (!fs.existsSync(targetDir)) {
                fs.mkdirSync(targetDir, { recursive: true });
            }
            const movedPath = path.join(targetDir, req.file.filename);
            try {
                fs.renameSync(req.file.path, movedPath);
                finalDiskPath = movedPath;
                recordingUrl = `/uploads/recordings/${rawSegments.map(encodeURIComponent).join('/')}/${req.file.filename}`;
            } catch (moveErr) {
                console.warn('Could not move recording to custom subfolder, using root recordings dir:', moveErr.message);
            }
        }

        let createdMaterial = null;
        let targetSection = null;

        if (String(publish_to_lms) !== 'false') {
            const today = new Date().toISOString().split('T')[0];

            // 1) Resolve or create target LMS Material Section
            if (section_mode === 'new' && new_section_topic && String(new_section_topic).trim()) {
                targetSection = await ClassLmsSection.create({
                    class_id,
                    topic: String(new_section_topic).trim(),
                    section_date: new_section_date ? String(new_section_date).trim() : today,
                    description: new_section_description ? String(new_section_description).trim() : null,
                    sort_order: 0,
                    created_by: req.user.id
                });
            } else if (section_mode === 'existing' && section_id) {
                targetSection = await ClassLmsSection.findOne({
                    where: { id: Number(section_id), class_id }
                });
            }

            const cleanPart = part_label ? String(part_label).trim() : '';
            const defaultTitle = cleanPart
                ? `${session.title} — ${cleanPart}`
                : `${session.title} (Recording)`;
            const finalTitle = (title && String(title).trim()) || defaultTitle;

            createdMaterial = await ClassMaterial.create({
                class_id,
                teacher_admin_id: req.user.id,
                section_id: targetSection ? targetSection.id : null,
                title: finalTitle,
                description: `${cleanPart ? `[${cleanPart}] ` : ''}Recorded built-in live class session hosted by ${session.started_by_name || req.user.name || 'Instructor'}. Protected playback inside LMS.`,
                material_type: 'video',
                topic: targetSection ? targetSection.topic : 'Recorded Live Classes',
                material_date: targetSection?.section_date || today,
                file_path: recordingUrl,
                file_name: req.file.originalname || req.file.filename,
                file_size: req.file.size || 0,
                file_type: req.file.mimetype || 'video/webm',
                is_public: String(is_public) !== 'false',
                status: 'active'
            });
        }

        await session.update({
            recording_url: recordingUrl,
            recording_material_id: createdMaterial ? createdMaterial.id : session.recording_material_id
        });

        return res.status(201).json({
            success: true,
            message: createdMaterial
                ? `Recording saved to "${targetSection ? targetSection.topic : 'Recorded Live Classes'}" (${rawSegments.length > 0 ? rawSegments.join('/') : 'recordings'})!`
                : 'Live class recording saved!',
            recording_url: recordingUrl,
            saved_path: finalDiskPath,
            session,
            material: createdMaterial,
            section: targetSection
        });
    } catch (error) {
        console.error('Error uploading live session recording:', error);
        return res.status(500).json({ success: false, message: 'Error saving live class recording' });
    }
};

// Sanitize a relative subfolder path inside uploads/recordings (prevents path traversal)
const sanitizeRecordingSubPath = (rawPath) =>
    String(rawPath || '')
        .replace(/\\/g, '/')
        .split('/')
        .map((seg) => seg.trim().replace(/[^a-zA-Z0-9._ -]/g, '').replace(/^\.+$/, ''))
        .filter(Boolean)
        .slice(0, 6);

// Browse folders inside uploads/recordings so instructors can pick or create a save path in any browser
const listRecordingFolders = async (req, res) => {
    try {
        const path = require('path');
        const fs = require('fs');
        const recordingsRoot = path.join(__dirname, '../../uploads/recordings');
        if (!fs.existsSync(recordingsRoot)) {
            fs.mkdirSync(recordingsRoot, { recursive: true });
        }

        const segments = sanitizeRecordingSubPath(req.query.path);
        const currentDir = path.join(recordingsRoot, ...segments);
        if (!fs.existsSync(currentDir)) {
            fs.mkdirSync(currentDir, { recursive: true });
        }

        const entries = fs.readdirSync(currentDir, { withFileTypes: true });
        const folders = entries
            .filter((e) => e.isDirectory())
            .map((e) => ({
                name: e.name,
                path: [...segments, e.name].join('/'),
            }))
            .sort((a, b) => a.name.localeCompare(b.name));

        const filesCount = entries.filter((e) => e.isFile()).length;

        return res.json({
            success: true,
            currentPath: segments.join('/'),
            segments,
            folders,
            filesCount,
        });
    } catch (error) {
        console.error('Error listing recording folders:', error);
        return res.status(500).json({ success: false, message: 'Could not list recording folders' });
    }
};

// Create a new subfolder inside uploads/recordings
const createRecordingFolder = async (req, res) => {
    try {
        const path = require('path');
        const fs = require('fs');
        const { parentPath = '', folderName = '' } = req.body || {};

        const cleanName = String(folderName)
            .trim()
            .replace(/[^a-zA-Z0-9._ -]/g, '')
            .replace(/^\.+$/, '');
        if (!cleanName) {
            return res.status(400).json({ success: false, message: 'Please enter a valid folder name' });
        }

        const recordingsRoot = path.join(__dirname, '../../uploads/recordings');
        const parentSegments = sanitizeRecordingSubPath(parentPath);
        const targetSegments = [...parentSegments, cleanName].slice(0, 6);
        const targetDir = path.join(recordingsRoot, ...targetSegments);

        if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
        }

        return res.status(201).json({
            success: true,
            message: `Folder "${cleanName}" created`,
            folder: {
                name: cleanName,
                path: targetSegments.join('/'),
            },
        });
    } catch (error) {
        console.error('Error creating recording folder:', error);
        return res.status(500).json({ success: false, message: 'Could not create folder' });
    }
};

// Update per-class student screenshot & screen recording permissions (Teacher, Teacher's Admin, Sub Admin, Super Admin)
const updateClassProtectionSettings = async (req, res) => {
    try {
        const { class_id } = req.params;
        const { hasAccessToClass } = require('../utils/teacherAdminScope');

        const classRecord = await hasAccessToClass(req.user, class_id);
        if (!classRecord) {
            return res.status(403).json({
                success: false,
                message: 'Class not found or you do not have permission to update this class'
            });
        }

        const updates = {};
        if (req.body.allow_student_screenshots !== undefined) {
            updates.allow_student_screenshots = Boolean(req.body.allow_student_screenshots);
        }
        if (req.body.allow_student_recording !== undefined) {
            updates.allow_student_recording = Boolean(req.body.allow_student_recording);
        }
        if (req.body.allow_physical_live_classes !== undefined) {
            updates.allow_physical_live_classes = Boolean(req.body.allow_physical_live_classes);
        }
        if (req.body.online_material_access !== undefined) {
            const v = String(req.body.online_material_access).trim().toLowerCase();
            if (v === 'none' || v === 'view' || v === 'download') updates.online_material_access = v;
        }
        if (req.body.physical_material_access !== undefined) {
            const v = String(req.body.physical_material_access).trim().toLowerCase();
            if (v === 'none' || v === 'view' || v === 'download') updates.physical_material_access = v;
        }

        await classRecord.update(updates);

        const payload = {
            classId: class_id,
            allow_student_screenshots: Boolean(classRecord.allow_student_screenshots),
            allow_student_recording: Boolean(classRecord.allow_student_recording),
            allow_physical_live_classes: Boolean(classRecord.allow_physical_live_classes),
            online_material_access: classRecord.online_material_access || 'download',
            physical_material_access: classRecord.physical_material_access || 'view',
            updated_by: req.user?.name || req.user?.role || 'Instructor',
        };

        // Broadcast real-time update to any student currently inside this Class LMS
        try {
            const io = req.app?.get?.('io') || global.io;
            if (io) {
                io.to(`class:${class_id}`).emit('class:protection-updated', payload);
                io.emit('class:protection-updated', payload);
            }
        } catch (socketErr) {
            console.warn('Non-blocking socket broadcast error (class protection):', socketErr.message);
        }

        return res.json({
            success: true,
            message: 'Class permissions updated successfully',
            class: {
                class_id: classRecord.class_id,
                allow_student_screenshots: Boolean(classRecord.allow_student_screenshots),
                allow_student_recording: Boolean(classRecord.allow_student_recording),
                allow_physical_live_classes: Boolean(classRecord.allow_physical_live_classes),
                online_material_access: classRecord.online_material_access || 'download',
                physical_material_access: classRecord.physical_material_access || 'view',
            },
        });
    } catch (error) {
        console.error('Error updating class protection settings:', error);
        return res.status(500).json({
            success: false,
            message: 'Error updating class protection settings',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

module.exports = {
    createClass,
    getClasses,
    updateClass,
    deleteClass,
    getOngoingClasses,
    getOngoingClassesForTeacherAdmin,
    getClassesForTeacherAdmin,
    getClassesForStudent,
    getPublicClasses,
    getClassLmsOverview,
    updateClassProtectionSettings,
    createLmsSection,
    updateLmsSection,
    deleteLmsSection,
    startOnlineSession,
    endOnlineSession,
    joinOnlineSession,
    uploadLiveChatAttachment,
    deleteOnlineSession,
    clearEndedOnlineSessions,
    uploadSessionRecording,
    listRecordingFolders,
    createRecordingFolder
}; 