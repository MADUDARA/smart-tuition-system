const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { OrganizationSetting } = require('../models');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { notifySubAdminAction } = require('../services/subAdminAuditNotificationService');

const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadsDir),
    filename: (req, file, cb) => {
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
        cb(null, `org-logo-${uniqueSuffix}${path.extname(file.originalname)}`);
    },
});

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (file.mimetype && file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed for the organization logo.'), false);
        }
    },
});

const cleanStringList = (input, fallback) => {
    if (!Array.isArray(input)) return fallback;
    const seen = new Set();
    const cleaned = [];
    for (const item of input) {
        const value = String(item || '').trim();
        if (!value) continue;
        const key = value.toLowerCase();
        if (!seen.has(key)) {
            seen.add(key);
            cleaned.push(value);
        }
    }
    return cleaned.length > 0 ? cleaned : fallback;
};

const cleanYearList = (input, fallback) => {
    if (!Array.isArray(input)) return fallback;
    const years = Array.from(
        new Set(
            input
                .map((y) => parseInt(y, 10))
                .filter((y) => Number.isInteger(y) && y >= 2020 && y <= 2100)
        )
    ).sort((a, b) => a - b);
    return years.length > 0 ? years : fallback;
};

const cleanClassrooms = (input, fallback) => {
    if (!Array.isArray(input)) return fallback;
    const cleaned = input
        .map((room, idx) => ({
            id: room.id || idx + 1,
            name: String(room.name || '').trim(),
            building: String(room.building || 'Main Building').trim(),
            floor: String(room.floor || '1st Floor').trim(),
            capacity: Math.max(1, parseInt(room.capacity, 10) || 30),
        }))
        .filter((room) => room.name.length > 0);
    return cleaned.length > 0 ? cleaned : fallback;
};

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

const cleanHexColor = (value, fallback) => {
    const str = String(value || '').trim();
    return HEX_COLOR_REGEX.test(str) ? str.toUpperCase() : fallback;
};

const cleanThemeMode = (input, fallback) => {
    const src = input && typeof input === 'object' ? input : {};
    return {
        navbarBg: cleanHexColor(src.navbarBg, fallback.navbarBg),
        sidebarBg: cleanHexColor(src.sidebarBg, fallback.sidebarBg),
        pageBg: cleanHexColor(src.pageBg, fallback.pageBg),
        cardBg: cleanHexColor(src.cardBg, fallback.cardBg),
        primaryColor: cleanHexColor(src.primaryColor, fallback.primaryColor),
        secondaryColor: cleanHexColor(src.secondaryColor, fallback.secondaryColor),
    };
};

const cleanThemeConfig = (input, fallback) => {
    const src = input && typeof input === 'object' ? input : {};
    return {
        light: cleanThemeMode(src.light, fallback.light),
        dark: cleanThemeMode(src.dark, fallback.dark),
    };
};

const ALLOWED_PERMISSIONS = [
    'dashboard',
    'students',
    'teachers',
    'teacher_admin',
    'class',
    'payments',
    'reports',
    'notifications',
    'help',
];

const slugifyTypeKey = (raw) =>
    String(raw || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 36);

const cleanCustomTypes = (input, category, fallback = []) => {
    if (!Array.isArray(input)) return fallback;
    const seen = new Set();
    const cleaned = [];
    for (const item of input) {
        if (!item || typeof item !== 'object') continue;
        const label = String(item.label || item.name || '').trim().slice(0, 60);
        if (!label) continue;
        const key = slugifyTypeKey(item.key || label);
        if (!key || key.length < 2 || seen.has(key)) continue;
        seen.add(key);

        const rawPerms = Array.isArray(item.permissions) ? item.permissions : ['dashboard'];
        const perms = Array.from(
            new Set(rawPerms.filter((p) => ALLOWED_PERMISSIONS.includes(p)))
        );
        if (perms.length === 0) perms.push('dashboard');

        cleaned.push({
            key,
            label,
            category,
            description: String(item.description || '').trim().slice(0, 200),
            permissions: perms,
        });
    }
    return cleaned;
};

