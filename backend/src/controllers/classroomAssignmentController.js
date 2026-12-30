const { Classes, User, StudentDetail, TeacherDetail, TeacherAdminDetail, Notification } = require('../models');

// Assign classroom to a class and send notifications
const assignClassroom = async (req, res) => {
  try {
    const {
      classId,
      className,
      classroom,
      building,
      floor,
      capacity,
      equipment,
      notes,
      notifications
    } = req.body;

    const subAdminId = req.user.id;
    const subAdminName = req.user.name;

    // Validate that the user is a sub admin or super admin (or authorized custom admin)
    if (!['subAdmin', 'superAdmin'].includes(req.user.role) && !req.user.customType) {
      return res.status(403).json({ message: 'Only sub admins and super admins can assign classrooms' });
    }

    // Find the class
    const classData = await Classes.findOne({
      where: { class_id: classId }
    });

    if (!classData) {
      return res.status(404).json({ message: 'Class not found' });
    }

    // Update class with classroom information
    await classData.update({
      classroom: classroom,
      building: building,
      floor: floor,
      capacity: capacity,
      equipment: equipment,
      classroom_notes: notes,
      assigned_by: subAdminId,
      assigned_at: new Date()
    });

    // Get Socket.IO instance
    const io = req.app.get('io');

    const notificationSettings = notifications || {};
    const assignmentTitle = `Classroom Assigned: ${className || classData.class_name}`;
    const assignmentMessage =
      notificationSettings.message ||
      `Classroom ${classroom}${building ? ` (${building}${floor ? `, ${floor}` : ''})` : ''} has been assigned to ${className || classData.class_name} by ${subAdminName}.`;

    // Prepare notification data
    const notificationData = {
      type: 'classroom_assigned',
      classId: classId,
      className: className || classData.class_name,
      classroom: classroom,
      building: building,
      floor: floor,
      assignedBy: subAdminName,
      message: assignmentMessage,
      timestamp: new Date()
    };

    const recipientUsers = new Map();

    // Send notifications based on settings
    if (notificationSettings.students) {
      const students = await User.findAll({
        where: { role: 'student', status: 'active' },
        include: [{
          model: StudentDetail,
          as: 'studentDetail'
        }]
      });

      students.forEach(student => {
        recipientUsers.set(student.id, { user: student, recipientType: 'student' });
      });
    }

    if (notificationSettings.teachers) {
      const teachers = await User.findAll({
        where: { role: 'teacher', status: 'active' },
        include: [{
          model: TeacherDetail,
          as: 'teacherDetail'
        }]
      });

      teachers.forEach(teacher => {
        recipientUsers.set(teacher.id, { user: teacher, recipientType: 'teacher' });
      });
    }

    if (notificationSettings.teacherAdmins) {
      const teacherAdmins = await User.findAll({
        where: { role: 'teachersAdmin', status: 'active' },
        include: [{
          model: TeacherAdminDetail,
          as: 'teacherAdminDetail'
        }]
      });

      teacherAdmins.forEach(teacherAdmin => {
        recipientUsers.set(teacherAdmin.id, { user: teacherAdmin, recipientType: 'teacherAdmin' });
      });
    }

    // Also notify active subAdmins and superAdmins (other than the actor)
    const adminPeers = await User.findAll({
      where: { role: ['subAdmin', 'superAdmin'], status: 'active' },
      attributes: ['id', 'email', 'role']
    });
    adminPeers.forEach(admin => {
      if (admin.id !== subAdminId) {
        recipientUsers.set(admin.id, { user: admin, recipientType: admin.role });
      }
    });

    // Persist to notifications table and emit real-time events
    for (const { user: recipient, recipientType } of recipientUsers.values()) {
      try {
        const saved = await Notification.create({
          user_id: recipient.id,
          title: assignmentTitle,
          message: assignmentMessage,
          type: 'info',
          read_status: false,
          email_sent: false,
          sender_id: subAdminId,
          sender_email: req.user.email || null
        });

        if (io && recipient.email) {
          io.to(`user_${recipient.email}`).emit('classroom_assignment', {
            ...notificationData,
            recipientType
          });
          io.to(recipient.email).emit('newNotification', {
            id: saved.id,
            user_id: saved.user_id,
            title: saved.title,
            message: saved.message,
            type: saved.type,
            sender_id: saved.sender_id,
            sender_email: saved.sender_email,
            created_at: saved.created_at,
            read_status: false
          });
        }
      } catch (notifErr) {
        console.warn(`Could not save classroom notification for ${recipient.id}:`, notifErr.message);
      }
    }

    // Also emit to all users for real-time updates
    io.emit('classroom_assignment_update', {
      classId: classId,
      classroom: classroom,
      building: building,
      floor: floor
    });

    res.json({
      message: 'Classroom assigned successfully and notifications sent',
      assignment: {
        classId: classId,
        className: className,
        classroom: classroom,
        building: building,
        floor: floor,
        capacity: capacity,
        equipment: equipment,
        notes: notes,
        assignedBy: subAdminName,
        assignedAt: new Date()
      }
    });

  } catch (error) {
    console.error('Error assigning classroom:', error);
    res.status(500).json({ message: 'Error assigning classroom', error: error.message });
  }
};

