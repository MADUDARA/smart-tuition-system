const { Attendance, User, Classes } = require('../models');
const { Op } = require('sequelize');
const sequelize = require('../config/database');
const {
    hasAccessToClass,
    getManagedClassesForTeacherAdmin,
    getRelatedStudentsForClasses
} = require('../utils/teacherAdminScope');

// Mark student attendance via QR code scan
const markAttendance = async (req, res) => {
    const transaction = await sequelize.transaction();
    
    try {
        const { class_id, student_id, status = 'present', notes, attendance_date: requestedDate } = req.body;
        const teacher_admin_id = req.user.id;
        const attendance_date = requestedDate || new Date().toISOString().split('T')[0];

        // Validate required fields
        if (!class_id || !student_id) {
            await transaction.rollback();
            return res.status(400).json({
                message: 'Class ID and Student ID are required'
            });
        }

        // Check if class exists and user has access
        const classExists = await hasAccessToClass(req.user, class_id);

        if (!classExists) {
            await transaction.rollback();
            return res.status(403).json({
                message: 'You do not have access to this class'
            });
        }

        // Check if student exists
        const studentExists = await User.findOne({
            where: {
                id: student_id,
                role: 'student'
            }
        });

        if (!studentExists) {
            await transaction.rollback();
            return res.status(404).json({
                message: 'Student not found'
            });
        }

        if (studentExists.status === 'blocked' || studentExists.status === 'inactive') {
            await transaction.rollback();
            return res.status(403).json({
                success: false,
                blocked: true,
                message: `Access denied: ${studentExists.name} is blocked from the system and cannot attend any class.`
            });
        }

        // Check if attendance already exists for today
        const existingAttendance = await Attendance.findOne({
            where: {
                class_id,
                student_id,
                attendance_date
            }
        });

        if (existingAttendance) {
            // Update existing attendance
            await existingAttendance.update({
                status,
                notes,
                check_in_time: new Date(),
                updated_at: new Date()
            }, { transaction });

            await transaction.commit();

            return res.json({
                message: 'Attendance updated successfully',
                attendance: existingAttendance
            });
        }

        // Create new attendance record
        const attendance = await Attendance.create({
            class_id,
            student_id,
            teacher_admin_id,
            attendance_date,
            status,
            notes,
            check_in_time: new Date()
        }, { transaction });

        await transaction.commit();

        res.status(201).json({
            message: 'Attendance marked successfully',
            attendance
        });

    } catch (error) {
        await transaction.rollback();
        console.error('Error marking attendance:', error);
        res.status(500).json({
            message: 'Error marking attendance',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get attendance for a specific class and date
const getClassAttendance = async (req, res) => {
    try {
        const { class_id, date } = req.params;
        const teacher_admin_id = req.user.id;

        // Validate that user has access to this class
        const classExists = await hasAccessToClass(req.user, class_id);

        if (!classExists) {
            return res.status(403).json({
                message: 'You do not have access to this class'
            });
        }

        const isAllLast30 = String(date || '').toLowerCase() === 'all' || String(date || '').toLowerCase() === 'last30';
        const whereClause = { class_id };
        if (isAllLast30) {
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
            whereClause.attendance_date = {
                [Op.gte]: thirtyDaysAgo.toISOString().split('T')[0],
            };
        } else {
            whereClause.attendance_date = date || new Date().toISOString().split('T')[0];
        }

        const attendance = await Attendance.findAll({
            where: whereClause,
            include: [
                {
                    model: User,
                    as: 'student',
                    attributes: ['id', 'name', 'email']
                }
            ],
            order: isAllLast30
                ? [['attendance_date', 'DESC'], ['check_in_time', 'DESC']]
                : [['check_in_time', 'ASC']]
        });

        const { buildClassPaymentMonthSummary } = require('./physicalClassQRController');
        const plainCls = typeof classExists.toJSON === 'function' ? classExists.toJSON() : classExists;

        const enriched = await Promise.all(
            attendance.map(async (record) => {
                const plain = record.toJSON();
                const rowDateStr = plain.attendance_date
                    ? new Date(plain.attendance_date).toISOString().split('T')[0]
                    : new Date().toISOString().split('T')[0];
                const targetMonthKey = String(rowDateStr).slice(0, 7);
                try {
                    const paySummary = await buildClassPaymentMonthSummary(plain.student_id, plainCls, targetMonthKey);
                    return {
                        ...plain,
                        payment_status: paySummary.payment_status,
                        target_month_label: paySummary.target_month_label,
                        last_paid_month: paySummary.last_paid_month,
                        paid_months_count: paySummary.paid_months.length,
                    };
                } catch {
                    return plain;
                }
            })
        );

        res.json(enriched);

    } catch (error) {
        console.error('Error fetching attendance:', error);
        res.status(500).json({
            message: 'Error fetching attendance',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get attendance statistics for a class
const getAttendanceStats = async (req, res) => {
    try {
        const { class_id } = req.params;
        const teacher_admin_id = req.user.id;

        // Validate that user has access to this class
        const classExists = await hasAccessToClass(req.user, class_id);

        if (!classExists) {
            return res.status(403).json({
                message: 'You do not have access to this class'
            });
        }

        // Get attendance statistics for the last 30 days
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const stats = await Attendance.findAll({
            where: {
                class_id,
                attendance_date: {
                    [Op.gte]: thirtyDaysAgo
                }
            },
            attributes: [
                'attendance_date',
                'status',
                [sequelize.fn('COUNT', sequelize.col('id')), 'count']
            ],
            group: ['attendance_date', 'status'],
            order: [['attendance_date', 'DESC']]
        });

        // Calculate summary statistics
        const totalRecords = await Attendance.count({
            where: {
                class_id,
                attendance_date: {
                    [Op.gte]: thirtyDaysAgo
                }
            }
        });

        const presentCount = await Attendance.count({
            where: {
                class_id,
                status: 'present',
                attendance_date: {
                    [Op.gte]: thirtyDaysAgo
                }
            }
        });

        const absentCount = await Attendance.count({
            where: {
                class_id,
                status: 'absent',
                attendance_date: {
                    [Op.gte]: thirtyDaysAgo
                }
            }
        });

        const lateCount = await Attendance.count({
            where: {
                class_id,
                status: 'late',
                attendance_date: {
                    [Op.gte]: thirtyDaysAgo
                }
            }
        });

        res.json({
            stats,
            summary: {
                total: totalRecords,
                present: presentCount,
                absent: absentCount,
                late: lateCount,
                attendanceRate: totalRecords > 0 ? ((presentCount + lateCount) / totalRecords * 100).toFixed(2) : 0
            }
        });

    } catch (error) {
        console.error('Error fetching attendance stats:', error);
        res.status(500).json({
            message: 'Error fetching attendance statistics',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Update attendance record
const updateAttendance = async (req, res) => {
    const transaction = await sequelize.transaction();
    
    try {
        const { id } = req.params;
        const { status, notes, check_out_time } = req.body;
        const teacher_admin_id = req.user.id;

        const attendance = await Attendance.findOne({
            where: { id },
            include: [
                {
                    model: Classes,
                    as: 'class'
                },
                {
                    model: User,
                    as: 'student',
                    attributes: ['id', 'name', 'status']
                }
            ]
        });

        if (!attendance || !(await hasAccessToClass(req.user, attendance.class_id))) {
            await transaction.rollback();
            return res.status(404).json({
                message: 'Attendance record not found or you do not have access'
            });
        }

        if (attendance.student && (attendance.student.status === 'blocked' || attendance.student.status === 'inactive')) {
            await transaction.rollback();
            return res.status(403).json({
                success: false,
                blocked: true,
                message: `Cannot update attendance: ${attendance.student.name} is blocked from the system.`
            });
        }

        const updateData = {};
        if (status) updateData.status = status;
        if (notes !== undefined) updateData.notes = notes;
        if (check_out_time) updateData.check_out_time = check_out_time;

        await attendance.update(updateData, { transaction });

        await transaction.commit();

        res.json({
            message: 'Attendance updated successfully',
            attendance
        });

    } catch (error) {
        await transaction.rollback();
        console.error('Error updating attendance:', error);
        res.status(500).json({
            message: 'Error updating attendance',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get all classes with attendance for teacher admin
const getTeacherAdminClassesWithAttendance = async (req, res) => {
    try {
        const teacher_admin_id = req.user.id;
        const today = new Date().toISOString().split('T')[0];

        const attendanceInclude = [
            {
                model: Attendance,
                as: 'attendance',
                where: { attendance_date: today },
                required: false,
                include: [
                    {
                        model: User,
                        as: 'student',
                        attributes: ['id', 'name', 'email']
                    }
                ]
            }
        ];

        const classes = req.user.role === 'teacher'
            ? await Classes.findAll({
                where: { teacher_id: teacher_admin_id },
                include: attendanceInclude,
                order: [['created_at', 'DESC']]
            })
            : await getManagedClassesForTeacherAdmin(teacher_admin_id, {
                include: attendanceInclude,
                order: [['created_at', 'DESC']]
            });

        res.json(classes);

    } catch (error) {
        console.error('Error fetching classes with attendance:', error);
        res.status(500).json({
            message: 'Error fetching classes with attendance',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Multi-class attendance tracker: shows each student's attendance broken down across all class types
// (e.g., Theory, Revision, Paper Class) managed by the same teacher / teacher's admin.
const getMultiClassStudentAttendanceTracker = async (req, res) => {
    try {
        const now = new Date();
        const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const monthKey =
            req.query.month && /^\d{4}-\d{2}$/.test(String(req.query.month).trim())
                ? String(req.query.month).trim()
                : defaultMonth;
        const classTypeFilter = String(req.query.class_type || 'all').trim();

        const [yearStr, monthStr] = monthKey.split('-');
        const yearNum = Number(yearStr);
        const monthNum = Number(monthStr);
        const startDate = `${yearStr}-${monthStr}-01`;
        const lastDay = new Date(yearNum, monthNum, 0).getDate();
        const endDate = `${yearStr}-${monthStr}-${String(lastDay).padStart(2, '0')}`;

        let managedClasses = [];
        if (req.user.role === 'teacher') {
            managedClasses = await Classes.findAll({
                where: { teacher_id: req.user.id },
                order: [['class_name', 'ASC']],
                raw: true,
            });
        } else if (req.user.role === 'teachersAdmin' || req.user.role === 'teacher_admin') {
            const rows = await getManagedClassesForTeacherAdmin(req.user.id, {
                order: [['class_name', 'ASC']],
            });
            managedClasses = rows.map((c) => (typeof c.toJSON === 'function' ? c.toJSON() : c));
        } else if (req.user.role === 'superAdmin' || req.user.role === 'subAdmin') {
            managedClasses = await Classes.findAll({
                order: [['class_name', 'ASC']],
                raw: true,
            });
        }

        const availableClassTypes = [
            ...new Set(managedClasses.map((c) => c.class_type || 'Regular').filter(Boolean)),
        ].sort();

        const filteredClasses =
            classTypeFilter && classTypeFilter !== 'all'
                ? managedClasses.filter(
                    (c) => String(c.class_type || 'Regular').toLowerCase() === classTypeFilter.toLowerCase()
                )
                : managedClasses;

        if (filteredClasses.length === 0) {
            return res.json({
                success: true,
                month: monthKey,
                available_class_types: availableClassTypes,
                classes: [],
                students: [],
            });
        }

        const classMap = new Map(filteredClasses.map((c) => [c.class_id, c]));
        const classIds = filteredClasses.map((c) => c.class_id);

        const [relatedStudents, attendanceRows] = await Promise.all([
            getRelatedStudentsForClasses(filteredClasses),
            Attendance.findAll({
                where: {
                    class_id: { [Op.in]: classIds },
                    attendance_date: { [Op.between]: [startDate, endDate] },
                },
                include: [
                    {
                        model: User,
                        as: 'student',
                        attributes: ['id', 'name', 'email'],
                    },
                ],
                order: [
                    ['attendance_date', 'DESC'],
                    ['check_in_time', 'DESC'],
                ],
            }),
        ]);

        const studentTrackerMap = new Map();

        const ensureStudentEntry = (studentId, info = {}) => {
            if (!studentTrackerMap.has(studentId)) {
                studentTrackerMap.set(studentId, {
                    student_id: studentId,
                    name: info.name || 'Unknown Student',
                    email: info.email || '',
                    phone: info.phone || '',
                    totals: { present: 0, late: 0, absent: 0, excused: 0, total: 0 },
                    classMap: new Map(),
                    records: [],
                });
            }
            return studentTrackerMap.get(studentId);
        };

        const ensureClassSlot = (entry, clsObj, meta = {}) => {
            if (!entry.classMap.has(clsObj.class_id)) {
                entry.classMap.set(clsObj.class_id, {
                    class_id: clsObj.class_id,
                    class_name: clsObj.class_name || clsObj.subject,
                    class_type: clsObj.class_type || 'Regular',
                    al_year: clsObj.al_year || '',
                    present: 0,
                    late: 0,
                    absent: 0,
                    excused: 0,
                    total: 0,
                    last_attended_date: null,
                    payment_status: meta.payment_status || null,
                    access_source: meta.access_source || null,
                });
            }
            return entry.classMap.get(clsObj.class_id);
        };

        // Seed all enrolled students across filtered classes
        for (const rel of relatedStudents) {
            const clsObj = classMap.get(rel.class_id);
            if (!clsObj) continue;
            const entry = ensureStudentEntry(rel.id, {
                name: rel.name,
                email: rel.email,
                phone: rel.phone,
            });
            ensureClassSlot(entry, clsObj, {
                payment_status: rel.payment_status,
                access_source: rel.access_source,
            });
        }

        // Aggregate real attendance records across all class types
        for (const rec of attendanceRows) {
            const clsObj = classMap.get(rec.class_id);
            if (!clsObj) continue;
            const entry = ensureStudentEntry(rec.student_id, {
                name: rec.student?.name || rec.student_id,
                email: rec.student?.email || '',
            });
            const slot = ensureClassSlot(entry, clsObj);
            const st = String(rec.status || 'present').toLowerCase();

            slot.total += 1;
            entry.totals.total += 1;
            if (st === 'present') {
                slot.present += 1;
                entry.totals.present += 1;
            } else if (st === 'late') {
                slot.late += 1;
                entry.totals.late += 1;
            } else if (st === 'absent') {
                slot.absent += 1;
                entry.totals.absent += 1;
            } else if (st === 'excused') {
                slot.excused += 1;
                entry.totals.excused += 1;
            }

            if (
                (st === 'present' || st === 'late') &&
                (!slot.last_attended_date || String(rec.attendance_date) > String(slot.last_attended_date))
            ) {
                slot.last_attended_date = rec.attendance_date;
            }

            entry.records.push({
                id: rec.id,
                class_id: rec.class_id,
                class_name: clsObj.class_name || clsObj.subject,
                class_type: clsObj.class_type || 'Regular',
                attendance_date: rec.attendance_date,
                status: st,
                check_in_time: rec.check_in_time,
                notes: rec.notes || '',
            });
        }

        const students = Array.from(studentTrackerMap.values())
            .map((entry) => ({
                student_id: entry.student_id,
                name: entry.name,
                email: entry.email,
                phone: entry.phone,
                class_count: entry.classMap.size,
                totals: entry.totals,
                class_breakdown: Array.from(entry.classMap.values()).sort((a, b) =>
                    String(a.class_type).localeCompare(String(b.class_type))
                ),
                records: entry.records,
            }))
            .sort((a, b) => {
                if (b.class_count !== a.class_count) return b.class_count - a.class_count;
                return String(a.name).localeCompare(String(b.name));
            });

        return res.json({
            success: true,
            month: monthKey,
            available_class_types: availableClassTypes,
            classes: filteredClasses.map((c) => ({
                class_id: c.class_id,
                class_name: c.class_name,
                class_type: c.class_type || 'Regular',
                subject: c.subject,
                al_year: c.al_year,
            })),
            students,
        });
    } catch (error) {
        console.error('Error fetching multi-class student attendance tracker:', error);
        return res.status(500).json({
            success: false,
            message: 'Error fetching multi-class attendance tracker',
        });
    }
};

module.exports = {
    markAttendance,
    getClassAttendance,
    getAttendanceStats,
    updateAttendance,
    getTeacherAdminClassesWithAttendance,
    getMultiClassStudentAttendanceTracker,
}; 