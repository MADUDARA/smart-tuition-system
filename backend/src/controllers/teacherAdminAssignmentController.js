const { User, AdminTeacherRelationship, TeacherDetail, TeacherAdminDetail } = require('../models');
const { Op } = require('sequelize');

const { notifySubAdminAction } = require('../services/subAdminAuditNotificationService');

// Assign one or multiple teacher admins to a teacher
const assignTeacherAdminToTeacher = async (req, res) => {
  try {
    const { teacherId, teacherAdminId, teacherAdminIds, relationshipType = 'direct' } = req.body;

    // Validate that the user has permission (sub admin or super admin)
    if (!['subAdmin', 'superAdmin'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Only sub admins and super admins can assign teacher admins' });
    }

    const adminIds = Array.from(
      new Set(
        (Array.isArray(teacherAdminIds) && teacherAdminIds.length > 0
          ? teacherAdminIds
          : teacherAdminId
            ? [teacherAdminId]
            : []
        )
          .map((id) => String(id || '').trim())
          .filter(Boolean)
      )
    );

    if (!teacherId || adminIds.length === 0) {
      return res.status(400).json({ message: 'Please select a teacher and at least one teacher admin' });
    }

    // Check if teacher exists and is actually a teacher
    const teacher = await User.findOne({
      where: { id: teacherId, role: 'teacher' },
      include: [{ model: TeacherDetail, as: 'teacherDetail' }]
    });

    if (!teacher) {
      return res.status(404).json({ message: 'Teacher not found' });
    }

    const io = req.app.get('io');
    const createdRelationships = [];
    const skippedNames = [];

    for (const adminId of adminIds) {
      const teacherAdmin = await User.findOne({
        where: { id: adminId, role: 'teachersAdmin' },
        include: [{ model: TeacherAdminDetail, as: 'teacherAdminDetail' }]
      });

      if (!teacherAdmin) {
        continue;
      }

      // Check existing relationship (active or inactive)
      const existingRelationship = await AdminTeacherRelationship.findOne({
        where: {
          admin_id: adminId,
          teacher_id: teacherId
        }
      });

      if (existingRelationship && existingRelationship.status === 'active') {
        skippedNames.push(teacherAdmin.name);
        continue;
      }

      let relationship;
      if (existingRelationship) {
        relationship = await existingRelationship.update({
          status: 'active',
          relationship_type: relationshipType,
          assigned_at: new Date()
        });
      } else {
        relationship = await AdminTeacherRelationship.create({
          admin_id: adminId,
          teacher_id: teacherId,
          relationship_type: relationshipType,
          status: 'active',
          assigned_at: new Date()
        });
      }

      if (io) {
        io.to(`user_${teacherAdmin.email}`).emit('teacher_assigned', {
          type: 'teacher_assigned',
          teacherId,
          teacherName: teacher.name,
          teacherEmail: teacher.email,
          assignedBy: req.user.name,
          assignedAt: new Date(),
          message: `Teacher ${teacher.name} has been assigned to you for management`
        });

        io.to(`user_${teacher.email}`).emit('teacher_admin_assigned', {
          type: 'teacher_admin_assigned',
          teacherAdminId: adminId,
          teacherAdminName: teacherAdmin.name,
          teacherAdminEmail: teacherAdmin.email,
          assignedBy: req.user.name,
          assignedAt: new Date(),
          message: `You have been assigned to teacher admin ${teacherAdmin.name}`
        });
      }

      await notifySubAdminAction(req, {
        action: 'assigned',
        entityType: 'Teacher Admin',
        entityName: `${teacherAdmin.name} → ${teacher.name}`,
        details: `Assigned Teacher Admin ${teacherAdmin.name} to Teacher ${teacher.name}`,
        teacherIds: [teacherId],
      });

      createdRelationships.push({
        id: relationship.id,
        teacherId,
        teacherName: teacher.name,
        teacherAdminId: adminId,
        teacherAdminName: teacherAdmin.name,
        relationshipType,
        assignedAt: relationship.assigned_at
      });
    }

    if (createdRelationships.length === 0) {
      return res.status(400).json({
        message: skippedNames.length > 0
          ? `This teacher is already assigned to ${skippedNames.join(', ')}`
          : 'No valid teacher admins were selected'
      });
    }

    res.json({
      message: createdRelationships.length > 1
        ? `${createdRelationships.length} teacher admins assigned successfully`
        : 'Teacher admin assigned successfully',
      relationship: createdRelationships[0],
      relationships: createdRelationships
    });

  } catch (error) {
    console.error('Error assigning teacher admin to teacher:', error);
    res.status(500).json({ message: 'Error assigning teacher admin', error: error.message });
  }
};

// Remove teacher admin assignment from teacher
const removeTeacherAdminFromTeacher = async (req, res) => {
  try {
    const { relationshipId } = req.params;

    // Validate that the user has permission
    if (!['subAdmin', 'superAdmin'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Only sub admins and super admins can remove teacher admin assignments' });
    }

    // Find the relationship
    const relationship = await AdminTeacherRelationship.findOne({
      where: { id: relationshipId, status: 'active' },
      include: [
        { model: User, as: 'admin', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'teacher', attributes: ['id', 'name', 'email'] }
      ]
    });

    if (!relationship) {
      return res.status(404).json({ message: 'Assignment relationship not found' });
    }

    // Update status to inactive
    await relationship.update({ status: 'inactive' });

    // Get Socket.IO instance for notifications
    const io = req.app.get('io');

    // Send notification to teacher admin
    io.to(`user_${relationship.admin.email}`).emit('teacher_removed', {
      type: 'teacher_removed',
      teacherId: relationship.teacher.id,
      teacherName: relationship.teacher.name,
      removedBy: req.user.name,
      removedAt: new Date(),
      message: `Teacher ${relationship.teacher.name} has been removed from your management`
    });

    // Send notification to teacher
    io.to(`user_${relationship.teacher.email}`).emit('teacher_admin_removed', {
      type: 'teacher_admin_removed',
      teacherAdminId: relationship.admin.id,
      teacherAdminName: relationship.admin.name,
      removedBy: req.user.name,
      removedAt: new Date(),
      message: `You have been removed from teacher admin ${relationship.admin.name}`
    });

    await notifySubAdminAction(req, {
      action: 'removed assignment for',
      entityType: 'Teacher Admin',
      entityName: `${relationship.admin.name} → ${relationship.teacher.name}`,
      details: `Removed Teacher Admin ${relationship.admin.name} from Teacher ${relationship.teacher.name}`,
      teacherIds: [relationship.teacher.id],
    });

    res.json({
      message: 'Teacher admin assignment removed successfully',
      removedAssignment: {
        teacherId: relationship.teacher.id,
        teacherName: relationship.teacher.name,
        teacherAdminId: relationship.admin.id,
        teacherAdminName: relationship.admin.name,
        removedAt: new Date()
      }
    });

  } catch (error) {
    console.error('Error removing teacher admin assignment:', error);
    res.status(500).json({ message: 'Error removing teacher admin assignment', error: error.message });
  }
};

// Get all teacher admin assignments
const getAllTeacherAdminAssignments = async (req, res) => {
  try {
    const assignments = await AdminTeacherRelationship.findAll({
      where: { status: 'active' },
      include: [
        { 
          model: User, 
          as: 'admin', 
          attributes: ['id', 'name', 'email', 'role'],
          include: [{ model: TeacherAdminDetail, as: 'teacherAdminDetail' }]
        },
        { 
          model: User, 
          as: 'teacher', 
          attributes: ['id', 'name', 'email', 'role'],
          include: [{ model: TeacherDetail, as: 'teacherDetail' }]
        }
      ],
      order: [['assigned_at', 'DESC']]
    });

    res.json({
      assignments: assignments.map(assignment => ({
        id: assignment.id,
        teacherId: assignment.teacher.id,
        teacherName: assignment.teacher.name,
        teacherEmail: assignment.teacher.email,
        teacherAdminId: assignment.admin.id,
        teacherAdminName: assignment.admin.name,
        teacherAdminEmail: assignment.admin.email,
        relationshipType: assignment.relationship_type,
        assignedAt: assignment.assigned_at
      }))
    });

  } catch (error) {
    console.error('Error getting teacher admin assignments:', error);
    res.status(500).json({ message: 'Error getting teacher admin assignments', error: error.message });
  }
};

// Get assignments for a specific teacher
const getTeacherAssignments = async (req, res) => {
  try {
    const { teacherId } = req.params;

    const assignments = await AdminTeacherRelationship.findAll({
      where: { 
        teacher_id: teacherId,
        status: 'active'
      },
      include: [
        { 
          model: User, 
          as: 'admin', 
          attributes: ['id', 'name', 'email', 'role'],
          include: [{ model: TeacherAdminDetail, as: 'teacherAdminDetail' }]
        }
      ],
      order: [['assigned_at', 'DESC']]
    });

    res.json({
      teacherId: teacherId,
      assignments: assignments.map(assignment => ({
        id: assignment.id,
        teacherAdminId: assignment.admin.id,
        teacherAdminName: assignment.admin.name,
        teacherAdminEmail: assignment.admin.email,
        relationshipType: assignment.relationship_type,
        assignedAt: assignment.assigned_at
      }))
    });

  } catch (error) {
    console.error('Error getting teacher assignments:', error);
    res.status(500).json({ message: 'Error getting teacher assignments', error: error.message });
  }
};

// Get assignments for a specific teacher admin
const getTeacherAdminAssignments = async (req, res) => {
  try {
    const { teacherAdminId } = req.params;

    const assignments = await AdminTeacherRelationship.findAll({
      where: { 
        admin_id: teacherAdminId,
        status: 'active'
      },
      include: [
        { 
          model: User, 
          as: 'teacher', 
          attributes: ['id', 'name', 'email', 'role'],
          include: [{ model: TeacherDetail, as: 'teacherDetail' }]
        }
      ],
      order: [['assigned_at', 'DESC']]
    });

    res.json({
      teacherAdminId: teacherAdminId,
      assignments: assignments.map(assignment => ({
        id: assignment.id,
        teacherId: assignment.teacher.id,
        teacherName: assignment.teacher.name,
        teacherEmail: assignment.teacher.email,
        relationshipType: assignment.relationship_type,
        assignedAt: assignment.assigned_at
      }))
    });

  } catch (error) {
    console.error('Error getting teacher admin assignments:', error);
    res.status(500).json({ message: 'Error getting teacher admin assignments', error: error.message });
  }
};

// Get all active teachers (teachers can maintain multiple teacher admins)
const getAvailableTeachers = async (req, res) => {
  try {
    const activeRelationships = await AdminTeacherRelationship.findAll({
      where: { status: 'active' },
      attributes: ['teacher_id', 'admin_id']
    });

    const adminsByTeacher = new Map();
    for (const rel of activeRelationships) {
      const tid = String(rel.teacher_id);
      if (!adminsByTeacher.has(tid)) adminsByTeacher.set(tid, []);
      adminsByTeacher.get(tid).push(String(rel.admin_id));
    }

    const availableTeachers = await User.findAll({
      where: {
        role: 'teacher',
        status: { [Op.ne]: 'inactive' }
      },
      include: [{ model: TeacherDetail, as: 'teacherDetail' }],
      attributes: ['id', 'name', 'email', 'phone', 'status'],
      order: [['name', 'ASC']]
    });

    res.json({
      availableTeachers: availableTeachers.map(teacher => {
        const assignedAdminIds = adminsByTeacher.get(String(teacher.id)) || [];
        return {
          id: teacher.id,
          name: teacher.name,
          email: teacher.email,
          phone: teacher.phone,
          status: teacher.status,
          subjects: teacher.teacherDetail?.subjects || '',
          qualification: teacher.teacherDetail?.qualification || '',
          experience: teacher.teacherDetail?.experience || '',
          profile_picture: teacher.teacherDetail?.profile_picture || null,
          assignedAdminIds,
          assignedAdminCount: assignedAdminIds.length
        };
      })
    });

  } catch (error) {
    console.error('Error getting available teachers:', error);
    res.status(500).json({ message: 'Error getting available teachers', error: error.message });
  }
};

// Get available teacher admins
const getAvailableTeacherAdmins = async (req, res) => {
  try {
    const teacherAdmins = await User.findAll({
      where: { role: 'teachersAdmin' },
      include: [{ model: TeacherAdminDetail, as: 'teacherAdminDetail' }],
      attributes: ['id', 'name', 'email', 'phone', 'status']
    });

    res.json({
      teacherAdmins: teacherAdmins.map(admin => ({
        id: admin.id,
        name: admin.name,
        email: admin.email,
        phone: admin.phone,
        status: admin.status,
        specialization: admin.teacherAdminDetail?.specialization || '',
        experience: admin.teacherAdminDetail?.experience || ''
      }))
    });

  } catch (error) {
    console.error('Error getting teacher admins:', error);
    res.status(500).json({ message: 'Error getting teacher admins', error: error.message });
  }
};

module.exports = {
  assignTeacherAdminToTeacher,
  removeTeacherAdminFromTeacher,
  getAllTeacherAdminAssignments,
  getTeacherAssignments,
  getTeacherAdminAssignments,
  getAvailableTeachers,
  getAvailableTeacherAdmins
}; 