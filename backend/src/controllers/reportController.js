const { Op } = require('sequelize');
const { 
    User, 
    Classes, 
    StudentEnrollment, 
    ClassMaterial, 
    Attendance, 
    TeacherAdminDetail,
    SubAdminDetail,
    StudentDetail 
} = require('../models');
const { getAssignedTeacherIds } = require('../utils/teacherAdminScope');

// Get comprehensive dashboard analytics
const getDashboardAnalytics = async (req, res) => {
    try {
        const userRole = req.user.role;
        const userId = req.user.id;
        
        let whereCondition = {};
        
        // Filter based on user role
        if (userRole === 'teacher_admin' || userRole === 'teachersAdmin') {
            const assignedTeacherIds = await getAssignedTeacherIds(userId);
            whereCondition.teacher_id = { [Op.in]: assignedTeacherIds.length ? assignedTeacherIds : ['__NONE__'] };
        } else if (userRole === 'sub_admin') {
            // Sub admin can see all in their organization
            const subAdminDetail = await SubAdminDetail.findOne({
                where: { user_id: userId }
            });
            if (subAdminDetail) {
                whereCondition.organization_id = subAdminDetail.organization_id;
            }
        }
        // Super admin sees everything (no filter)

        const analytics = await generateAnalytics(whereCondition, userRole, userId);
        
        res.json({
            success: true,
            data: analytics
        });
    } catch (error) {
        console.error('Error fetching dashboard analytics:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch dashboard analytics'
        });
    }
};

// Generate classes report
const getClassesReport = async (req, res) => {
    try {
        const { period = 'monthly', year, month } = req.query;
        const userRole = req.user.role;
        const userId = req.user.id;
        
        let whereCondition = {};
        let dateFilter = {};
        
        // Set date filter based on period
        if (period === 'monthly' && year && month) {
            const startDate = new Date(year, month - 1, 1);
            const endDate = new Date(year, month, 0);
            dateFilter.created_at = {
                [Op.between]: [startDate, endDate]
            };
        } else if (period === 'annual' && year) {
            const startDate = new Date(year, 0, 1);
            const endDate = new Date(year, 11, 31);
            dateFilter.created_at = {
                [Op.between]: [startDate, endDate]
            };
        }

        // Filter based on user role
        if (userRole === 'teacher_admin' || userRole === 'teachersAdmin') {
            const assignedTeacherIds = await getAssignedTeacherIds(userId);
            whereCondition.teacher_id = { [Op.in]: assignedTeacherIds.length ? assignedTeacherIds : ['__NONE__'] };
        }

        const classesData = await Classes.findAll({
            where: { ...whereCondition, ...dateFilter },
            include: [
                {
                    model: User,
                    as: 'teacherAdmin',
                    attributes: ['id', 'username', 'email'],
                    include: [{
                        model: TeacherAdminDetail,
                        as: 'teacherAdminDetail',
                        attributes: ['full_name', 'profile_image']
                    }]
                },
                {
                    model: User,
                    as: 'teacher',
                    attributes: ['id', 'username', 'email']
                }
            ],
            order: [['created_at', 'DESC']]
        });

        // Get enrollment statistics for each class
        const classesWithStats = await Promise.all(
            classesData.map(async (classItem) => {
                const enrollmentStats = await StudentEnrollment.findAll({
                    where: { class_id: classItem.class_id },
                    attributes: [
                        'enrollment_status',
                        [require('sequelize').fn('COUNT', '*'), 'count']
                    ],
                    group: ['enrollment_status'],
                    raw: true
                });

                const materialsCount = await ClassMaterial.count({
                    where: { class_id: classItem.class_id }
                });

                const attendanceAvg = await Attendance.findAll({
                    where: { class_id: classItem.class_id },
                    attributes: [
                        [require('sequelize').fn('AVG', 
                         require('sequelize').literal('CASE WHEN status = \'present\' THEN 1 ELSE 0 END')), 'avg_attendance']
                    ],
                    raw: true
                });

                return {
                    ...classItem.toJSON(),
                    enrollmentStats,
                    materialsCount,
                    averageAttendance: parseFloat(attendanceAvg[0]?.avg_attendance || 0).toFixed(2)
                };
            })
        );

        // Generate summary statistics
        const summary = {
            totalClasses: classesData.length,
            totalEnrollments: await StudentEnrollment.count({
                include: [{
                    model: Classes,
                    as: 'class',
                    where: whereCondition
                }]
            }),
            subjectDistribution: await Classes.findAll({
                where: whereCondition,
                attributes: [
                    'subject',
                    [require('sequelize').fn('COUNT', '*'), 'count']
                ],
                group: ['subject'],
                raw: true
            }),
            statusDistribution: await Classes.findAll({
                where: whereCondition,
                attributes: [
                    'status',
                    [require('sequelize').fn('COUNT', '*'), 'count']
                ],
                group: ['status'],
                raw: true
            })
        };

        res.json({
            success: true,
            data: {
                classes: classesWithStats,
                summary,
                period,
                reportDate: new Date().toISOString()
            }
        });
    } catch (error) {
        console.error('Error generating classes report:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to generate classes report'
        });
    }
};

