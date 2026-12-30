const { FreeCard, User, Classes } = require('../models');
const { Op } = require('sequelize');
const { notifySubAdminAction } = require('../services/subAdminAuditNotificationService');

const isClassActive = (cls) => String(cls?.status || 'active').toLowerCase() === 'active';

// A free card only lasts while its class is active. Mark cards of inactive/missing classes as expired.
const expireInactiveClassCards = async () => {
    const activeCards = await FreeCard.findAll({
        where: { status: 'active' },
        include: [{ model: Classes, as: 'class', attributes: ['class_id', 'status'] }]
    });

    const toExpire = activeCards
        .filter((card) => !card.class || !isClassActive(card.class))
        .map((card) => card.id);

    if (toExpire.length > 0) {
        await FreeCard.update(
            { status: 'expired', ended_at: new Date(), ended_by_name: 'System (class inactive)' },
            { where: { id: { [Op.in]: toExpire } } }
        );
    }
    return toExpire.length;
};

// Returns the active free card for a student+class (after expiring stale ones), or null.
const findActiveFreeCard = async (studentId, classId) => {
    await expireInactiveClassCards();
    return FreeCard.findOne({
        where: { student_id: studentId, class_id: String(classId), status: 'active' }
    });
};

const cardInclude = [
    { model: User, as: 'student', attributes: ['id', 'name', 'email'] },
    {
        model: Classes,
        as: 'class',
        attributes: ['class_id', 'class_name', 'subject', 'al_year', 'teacher_name', 'class_fees', 'status']
    }
];

// List free cards (admin)
const listFreeCards = async (req, res) => {
    try {
        await expireInactiveClassCards();
        const where = {};
        if (req.query.status && req.query.status !== 'all') where.status = req.query.status;
        if (req.query.student_id) where.student_id = req.query.student_id;
        if (req.query.class_id) where.class_id = String(req.query.class_id);

        const cards = await FreeCard.findAll({
            where,
            include: cardInclude,
            order: [['created_at', 'DESC']]
        });
        res.json({ success: true, data: cards });
    } catch (error) {
        console.error('Error listing free cards:', error);
        res.status(500).json({ success: false, message: 'Error fetching free cards' });
    }
};

// Free cards of one student (student can only read their own)
const getStudentFreeCards = async (req, res) => {
    try {
        const { student_id } = req.params;
        if (req.user.role === 'student' && req.user.id !== student_id) {
            return res.status(403).json({ success: false, message: 'Access denied' });
        }
        await expireInactiveClassCards();
        const cards = await FreeCard.findAll({
            where: { student_id, status: 'active' },
            include: cardInclude,
            order: [['created_at', 'DESC']]
        });
        res.json({ success: true, data: cards });
    } catch (error) {
        console.error('Error fetching student free cards:', error);
        res.status(500).json({ success: false, message: 'Error fetching free cards' });
    }
};

// Give a student a free card for a class (admin)
const grantFreeCard = async (req, res) => {
    try {
        const { student_id, class_id, reason } = req.body || {};
        if (!student_id || !class_id) {
            return res.status(400).json({ success: false, message: 'Student and class are required' });
        }

        const student = await User.findByPk(student_id, { attributes: ['id', 'name', 'role'] });
        if (!student || student.role !== 'student') {
            return res.status(404).json({ success: false, message: 'Student not found' });
        }

        const cls = await Classes.findByPk(String(class_id));
        if (!cls) {
            return res.status(404).json({ success: false, message: 'Class not found' });
        }
        if (!isClassActive(cls)) {
            return res.status(400).json({
                success: false,
                message: 'Cannot give a free card for an inactive class'
            });
        }

        const existing = await findActiveFreeCard(student_id, class_id);
        if (existing) {
            return res.status(409).json({
                success: false,
                message: `${student.name} already has a free card for this class`
            });
        }

        const card = await FreeCard.create({
            student_id,
            class_id: String(class_id),
            reason: reason ? String(reason).trim() : null,
            status: 'active',
            granted_by: req.user?.id || null,
            granted_by_name: req.user?.name || null
        });

        const full = await FreeCard.findByPk(card.id, { include: cardInclude });

        await notifySubAdminAction(req, {
            action: 'assigned Free Card to',
            entityType: 'Student',
            entityName: `${student.name} (${cls.class_name || cls.subject})`,
            details: reason ? `Reason: ${String(reason).trim()}` : 'Free until class becomes inactive',
            classId: cls.class_id,
            teacherIds: cls.teacher_id ? [cls.teacher_id] : [],
            teacherNames: cls.teacher_name ? [cls.teacher_name] : [],
            notifyTeacherAdmins: true,
            notifyOnSuperAdmin: true,
        });

        res.status(201).json({
            success: true,
            message: `Free card given to ${student.name}`,
            data: full
        });
    } catch (error) {
        console.error('Error granting free card:', error);
        res.status(500).json({ success: false, message: 'Error giving free card' });
    }
};

// Remove a free card (admin)
const revokeFreeCard = async (req, res) => {
    try {
        const card = await FreeCard.findByPk(req.params.id);
        if (!card) {
            return res.status(404).json({ success: false, message: 'Free card not found' });
        }
        if (card.status !== 'active') {
            return res.status(400).json({ success: false, message: 'Free card is already ended' });
        }
        await card.update({
            status: 'revoked',
            ended_at: new Date(),
            ended_by_name: req.user?.name || null
        });

        await notifySubAdminAction(req, {
            action: 'removed Free Card from',
            entityType: 'Student',
            entityName: `Student ${card.student_id} (Class ${card.class_id})`,
            classId: card.class_id,
            studentId: card.student_id,
            notifyTeacherAdmins: true,
            notifyOnSuperAdmin: true,
        });

        res.json({ success: true, message: 'Free card removed' });
    } catch (error) {
        console.error('Error revoking free card:', error);
        res.status(500).json({ success: false, message: 'Error removing free card' });
    }
};

module.exports = {
    listFreeCards,
    getStudentFreeCards,
    grantFreeCard,
    revokeFreeCard,
    findActiveFreeCard,
    expireInactiveClassCards
};