// Get classroom assignments for a class
const getClassroomAssignment = async (req, res) => {
  try {
    const { classId } = req.params;

    const classData = await Classes.findOne({
      where: { class_id: classId },
      attributes: ['id', 'class_id', 'class_name', 'classroom', 'building', 'floor', 'capacity', 'equipment', 'classroom_notes', 'assigned_by', 'assigned_at']
    });

    if (!classData) {
      return res.status(404).json({ message: 'Class not found' });
    }

    res.json({
      assignment: classData
    });

  } catch (error) {
    console.error('Error getting classroom assignment:', error);
    res.status(500).json({ message: 'Error getting classroom assignment', error: error.message });
  }
};

// Get all classroom assignments
const getAllClassroomAssignments = async (req, res) => {
  try {
    const assignments = await Classes.findAll({
      where: {
        classroom: {
          [require('sequelize').Op.not]: null
        }
      },
      attributes: ['id', 'class_id', 'class_name', 'classroom', 'building', 'floor', 'capacity', 'equipment', 'classroom_notes', 'assigned_by', 'assigned_at'],
      order: [['assigned_at', 'DESC']]
    });

    res.json({
      assignments: assignments
    });

  } catch (error) {
    console.error('Error getting all classroom assignments:', error);
    res.status(500).json({ message: 'Error getting classroom assignments', error: error.message });
  }
};

// Release classroom when class is finished
const releaseClassroom = async (req, res) => {
  try {
    const { classId } = req.params;
    const { reason = 'Class finished' } = req.body;

    // Find the class
    const classData = await Classes.findOne({
      where: { class_id: classId }
    });

    if (!classData) {
      return res.status(404).json({ message: 'Class not found' });
    }

    // Check if class has a classroom assigned
    if (!classData.classroom) {
      return res.status(400).json({ message: 'No classroom assigned to this class' });
    }

    // Store classroom info before releasing
    const releasedClassroom = {
      classroom: classData.classroom,
      building: classData.building,
      floor: classData.floor,
      capacity: classData.capacity,
      equipment: classData.equipment,
      classroom_notes: classData.classroom_notes,
      assigned_by: classData.assigned_by,
      assigned_at: classData.assigned_at,
      released_at: new Date(),
      release_reason: reason
    };

    // Clear classroom assignment
    await classData.update({
      classroom: null,
      building: null,
      floor: null,
      capacity: null,
      equipment: null,
      classroom_notes: null,
      assigned_by: null,
      assigned_at: null
    });

    // Get Socket.IO instance
    const io = req.app.get('io');

    // Send notification about classroom release
    const notificationData = {
      type: 'classroom_released',
      classId: classId,
      className: classData.class_name,
      classroom: releasedClassroom.classroom,
      building: releasedClassroom.building,
      floor: releasedClassroom.floor,
      reason: reason,
      releasedAt: new Date(),
      message: `Classroom ${releasedClassroom.classroom} has been released from ${classData.class_name}`
    };

    // Notify all users about classroom availability
    io.emit('classroom_released', notificationData);

    // Also emit to specific rooms for targeted notifications
    io.to('super_admin_room').emit('classroom_available', {
      ...notificationData,
      recipientType: 'superAdmin'
    });

    io.to('sub_admin_room').emit('classroom_available', {
      ...notificationData,
      recipientType: 'subAdmin'
    });

    res.json({
      message: 'Classroom released successfully',
      releasedClassroom: {
        classId: classId,
        className: classData.class_name,
        classroom: releasedClassroom.classroom,
        building: releasedClassroom.building,
        floor: releasedClassroom.floor,
        reason: reason,
        releasedAt: new Date()
      }
    });

  } catch (error) {
    console.error('Error releasing classroom:', error);
    res.status(500).json({ message: 'Error releasing classroom', error: error.message });
  }
};

// Auto-release classroom when class status changes to 'finished'
const autoReleaseClassroom = async (classId, reason = 'Class finished') => {
  try {
    const classData = await Classes.findOne({
      where: { class_id: classId }
    });

    if (!classData || !classData.classroom) {
      return; // No classroom to release
    }

    // Store classroom info before releasing
    const releasedClassroom = {
      classroom: classData.classroom,
      building: classData.building,
      floor: classData.floor,
      capacity: classData.capacity,
      equipment: classData.equipment,
      classroom_notes: classData.classroom_notes,
      assigned_by: classData.assigned_by,
      assigned_at: classData.assigned_at,
      released_at: new Date(),
      release_reason: reason
    };

    // Clear classroom assignment
    await classData.update({
      classroom: null,
      building: null,
      floor: null,
      capacity: null,
      equipment: null,
      classroom_notes: null,
      assigned_by: null,
      assigned_at: null
    });

    console.log(`Classroom ${releasedClassroom.classroom} automatically released from class ${classId}`);

    return releasedClassroom;

  } catch (error) {
    console.error('Error in auto-release classroom:', error);
    throw error;
  }
};

module.exports = {
  assignClassroom,
  getClassroomAssignment,
  getAllClassroomAssignments,
  releaseClassroom,
  autoReleaseClassroom
}; 