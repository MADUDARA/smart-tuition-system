const { StudentEnrollment, User, Classes, StudentDetail } = require('../models');
const { Op } = require('sequelize');
const sequelize = require('../config/database');
const TeacherAdminNotificationService = require('../services/teacherAdminNotificationService');

const { notifySubAdminAction } = require('../services/subAdminAuditNotificationService');

// Enroll a student in a class
const enrollStudent = async (req, res) => {
    const transaction = await sequelize.transaction();
    
    try {
        const { student_id, class_id, enrollment_type = 'regular', start_date, end_date, notes } = req.body;

        // Validate required fields
        if (!student_id || !class_id) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'Student ID and Class ID are required'
            });
        }

        // Check if student exists
        const student = await User.findOne({
            where: { 
                id: student_id,
                role: 'student'
            },
            transaction
        });

        if (!student) {
            await transaction.rollback();
            return res.status(404).json({
                success: false,
                message: 'Student not found'
            });
        }

        if (student.status === 'blocked' || student.status === 'inactive') {
            await transaction.rollback();
            return res.status(403).json({
                success: false,
                blocked: true,
                message: `Cannot enroll ${student.name} into any class because this student is blocked from the system. Unblock the student first.`
            });
        }

        // Check if class exists
        const classRecord = await Classes.findOne({
            where: { 
                class_id: class_id,
                status: 'active'
            },
            transaction
        });

        if (!classRecord) {
            await transaction.rollback();
            return res.status(404).json({
                success: false,
                message: 'Class not found or inactive'
            });
        }

        // Check if student is already enrolled in this class with active status
        const existingEnrollment = await StudentEnrollment.findOne({
            where: {
                student_id,
                class_id,
                enrollment_status: 'active'
            },
            transaction
        });

        if (existingEnrollment) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'Student is already enrolled in this class'
            });
        }

        // Create enrollment
        const enrollment = await StudentEnrollment.create({
            student_id,
            class_id,
            enrollment_type,
            start_date: start_date || new Date(),
            end_date,
            notes,
            enrollment_status: 'active'
        }, { transaction });

        // Send notification to Teacher Admin
        const classData = await Classes.findByPk(class_id, { transaction });
        if (classData && classData.teacher_admin_id) {
            await TeacherAdminNotificationService.notifyStudentEnrollment(
                class_id, 
                student_id, 
                classData.teacher_admin_id
            );
        }

        // Log the activity
        const ActivityService = require('../services/activityService');
        if (req.user) {
            await ActivityService.logActivity({
                userId: req.user.id,
                userName: req.user.name,
                userRole: req.user.role,
                actionType: 'create',
                entityType: 'enrollment',
                entityId: enrollment.id,
                entityName: `${student.name} - ${classRecord.class_name}`,
                description: `${req.user.name} enrolled student ${student.name} in class ${classRecord.class_name}`,
                details: { 
                    student_id, 
                    class_id, 
                    enrollment_type,
                    enrollment_status: 'active'
                },
                ipAddress: req.ip,
                userAgent: req.get('User-Agent')
            });
        }

        await transaction.commit();

        await notifySubAdminAction(req, {
            action: 'enrolled',
            entityType: 'Student',
            entityName: `${student.name} → ${classRecord.class_name || classRecord.subject}`,
            details: `Enrollment type: ${enrollment_type}`,
            classId: class_id,
            notifyTeacherAdmins: true,
            notifyOnSuperAdmin: true,
        });

        res.status(201).json({
            success: true,
            message: 'Student enrolled successfully',
            data: {
                enrollment_id: enrollment.id,
                student_id: enrollment.student_id,
                class_id: enrollment.class_id,
                enrollment_status: enrollment.enrollment_status,
                enrollment_type: enrollment.enrollment_type,
                enrollment_date: enrollment.enrollment_date
            }
        });

    } catch (error) {
        await transaction.rollback();
        console.error('Error enrolling student:', error);
        res.status(500).json({
            success: false,
            message: 'Error enrolling student',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get all enrollments for a student
const getStudentEnrollments = async (req, res) => {
    try {
        const { student_id } = req.params;
        const { status = 'active' } = req.query;

        // Check if student exists
        const student = await User.findOne({
            where: { 
                id: student_id,
                role: 'student'
            }
        });

        if (!student) {
            return res.status(404).json({
                success: false,
                message: 'Student not found'
            });
        }

        // Get enrollments
        const enrollments = await StudentEnrollment.findAll({
            where: {
                student_id,
                enrollment_status: status
            },
            include: [{
                model: Classes,
                as: 'class',
                attributes: ['class_id', 'class_name', 'subject', 'al_year', 'class_type', 'teacher_name', 'schedule']
            }],
            order: [['enrollment_date', 'DESC']]
        });

        const formattedEnrollments = enrollments.map(enrollment => ({
            enrollment_id: enrollment.id,
            student_id: enrollment.student_id,
            class_id: enrollment.class_id,
            enrollment_date: enrollment.enrollment_date,
            enrollment_status: enrollment.enrollment_status,
            enrollment_type: enrollment.enrollment_type,
            start_date: enrollment.start_date,
            end_date: enrollment.end_date,
            notes: enrollment.notes,
            class: enrollment.class ? {
                class_id: enrollment.class.class_id,
                class_name: enrollment.class.class_name,
                subject: enrollment.class.subject,
                al_year: enrollment.class.al_year,
                class_type: enrollment.class.class_type,
                teacher_name: enrollment.class.teacher_name,
                schedule: enrollment.class.schedule
            } : null
        }));

        res.json({
            success: true,
            data: formattedEnrollments
        });

    } catch (error) {
        console.error('Error fetching student enrollments:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching student enrollments',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Update enrollment status
const updateEnrollmentStatus = async (req, res) => {
    const transaction = await sequelize.transaction();
    
    try {
        const { enrollment_id } = req.params;
        const { enrollment_status, notes } = req.body;

        // Validate enrollment status
        const validStatuses = ['active', 'inactive', 'completed', 'dropped'];
        if (enrollment_status && !validStatuses.includes(enrollment_status)) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'Invalid enrollment status'
            });
        }

        // Find enrollment
        const enrollment = await StudentEnrollment.findOne({
            where: { id: enrollment_id },
            include: [{
                model: User,
                as: 'student',
                attributes: ['id', 'name', 'status']
            }, {
                model: Classes,
                as: 'class',
                attributes: ['class_name']
            }],
            transaction
        });

        if (!enrollment) {
            await transaction.rollback();
            return res.status(404).json({
                success: false,
                message: 'Enrollment not found'
            });
        }

        if (
            enrollment_status === 'active' &&
            enrollment.student &&
            (enrollment.student.status === 'blocked' || enrollment.student.status === 'inactive')
        ) {
            await transaction.rollback();
            return res.status(403).json({
                success: false,
                blocked: true,
                message: `Cannot activate enrollment for ${enrollment.student.name} because this student is blocked from the system. Unblock the student first.`
            });
        }

        // Update enrollment
        const updateData = {};
        if (enrollment_status) updateData.enrollment_status = enrollment_status;
        if (notes) updateData.notes = notes;

        await enrollment.update(updateData, { transaction });

        // Log the activity
        const ActivityService = require('../services/activityService');
        if (req.user) {
            await ActivityService.logActivity({
                userId: req.user.id,
                userName: req.user.name,
                userRole: req.user.role,
                actionType: 'update',
                entityType: 'enrollment',
                entityId: enrollment.id,
                entityName: `${enrollment.student.name} - ${enrollment.class.class_name}`,
                description: `${req.user.name} updated enrollment status to ${enrollment_status} for ${enrollment.student.name} in ${enrollment.class.class_name}`,
                details: { 
                    enrollment_status,
                    previous_status: enrollment.enrollment_status
                },
                ipAddress: req.ip,
                userAgent: req.get('User-Agent')
            });
        }

        await transaction.commit();

        await notifySubAdminAction(req, {
            action: 'updated enrollment for',
            entityType: 'Student',
            entityName: `${enrollment.student.name} (${enrollment.class.class_name || enrollment.class_id})`,
            details: `New status: ${enrollment.enrollment_status}`,
            classId: enrollment.class_id,
            notifyTeacherAdmins: true,
            notifyOnSuperAdmin: true,
        });

        res.json({
            success: true,
            message: 'Enrollment updated successfully',
            data: {
                enrollment_id: enrollment.id,
                student_id: enrollment.student_id,
                class_id: enrollment.class_id,
                enrollment_status: enrollment.enrollment_status,
                enrollment_type: enrollment.enrollment_type,
                notes: enrollment.notes
            }
        });

    } catch (error) {
        await transaction.rollback();
        console.error('Error updating enrollment:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating enrollment',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get all students enrolled in a class
const getClassEnrollments = async (req, res) => {
    try {
        const { class_id } = req.params;
        const { status = 'active' } = req.query;

        // Check if class exists
        const classRecord = await Classes.findOne({
            where: { class_id }
        });

        if (!classRecord) {
            return res.status(404).json({
                success: false,
                message: 'Class not found'
            });
        }

        // Get enrollments
        const enrollments = await StudentEnrollment.findAll({
            where: {
                class_id,
                enrollment_status: status
            },
            include: [{
                model: User,
                as: 'student',
                attributes: ['id', 'name', 'email', 'status'],
                ...(status === 'active' ? { where: { status: 'active' }, required: true } : {}),
                include: [{
                    model: StudentDetail,
                    as: 'studentDetail',
                    attributes: ['phone', 'parent_name', 'parent_phone'],
                    required: false
                }]
            }],
            order: [['enrollment_date', 'ASC']]
        });

        const formattedEnrollments = enrollments.map(enrollment => ({
            enrollment_id: enrollment.id,
            student_id: enrollment.student_id,
            enrollment_date: enrollment.enrollment_date,
            enrollment_status: enrollment.enrollment_status,
            enrollment_type: enrollment.enrollment_type,
            student: enrollment.student ? {
                id: enrollment.student.id,
                name: enrollment.student.name,
                email: enrollment.student.email,
                phone: enrollment.student.studentDetail ? enrollment.student.studentDetail.phone : null,
                parent_name: enrollment.student.studentDetail ? enrollment.student.studentDetail.parent_name : null,
                parent_phone: enrollment.student.studentDetail ? enrollment.student.studentDetail.parent_phone : null
            } : null
        }));

        res.json({
            success: true,
            data: formattedEnrollments
        });

    } catch (error) {
        console.error('Error fetching class enrollments:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching class enrollments',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Bulk enroll students in a class
const bulkEnrollStudents = async (req, res) => {
    const transaction = await sequelize.transaction();
    
    try {
        const { class_id, student_ids, enrollment_type = 'regular', start_date, end_date, notes } = req.body;

        // Validate required fields
        if (!class_id || !student_ids || !Array.isArray(student_ids) || student_ids.length === 0) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'Class ID and array of Student IDs are required'
            });
        }

        // Check if class exists
        const classRecord = await Classes.findOne({
            where: { 
                class_id: class_id,
                status: 'active'
            },
            transaction
        });

        if (!classRecord) {
            await transaction.rollback();
            return res.status(404).json({
                success: false,
                message: 'Class not found or inactive'
            });
        }

        // Check if all students exist
        const students = await User.findAll({
            where: {
                id: { [Op.in]: student_ids },
                role: 'student'
            },
            transaction
        });

        if (students.length !== student_ids.length) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'One or more students not found'
            });
        }

        const blockedStudents = students.filter(
            (st) => st.status === 'blocked' || st.status === 'inactive'
        );
        if (blockedStudents.length > 0) {
            await transaction.rollback();
            const blockedNames = blockedStudents.map((st) => `${st.name} (${st.id})`).join(', ');
            return res.status(403).json({
                success: false,
                blocked: true,
                message: `Cannot enroll blocked student(s) into any class: ${blockedNames}. Unblock them first.`,
                data: blockedStudents.map((st) => st.id)
            });
        }

        // Check for existing enrollments
        const existingEnrollments = await StudentEnrollment.findAll({
            where: {
                student_id: { [Op.in]: student_ids },
                class_id,
                enrollment_status: 'active'
            },
            transaction
        });

        if (existingEnrollments.length > 0) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'Some students are already enrolled in this class',
                data: existingEnrollments.map(e => e.student_id)
            });
        }

        // Create enrollments
        const enrollments = [];
        for (const student_id of student_ids) {
            const enrollment = await StudentEnrollment.create({
                student_id,
                class_id,
                enrollment_type,
                start_date: start_date || new Date(),
                end_date,
                notes,
                enrollment_status: 'active'
            }, { transaction });
            enrollments.push(enrollment);
        }

        // Log the activity
        const ActivityService = require('../services/activityService');
        if (req.user) {
            await ActivityService.logActivity({
                userId: req.user.id,
                userName: req.user.name,
                userRole: req.user.role,
                actionType: 'create',
                entityType: 'bulk_enrollment',
                entityId: class_id,
                entityName: `${classRecord.class_name} - ${student_ids.length} students`,
                description: `${req.user.name} bulk enrolled ${student_ids.length} students in class ${classRecord.class_name}`,
                details: { 
                    class_id,
                    student_count: student_ids.length,
                    enrollment_type
                },
                ipAddress: req.ip,
                userAgent: req.get('User-Agent')
            });
        }

        await transaction.commit();

        await notifySubAdminAction(req, {
            action: 'bulk enrolled',
            entityType: 'Students',
            entityName: `${enrollments.length} student(s) in ${classRecord.class_name || class_id}`,
            classId: class_id,
            notifyTeacherAdmins: true,
            notifyOnSuperAdmin: true,
        });

        res.status(201).json({
            success: true,
            message: `Successfully enrolled ${enrollments.length} students`,
            data: {
                class_id,
                enrolled_count: enrollments.length,
                enrollments: enrollments.map(e => ({
                    enrollment_id: e.id,
                    student_id: e.student_id,
                    enrollment_status: e.enrollment_status
                }))
            }
        });

    } catch (error) {
        await transaction.rollback();
        console.error('Error bulk enrolling students:', error);
        res.status(500).json({
            success: false,
            message: 'Error bulk enrolling students',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

module.exports = {
    enrollStudent,
    getStudentEnrollments,
    updateEnrollmentStatus,
    getClassEnrollments,
    bulkEnrollStudents
}; 