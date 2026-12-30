const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User, SubAdminDetail, StudentDetail, TeacherDetail, DeviceChangeRequest } = require('../models');
const { isCustomRole, findCustomTypeDefinition } = require('../utils/customRoles');

const parseFallbackDeviceName = (userAgent = '') => {
  const ua = String(userAgent || '');
  let os = 'Unknown OS';
  if (/Windows NT/i.test(ua)) os = 'Windows';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  return `${os} • ${browser}`;
};

const login = async (req, res) => {
  try {
    console.log('=== Login Request ===');
    console.log('Request body:', { ...req.body, password: req.body?.password ? '[REDACTED]' : undefined });

    const { email, password, device_id, device_name } = req.body;

    if (!email || !password) {
      console.log('Missing credentials:', { email: !!email, password: !!password });
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    console.log('Finding user with email:', normalizedEmail);
    const user = await User.findOne({ 
      where: User.sequelize.where(
        User.sequelize.fn('LOWER', User.sequelize.col('User.email')),
        normalizedEmail
      ),
      include: [{
        model: SubAdminDetail,
        as: 'subAdminDetail'
      }]
    });

    if (!user) {
      console.log('User not found for email:', email);
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    console.log('User found:', {
      id: user.id,
      email: user.email,
      role: user.role
    });

    console.log('Verifying password...');
    const isValidPassword = await bcrypt.compare(password, user.password);
    console.log('Password validation result:', isValidPassword);

    if (!isValidPassword) {
      console.log('Invalid password for user:', email);
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    if (user.status === 'blocked' || user.status === 'inactive') {
      console.log('Blocked/inactive user attempted login:', email);
      return res.status(403).json({
        success: false,
        message: 'Your account has been blocked by the administrator. Please contact support.'
      });
    }

    let customType = null;
    if (isCustomRole(user.role)) {
      customType = await findCustomTypeDefinition(user.role, user.custom_type_key);
      if (!customType) {
        return res.status(403).json({
          success: false,
          message: 'Your role type is no longer active. Please contact the administrator.'
        });
      }
    }

    // Single-device restriction for students only
    let resolvedStudentDeviceId = null;
    let resolvedStudentDeviceName = null;
    let resolvedStudentSessionId = null;
    if (user.role === 'student') {
      const incomingDeviceId = String(device_id || '').trim();
      const incomingDeviceName =
        String(device_name || '').trim() || parseFallbackDeviceName(req.get('User-Agent'));

      if (!incomingDeviceId) {
        return res.status(400).json({
          success: false,
          message: 'Device verification failed. Please refresh the page and try signing in again.'
        });
      }

      const studentDetail = await StudentDetail.findOne({
        where: { user_id: user.id }
      });

      if (studentDetail) {
        const registeredId = studentDetail.registered_device_id
          ? String(studentDetail.registered_device_id).trim()
          : '';

        if (!registeredId) {
          // First login (or after Teacher's Admin reset): bind this device
          resolvedStudentSessionId = crypto.randomUUID();
          studentDetail.registered_device_id = incomingDeviceId;
          studentDetail.registered_device_name = incomingDeviceName;
          studentDetail.device_registered_at = new Date();
          studentDetail.active_session_id = resolvedStudentSessionId;
          await studentDetail.save();
          resolvedStudentDeviceId = incomingDeviceId;
          resolvedStudentDeviceName = incomingDeviceName;
        } else if (registeredId !== incomingDeviceId) {
          // Attempting login from a different device -> block and allow requesting Teacher's Admin approval
          const pendingRequest = await DeviceChangeRequest.findOne({
            where: {
              student_id: user.id,
              status: 'pending'
            },
            order: [['created_at', 'DESC']]
          });

          return res.status(403).json({
            success: false,
            deviceRestricted: true,
            registeredDeviceName: studentDetail.registered_device_name || 'Another registered device',
            currentDeviceName: incomingDeviceName,
            hasPendingRequest: Boolean(pendingRequest),
            pendingRequest: pendingRequest
              ? {
                  id: pendingRequest.id,
                  new_device_name: pendingRequest.new_device_name,
                  reason: pendingRequest.reason,
                  created_at: pendingRequest.created_at
                }
              : null,
            message:
              "Your student account is linked to another device. Only one device is allowed per student. To switch to this device, submit a device change request to your Teacher's Admin."
          });
        } else {
          resolvedStudentSessionId = crypto.randomUUID();
          studentDetail.active_session_id = resolvedStudentSessionId;
          await studentDetail.save();
          resolvedStudentDeviceId = registeredId;
          resolvedStudentDeviceName = studentDetail.registered_device_name || incomingDeviceName;
        }

        // Immediately sign out any older open session/browser for this student
        const io = req.app.get('io');
        if (io && user.email) {
          io.to(user.email).emit('account_blocked', {
            deviceRevoked: true,
            approvedDeviceId: resolvedStudentDeviceId,
            activeSessionId: resolvedStudentSessionId,
            message: 'Your student account was signed in on another tab or session. Only one active session is allowed.'
          });
        }
      }
    }

    console.log('Generating JWT token...');
    const tokenPayload = {
      id: user.id,
      email: user.email,
      role: user.role,
      ...(resolvedStudentDeviceId ? { device_id: resolvedStudentDeviceId } : {}),
      ...(resolvedStudentSessionId ? { session_id: resolvedStudentSessionId } : {})
    };
    const token = jwt.sign(
      tokenPayload,
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '24h' }
    );

    // Log the login activity
    const ActivityService = require('../services/activityService');
    await ActivityService.logLogin(
      user.id,
      user.name,
      user.role,
      req.ip,
      req.get('User-Agent')
    );

    // Prepare user data for response
    const userData = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      ...(resolvedStudentDeviceName ? { registered_device_name: resolvedStudentDeviceName } : {}),
      ...(resolvedStudentSessionId ? { active_session_id: resolvedStudentSessionId } : {}),
      ...(customType ? { custom_type_key: user.custom_type_key, customType } : {})
    };

    // Attach profile picture path for all roles (SubAdmin, Teacher, Student, SuperAdmin, Teacher's Admin)
    let resolvedPhoto = user.profile_image_path || null;
    if (!resolvedPhoto && user.role === 'subAdmin' && user.subAdminDetail?.profile_picture_path) {
      resolvedPhoto = user.subAdminDetail.profile_picture_path;
    }
    if (!resolvedPhoto && user.role === 'teacher' && TeacherDetail) {
      const td = await TeacherDetail.findOne({ where: { user_id: user.id }, attributes: ['profile_picture'], raw: true });
      if (td?.profile_picture) resolvedPhoto = td.profile_picture;
    }
    if (user.role === 'student' && StudentDetail) {
      const sd = await StudentDetail.findOne({ where: { user_id: user.id }, attributes: ['profile_picture', 'student_type'], raw: true });
      if (!resolvedPhoto && sd?.profile_picture) resolvedPhoto = sd.profile_picture;
      userData.student_type = sd?.student_type === 'online' ? 'online' : 'physical';
    }
    if (resolvedPhoto) {
      const cleanPhoto = String(resolvedPhoto).replace(/\\/g, '/').replace(/^\/+/, '');
      userData.profile_picture_path = cleanPhoto;
      userData.profile_image_path = cleanPhoto;
    }

    const response = {
      success: true,
      token,
      user: userData
    };

    console.log('Sending successful response');
    return res.json(response);

  } catch (error) {
    console.error('Login error:', error);
    console.error('Error stack:', error.stack);
    console.error('Error details:', {
      message: error.message,
      code: error.code,
      name: error.name
    });

    return res.status(500).json({
      success: false,
      message: 'Error during login',
      error: process.env.NODE_ENV === 'development' ? {
        message: error.message,
        code: error.code,
        stack: error.stack
      } : undefined
    });
  }
};

const logout = async (req, res) => {
  try {
    console.log('=== Logout Request ===');
    console.log('User ID:', req.user.id);
    console.log('User Role:', req.user.role);

    // Log the logout activity
    const ActivityService = require('../services/activityService');
    await ActivityService.logLogout(
      req.user.id,
      req.user.name || 'Unknown User',
      req.user.role,
      req.ip,
      req.get('User-Agent')
    );

    console.log('Logout successful for user:', req.user.id);
    return res.json({
      success: true,
      message: 'Logged out successfully'
    });

  } catch (error) {
    console.error('Logout error:', error);
    return res.status(500).json({
      success: false,
      message: 'Error during logout',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

module.exports = {
  login,
  logout
}; 