// Generate students report
const getStudentsReport = async (req, res) => {
    try {
        const { period = 'monthly', year, month, classId } = req.query;
        const userRole = req.user.role;
        const userId = req.user.id;
        
        let classFilter = {};
        let dateFilter = {};
        
        // Set date filter based on period
        if (period === 'monthly' && year && month) {
            const startDate = new Date(year, month - 1, 1);
            const endDate = new Date(year, month, 0);
            dateFilter.enrollment_date = {
                [Op.between]: [startDate, endDate]
            };
        } else if (period === 'annual' && year) {
            const startDate = new Date(year, 0, 1);
            const endDate = new Date(year, 11, 31);
            dateFilter.enrollment_date = {
                [Op.between]: [startDate, endDate]
            };
        }

        // Filter by specific class if provided
        if (classId) {
            classFilter.class_id = classId;
        }

        // Filter based on user role - only classes they manage
        let classesCondition = {};
        if (userRole === 'teacher_admin' || userRole === 'teachersAdmin') {
            const assignedTeacherIds = await getAssignedTeacherIds(userId);
            classesCondition.teacher_id = { [Op.in]: assignedTeacherIds.length ? assignedTeacherIds : ['__NONE__'] };
        }

        const studentsData = await StudentEnrollment.findAll({
            where: { ...classFilter, ...dateFilter },
            include: [
                {
                    model: User,
                    as: 'student',
                    attributes: ['id', 'username', 'email', 'created_at'],
                    include: [{
                        model: StudentDetail,
                        as: 'studentDetail',
                        attributes: ['full_name', 'profile_image', 'phone', 'date_of_birth']
                    }]
                },
                {
                    model: Classes,
                    as: 'class',
                    where: classesCondition,
                    attributes: ['class_id', 'class_name', 'subject', 'teacher_admin_id'],
                    include: [{
                        model: User,
                        as: 'teacherAdmin',
                        attributes: ['username'],
                        include: [{
                            model: TeacherAdminDetail,
                            as: 'teacherAdminDetail',
                            attributes: ['full_name']
                        }]
                    }]
                }
            ],
            order: [['enrollment_date', 'DESC']]
        });

        // Calculate performance metrics for each student
        const studentsWithMetrics = await Promise.all(
            studentsData.map(async (enrollment) => {
                const studentId = enrollment.student.id;
                const classId = enrollment.class_id;

                // Attendance rate
                const attendanceData = await Attendance.findAll({
                    where: { student_id: studentId, class_id: classId },
                    attributes: [
                        'status',
                        [require('sequelize').fn('COUNT', '*'), 'count']
                    ],
                    group: ['status'],
                    raw: true
                });

                const totalClasses = attendanceData.reduce((sum, item) => sum + parseInt(item.count), 0);
                const presentClasses = attendanceData.find(item => item.status === 'present')?.count || 0;
                const attendanceRate = totalClasses > 0 ? ((presentClasses / totalClasses) * 100).toFixed(2) : 0;

                // Materials accessed (if applicable)
                const materialsAccessed = await ClassMaterial.count({
                    where: { class_id: classId }
                });

                return {
                    ...enrollment.toJSON(),
                    metrics: {
                        attendanceRate: parseFloat(attendanceRate),
                        totalClasses,
                        presentClasses,
                        materialsAccessed
                    }
                };
            })
        );

        // Generate summary statistics
        const summary = {
            totalStudents: studentsData.length,
            enrollmentsByStatus: await StudentEnrollment.findAll({
                where: classFilter,
                include: [{
                    model: Classes,
                    as: 'class',
                    where: classesCondition,
                    attributes: []
                }],
                attributes: [
                    'enrollment_status',
                    [require('sequelize').fn('COUNT', '*'), 'count']
                ],
                group: ['enrollment_status'],
                raw: true
            }),
            enrollmentsByType: await StudentEnrollment.findAll({
                where: classFilter,
                include: [{
                    model: Classes,
                    as: 'class',
                    where: classesCondition,
                    attributes: []
                }],
                attributes: [
                    'enrollment_type',
                    [require('sequelize').fn('COUNT', '*'), 'count']
                ],
                group: ['enrollment_type'],
                raw: true
            }),
            averageAttendanceRate: studentsWithMetrics.length > 0 
                ? (studentsWithMetrics.reduce((sum, student) => sum + student.metrics.attendanceRate, 0) / studentsWithMetrics.length).toFixed(2)
                : 0
        };

        res.json({
            success: true,
            data: {
                students: studentsWithMetrics,
                summary,
                period,
                reportDate: new Date().toISOString()
            }
        });
    } catch (error) {
        console.error('Error generating students report:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to generate students report'
        });
    }
};

