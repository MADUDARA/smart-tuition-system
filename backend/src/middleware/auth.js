const jwt = require('jsonwebtoken');
const { isCustomRole, findCustomTypeDefinition, hasRoutePermission } = require('../utils/customRoles');

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      code: 'TOKEN_MISSING',
      message: 'Authentication token required'
    });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key', async (err, user) => {
    if (err) {
      const isExpired = err.name === 'TokenExpiredError';
      return res.status(401).json({
        success: false,
        code: isExpired ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID',
        tokenExpired: isExpired,
        tokenInvalid: !isExpired,
        message: isExpired
          ? 'Your session has expired. Please log in again.'
          : 'Invalid authentication token. Please log in again.'
      });
    }

    try {
      const { User } = require('../models');
      const dbUser = await User.findByPk(user.id, {
        attributes: ['id', 'name', 'email', 'role', 'custom_type_key', 'status']
      });

      if (!dbUser) {
        return res.status(401).json({
          success: false,
          code: 'ACCOUNT_NOT_FOUND',
          message: 'Account not found. Please log in again.'
        });
      }

      if (dbUser.status === 'blocked' || dbUser.status === 'inactive') {
        return res.status(403).json({
          success: false,
          blocked: true,
          message: 'Your account has been blocked by the administrator. Please contact support.'
        });
      }

      // Enforce strict single-device & single-session restriction for students
      if (dbUser.role === 'student') {
        const { StudentDetail } = require('../models');
        const studentDetail = await StudentDetail.findOne({
          where: { user_id: dbUser.id },
          attributes: ['registered_device_id', 'active_session_id']
        });

        if (studentDetail) {
          const registeredId = studentDetail.registered_device_id ? String(studentDetail.registered_device_id).trim() : '';
          const tokenDeviceId = user.device_id ? String(user.device_id).trim() : '';
          const activeSessionId = studentDetail.active_session_id ? String(studentDetail.active_session_id).trim() : '';
          const tokenSessionId = user.session_id ? String(user.session_id).trim() : '';

          if (!registeredId) {
            return res.status(403).json({
              success: false,
              blocked: true,
              deviceRevoked: true,
              message: "Your registered device was reset or needs verification. Please sign in again."
            });
          }

          if (!tokenDeviceId || registeredId !== tokenDeviceId) {
            return res.status(403).json({
              success: false,
              blocked: true,
              deviceRevoked: true,
              message: "Your session ended because this account is linked to another device."
            });
          }

          if (activeSessionId && (!tokenSessionId || activeSessionId !== tokenSessionId)) {
            return res.status(403).json({
              success: false,
              blocked: true,
              deviceRevoked: true,
              message: 'Your session ended because a newer login session was started for your account.'
            });
          }
        }
      }

      let customType = null;
      if (isCustomRole(dbUser.role)) {
        customType = await findCustomTypeDefinition(dbUser.role, dbUser.custom_type_key);
        if (!customType) {
          return res.status(403).json({
            success: false,
            message: 'Your role type is no longer active. Please contact the administrator.'
          });
        }
      }

      req.user = {
        ...user,
        id: dbUser.id,
        name: dbUser.name,
        email: dbUser.email,
        role: dbUser.role,
        custom_type_key: dbUser.custom_type_key || null,
        status: dbUser.status,
        customType,
        permissions: customType ? customType.permissions : null,
      };
      next();
    } catch (dbErr) {
      console.error('Error verifying user status in authenticateToken:', dbErr);
      return res.status(500).json({ message: 'Authentication verification failed' });
    }
  });
};

const authorizeSubAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  if (!['subAdmin', 'superAdmin', 'teachersAdmin'].includes(req.user.role)) {
    if (req.user.customType && hasRoutePermission(req, req.user.customType.permissions)) {
      return next();
    }
    return res.status(403).json({ message: 'Access denied. Admin role required.' });
  }

  next();
};

const authorizeStudent = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  if (req.user.role !== 'student') {
    return res.status(403).json({ message: 'Access denied. Student role required.' });
  }

  next();
};

const authorizeTeacherAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  if (req.user.role !== 'teachersAdmin') {
    return res.status(403).json({ message: 'Access denied. Teacher Admin role required.' });
  }

  next();
};

const authorizeRoles = (allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      // Allow custom types on general admin/staff routes (never on superAdmin-only routes)
      const allowsNonSuperAdmin = allowedRoles.some((r) => r !== 'superAdmin');
      if (allowsNonSuperAdmin && req.user.customType && hasRoutePermission(req, req.user.customType.permissions)) {
        return next();
      }
      return res.status(403).json({ 
        message: `Access denied. Required roles: ${allowedRoles.join(', ')}` 
      });
    }

    next();
  };
};

module.exports = {
  authenticateToken,
  authorizeSubAdmin,
  authorizeStudent,
  authorizeTeacherAdmin,
  authorizeRoles
}; 