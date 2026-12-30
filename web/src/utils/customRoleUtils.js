export const CUSTOM_PERMISSION_OPTIONS = [
    { key: 'dashboard', label: 'Dashboard', description: 'Portal home and overview' },
    { key: 'students', label: 'Students', description: 'View and manage student records' },
    { key: 'teachers', label: 'Teachers', description: 'View and manage teacher records' },
    { key: 'teacher_admin', label: "Teacher's Admin", description: "Manage Teacher's Admin accounts" },
    { key: 'class', label: 'Classes', description: 'View and manage tuition classes' },
    { key: 'payments', label: 'Payments & Free Cards', description: 'Record fee payments, receipts, and free cards' },
    { key: 'reports', label: 'Reports', description: 'Access system and payment reports' },
    { key: 'notifications', label: 'Notifications', description: 'View and manage notifications' },
    { key: 'help', label: 'Help', description: 'Help and support documentation' },
];

export const PERMISSION_LABEL_MAP = CUSTOM_PERMISSION_OPTIONS.reduce((acc, item) => {
    acc[item.key] = item.label;
    return acc;
}, {});

export const PERMISSION_ROUTE_MAP = {
    dashboard: '/portal/dashboard',
    students: '/portal/students',
    teachers: '/portal/teachers',
    teacher_admin: '/portal/teacher-admin',
    class: '/portal/class',
    payments: '/portal/payments',
    reports: '/portal/reports',
    notifications: '/portal/notifications',
    help: '/portal/help',
};

export const isCustomRole = (role) =>
    role === 'customAdmin' || role === 'customUser';

export const isCustomAdminRole = (role) => role === 'customAdmin';

export const isCustomUserRole = (role) => role === 'customUser';

export const slugifyTypeKey = (raw) =>
    String(raw || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 36);

export const getCustomPortalLandingPath = (user) => {
    const perms = user?.customType?.permissions || [];
    if (perms.includes('dashboard')) return '/portal/dashboard';
    for (const opt of CUSTOM_PERMISSION_OPTIONS) {
        if (perms.includes(opt.key)) {
            return PERMISSION_ROUTE_MAP[opt.key];
        }
    }
    return '/portal/dashboard';
};
