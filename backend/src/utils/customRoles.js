const { OrganizationSetting } = require('../models');

const isCustomRole = (role) => role === 'customAdmin' || role === 'customUser';

const getCategoryFromRole = (role) => {
    if (role === 'customAdmin') return 'admin';
    if (role === 'customUser') return 'user';
    return null;
};

const findCustomTypeDefinition = async (role, typeKey) => {
    const category = getCategoryFromRole(role);
    const cleanKey = String(typeKey || '').trim().toLowerCase();
    if (!category || !cleanKey) return null;

    const record = await OrganizationSetting.findByPk(1);
    if (!record) return null;

    const list =
        category === 'admin'
            ? record.custom_admin_types || []
            : record.custom_user_types || [];

    const match = Array.isArray(list)
        ? list.find((item) => item && item.key === cleanKey)
        : null;

    if (!match) return null;

    return {
        key: match.key,
        label: match.label,
        category,
        description: match.description || '',
        permissions: Array.isArray(match.permissions) && match.permissions.length > 0
            ? match.permissions
            : ['dashboard'],
    };
};

// Map backend route prefixes to the UI permission keys required to call them
const hasRoutePermission = (req, permissions = []) => {
    if (!Array.isArray(permissions) || permissions.length === 0) return false;
    const permSet = new Set(permissions);
    const url = String(req.originalUrl || req.baseUrl || '').toLowerCase();

    if (url.startsWith('/api/student-payments')) {
        return permSet.has('payments') || permSet.has('students');
    }
    if (url.startsWith('/api/free-cards')) {
        return permSet.has('payments') || permSet.has('students');
    }
    if (url.startsWith('/api/students') || url.startsWith('/api/enrollments')) {
        return permSet.has('students') || permSet.has('payments') || permSet.has('class');
    }
    if (url.startsWith('/api/teachers') || url.startsWith('/api/teacher-requests')) {
        return permSet.has('teachers') || permSet.has('students') || permSet.has('class');
    }
    if (url.startsWith('/api/teacher-admins') || url.startsWith('/api/teacher-admin-assignments')) {
        return permSet.has('teacher_admin') || permSet.has('teachers');
    }
    if (url.startsWith('/api/classes') || url.startsWith('/api/classrooms')) {
        return permSet.has('class') || permSet.has('payments') || permSet.has('students') || permSet.has('teachers');
    }
    if (url.startsWith('/api/reports')) {
        return permSet.has('reports');
    }
    if (url.startsWith('/api/stats') || url.startsWith('/api/sub-admins/stats') || url.startsWith('/api/sub-admins/dashboard')) {
        return permSet.has('dashboard') || permSet.has('reports');
    }
    if (url.startsWith('/api/notifications') || url.startsWith('/api/role-notifications') || url.startsWith('/api/comprehensive-notifications')) {
        return permSet.has('notifications') || permSet.has('dashboard');
    }

    return permSet.has('dashboard');
};

module.exports = {
    isCustomRole,
    getCategoryFromRole,
    findCustomTypeDefinition,
    hasRoutePermission,
};