const serializeSettings = (record) => {
    const defaults = OrganizationSetting.DEFAULTS;
    const raw = record ? record.toJSON() : defaults;
    return {
        organizationName: raw.organization_name || defaults.organization_name,
        organizationTagline: raw.organization_tagline || defaults.organization_tagline,
        organizationLogo: raw.organization_logo || null,
        supportEmail: raw.support_email || defaults.support_email,
        supportPhone: raw.support_phone || defaults.support_phone,
        organizationAddress: raw.organization_address || defaults.organization_address,
        currency: raw.currency || defaults.currency,
        defaultInstituteShare:
            typeof raw.default_institute_share === 'number'
                ? raw.default_institute_share
                : defaults.default_institute_share,
        subjects: Array.isArray(raw.subjects) && raw.subjects.length > 0 ? raw.subjects : defaults.subjects,
        classTypes: Array.isArray(raw.class_types) && raw.class_types.length > 0 ? raw.class_types : defaults.class_types,
        alYears: Array.isArray(raw.al_years) && raw.al_years.length > 0 ? raw.al_years : defaults.al_years,
        shyAttempts: Array.isArray(raw.shy_attempts) && raw.shy_attempts.length > 0 ? raw.shy_attempts : defaults.shy_attempts,
        classrooms: Array.isArray(raw.classrooms) && raw.classrooms.length > 0 ? raw.classrooms : defaults.classrooms,
        themeConfig: cleanThemeConfig(raw.theme_config, defaults.theme_config),
        customAdminTypes: cleanCustomTypes(raw.custom_admin_types, 'admin', defaults.custom_admin_types),
        customUserTypes: cleanCustomTypes(raw.custom_user_types, 'user', defaults.custom_user_types),
        updatedAt: raw.updated_at || null,
    };
};

const getOrCreateSettings = async () => {
    let record = await OrganizationSetting.findByPk(1);
    if (!record) {
        record = await OrganizationSetting.create({
            id: 1,
            ...OrganizationSetting.DEFAULTS,
        });
    }
    return record;
};

const broadcastOrganizationSettings = (req, serialized) => {
    try {
        const io = req.app?.get?.('io');
        if (io && serialized) {
            io.emit('organization:settings-updated', serialized);
        }
    } catch (err) {
        console.warn('Could not broadcast organization settings update:', err.message);
    }
};

// Public GET so LandingPage, Login, Navbar, and all portals can load branding immediately
router.get('/', async (req, res) => {
    try {
        const record = await getOrCreateSettings();
        return res.json({
            success: true,
            settings: serializeSettings(record),
        });
    } catch (error) {
        console.error('Error fetching organization settings:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to load organization settings',
            settings: serializeSettings(null),
        });
    }
});

