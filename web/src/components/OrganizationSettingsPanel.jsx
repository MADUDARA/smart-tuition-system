import React, { useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import {
    Box,
    Card,
    CardContent,
    Typography,
    TextField,
    Button,
    Grid,
    Chip,
    Avatar,
    Divider,
    IconButton,
    CircularProgress,
    Stack,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Checkbox,
    FormControlLabel,
} from '@mui/material';
import {
    Business as BusinessIcon,
    MenuBook as SubjectIcon,
    Category as ClassTypeIcon,
    MeetingRoom as RoomIcon,
    Add as AddIcon,
    Delete as DeleteIcon,
    Save as SaveIcon,
    RestartAlt as ResetIcon,
    CloudUpload as UploadIcon,
    School as SchoolIcon,
    Payments as FinanceIcon,
    Palette as PaletteIcon,
    LightMode as LightModeIcon,
    DarkMode as DarkModeIcon,
    AdminPanelSettings as AdminTypeIcon,
    Group as UserTypeIcon,
    Edit as EditIcon,
    Lock as LockIcon,
} from '@mui/icons-material';
import { CUSTOM_PERMISSION_OPTIONS, PERMISSION_LABEL_MAP, slugifyTypeKey } from '../utils/customRoleUtils';
import { useTheme as useThemeContext } from '../context/ThemeContext';
import { useOrganization } from '../context/OrganizationContext';
import { useLanguage } from '../context/LanguageContext';
import {
    DEFAULT_THEME_CONFIG,
    HEX_COLOR_REGEX,
    THEME_AREA_FIELDS,
    THEME_PRESETS,
    getContrastText,
    getMutedText,
    getReadableAccentOnSurface,
    getSurfaceBorder,
    hexToRgba,
    mergeThemeConfig,
} from '../utils/themeUtils';

const OrganizationSettingsPanel = forwardRef(({ onNotify, mode = 'full' }, ref) => {
    const isLimited = mode === 'limited';
    const { darkMode } = useThemeContext();
    const { t } = useLanguage();
    const {
        settings,
        saving,
        setPreviewThemeConfig,
        updateOrganizationSettings,
        uploadOrganizationLogo,
        resetOrganizationSettings,
    } = useOrganization();

    const [draft, setDraft] = useState(settings);
    const [themeEditMode, setThemeEditMode] = useState(darkMode ? 'dark' : 'light');
    const [hexInputs, setHexInputs] = useState({});
    const [newSubject, setNewSubject] = useState('');
    const [newClassType, setNewClassType] = useState('');
    const [newAlYear, setNewAlYear] = useState('');
    const [newShyAttempt, setNewShyAttempt] = useState('');
    const [newRoom, setNewRoom] = useState({
        name: '',
        building: 'Main Building',
        floor: '1st Floor',
        capacity: '30',
    });
    const [typeDialog, setTypeDialog] = useState({
        open: false,
        category: 'admin', // 'admin' | 'user'
        editingKey: null,
        label: '',
        description: '',
        permissions: ['dashboard', 'notifications', 'help'],
    });

    useEffect(() => {
        setDraft(settings);
        setHexInputs({});
    }, [settings]);

    useEffect(() => {
        setThemeEditMode(darkMode ? 'dark' : 'light');
    }, [darkMode]);

    useEffect(() => {
        return () => {
            setPreviewThemeConfig(null);
        };
    }, [setPreviewThemeConfig]);

    const currentThemeConfig = mergeThemeConfig(draft.themeConfig);
    const editingPalette = currentThemeConfig[themeEditMode];
    const defaultEditingPalette = DEFAULT_THEME_CONFIG[themeEditMode];

    const applyDraftTheme = (nextThemeConfig) => {
        const normalized = mergeThemeConfig(nextThemeConfig);
        setDraft((prev) => ({ ...prev, themeConfig: normalized }));
        setPreviewThemeConfig(normalized);
    };

    const handleAreaColorChange = (areaKey, hexValue) => {
        const upper = String(hexValue || '').toUpperCase();
        setHexInputs((prev) => ({ ...prev, [`${themeEditMode}.${areaKey}`]: upper }));
        if (HEX_COLOR_REGEX.test(upper)) {
            applyDraftTheme({
                ...currentThemeConfig,
                [themeEditMode]: {
                    ...editingPalette,
                    [areaKey]: upper,
                },
            });
        }
    };

    const handleResetSingleAreaColor = (areaKey) => {
        const defaultHex = defaultEditingPalette[areaKey];
        setHexInputs((prev) => {
            const next = { ...prev };
            delete next[`${themeEditMode}.${areaKey}`];
            return next;
        });
        applyDraftTheme({
            ...currentThemeConfig,
            [themeEditMode]: {
                ...editingPalette,
                [areaKey]: defaultHex,
            },
        });
    };

    const handleApplyThemePreset = (preset) => {
        setHexInputs({});
        applyDraftTheme(preset.config);
        notify(`Previewing "${preset.name}" theme. Click Save to apply for all users.`, 'info');
    };

    const handleResetThemeOnly = () => {
        setHexInputs({});
        applyDraftTheme(DEFAULT_THEME_CONFIG);
        notify('Theme colors reset to defaults. Click Save to persist.', 'info');
    };

    const cardSx = {
        background: darkMode
            ? 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)'
            : 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
        border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.18)' : '#E2E8F0'}`,
        borderRadius: '16px',
        boxShadow: darkMode ? '0 8px 28px rgba(0, 0, 0, 0.28)' : '0 4px 20px rgba(15, 23, 42, 0.05)',
    };

    const fieldSx = {
        '& .MuiOutlinedInput-root': {
            color: darkMode ? '#F8FAFC' : '#0F172A',
            backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
            borderRadius: '10px',
            '& fieldset': { borderColor: darkMode ? 'rgba(148, 163, 184, 0.28)' : '#CBD5E1' },
            '&:hover fieldset': { borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)' },
            '&.Mui-focused fieldset': { borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)' },
        },
        '& .MuiInputLabel-root': {
            color: darkMode ? '#94A3B8' : '#475569',
            '&.Mui-focused': { color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)' },
        },
    };

    const chipSx = {
        fontWeight: 600,
        borderRadius: '8px',
        backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(99, 102, 241, 0.18))' : 'var(--org-primary-soft, #EEF2FF)',
        color: darkMode ? 'var(--org-primary-border, #C7D2FE)' : 'var(--org-primary-dark, #3730A3)',
        border: `1px solid ${darkMode ? 'var(--org-primary-border, rgba(129, 140, 248, 0.35))' : 'var(--org-primary-border, #C7D2FE)'}`,
        '& .MuiChip-deleteIcon': {
            color: darkMode ? '#A5B4FC' : 'var(--org-primary-light, #6366F1)',
            '&:hover': { color: '#EF4444' },
        },
    };

    const notify = (message, severity = 'success') => {
        if (onNotify) onNotify(message, severity);
    };

    const addStringItem = (field, rawValue, clearSetter, label) => {
        const value = String(rawValue || '').trim();
        if (!value) return;
        const current = draft[field] || [];
        if (current.some((item) => item.toLowerCase() === value.toLowerCase())) {
            notify(`${label} "${value}" already exists.`, 'warning');
            return;
        }
        setDraft((prev) => ({
            ...prev,
            [field]: [...current, value],
        }));
        clearSetter('');
    };

    const removeStringItem = (field, value, label) => {
        const current = draft[field] || [];
        if (current.length <= 1) {
            notify(`At least one ${label.toLowerCase()} is required.`, 'warning');
            return;
        }
        setDraft((prev) => ({
            ...prev,
            [field]: current.filter((item) => item !== value),
        }));
    };

    const handleAddYear = () => {
        const parsed = parseInt(newAlYear, 10);
        if (!Number.isInteger(parsed) || parsed < 2020 || parsed > 2100) {
            notify('Please enter a valid year between 2020 and 2100.', 'warning');
            return;
        }
        const current = draft.alYears || [];
        if (current.includes(parsed)) {
            notify(`A/L Year ${parsed} already exists.`, 'warning');
            return;
        }
        setDraft((prev) => ({
            ...prev,
            alYears: [...current, parsed].sort((a, b) => a - b),
        }));
        setNewAlYear('');
    };

    const handleRemoveYear = (year) => {
        const current = draft.alYears || [];
        if (current.length <= 1) {
            notify('At least one A/L Year is required.', 'warning');
            return;
        }
        setDraft((prev) => ({
            ...prev,
            alYears: current.filter((y) => y !== year),
        }));
    };

    const handleAddRoom = () => {
        const name = newRoom.name.trim();
        if (!name) {
            notify('Please enter a classroom or hall name.', 'warning');
            return;
        }
        const current = draft.classrooms || [];
        if (current.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
            notify(`Classroom "${name}" already exists.`, 'warning');
            return;
        }
        const nextId = current.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
        setDraft((prev) => ({
            ...prev,
            classrooms: [
                ...current,
                {
                    id: nextId,
                    name,
                    building: newRoom.building.trim() || 'Main Building',
                    floor: newRoom.floor.trim() || '1st Floor',
                    capacity: Math.max(1, parseInt(newRoom.capacity, 10) || 30),
                },
            ],
        }));
        setNewRoom({ name: '', building: 'Main Building', floor: '1st Floor', capacity: '30' });
    };

    const handleRemoveRoom = (roomId) => {
        const current = draft.classrooms || [];
        if (current.length <= 1) {
            notify('At least one classroom is required.', 'warning');
            return;
        }
        setDraft((prev) => ({
            ...prev,
            classrooms: current.filter((r) => r.id !== roomId),
        }));
    };

    const openAddTypeDialog = (category) => {
        setTypeDialog({
            open: true,
            category,
            editingKey: null,
            label: '',
            description: '',
            permissions:
                category === 'admin'
                    ? ['dashboard', 'students', 'payments', 'class', 'notifications', 'help']
                    : ['dashboard', 'class', 'notifications', 'help'],
        });
    };

    const openEditTypeDialog = (category, typeItem) => {
        setTypeDialog({
            open: true,
            category,
            editingKey: typeItem.key,
            label: typeItem.label,
            description: typeItem.description || '',
            permissions:
                Array.isArray(typeItem.permissions) && typeItem.permissions.length > 0
                    ? [...typeItem.permissions]
                    : ['dashboard'],
        });
    };

    const toggleTypePermission = (permKey) => {
        setTypeDialog((prev) => {
            const exists = prev.permissions.includes(permKey);
            const next = exists
                ? prev.permissions.filter((p) => p !== permKey)
                : [...prev.permissions, permKey];
            return { ...prev, permissions: next };
        });
    };

    const handleSaveCustomType = async () => {
        const label = typeDialog.label.trim();
        if (!label) {
            notify('Please enter a type name.', 'warning');
            return;
        }
        const key = typeDialog.editingKey || slugifyTypeKey(label);
        if (!key || key.length < 2) {
            notify('Type name must include at least 2 letters or numbers.', 'warning');
            return;
        }
        const permissions =
            typeDialog.permissions.length > 0 ? typeDialog.permissions : ['dashboard'];

        const field = typeDialog.category === 'admin' ? 'customAdminTypes' : 'customUserTypes';
        const current = draft[field] || [];

        if (!typeDialog.editingKey && current.some((item) => item.key === key)) {
            notify(`"${label}" already exists.`, 'warning');
            return;
        }

        const entry = {
            key,
            label,
            category: typeDialog.category,
            description: typeDialog.description.trim(),
            permissions,
        };

        const updatedList = typeDialog.editingKey
            ? current.map((item) => (item.key === typeDialog.editingKey ? entry : item))
            : [...current, entry];

        const nextDraft = { ...draft, [field]: updatedList };
        setDraft(nextDraft);
        setTypeDialog((prev) => ({ ...prev, open: false }));

        const result = await updateOrganizationSettings(nextDraft);
        if (result.success) {
            notify(
                typeDialog.editingKey
                    ? `${label} updated!`
                    : `${label} added under ${typeDialog.category === 'admin' ? 'Admin' : 'Users'} in the sidebar!`,
                'success'
            );
        } else {
            notify(result.message || 'Failed to save type', 'error');
        }
    };

    const handleDeleteCustomType = async (category, typeItem) => {
        if (
            !window.confirm(
                `Remove "${typeItem.label}"? Accounts assigned to this type will not be able to log in until reassigned.`
            )
        ) {
            return;
        }
        const field = category === 'admin' ? 'customAdminTypes' : 'customUserTypes';
        const nextList = (draft[field] || []).filter((item) => item.key !== typeItem.key);
        const nextDraft = { ...draft, [field]: nextList };
        setDraft(nextDraft);
        const result = await updateOrganizationSettings(nextDraft);
        if (result.success) {
            notify(`"${typeItem.label}" removed.`, 'info');
        } else {
            notify(result.message || 'Failed to remove type', 'error');
        }
    };

    const handleLogoUpload = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        const result = await uploadOrganizationLogo(file);
        if (result.success) {
            setDraft((prev) => ({ ...prev, organizationLogo: result.logoUrl }));
            notify('Organization logo updated!', 'success');
        } else {
            notify(result.message || 'Failed to upload logo', 'error');
        }
    };

    const handleRemoveLogo = async () => {
        const next = { ...draft, organizationLogo: null };
        setDraft(next);
        const result = await updateOrganizationSettings(next);
        if (result.success) {
            notify('Organization logo removed.', 'success');
        } else {
            notify(result.message || 'Failed to remove logo', 'error');
        }
    };

    const handleSaveOrganization = async ({ silent = false } = {}) => {
        if (isLimited) {
            const limitedPayload = {
                subjects: draft.subjects,
                classTypes: draft.classTypes,
                alYears: draft.alYears,
                shyAttempts: draft.shyAttempts,
                classrooms: draft.classrooms,
            };
            const result = await updateOrganizationSettings(limitedPayload);
            if (result.success) {
                if (!silent) notify(result.message || 'Academic & classroom settings saved!', 'success');
            } else {
                if (!silent) notify(result.message || 'Failed to save settings', 'error');
            }
            return result;
        }
        if (!draft.organizationName?.trim()) {
            const msg = 'Organization name cannot be empty.';
            if (!silent) notify(msg, 'error');
            return { success: false, message: msg };
        }
        const result = await updateOrganizationSettings(draft);
        if (result.success) {
            if (!silent) notify(t('orgSettings.savedSuccess'), 'success');
        } else {
            if (!silent) notify(result.message || 'Failed to save organization settings', 'error');
        }
        return result;
    };

    useImperativeHandle(ref, () => ({
        saveOrganizationSettings: (options) => handleSaveOrganization(options),
    }));

    const handleResetDefaults = async () => {
        const result = await resetOrganizationSettings();
        if (result.success) {
            notify('Organization settings restored to defaults.', 'success');
        } else {
            notify(result.message || 'Failed to reset settings', 'error');
        }
    };

    return (
        <Box sx={{ mb: 4 }}>
            {/* Section Banner */}
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    justifyContent: 'space-between',
                    alignItems: { xs: 'flex-start', sm: 'center' },
                    gap: 2,
                    mb: 2.5,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Avatar
                        sx={{
                            background: 'linear-gradient(135deg, var(--org-secondary, #0D9488) 0%, var(--org-primary, #4F46E5) 100%)',
                            width: 44,
                            height: 44,
                            borderRadius: '12px',
                        }}
                    >
                        <BusinessIcon sx={{ color: '#FFFFFF' }} />
                    </Avatar>
                    <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                            <Typography
                                variant="h5"
                                sx={{
                                    fontFamily: "'Plus Jakarta Sans', 'Inter', 'Noto Sans Sinhala', 'Noto Sans Tamil', sans-serif",
                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                    fontWeight: 800,
                                    lineHeight: 1.2,
                                }}
                            >
                                {isLimited ? 'Academic & Hall Settings' : t('orgSettings.title')}
                            </Typography>
                            {isLimited && (
                                <Chip
                                    size="small"
                                    icon={<LockIcon sx={{ fontSize: 13 }} />}
                                    label="Limited Access"
                                    color="info"
                                    variant="outlined"
                                    sx={{ fontWeight: 700, borderRadius: '8px', height: 24 }}
                                />
                            )}
                        </Box>
                        <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                            {isLimited
                                ? 'Manage subjects, class types, A/L exam years, shy attempts, and classrooms. Branding, contact details, color theme, and user/admin types are restricted to Super Admin.'
                                : t('orgSettings.subtitle')}
                        </Typography>
                    </Box>
                </Box>

                <Stack direction="row" spacing={1.5}>
                    {!isLimited && (
                        <Button
                            variant="outlined"
                            startIcon={<ResetIcon />}
                            disabled={saving}
                            onClick={handleResetDefaults}
                            sx={{
                                borderColor: darkMode ? 'rgba(148, 163, 184, 0.35)' : '#CBD5E1',
                                color: darkMode ? '#CBD5E1' : '#475569',
                                borderRadius: '10px',
                                textTransform: 'none',
                                fontWeight: 600,
                            }}
                        >
                            {t('orgSettings.resetDefaults')}
                        </Button>
                    )}
                    <Button
                        variant="contained"
                        startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
                        disabled={saving}
                        onClick={() => handleSaveOrganization()}
                        sx={{
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                            color: '#FFFFFF',
                            borderRadius: '10px',
                            px: 2.5,
                            textTransform: 'none',
                            fontWeight: 700,
                            boxShadow: '0 6px 18px var(--org-primary-border, rgba(79, 70, 229, 0.32))',
                            '&:hover': { background: 'linear-gradient(135deg, var(--org-primary-dark, #4338CA) 0%, var(--org-primary, #4F46E5) 100%)' },
                        }}
                    >
                        {isLimited ? 'Save Academic Settings' : t('orgSettings.saveButton')}
                    </Button>
                </Stack>
            </Box>

            <Grid container spacing={3}>
                {/* 1. Organization Identity, Logo & Contact (Super Admin only) */}
                {!isLimited && (
                <Grid item xs={12} lg={6}>
                    <Card elevation={0} sx={{ ...cardSx, height: '100%' }}>
                        <CardContent sx={{ p: 3 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2.5 }}>
                                <Avatar
                                    sx={{
                                        backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(99, 102, 241, 0.16))' : 'var(--org-primary-soft, #EEF2FF)',
                                        color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                        width: 42,
                                        height: 42,
                                        borderRadius: '12px',
                                    }}
                                >
                                    <SchoolIcon />
                                </Avatar>
                                <Box>
                                    <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                        {t('orgSettings.brandingTitle')}
                                    </Typography>
                                    <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                        {t('orgSettings.brandingSubtitle')}
                                    </Typography>
                                </Box>
                            </Box>

                            {/* Logo Row */}
                            <Box
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 2,
                                    p: 2,
                                    mb: 2.5,
                                    borderRadius: '12px',
                                    backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.7)' : '#F8FAFC',
                                    border: `1px dashed ${darkMode ? 'rgba(148, 163, 184, 0.3)' : '#CBD5E1'}`,
                                }}
                            >
                                <Avatar
                                    src={draft.organizationLogo || undefined}
                                    sx={{
                                        width: 56,
                                        height: 56,
                                        borderRadius: '14px',
                                        background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                    }}
                                >
                                    <SchoolIcon sx={{ color: '#FFFFFF', fontSize: 28 }} />
                                </Avatar>
                                <Box sx={{ flex: 1 }}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                        {draft.organizationName || 'Organization'}
                                    </Typography>
                                    <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block' }}>
                                        {draft.organizationTagline || 'Smart Tuition System'}
                                    </Typography>
                                </Box>
                                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                    <Button
                                        component="label"
                                        size="small"
                                        variant="outlined"
                                        startIcon={<UploadIcon />}
                                        sx={{
                                            borderColor: darkMode ? 'var(--org-primary-border, rgba(129, 140, 248, 0.5))' : 'var(--org-primary-border, #C7D2FE)',
                                            color: darkMode ? '#A5B4FC' : 'var(--org-primary, #4F46E5)',
                                            borderRadius: '8px',
                                            textTransform: 'none',
                                            fontWeight: 600,
                                        }}
                                    >
                                        Upload Logo
                                        <input type="file" hidden accept="image/*" onChange={handleLogoUpload} />
                                    </Button>
                                    {draft.organizationLogo && (
                                        <Button
                                            size="small"
                                            color="error"
                                            onClick={handleRemoveLogo}
                                            sx={{ textTransform: 'none', fontWeight: 600 }}
                                        >
                                            Remove
                                        </Button>
                                    )}
                                </Box>
                            </Box>

                            <Grid container spacing={2}>
                                <Grid item xs={12} sm={6}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label={t('orgSettings.orgName')}
                                        value={draft.organizationName || ''}
                                        onChange={(e) => setDraft({ ...draft, organizationName: e.target.value })}
                                        helperText="Replaces 'Genesis' across navbar, ID cards & reports"
                                        FormHelperTextProps={{ sx: { color: darkMode ? '#94A3B8' : '#64748B' } }}
                                        sx={fieldSx}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label={t('orgSettings.tagline')}
                                        value={draft.organizationTagline || ''}
                                        onChange={(e) => setDraft({ ...draft, organizationTagline: e.target.value })}
                                        sx={fieldSx}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label={t('orgSettings.supportEmail')}
                                        value={draft.supportEmail || ''}
                                        onChange={(e) => setDraft({ ...draft, supportEmail: e.target.value })}
                                        sx={fieldSx}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label={t('orgSettings.supportPhone')}
                                        value={draft.supportPhone || ''}
                                        onChange={(e) => setDraft({ ...draft, supportPhone: e.target.value })}
                                        sx={fieldSx}
                                    />
                                </Grid>
                                <Grid item xs={12}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label={t('orgSettings.address')}
                                        value={draft.organizationAddress || ''}
                                        onChange={(e) => setDraft({ ...draft, organizationAddress: e.target.value })}
                                        sx={fieldSx}
                                    />
                                </Grid>
                            </Grid>

                            <Divider sx={{ my: 2.5, borderColor: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0' }} />

                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                                <FinanceIcon sx={{ color: 'var(--org-secondary, #0D9488)', fontSize: 20 }} />
                                <Typography variant="subtitle2" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                    {t('orgSettings.financialDefaults')}
                                </Typography>
                            </Box>
                            <Grid container spacing={2}>
                                <Grid item xs={12} sm={6}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label={t('orgSettings.currency')}
                                        value={draft.currency || 'LKR'}
                                        onChange={(e) => setDraft({ ...draft, currency: e.target.value.toUpperCase() })}
                                        sx={fieldSx}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={6}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        type="number"
                                        label={t('orgSettings.instituteShare')}
                                        inputProps={{ min: 0, max: 100 }}
                                        value={draft.defaultInstituteShare ?? 20}
                                        onChange={(e) =>
                                            setDraft({
                                                ...draft,
                                                defaultInstituteShare: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                                            })
                                        }
                                        sx={fieldSx}
                                    />
                                </Grid>
                            </Grid>
                        </CardContent>
                    </Card>
                </Grid>
                )}

                {/* 2. Subjects, Class Types, A/L Years & Shy Attempts */}
                <Grid item xs={12} lg={isLimited ? 12 : 6}>
                    <Card elevation={0} sx={{ ...cardSx, height: '100%' }}>
                        <CardContent sx={{ p: 3 }}>
                            {/* Subjects */}
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.25 }}>
                                <SubjectIcon sx={{ color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)' }} />
                                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                    {t('orgSettings.subjectsTitle')}
                                </Typography>
                            </Box>
                            <Box sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    placeholder="Add a new subject (e.g. Combined Maths, English)..."
                                    value={newSubject}
                                    onChange={(e) => setNewSubject(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            addStringItem('subjects', newSubject, setNewSubject, 'Subject');
                                        }
                                    }}
                                    sx={fieldSx}
                                />
                                <Button
                                    variant="contained"
                                    startIcon={<AddIcon />}
                                    onClick={() => addStringItem('subjects', newSubject, setNewSubject, 'Subject')}
                                    sx={{
                                        background: 'var(--org-primary, #4F46E5)',
                                        borderRadius: '10px',
                                        textTransform: 'none',
                                        fontWeight: 600,
                                        px: 2,
                                        '&:hover': { background: 'var(--org-primary-dark, #4338CA)' },
                                    }}
                                >
                                    Add
                                </Button>
                            </Box>
                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2.5 }}>
                                {(draft.subjects || []).map((subject) => (
                                    <Chip
                                        key={subject}
                                        label={subject}
                                        onDelete={() => removeStringItem('subjects', subject, 'Subject')}
                                        sx={chipSx}
                                    />
                                ))}
                            </Box>

                            <Divider sx={{ my: 2, borderColor: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0' }} />

                            {/* Class Types */}
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.25 }}>
                                <ClassTypeIcon sx={{ color: 'var(--org-secondary, #0D9488)' }} />
                                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                    {t('orgSettings.classTypesTitle')}
                                </Typography>
                            </Box>
                            <Box sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    placeholder="Add a class type (e.g. Speed Revision, Practical Lab)..."
                                    value={newClassType}
                                    onChange={(e) => setNewClassType(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            addStringItem('classTypes', newClassType, setNewClassType, 'Class type');
                                        }
                                    }}
                                    sx={fieldSx}
                                />
                                <Button
                                    variant="contained"
                                    startIcon={<AddIcon />}
                                    onClick={() => addStringItem('classTypes', newClassType, setNewClassType, 'Class type')}
                                    sx={{
                                        background: 'var(--org-secondary, #0D9488)',
                                        borderRadius: '10px',
                                        textTransform: 'none',
                                        fontWeight: 600,
                                        px: 2,
                                        '&:hover': { background: 'var(--org-secondary-dark, #0F766E)' },
                                    }}
                                >
                                    Add
                                </Button>
                            </Box>
                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2.5 }}>
                                {(draft.classTypes || []).map((ct) => (
                                    <Chip
                                        key={ct}
                                        label={ct}
                                        onDelete={() => removeStringItem('classTypes', ct, 'Class type')}
                                        sx={{
                                            ...chipSx,
                                            backgroundColor: darkMode ? 'rgba(13, 148, 136, 0.18)' : '#CCFBF1',
                                            color: darkMode ? '#5EEAD4' : 'var(--org-secondary-dark, #0F766E)',
                                            borderColor: darkMode ? 'rgba(45, 212, 191, 0.35)' : '#99F6E4',
                                        }}
                                    />
                                ))}
                            </Box>

                            <Divider sx={{ my: 2, borderColor: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0' }} />

                            {/* A/L Years & Shy Attempts */}
                            <Grid container spacing={2}>
                                <Grid item xs={12} sm={6}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A', mb: 1 }}>
                                        {t('orgSettings.alYearsTitle')}
                                    </Typography>
                                    <Box sx={{ display: 'flex', gap: 1, mb: 1.25 }}>
                                        <TextField
                                            fullWidth
                                            size="small"
                                            type="number"
                                            placeholder="e.g. 2029"
                                            value={newAlYear}
                                            onChange={(e) => setNewAlYear(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    handleAddYear();
                                                }
                                            }}
                                            sx={fieldSx}
                                        />
                                        <Button
                                            variant="outlined"
                                            onClick={handleAddYear}
                                            sx={{
                                                borderColor: darkMode ? 'var(--org-primary-border, rgba(129, 140, 248, 0.5))' : 'var(--org-primary-border, #C7D2FE)',
                                                color: darkMode ? '#A5B4FC' : 'var(--org-primary, #4F46E5)',
                                                borderRadius: '10px',
                                                minWidth: 'auto',
                                                px: 1.75,
                                            }}
                                        >
                                            <AddIcon fontSize="small" />
                                        </Button>
                                    </Box>
                                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                                        {(draft.alYears || []).map((yr) => (
                                            <Chip
                                                key={yr}
                                                size="small"
                                                label={`A/L ${yr}`}
                                                onDelete={() => handleRemoveYear(yr)}
                                                sx={chipSx}
                                            />
                                        ))}
                                    </Box>
                                </Grid>

                                <Grid item xs={12} sm={6}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A', mb: 1 }}>
                                        {t('orgSettings.shyAttemptsTitle')}
                                    </Typography>
                                    <Box sx={{ display: 'flex', gap: 1, mb: 1.25 }}>
                                        <TextField
                                            fullWidth
                                            size="small"
                                            placeholder="e.g. Fourth Shy"
                                            value={newShyAttempt}
                                            onChange={(e) => setNewShyAttempt(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    addStringItem('shyAttempts', newShyAttempt, setNewShyAttempt, 'Attempt');
                                                }
                                            }}
                                            sx={fieldSx}
                                        />
                                        <Button
                                            variant="outlined"
                                            onClick={() => addStringItem('shyAttempts', newShyAttempt, setNewShyAttempt, 'Attempt')}
                                            sx={{
                                                borderColor: darkMode ? 'var(--org-primary-border, rgba(129, 140, 248, 0.5))' : 'var(--org-primary-border, #C7D2FE)',
                                                color: darkMode ? '#A5B4FC' : 'var(--org-primary, #4F46E5)',
                                                borderRadius: '10px',
                                                minWidth: 'auto',
                                                px: 1.75,
                                            }}
                                        >
                                            <AddIcon fontSize="small" />
                                        </Button>
                                    </Box>
                                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                                        {(draft.shyAttempts || []).map((attempt) => (
                                            <Chip
                                                key={attempt}
                                                size="small"
                                                label={attempt}
                                                onDelete={() => removeStringItem('shyAttempts', attempt, 'Attempt')}
                                                sx={chipSx}
                                            />
                                        ))}
                                    </Box>
                                </Grid>
                            </Grid>
                        </CardContent>
                    </Card>
                </Grid>

                {/* 3. Area Color Theme Customization (Super Admin only) */}
                {!isLimited && (
                <Grid item xs={12}>
                    <Card elevation={0} sx={cardSx}>
                        <CardContent sx={{ p: 3 }}>
                            <Box
                                sx={{
                                    display: 'flex',
                                    flexDirection: { xs: 'column', md: 'row' },
                                    justifyContent: 'space-between',
                                    alignItems: { xs: 'flex-start', md: 'center' },
                                    gap: 2,
                                    mb: 2.5,
                                }}
                            >
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                    <Avatar
                                        sx={{
                                            backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(99, 102, 241, 0.16))' : 'var(--org-primary-soft, #EEF2FF)',
                                            color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                            width: 42,
                                            height: 42,
                                            borderRadius: '12px',
                                        }}
                                    >
                                        <PaletteIcon />
                                    </Avatar>
                                    <Box>
                                        <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                            Color Theme by Area
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                            Customize Navbar, Sidebar, Page Background, Cards, and Accent colors with auto-contrast text &amp; live preview
                                        </Typography>
                                    </Box>
                                </Box>

                                <Stack direction="row" spacing={1} flexWrap="wrap" alignItems="center">
                                    <Box
                                        sx={{
                                            display: 'inline-flex',
                                            p: 0.5,
                                            borderRadius: '10px',
                                            backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.8)' : '#F1F5F9',
                                            border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0'}`,
                                        }}
                                    >
                                        <Button
                                            size="small"
                                            startIcon={<LightModeIcon sx={{ fontSize: 16 }} />}
                                            onClick={() => setThemeEditMode('light')}
                                            sx={{
                                                borderRadius: '8px',
                                                px: 1.5,
                                                textTransform: 'none',
                                                fontWeight: 600,
                                                backgroundColor: themeEditMode === 'light' ? '#FFFFFF' : 'transparent',
                                                color: themeEditMode === 'light' ? '#0F172A' : darkMode ? '#94A3B8' : '#475569',
                                                boxShadow: themeEditMode === 'light' ? '0 1px 4px rgba(0,0,0,0.12)' : 'none',
                                            }}
                                        >
                                            Light Mode
                                        </Button>
                                        <Button
                                            size="small"
                                            startIcon={<DarkModeIcon sx={{ fontSize: 16 }} />}
                                            onClick={() => setThemeEditMode('dark')}
                                            sx={{
                                                borderRadius: '8px',
                                                px: 1.5,
                                                textTransform: 'none',
                                                fontWeight: 600,
                                                backgroundColor: themeEditMode === 'dark' ? '#1E293B' : 'transparent',
                                                color: themeEditMode === 'dark' ? '#F8FAFC' : darkMode ? '#94A3B8' : '#475569',
                                                boxShadow: themeEditMode === 'dark' ? '0 1px 4px rgba(0,0,0,0.28)' : 'none',
                                            }}
                                        >
                                            Dark Mode
                                        </Button>
                                    </Box>
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        startIcon={<ResetIcon />}
                                        onClick={handleResetThemeOnly}
                                        sx={{
                                            borderRadius: '10px',
                                            textTransform: 'none',
                                            fontWeight: 600,
                                            borderColor: darkMode ? 'rgba(148, 163, 184, 0.35)' : '#CBD5E1',
                                            color: darkMode ? '#CBD5E1' : '#475569',
                                        }}
                                    >
                                        Reset Colors
                                    </Button>
                                </Stack>
                            </Box>

                            {/* Curated One-Click Presets */}
                            <Box sx={{ mb: 2.5 }}>
                                <Typography
                                    variant="subtitle2"
                                    sx={{ fontWeight: 700, mb: 1, color: darkMode ? '#E2E8F0' : '#334155' }}
                                >
                                    Quick Theme Presets
                                </Typography>
                                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                                    {THEME_PRESETS.map((preset) => {
                                        const isSelected =
                                            JSON.stringify(preset.config[themeEditMode]) ===
                                            JSON.stringify(editingPalette);
                                        return (
                                            <Button
                                                key={preset.id}
                                                size="small"
                                                variant={isSelected ? 'contained' : 'outlined'}
                                                onClick={() => handleApplyThemePreset(preset)}
                                                sx={{
                                                    borderRadius: '10px',
                                                    textTransform: 'none',
                                                    fontWeight: 600,
                                                    px: 1.5,
                                                    py: 0.75,
                                                    gap: 1,
                                                    borderColor: isSelected
                                                        ? preset.swatch[0]
                                                        : darkMode
                                                            ? 'rgba(148, 163, 184, 0.28)'
                                                            : '#CBD5E1',
                                                    backgroundColor: isSelected
                                                        ? hexToRgba(preset.swatch[0], darkMode ? 0.28 : 0.14)
                                                        : 'transparent',
                                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                                    boxShadow: 'none',
                                                    '&:hover': {
                                                        borderColor: preset.swatch[0],
                                                        backgroundColor: hexToRgba(preset.swatch[0], 0.18),
                                                        boxShadow: 'none',
                                                    },
                                                }}
                                            >
                                                <Box sx={{ display: 'flex', gap: 0.4 }}>
                                                    {preset.swatch.map((dot) => (
                                                        <Box
                                                            key={dot}
                                                            sx={{
                                                                width: 11,
                                                                height: 11,
                                                                borderRadius: '50%',
                                                                backgroundColor: dot,
                                                                border: '1px solid rgba(255,255,255,0.45)',
                                                            }}
                                                        />
                                                    ))}
                                                </Box>
                                                <span>{preset.name}</span>
                                            </Button>
                                        );
                                    })}
                                </Box>
                            </Box>

                            <Grid container spacing={2.5} alignItems="stretch">
                                {/* Per-Area Color Pickers */}
                                <Grid item xs={12} lg={8}>
                                    <Grid container spacing={1.5}>
                                        {THEME_AREA_FIELDS.map((area) => {
                                            const currentColor = editingPalette[area.key];
                                            const defaultColor = defaultEditingPalette[area.key];
                                            const inputKey = `${themeEditMode}.${area.key}`;
                                            const textValue = hexInputs[inputKey] ?? currentColor;
                                            const isModified = currentColor !== defaultColor;
                                            return (
                                                <Grid item xs={12} sm={6} key={area.key}>
                                                    <Box
                                                        sx={{
                                                            p: 1.75,
                                                            borderRadius: '12px',
                                                            backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.7)' : '#F8FAFC',
                                                            border: `1px solid ${
                                                                isModified
                                                                    ? hexToRgba(editingPalette.primaryColor, 0.55)
                                                                    : darkMode
                                                                        ? 'rgba(148, 163, 184, 0.2)'
                                                                        : '#E2E8F0'
                                                            }`,
                                                            height: '100%',
                                                        }}
                                                    >
                                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.75 }}>
                                                            <Typography
                                                                variant="subtitle2"
                                                                sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}
                                                            >
                                                                {area.label}
                                                            </Typography>
                                                            {isModified && (
                                                                <IconButton
                                                                    size="small"
                                                                    title={`Reset ${area.label} to ${defaultColor}`}
                                                                    onClick={() => handleResetSingleAreaColor(area.key)}
                                                                    sx={{ p: 0.4, color: darkMode ? '#94A3B8' : '#64748B' }}
                                                                >
                                                                    <ResetIcon sx={{ fontSize: 16 }} />
                                                                </IconButton>
                                                            )}
                                                        </Box>
                                                        <Typography
                                                            variant="caption"
                                                            sx={{ display: 'block', mb: 1.25, color: darkMode ? '#94A3B8' : '#64748B', lineHeight: 1.35 }}
                                                        >
                                                            {area.description}
                                                        </Typography>
                                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                                                            <Box
                                                                component="label"
                                                                sx={{
                                                                    width: 40,
                                                                    height: 36,
                                                                    borderRadius: '10px',
                                                                    backgroundColor: currentColor,
                                                                    border: `2px solid ${darkMode ? 'rgba(248, 250, 252, 0.25)' : 'rgba(15, 23, 42, 0.18)'}`,
                                                                    cursor: 'pointer',
                                                                    flexShrink: 0,
                                                                    overflow: 'hidden',
                                                                    position: 'relative',
                                                                    boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                                                                }}
                                                            >
                                                                <input
                                                                    type="color"
                                                                    value={currentColor}
                                                                    onChange={(e) => handleAreaColorChange(area.key, e.target.value)}
                                                                    style={{
                                                                        opacity: 0,
                                                                        width: '100%',
                                                                        height: '100%',
                                                                        cursor: 'pointer',
                                                                        border: 0,
                                                                        padding: 0,
                                                                    }}
                                                                />
                                                            </Box>
                                                            <TextField
                                                                size="small"
                                                                fullWidth
                                                                value={textValue}
                                                                onChange={(e) => handleAreaColorChange(area.key, e.target.value)}
                                                                onBlur={() =>
                                                                    setHexInputs((prev) => {
                                                                        const next = { ...prev };
                                                                        delete next[inputKey];
                                                                        return next;
                                                                    })
                                                                }
                                                                inputProps={{ maxLength: 7, style: { fontFamily: 'monospace', fontWeight: 600 } }}
                                                                sx={fieldSx}
                                                            />
                                                        </Box>
                                                    </Box>
                                                </Grid>
                                            );
                                        })}
                                    </Grid>
                                </Grid>

                                {/* Interactive Mini Layout Preview */}
                                <Grid item xs={12} lg={4}>
                                    <Box
                                        data-theme-preview="true"
                                        sx={{
                                            height: '100%',
                                            minHeight: 260,
                                            borderRadius: '14px',
                                            overflow: 'hidden',
                                            border: `1px solid ${getSurfaceBorder(editingPalette.pageBg)}`,
                                            backgroundColor: editingPalette.pageBg,
                                            display: 'flex',
                                            flexDirection: 'column',
                                            boxShadow: '0 8px 24px rgba(0,0,0,0.16)',
                                        }}
                                    >
                                        {/* Preview Navbar */}
                                        <Box
                                            sx={{
                                                px: 1.5,
                                                py: 1,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                backgroundColor: editingPalette.navbarBg,
                                                color: getContrastText(editingPalette.navbarBg),
                                                borderBottom: `1px solid ${getSurfaceBorder(editingPalette.navbarBg)}`,
                                            }}
                                        >
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                <Box
                                                    sx={{
                                                        width: 22,
                                                        height: 22,
                                                        borderRadius: '6px',
                                                        backgroundColor: editingPalette.primaryColor,
                                                        color: getContrastText(editingPalette.primaryColor),
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        fontSize: '0.7rem',
                                                        fontWeight: 800,
                                                    }}
                                                >
                                                    {(draft.organizationName || 'G').charAt(0).toUpperCase()}
                                                </Box>
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        fontWeight: 800,
                                                        color: getContrastText(editingPalette.navbarBg),
                                                    }}
                                                >
                                                    {draft.organizationName || 'Organization'}
                                                </Typography>
                                            </Box>
                                            <Chip
                                                size="small"
                                                label={`${themeEditMode === 'dark' ? 'Dark' : 'Light'} Preview`}
                                                sx={{
                                                    height: 20,
                                                    fontSize: '0.65rem',
                                                    fontWeight: 700,
                                                    backgroundColor: editingPalette.secondaryColor,
                                                    color: getContrastText(editingPalette.secondaryColor),
                                                }}
                                            />
                                        </Box>

                                        {/* Preview Body: Sidebar + Main Canvas */}
                                        <Box sx={{ display: 'flex', flex: 1 }}>
                                            {/* Preview Sidebar */}
                                            <Box
                                                sx={{
                                                    width: 92,
                                                    p: 1,
                                                    backgroundColor: editingPalette.sidebarBg,
                                                    borderRight: `1px solid ${getSurfaceBorder(editingPalette.sidebarBg)}`,
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    gap: 0.75,
                                                }}
                                            >
                                                {['Dashboard', 'Classes', 'Reports'].map((navLabel, idx) => {
                                                    const active = idx === 0;
                                                    return (
                                                        <Box
                                                            key={navLabel}
                                                            sx={{
                                                                px: 1,
                                                                py: 0.6,
                                                                borderRadius: '6px',
                                                                fontSize: '0.68rem',
                                                                fontWeight: active ? 700 : 500,
                                                                backgroundColor: active
                                                                    ? hexToRgba(editingPalette.primaryColor, 0.18)
                                                                    : 'transparent',
                                                                color: active
                                                                    ? getReadableAccentOnSurface(editingPalette.primaryColor, editingPalette.sidebarBg)
                                                                    : getContrastText(editingPalette.sidebarBg),
                                                            }}
                                                        >
                                                            {navLabel}
                                                        </Box>
                                                    );
                                                })}
                                            </Box>

                                            {/* Preview Main Area & Cards */}
                                            <Box
                                                sx={{
                                                    flex: 1,
                                                    p: 1.5,
                                                    backgroundColor: editingPalette.pageBg,
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    gap: 1.25,
                                                }}
                                            >
                                                <Box
                                                    data-theme-preview="true"
                                                    sx={{
                                                        p: 1.25,
                                                        borderRadius: '10px',
                                                        backgroundColor: editingPalette.cardBg,
                                                        border: `1px solid ${getSurfaceBorder(editingPalette.cardBg)}`,
                                                    }}
                                                >
                                                    <Typography
                                                        variant="caption"
                                                        sx={{
                                                            display: 'block',
                                                            fontWeight: 700,
                                                            color: getContrastText(editingPalette.cardBg),
                                                        }}
                                                    >
                                                        Active Students
                                                    </Typography>
                                                    <Typography
                                                        variant="h6"
                                                        sx={{
                                                            fontWeight: 800,
                                                            lineHeight: 1.2,
                                                            my: 0.25,
                                                            color: getContrastText(editingPalette.cardBg),
                                                        }}
                                                    >
                                                        1,248
                                                    </Typography>
                                                    <Typography
                                                        variant="caption"
                                                        sx={{
                                                            color: getMutedText(editingPalette.cardBg),
                                                            fontSize: '0.68rem',
                                                        }}
                                                    >
                                                        Sample card surface
                                                    </Typography>
                                                </Box>

                                                <Box
                                                    data-theme-preview="true"
                                                    sx={{
                                                        p: 1.25,
                                                        borderRadius: '10px',
                                                        backgroundColor: editingPalette.cardBg,
                                                        border: `1px solid ${getSurfaceBorder(editingPalette.cardBg)}`,
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'space-between',
                                                        gap: 1,
                                                    }}
                                                >
                                                    <Box
                                                        sx={{
                                                            px: 1.25,
                                                            py: 0.5,
                                                            borderRadius: '7px',
                                                            backgroundColor: editingPalette.primaryColor,
                                                            color: getContrastText(editingPalette.primaryColor),
                                                            fontSize: '0.68rem',
                                                            fontWeight: 700,
                                                        }}
                                                    >
                                                        Primary
                                                    </Box>
                                                    <Box
                                                        sx={{
                                                            px: 1.25,
                                                            py: 0.5,
                                                            borderRadius: '7px',
                                                            backgroundColor: editingPalette.secondaryColor,
                                                            color: getContrastText(editingPalette.secondaryColor),
                                                            fontSize: '0.68rem',
                                                            fontWeight: 700,
                                                        }}
                                                    >
                                                        Secondary
                                                    </Box>
                                                </Box>
                                            </Box>
                                        </Box>
                                    </Box>
                                </Grid>
                            </Grid>
                        </CardContent>
                    </Card>
                </Grid>
                )}

                {/* 4. Classrooms & Halls Configuration */}
                <Grid item xs={12}>
                    <Card elevation={0} sx={cardSx}>
                        <CardContent sx={{ p: 3 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 2 }}>
                                <Avatar
                                    sx={{
                                        backgroundColor: darkMode ? 'rgba(13, 148, 136, 0.16)' : '#CCFBF1',
                                        color: darkMode ? '#5EEAD4' : 'var(--org-secondary-dark, #0F766E)',
                                        width: 40,
                                        height: 40,
                                        borderRadius: '12px',
                                    }}
                                >
                                    <RoomIcon />
                                </Avatar>
                                <Box>
                                    <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                        {t('orgSettings.classroomsTitle')}
                                    </Typography>
                                    <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                        {t('orgSettings.classroomsSubtitle')}
                                    </Typography>
                                </Box>
                            </Box>

                            <Grid container spacing={1.5} sx={{ mb: 2.25 }} alignItems="center">
                                <Grid item xs={12} sm={3}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label="Hall / Room Name"
                                        placeholder="e.g. Hall C"
                                        value={newRoom.name}
                                        onChange={(e) => setNewRoom({ ...newRoom, name: e.target.value })}
                                        sx={fieldSx}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={3}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label="Building"
                                        value={newRoom.building}
                                        onChange={(e) => setNewRoom({ ...newRoom, building: e.target.value })}
                                        sx={fieldSx}
                                    />
                                </Grid>
                                <Grid item xs={6} sm={2}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label="Floor"
                                        value={newRoom.floor}
                                        onChange={(e) => setNewRoom({ ...newRoom, floor: e.target.value })}
                                        sx={fieldSx}
                                    />
                                </Grid>
                                <Grid item xs={6} sm={2}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        type="number"
                                        label="Capacity"
                                        value={newRoom.capacity}
                                        onChange={(e) => setNewRoom({ ...newRoom, capacity: e.target.value })}
                                        sx={fieldSx}
                                    />
                                </Grid>
                                <Grid item xs={12} sm={2}>
                                    <Button
                                        fullWidth
                                        variant="contained"
                                        startIcon={<AddIcon />}
                                        onClick={handleAddRoom}
                                        sx={{
                                            background: 'var(--org-primary, #4F46E5)',
                                            borderRadius: '10px',
                                            py: 1,
                                            textTransform: 'none',
                                            fontWeight: 600,
                                            '&:hover': { background: 'var(--org-primary-dark, #4338CA)' },
                                        }}
                                    >
                                        Add Hall
                                    </Button>
                                </Grid>
                            </Grid>

                            <Grid container spacing={1.5}>
                                {(draft.classrooms || []).map((room) => (
                                    <Grid item xs={12} sm={6} md={4} lg={3} key={room.id}>
                                        <Box
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                p: 1.5,
                                                borderRadius: '12px',
                                                backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.18)' : '#E2E8F0'}`,
                                            }}
                                        >
                                            <Box sx={{ minWidth: 0 }}>
                                                <Typography
                                                    variant="subtitle2"
                                                    sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}
                                                    noWrap
                                                >
                                                    {room.name}
                                                </Typography>
                                                <Typography
                                                    variant="caption"
                                                    sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block' }}
                                                    noWrap
                                                >
                                                    {room.building} • {room.floor} • {room.capacity} seats
                                                </Typography>
                                            </Box>
                                            <IconButton
                                                size="small"
                                                onClick={() => handleRemoveRoom(room.id)}
                                                sx={{ color: darkMode ? '#94A3B8' : '#64748B', '&:hover': { color: '#EF4444' } }}
                                            >
                                                <DeleteIcon fontSize="small" />
                                            </IconButton>
                                        </Box>
                                    </Grid>
                                ))}
                            </Grid>
                        </CardContent>
                    </Card>
                </Grid>

                {/* 4. Admin Types & User Types (Super Admin only) */}
                {!isLimited && (
                <Grid item xs={12}>
                    <Card elevation={0} sx={cardSx}>
                        <CardContent sx={{ p: 3 }}>
                            <Box
                                sx={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 1.5,
                                    mb: 2.5,
                                }}
                            >
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                                    <AdminTypeIcon
                                        sx={{
                                            color: darkMode
                                                ? 'var(--org-primary-light, #818CF8)'
                                                : 'var(--org-primary, #4F46E5)',
                                            fontSize: 24,
                                        }}
                                    />
                                    <Box>
                                        <Typography
                                            variant="subtitle1"
                                            sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}
                                        >
                                            Admin Types &amp; User Types
                                        </Typography>
                                        <Typography
                                            variant="caption"
                                            sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}
                                        >
                                            Add custom admin or user roles with page permissions. New types appear in the
                                            sidebar under Admin and Users so you can create accounts that can log in.
                                        </Typography>
                                    </Box>
                                </Box>
                            </Box>

                            <Grid container spacing={3}>
                                {[
                                    {
                                        category: 'admin',
                                        title: 'Admin Types',
                                        icon: <AdminTypeIcon fontSize="small" />,
                                        builtIn: ['Sub Admin', "Teacher's Admin"],
                                        items: draft.customAdminTypes || [],
                                        buttonLabel: 'Add Admin Type',
                                        accent: 'var(--org-primary, #4F46E5)',
                                    },
                                    {
                                        category: 'user',
                                        title: 'User Types',
                                        icon: <UserTypeIcon fontSize="small" />,
                                        builtIn: ['Students', 'Teachers'],
                                        items: draft.customUserTypes || [],
                                        buttonLabel: 'Add User Type',
                                        accent: 'var(--org-secondary, #0D9488)',
                                    },
                                ].map((section) => (
                                    <Grid item xs={12} md={6} key={section.category}>
                                        <Box
                                            sx={{
                                                p: 2.25,
                                                borderRadius: '14px',
                                                backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.18)' : '#E2E8F0'}`,
                                                height: '100%',
                                            }}
                                        >
                                            <Box
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    gap: 1,
                                                    mb: 1.5,
                                                }}
                                            >
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                    <Box sx={{ color: section.accent, display: 'flex' }}>
                                                        {section.icon}
                                                    </Box>
                                                    <Typography
                                                        variant="subtitle2"
                                                        sx={{
                                                            fontWeight: 700,
                                                            color: darkMode ? '#F8FAFC' : '#0F172A',
                                                        }}
                                                    >
                                                        {section.title}
                                                    </Typography>
                                                </Box>
                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    startIcon={<AddIcon />}
                                                    onClick={() => openAddTypeDialog(section.category)}
                                                    sx={{
                                                        background: section.accent,
                                                        borderRadius: '10px',
                                                        textTransform: 'none',
                                                        fontWeight: 600,
                                                    }}
                                                >
                                                    {section.buttonLabel}
                                                </Button>
                                            </Box>

                                            {/* Built-in types */}
                                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 2 }}>
                                                {section.builtIn.map((name) => (
                                                    <Chip
                                                        key={name}
                                                        size="small"
                                                        icon={<LockIcon sx={{ fontSize: 13 }} />}
                                                        label={`${name} (Built-in)`}
                                                        variant="outlined"
                                                        sx={{
                                                            borderRadius: '8px',
                                                            fontWeight: 600,
                                                            fontSize: '0.75rem',
                                                            color: darkMode ? '#94A3B8' : '#475569',
                                                            borderColor: darkMode
                                                                ? 'rgba(148, 163, 184, 0.25)'
                                                                : '#CBD5E1',
                                                        }}
                                                    />
                                                ))}
                                            </Box>

                                            {/* Custom types list */}
                                            {section.items.length === 0 ? (
                                                <Typography
                                                    variant="caption"
                                                    sx={{ color: darkMode ? '#64748B' : '#94A3B8', display: 'block' }}
                                                >
                                                    No custom {section.title.toLowerCase()} added yet.
                                                </Typography>
                                            ) : (
                                                <Stack spacing={1.25}>
                                                    {section.items.map((item) => (
                                                        <Box
                                                            key={item.key}
                                                            sx={{
                                                                p: 1.5,
                                                                borderRadius: '12px',
                                                                backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                                                                border: `1px solid ${
                                                                    darkMode
                                                                        ? 'rgba(148, 163, 184, 0.16)'
                                                                        : '#E2E8F0'
                                                                }`,
                                                            }}
                                                        >
                                                            <Box
                                                                sx={{
                                                                    display: 'flex',
                                                                    alignItems: 'flex-start',
                                                                    justifyContent: 'space-between',
                                                                    gap: 1,
                                                                }}
                                                            >
                                                                <Box sx={{ minWidth: 0 }}>
                                                                    <Typography
                                                                        variant="subtitle2"
                                                                        sx={{
                                                                            fontWeight: 700,
                                                                            color: darkMode ? '#F8FAFC' : '#0F172A',
                                                                        }}
                                                                    >
                                                                        {item.label}
                                                                    </Typography>
                                                                    {item.description && (
                                                                        <Typography
                                                                            variant="caption"
                                                                            sx={{
                                                                                color: darkMode ? '#94A3B8' : '#64748B',
                                                                                display: 'block',
                                                                            }}
                                                                        >
                                                                            {item.description}
                                                                        </Typography>
                                                                    )}
                                                                </Box>
                                                                <Box sx={{ display: 'flex', gap: 0.25, flexShrink: 0 }}>
                                                                    <IconButton
                                                                        size="small"
                                                                        onClick={() =>
                                                                            openEditTypeDialog(section.category, item)
                                                                        }
                                                                        sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}
                                                                    >
                                                                        <EditIcon fontSize="small" />
                                                                    </IconButton>
                                                                    <IconButton
                                                                        size="small"
                                                                        onClick={() =>
                                                                            handleDeleteCustomType(section.category, item)
                                                                        }
                                                                        sx={{
                                                                            color: darkMode ? '#94A3B8' : '#64748B',
                                                                            '&:hover': { color: '#EF4444' },
                                                                        }}
                                                                    >
                                                                        <DeleteIcon fontSize="small" />
                                                                    </IconButton>
                                                                </Box>
                                                            </Box>
                                                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 1 }}>
                                                                {(item.permissions || []).map((perm) => (
                                                                    <Chip
                                                                        key={perm}
                                                                        size="small"
                                                                        label={PERMISSION_LABEL_MAP[perm] || perm}
                                                                        sx={{
                                                                            ...chipSx,
                                                                            height: 22,
                                                                            fontSize: '0.7rem',
                                                                        }}
                                                                    />
                                                                ))}
                                                            </Box>
                                                        </Box>
                                                    ))}
                                                </Stack>
                                            )}
                                        </Box>
                                    </Grid>
                                ))}
                            </Grid>
                        </CardContent>
                    </Card>
                </Grid>
                )}
            </Grid>

            {/* Add / Edit Custom Admin or User Type Dialog */}
            <Dialog
                open={typeDialog.open}
                onClose={() => setTypeDialog((prev) => ({ ...prev, open: false }))}
                maxWidth="sm"
                fullWidth
                PaperProps={{
                    sx: {
                        borderRadius: '16px',
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        color: 'var(--org-card-text, #0F172A)',
                    },
                }}
            >
                <DialogTitle sx={{ fontWeight: 700 }}>
                    {typeDialog.editingKey ? 'Edit' : 'Add'}{' '}
                    {typeDialog.category === 'admin' ? 'Admin Type' : 'User Type'}
                </DialogTitle>
                <DialogContent sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <TextField
                        autoFocus
                        fullWidth
                        size="small"
                        label="Type Name *"
                        placeholder={
                            typeDialog.category === 'admin'
                                ? 'e.g. Receptionist, Accountant, Branch Manager'
                                : 'e.g. Parent, Visiting Lecturer, Staff'
                        }
                        value={typeDialog.label}
                        onChange={(e) => setTypeDialog((prev) => ({ ...prev, label: e.target.value }))}
                        sx={fieldSx}
                    />
                    <TextField
                        fullWidth
                        size="small"
                        label="Description (Optional)"
                        placeholder="Short note about what this role handles"
                        value={typeDialog.description}
                        onChange={(e) =>
                            setTypeDialog((prev) => ({ ...prev, description: e.target.value }))
                        }
                        sx={fieldSx}
                    />
                    <Box>
                        <Typography
                            variant="subtitle2"
                            sx={{ fontWeight: 700, mb: 0.75, color: darkMode ? '#F8FAFC' : '#0F172A' }}
                        >
                            Page Permissions
                        </Typography>
                        <Typography
                            variant="caption"
                            sx={{ display: 'block', mb: 1, color: darkMode ? '#94A3B8' : '#64748B' }}
                        >
                            Choose which pages accounts of this type can open after logging in.
                        </Typography>
                        <Grid container spacing={0.5}>
                            {CUSTOM_PERMISSION_OPTIONS.map((opt) => (
                                <Grid item xs={12} sm={6} key={opt.key}>
                                    <FormControlLabel
                                        control={
                                            <Checkbox
                                                size="small"
                                                checked={typeDialog.permissions.includes(opt.key)}
                                                onChange={() => toggleTypePermission(opt.key)}
                                            />
                                        }
                                        label={
                                            <Box>
                                                <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
                                                    {opt.label}
                                                </Typography>
                                                <Typography
                                                    variant="caption"
                                                    sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}
                                                >
                                                    {opt.description}
                                                </Typography>
                                            </Box>
                                        }
                                        sx={{ alignItems: 'flex-start', m: 0, py: 0.5 }}
                                    />
                                </Grid>
                            ))}
                        </Grid>
                    </Box>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
                    <Button
                        color="inherit"
                        onClick={() => setTypeDialog((prev) => ({ ...prev, open: false }))}
                        sx={{ borderRadius: '10px', textTransform: 'none' }}
                    >
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        disabled={saving || !typeDialog.label.trim()}
                        onClick={handleSaveCustomType}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            background: 'var(--org-primary, #4F46E5)',
                        }}
                    >
                        {typeDialog.editingKey ? 'Save Changes' : 'Create Type'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
});

export default OrganizationSettingsPanel;
