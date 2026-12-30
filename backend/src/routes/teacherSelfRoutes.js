const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const { 
    User, 
    TeacherDetail, 
    Classes, 
    StudentEnrollment, 
    StudentDetail 
} = require('../models');

// Middleware to ensure only teachers can access these routes
const authorizeTeacher = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
    }

    if (req.user.role !== 'teacher') {
        return res.status(403).json({ message: 'Access denied. Teacher role required.' });
    }

    next();
};

// Get teacher's own data
router.get('/:id', authenticateToken, authorizeTeacher, async (req, res) => {
    try {
        const teacherId = req.params.id;
        
        // Ensure teacher can only access their own data
        if (teacherId !== req.user.id) {
            return res.status(403).json({ message: 'Access denied. Can only view own data.' });
        }

        const teacher = await User.findOne({
            where: { id: teacherId, role: 'teacher' },
            include: [{
                model: TeacherDetail,
                as: 'teacherDetail',
                attributes: ['address', 'subjects', 'qualification', 'experience', 'description', 'profile_picture']
            }],
            attributes: ['id', 'name', 'email', 'phone', 'status', 'created_at']
        });

        if (!teacher) {
            return res.status(404).json({ message: 'Teacher not found' });
        }

        const teacherData = {
            id: teacher.id,
            name: teacher.name,
            email: teacher.email,
            phone: teacher.phone || '',
            status: teacher.status,
            subjects: teacher.teacherDetail?.subjects || '',
            qualification: teacher.teacherDetail?.qualification || '',
            experience: teacher.teacherDetail?.experience || 0,
            description: teacher.teacherDetail?.description || '',
            profile_picture: teacher.teacherDetail?.profile_picture || null,
            created_at: teacher.created_at
        };

        res.json(teacherData);
    } catch (error) {
        console.error('Error fetching teacher data:', error);
        res.status(500).json({ message: 'Error fetching teacher data', error: error.message });
    }
});

// Get teacher's assigned classes
router.get('/:id/classes', authenticateToken, authorizeTeacher, async (req, res) => {
    try {
        const teacherId = req.params.id;
        
        // Ensure teacher can only access their own classes
        if (teacherId !== req.user.id) {
            return res.status(403).json({ message: 'Access denied. Can only view own classes.' });
        }

        const { getRelatedStudentsForClasses } = require('../utils/teacherAdminScope');

        const classes = await Classes.findAll({
            where: { teacher_id: teacherId },
            order: [['created_at', 'DESC']]
        });

        const relatedStudents = await getRelatedStudentsForClasses(classes);
        const countByClassId = new Map();
        for (const st of relatedStudents) {
            if (!st.class_id) continue;
            if (!countByClassId.has(st.class_id)) {
                countByClassId.set(st.class_id, new Set());
            }
            countByClassId.get(st.class_id).add(st.id);
        }

        const classesWithStudentCount = classes.map(cls => {
            const plain = cls.toJSON();
            return {
                ...plain,
                studentCount: countByClassId.get(plain.class_id)?.size || 0
            };
        });

        res.json(classesWithStudentCount);
    } catch (error) {
        console.error('Error fetching teacher classes:', error);
        res.status(500).json({ message: 'Error fetching classes', error: error.message });
    }
});

// Get today's & upcoming schedule for teacher (reads real class schedule slots)
router.get('/:id/schedule/today', authenticateToken, authorizeTeacher, async (req, res) => {
    try {
        const teacherId = req.params.id;
        
        // Ensure teacher can only access their own schedule
        if (teacherId !== req.user.id) {
            return res.status(403).json({ message: 'Access denied. Can only view own schedule.' });
        }

        const classes = await Classes.findAll({
            where: { teacher_id: teacherId, status: 'active' },
            attributes: ['class_id', 'class_name', 'subject', 'class_type', 'al_year', 'schedule', 'status']
        });

        const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const now = new Date();
        const todayName = daysOfWeek[now.getDay()];
        const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

        const todayEntries = [];
        const weeklyEntries = [];

        for (const cls of classes) {
            const rawSchedule = cls.schedule;
            const slots = Array.isArray(rawSchedule?.slots)
                ? rawSchedule.slots
                : Array.isArray(rawSchedule)
                    ? rawSchedule
                    : rawSchedule?.day
                        ? [rawSchedule]
                        : [];

            for (const slot of slots) {
                const slotDay = String(slot.day || '').trim();
                const startTime = String(slot.startTime || slot.start_time || '').trim();
                const endTime = String(slot.endTime || slot.end_time || '').trim();
                const isToday = slotDay.toLowerCase() === todayName.toLowerCase();

                let status = 'scheduled';
                if (isToday) {
                    if (endTime && endTime < currentHHMM) {
                        status = 'completed';
                    } else if (startTime && endTime && startTime <= currentHHMM && currentHHMM <= endTime) {
                        status = 'ongoing';
                    } else {
                        status = 'upcoming';
                    }
                }

                const item = {
                    class_id: cls.class_id,
                    class_name: cls.class_name,
                    subject: cls.subject,
                    class_type: cls.class_type,
                    day: slotDay || 'Scheduled',
                    start_time: startTime || 'TBA',
                    end_time: endTime || 'TBA',
                    is_today: isToday,
                    status,
                };

                if (isToday) {
                    todayEntries.push(item);
                } else {
                    weeklyEntries.push(item);
                }
            }
        }

        // Return today's slots first; if none today, return weekly scheduled slots so teacher always sees their real timetable
        const scheduleList = todayEntries.length > 0 ? todayEntries : weeklyEntries;
        res.json(scheduleList);
    } catch (error) {
        console.error('Error fetching teacher schedule:', error);
        res.status(500).json({ message: 'Error fetching schedule', error: error.message });
    }
});

// Get students in teacher's classes
router.get('/:id/students', authenticateToken, authorizeTeacher, async (req, res) => {
    try {
        const teacherId = req.params.id;
        
        // Ensure teacher can only access their own students
        if (teacherId !== req.user.id) {
            return res.status(403).json({ message: 'Access denied. Can only view own students.' });
        }

        const { getRelatedStudentsForClasses } = require('../utils/teacherAdminScope');
        const classes = await Classes.findAll({
            where: { teacher_id: teacherId },
            attributes: ['class_id', 'class_name', 'subject', 'teacher_id', 'teacher_name']
        });

        const relatedStudents = await getRelatedStudentsForClasses(classes);
        res.json(relatedStudents);
    } catch (error) {
        console.error('Error fetching teacher students:', error);
        res.status(500).json({ message: 'Error fetching students', error: error.message });
    }
});

module.exports = router; 