// Super Admin (full) & Sub Admin (limited: academic & classroom settings only)
router.put('/', authenticateToken, authorizeRoles(['superAdmin', 'subAdmin']), async (req, res) => {
    try {
        const defaults = OrganizationSetting.DEFAULTS;
        const record = await getOrCreateSettings();
        const body = req.body || {};

        // Sub Admin can ONLY update operational academic/hall catalogs —
        // cannot modify branding, contact details, financial defaults, color theme, or role types.
        if (req.user.role !== 'superAdmin') {
            await record.update({
                subjects: cleanStringList(body.subjects ?? record.subjects, defaults.subjects),
                class_types: cleanStringList(body.classTypes ?? record.class_types, defaults.class_types),
                al_years: cleanYearList(body.alYears ?? record.al_years, defaults.al_years),
                shy_attempts: cleanStringList(body.shyAttempts ?? record.shy_attempts, defaults.shy_attempts),
                classrooms: cleanClassrooms(body.classrooms ?? record.classrooms, defaults.classrooms),
            });

            await notifySubAdminAction(req, {
                action: 'updated',
                entityType: 'Academic & Hall Settings',
                entityName: 'Subjects, Class Types, A/L Years, Shy Attempts, or Classrooms',
            });

            const serialized = serializeSettings(record);
            broadcastOrganizationSettings(req, serialized);

            return res.json({
                success: true,
                message: 'Academic and classroom settings saved successfully',
                settings: serialized,
            });
        }

        const nextName = String(body.organizationName ?? record.organization_name ?? defaults.organization_name).trim();
        if (!nextName) {
            return res.status(400).json({
                success: false,
                message: 'Organization name cannot be empty.',
            });
        }

        const nextShare = Math.min(
            100,
            Math.max(0, parseInt(body.defaultInstituteShare ?? record.default_institute_share ?? defaults.default_institute_share, 10) || 0)
        );

        await record.update({
            organization_name: nextName.slice(0, 120),
            organization_tagline: String(body.organizationTagline ?? record.organization_tagline ?? defaults.organization_tagline)
                .trim()
                .slice(0, 200) || defaults.organization_tagline,
            organization_logo:
                body.organizationLogo !== undefined ? body.organizationLogo || null : record.organization_logo,
            support_email: String(body.supportEmail ?? record.support_email ?? defaults.support_email)
                .trim()
                .slice(0, 150) || defaults.support_email,
            support_phone: String(body.supportPhone ?? record.support_phone ?? defaults.support_phone)
                .trim()
                .slice(0, 50) || defaults.support_phone,
            organization_address: String(body.organizationAddress ?? record.organization_address ?? defaults.organization_address)
                .trim()
                .slice(0, 300) || defaults.organization_address,
            currency: String(body.currency ?? record.currency ?? defaults.currency)
                .trim()
                .toUpperCase()
                .slice(0, 15) || defaults.currency,
            default_institute_share: nextShare,
            subjects: cleanStringList(body.subjects ?? record.subjects, defaults.subjects),
            class_types: cleanStringList(body.classTypes ?? record.class_types, defaults.class_types),
            al_years: cleanYearList(body.alYears ?? record.al_years, defaults.al_years),
            shy_attempts: cleanStringList(body.shyAttempts ?? record.shy_attempts, defaults.shy_attempts),
            classrooms: cleanClassrooms(body.classrooms ?? record.classrooms, defaults.classrooms),
            theme_config: cleanThemeConfig(body.themeConfig ?? record.theme_config, defaults.theme_config),
            custom_admin_types: cleanCustomTypes(
                body.customAdminTypes ?? record.custom_admin_types,
                'admin',
                defaults.custom_admin_types
            ),
            custom_user_types: cleanCustomTypes(
                body.customUserTypes ?? record.custom_user_types,
                'user',
                defaults.custom_user_types
            ),
        });

        const serialized = serializeSettings(record);
        broadcastOrganizationSettings(req, serialized);

        return res.json({
            success: true,
            message: 'Organization settings saved successfully',
            settings: serialized,
        });
    } catch (error) {
        console.error('Error saving organization settings:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to save organization settings',
        });
    }
});

// Upload custom organization logo
router.post('/logo', authenticateToken, authorizeRoles(['superAdmin']), (req, res) => {
    upload.single('logo')(req, res, async (err) => {
        if (err) {
            return res.status(400).json({
                success: false,
                message: err.message || 'Invalid logo image upload',
            });
        }
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No logo image provided',
            });
        }
        try {
            const relativePath = `/uploads/${req.file.filename}`;
            const fullUrl = `${req.protocol}://${req.get('host')}${relativePath}`;
            const record = await getOrCreateSettings();
            await record.update({ organization_logo: fullUrl });

            const serialized = serializeSettings(record);
            broadcastOrganizationSettings(req, serialized);

            return res.json({
                success: true,
                logoUrl: fullUrl,
                settings: serialized,
            });
        } catch (saveErr) {
            console.error('Error saving organization logo:', saveErr);
            return res.status(500).json({
                success: false,
                message: 'Failed to save organization logo',
            });
        }
    });
});

// Reset to default settings
router.post('/reset', authenticateToken, authorizeRoles(['superAdmin']), async (req, res) => {
    try {
        const record = await getOrCreateSettings();
        await record.update({ ...OrganizationSetting.DEFAULTS });
        const serialized = serializeSettings(record);
        broadcastOrganizationSettings(req, serialized);

        return res.json({
            success: true,
            message: 'Organization settings reset to defaults',
            settings: serialized,
        });
    } catch (error) {
        console.error('Error resetting organization settings:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to reset organization settings',
        });
    }
});

module.exports = router;
