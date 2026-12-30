const { User, AdminTeacherRelationship, Classes, TeacherDetail } = require('../models');
const { Op } = require('sequelize');
const sequelize = require('../config/database');

// Assign teacher to admin (one admin can have only one user, but teachers can have many admins)
const assignTeacherToAdmin = async (req, res) => {
    const transaction = await sequelize.transaction();
    
    try {
        const { admin_id, teacher_id, relationship_type = 'direct' } = req.body;

        // Validate admin exists and has admin role
        const admin = await User.findOne({
            where: { 
                id: admin_id,
                role: { [Op.in]: ['superAdmin', 'subAdmin', 'teachersAdmin'] }
            },
            transaction
        });

        if (!admin) {
            await transaction.rollback();
            return res.status(404).json({ message: 'Admin not found or invalid admin role' });
        }

        // Validate teacher exists and has teacher role
        const teacher = await User.findOne({
            where: { 
                id: teacher_id,
                role: 'teacher'
            },
            transaction
        });

        if (!teacher) {
            await transaction.rollback();
            return res.status(404).json({ message: 'Teacher not found or invalid teacher role' });
        }

        // Check if relationship already exists
        const existingRelationship = await AdminTeacherRelationship.findOne({
            where: { admin_id, teacher_id },
            transaction
        });

        if (existingRelationship) {
            await transaction.rollback();
            return res.status(400).json({ message: 'Relationship already exists between this admin and teacher' });
        }

        // Create the relationship
        const relationship = await AdminTeacherRelationship.create({
            admin_id,
            teacher_id,
            relationship_type,
            status: 'active'
        }, { transaction });

        await transaction.commit();

        res.json({
            message: 'Teacher assigned to admin successfully',
            relationship: {
                id: relationship.id,
                admin_id: relationship.admin_id,
                teacher_id: relationship.teacher_id,
                relationship_type: relationship.relationship_type,
                status: relationship.status,
                assigned_at: relationship.assigned_at
            }
        });
    } catch (error) {
        await transaction.rollback();
        console.error('Error assigning teacher to admin:', error);
        res.status(500).json({
            message: 'Error assigning teacher to admin',
            error: error.message
        });
    }
};

// Remove teacher from admin
const removeTeacherFromAdmin = async (req, res) => {
    const transaction = await sequelize.transaction();
    
    try {
        const { admin_id, teacher_id } = req.params;

        // Find the relationship
        const relationship = await AdminTeacherRelationship.findOne({
            where: { admin_id, teacher_id },
            transaction
        });

        if (!relationship) {
            await transaction.rollback();
            return res.status(404).json({ message: 'Relationship not found' });
        }

        // Check if teacher has classes managed by this admin
        const managedClasses = await Classes.count({
            where: { 
                teacher_id,
                teacher_admin_id: admin_id
            },
            transaction
        });

        if (managedClasses > 0) {
            // Reassign classes to Super Admin
            await Classes.update(
                { 
                    teacher_admin_id: null,
                    teacher_admin_name: null
                },
                { 
                    where: { 
                        teacher_id,
                        teacher_admin_id: admin_id
                    },
                    transaction 
                }
            );
            console.log(`Reassigned ${managedClasses} classes to Super Admin`);
        }

        // Remove the relationship
        await relationship.destroy({ transaction });

        await transaction.commit();

        res.json({
            message: 'Teacher removed from admin successfully',
            details: {
                removedRelationship: true,
                reassignedClasses: managedClasses
            }
        });
    } catch (error) {
        await transaction.rollback();
        console.error('Error removing teacher from admin:', error);
        res.status(500).json({
            message: 'Error removing teacher from admin',
            error: error.message
        });
    }
};

// Get all teachers assigned to an admin
const getTeachersForAdmin = async (req, res) => {
    try {
        const { admin_id } = req.params;

        const relationships = await AdminTeacherRelationship.findAll({
            where: { 
                admin_id,
                status: 'active'
            },
            include: [{
                model: User,
                as: 'teacher',
                attributes: ['id', 'name', 'email', 'phone', 'status'],
                include: [{
                    model: TeacherDetail,
                    as: 'teacherDetail',
                    attributes: ['subjects', 'qualification', 'experience']
                }]
            }],
            order: [['assigned_at', 'DESC']]
        });

        const teachers = relationships.map(rel => ({
            relationship_id: rel.id,
            relationship_type: rel.relationship_type,
            assigned_at: rel.assigned_at,
            teacher: rel.teacher
        }));

        res.json(teachers);
    } catch (error) {
        console.error('Error fetching teachers for admin:', error);
        res.status(500).json({
            message: 'Error fetching teachers for admin',
            error: error.message
        });
    }
};

// Get all admins for a teacher
const getAdminsForTeacher = async (req, res) => {
    try {
        const { teacher_id } = req.params;

        const relationships = await AdminTeacherRelationship.findAll({
            where: { 
                teacher_id,
                status: 'active'
            },
            include: [{
                model: User,
                as: 'admin',
                attributes: ['id', 'name', 'email', 'role', 'status']
            }],
            order: [['assigned_at', 'DESC']]
        });

        const admins = relationships.map(rel => ({
            relationship_id: rel.id,
            relationship_type: rel.relationship_type,
            assigned_at: rel.assigned_at,
            admin: rel.admin
        }));

        res.json(admins);
    } catch (error) {
        console.error('Error fetching admins for teacher:', error);
        res.status(500).json({
            message: 'Error fetching admins for teacher',
            error: error.message
        });
    }
};

// Get all admin-teacher relationships
const getAllRelationships = async (req, res) => {
    try {
        const relationships = await AdminTeacherRelationship.findAll({
            where: { status: 'active' },
            include: [
                {
                    model: User,
                    as: 'admin',
                    attributes: ['id', 'name', 'email', 'role']
                },
                {
                    model: User,
                    as: 'teacher',
                    attributes: ['id', 'name', 'email', 'status']
                }
            ],
            order: [['created_at', 'DESC']]
        });

        const formattedRelationships = relationships.map(rel => ({
            id: rel.id,
            admin: rel.admin,
            teacher: rel.teacher,
            relationship_type: rel.relationship_type,
            status: rel.status,
            assigned_at: rel.assigned_at,
            created_at: rel.created_at
        }));

        res.json(formattedRelationships);
    } catch (error) {
        console.error('Error fetching all relationships:', error);
        res.status(500).json({
            message: 'Error fetching all relationships',
            error: error.message
        });
    }
};

module.exports = {
    assignTeacherToAdmin,
    removeTeacherFromAdmin,
    getTeachersForAdmin,
    getAdminsForTeacher,
    getAllRelationships
}; 