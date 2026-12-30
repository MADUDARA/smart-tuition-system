/**
 * Centralized real-time data synchronization utility & Express middleware.
 *
 * Automatically broadcasts lightweight `data:updated` Socket.IO events whenever
 * any mutating API endpoint (POST, PUT, PATCH, DELETE) completes with a 2xx
 * response, tagged with the affected domain entities so connected portals
 * (Teacher's Admin, Teacher, Super Admin, Sub Admin, Student) silently refresh
 * only the data they display without requiring manual page reloads.
 */

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// Routes that are POST-based reads/auth checks and should not trigger data sync
const IGNORED_PATH_PATTERNS = [
  /^\/api\/auth\/(login|logout|verify|refresh|forgot-password|reset-password)/i,
  /^\/api\/health/i,
];

// Map API route prefixes -> affected real-time entity channels
const ROUTE_ENTITY_MAP = [
  { prefix: '/api/students', entities: ['students', 'enrollments', 'classes', 'users', 'stats', 'activities'] },
  { prefix: '/api/enrollments', entities: ['enrollments', 'students', 'classes', 'qr', 'stats', 'activities'] },
  { prefix: '/api/classes', entities: ['classes', 'students', 'materials', 'stats', 'activities'] },
  { prefix: '/api/attendance', entities: ['attendance', 'students', 'stats', 'activities'] },
  { prefix: '/api/physical-class-qr', entities: ['attendance', 'qr', 'payments', 'stats'] },
  { prefix: '/api/qr', entities: ['attendance', 'qr', 'payments', 'stats'] },
  { prefix: '/api/payments', entities: ['payments', 'finance', 'students', 'qr', 'stats', 'activities'] },
  { prefix: '/api/student-payments', entities: ['payments', 'finance', 'students', 'qr', 'stats', 'activities'] },
  { prefix: '/api/stripe', entities: ['payments', 'finance', 'students', 'qr', 'stats', 'activities'] },
  { prefix: '/api/payhere', entities: ['payments', 'finance', 'students', 'qr', 'stats', 'activities'] },
  { prefix: '/api/financial', entities: ['finance', 'payments', 'stats'] },
  { prefix: '/api/free-cards', entities: ['free_cards', 'payments', 'students', 'qr', 'stats', 'activities'] },
  { prefix: '/api/student-access', entities: ['student_access', 'students', 'classes'] },
  { prefix: '/api/teachers', entities: ['teachers', 'classes', 'users', 'stats', 'activities'] },
  { prefix: '/api/teacher-admin-assignments', entities: ['teacher_admins', 'teachers', 'classes', 'students', 'stats'] },
  { prefix: '/api/admin-teacher-relationships', entities: ['teacher_admins', 'teachers', 'classes', 'students', 'stats'] },
  { prefix: '/api/teacher-admin', entities: ['teacher_admins', 'teachers', 'classes', 'students', 'stats'] },
  { prefix: '/api/teacher-requests', entities: ['teacher_requests', 'teachers', 'stats'] },
  { prefix: '/api/teacher', entities: ['teachers', 'classes', 'materials', 'stats'] },
  { prefix: '/api/sub-admin', entities: ['sub_admins', 'users', 'stats', 'activities'] },
  { prefix: '/api/super-admin', entities: ['users', 'stats', 'activities'] },
  { prefix: '/api/custom-accounts', entities: ['users', 'custom_accounts', 'stats'] },
  { prefix: '/api/users', entities: ['users', 'students', 'teachers', 'stats'] },
  { prefix: '/api/materials', entities: ['materials', 'classes'] },
  { prefix: '/api/question-papers', entities: ['materials', 'question_papers', 'classes', 'results'] },
  { prefix: '/api/classroom-assignments', entities: ['classrooms', 'classes', 'stats'] },
  { prefix: '/api/device-requests', entities: ['device_requests', 'students'] },
  { prefix: '/api/organization-settings', entities: ['organization_settings'] },
  { prefix: '/api/sub-admin-bank-accounts', entities: ['finance', 'payments'] },
  { prefix: '/api/bank-accounts', entities: ['bank_accounts', 'finance', 'payments'] },
  { prefix: '/api/notifications', entities: ['notifications'] },
  { prefix: '/api/comprehensive-notifications', entities: ['notifications'] },
];

const resolveEntitiesForPath = (rawUrl) => {
  const cleanPath = String(rawUrl || '').split('?')[0];
  for (const rule of ROUTE_ENTITY_MAP) {
    if (cleanPath === rule.prefix || cleanPath.startsWith(`${rule.prefix}/`)) {
      return rule.entities;
    }
  }
  return [];
};

const emitDataUpdated = (ioOrReq, entities = [], meta = {}) => {
  try {
    const io = ioOrReq && typeof ioOrReq.emit === 'function'
      ? ioOrReq
      : ioOrReq?.app?.get
        ? ioOrReq.app.get('io')
        : null;

    if (!io) return;

    const normalizedEntities = Array.from(
      new Set((Array.isArray(entities) ? entities : [entities]).filter(Boolean).map(String))
    );
    if (normalizedEntities.length === 0) return;

    const payload = {
      entities: normalizedEntities,
      action: meta.action || 'updated',
      method: meta.method || null,
      path: meta.path || null,
      actorId: meta.actorId || null,
      timestamp: new Date().toISOString(),
    };

    io.emit('data:updated', payload);
  } catch (err) {
    console.warn('realtimeSync emit warning:', err.message);
  }
};

/**
 * Express middleware that broadcasts `data:updated` after any successful 2xx
 * mutating request (POST / PUT / PATCH / DELETE).
 */
const realtimeSyncMiddleware = (req, res, next) => {
  const method = String(req.method || '').toUpperCase();
  if (!MUTATING_METHODS.has(method)) {
    return next();
  }

  const rawUrl = req.originalUrl || req.url || '';
  if (IGNORED_PATH_PATTERNS.some((re) => re.test(rawUrl))) {
    return next();
  }

  const entities = resolveEntitiesForPath(rawUrl);
  if (entities.length === 0) {
    return next();
  }

  res.on('finish', () => {
    if (res.statusCode >= 200 && res.statusCode < 300) {
      const actionMap = {
        POST: 'created',
        PUT: 'updated',
        PATCH: 'updated',
        DELETE: 'deleted',
      };
      emitDataUpdated(req, entities, {
        action: actionMap[method] || 'updated',
        method,
        path: String(rawUrl).split('?')[0],
        actorId: req.user?.id || null,
      });
    }
  });

  return next();
};

module.exports = {
  emitDataUpdated,
  realtimeSyncMiddleware,
  resolveEntitiesForPath,
};
