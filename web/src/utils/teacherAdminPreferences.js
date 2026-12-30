const STORAGE_PREFIX = 'teacher_admin_prefs_v1';

export const DEFAULT_TEACHER_ADMIN_PREFS = {
    // Live Recording Storage Defaults
    defaultRecordingPath: '',
    appendDateSubfolder: true,
    defaultRecordingPartPrefix: 'Part',
    autoPublishRecordings: true,
    defaultSaveLocalCopy: false,

    // Live Class Studio & Chat Defaults
    defaultVideoQuality: '720p', // '480p' | '720p' | '1080p'
    defaultNotifyStudentsOnLive: true,
    defaultChatPolicy: 'everyone', // 'everyone' | 'staff_only' | 'students_only' | 'disabled'
    defaultAllowStudentAttachments: true,

    // MCQ Question Paper Defaults
    defaultPaperLanguage: 'sinhala', // 'sinhala' | 'english' | 'mixed'
    defaultMcqCount: 50,
};

export const getStoredAuthUser = () => {
    try {
        const raw = sessionStorage.getItem('user') || localStorage.getItem('user');
        return raw ? JSON.parse(raw) : {};
    } catch {
        return {};
    }
};

export const getStoredAuthToken = () => {
    try {
        return sessionStorage.getItem('token') || localStorage.getItem('token') || '';
    } catch {
        return '';
    }
};

const getStorageKey = (userId) => {
    const resolvedId = userId || getStoredAuthUser()?.id || getStoredAuthUser()?.userId || 'default';
    return `${STORAGE_PREFIX}_${resolvedId}`;
};

export const sanitizeRelativeFolderPath = (rawPath = '') => {
    return String(rawPath || '')
        .replace(/\\/g, '/')
        .split('/')
        .map((seg) => seg.trim().replace(/[^a-zA-Z0-9._\-\s]/g, ''))
        .filter((seg) => seg && seg !== '.' && seg !== '..')
        .join('/');
};

export const getTeacherAdminSettings = (userId) => {
    try {
        const key = getStorageKey(userId);
        const raw = localStorage.getItem(key) || localStorage.getItem(STORAGE_PREFIX);
        if (!raw) return { ...DEFAULT_TEACHER_ADMIN_PREFS };
        const parsed = JSON.parse(raw);
        return {
            ...DEFAULT_TEACHER_ADMIN_PREFS,
            ...(parsed && typeof parsed === 'object' ? parsed : {}),
            defaultRecordingPath: sanitizeRelativeFolderPath(parsed?.defaultRecordingPath || ''),
            defaultMcqCount: Math.max(1, Math.min(200, Number(parsed?.defaultMcqCount) || 50)),
        };
    } catch {
        return { ...DEFAULT_TEACHER_ADMIN_PREFS };
    }
};

export const saveTeacherAdminSettings = (prefs, userId) => {
    const merged = {
        ...DEFAULT_TEACHER_ADMIN_PREFS,
        ...(prefs || {}),
        defaultRecordingPath: sanitizeRelativeFolderPath(prefs?.defaultRecordingPath || ''),
        defaultRecordingPartPrefix: String(prefs?.defaultRecordingPartPrefix || 'Part').trim() || 'Part',
        defaultMcqCount: Math.max(1, Math.min(200, Number(prefs?.defaultMcqCount) || 50)),
    };
    try {
        const key = getStorageKey(userId);
        const serialized = JSON.stringify(merged);
        localStorage.setItem(key, serialized);
        localStorage.setItem(STORAGE_PREFIX, serialized);
    } catch (err) {
        console.warn('Could not persist Teacher Admin preferences:', err);
    }
    return merged;
};

export const resetTeacherAdminSettings = (userId) => {
    return saveTeacherAdminSettings({ ...DEFAULT_TEACHER_ADMIN_PREFS }, userId);
};

export const resolveRecordingSavePath = (prefs, classId = 'class', dateStr) => {
    const safePrefs = prefs || getTeacherAdminSettings();
    const today = dateStr || new Date().toISOString().split('T')[0];
    const base = sanitizeRelativeFolderPath(safePrefs.defaultRecordingPath || '');
    if (base) {
        return safePrefs.appendDateSubfolder ? `${base}/${today}` : base;
    }
    const safeClass = sanitizeRelativeFolderPath(classId) || 'class';
    return safePrefs.appendDateSubfolder ? `${safeClass}/${today}` : safeClass;
};