// Generate comprehensive analytics
const generateAnalytics = async (whereCondition, userRole, userId) => {
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth() + 1;

    // Classes analytics
    const totalClasses = await Classes.count({ where: whereCondition });
    const activeClasses = await Classes.count({ 
        where: { ...whereCondition, status: 'active' } 
    });

    // Students analytics
    const totalStudents = await StudentEnrollment.count({
        include: [{
            model: Classes,
            as: 'class',
            where: whereCondition,
            attributes: []
        }]
    });
    const activeStudents = await StudentEnrollment.count({
        where: { enrollment_status: 'active' },
        include: [{
            model: Classes,
            as: 'class',
            where: whereCondition,
            attributes: []
        }]
    });

    // Monthly trends (last 6 months)
    const monthlyTrends = [];
    for (let i = 5; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        const year = date.getFullYear();
        const month = date.getMonth() + 1;
        
        const startDate = new Date(year, month - 1, 1);
        const endDate = new Date(year, month, 0);
        
        const classesCreated = await Classes.count({
            where: {
                ...whereCondition,
                created_at: { [Op.between]: [startDate, endDate] }
            }
        });
        
        const studentsEnrolled = await StudentEnrollment.count({
            where: {
                enrollment_date: { [Op.between]: [startDate, endDate] }
            },
            include: [{
                model: Classes,
                as: 'class',
                where: whereCondition,
                attributes: []
            }]
        });

        monthlyTrends.push({
            month: `${year}-${month.toString().padStart(2, '0')}`,
            classesCreated,
            studentsEnrolled
        });
    }

    // Subject distribution
    const subjectDistribution = await Classes.findAll({
        where: whereCondition,
        attributes: [
            'subject',
            [require('sequelize').fn('COUNT', '*'), 'count']
        ],
        group: ['subject'],
        raw: true
    });

    // Creator information
    let creatorInfo = null;
    if (userRole === 'teacher_admin') {
        const teacherAdmin = await User.findByPk(userId, {
            include: [{
                model: TeacherAdminDetail,
                as: 'teacherAdminDetail',
                attributes: ['full_name', 'profile_image', 'organization']
            }]
        });
        creatorInfo = {
            name: teacherAdmin?.teacherAdminDetail?.full_name || teacherAdmin?.username,
            role: 'Teacher Admin',
            organization: teacherAdmin?.teacherAdminDetail?.organization,
            profileImage: teacherAdmin?.teacherAdminDetail?.profile_image
        };
    }

    return {
        summary: {
            totalClasses,
            activeClasses,
            totalStudents,
            activeStudents,
            classUtilization: totalClasses > 0 ? ((activeClasses / totalClasses) * 100).toFixed(2) : 0,
            studentRetention: totalStudents > 0 ? ((activeStudents / totalStudents) * 100).toFixed(2) : 0
        },
        monthlyTrends,
        subjectDistribution,
        creatorInfo,
        reportDate: new Date().toISOString()
    };
};

module.exports = {
    getDashboardAnalytics,
    getClassesReport,
    getStudentsReport
}; 