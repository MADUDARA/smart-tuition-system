import React, { useState, useRef } from 'react';
import {
    Box,
    Typography,
    Switch,
    FormControlLabel,
    Select,
    MenuItem,
    FormControl,
    InputLabel,
    Button,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    Avatar,
    Grid,
    Card,
    CardContent,
    Chip,
    Stack,
    Snackbar,
    Alert,
} from '@mui/material';
import {
    DarkMode as DarkModeIcon,
    Save as SaveIcon,
    Settings as SettingsIcon,
    Palette as PaletteIcon,
    Translate as TranslateIcon,
    NotificationsActive as NotificationsActiveIcon,
    Lock as LockIcon,
    CheckCircle as CheckCircleIcon,
    ManageAccounts as AccountPrefsIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../../context/ThemeContext';
import { useLanguage } from '../../../context/LanguageContext';
import OrganizationSettingsPanel from '../../../components/OrganizationSettingsPanel';
import TeacherAdminSettingsPanel from '../../../components/TeacherAdminSettingsPanel';
import BankAccountSettingsPanel from '../../../components/BankAccountSettingsPanel';
import { getStoredAuthUser, getStoredAuthToken } from '../../../utils/teacherAdminPreferences';

const Settings = () => {
    const { darkMode, toggleDarkMode } = useThemeContext();
    const { language, setLanguage, t } = useLanguage();
    const currentUser = getStoredAuthUser();
    const isSuperAdmin = currentUser?.role === 'superAdmin';
    const isSubAdmin = currentUser?.role === 'subAdmin';
    const isTeacherAdmin = currentUser?.role === 'teachersAdmin' || currentUser?.role === 'teacher_admin';
    const isTeacher = currentUser?.role === 'teacher';
    const isTeachingWorkspaceRole = isTeacherAdmin || isTeacher;
    const canEditOrgSettings = isSuperAdmin || isSubAdmin;
    const orgSettingsRef = useRef(null);
    const teacherAdminSettingsRef = useRef(null);
    const [savingAll, setSavingAll] = useState(false);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
    const [notifications, setNotifications] = useState({
        email: true,
        push: true,
        sms: false,
    });
    const [securitySettings, setSecuritySettings] = useState({
        twoFactor: true, // Always enabled by default
        sessionTimeout: 30,
    });
    const [openPasswordDialog, setOpenPasswordDialog] = useState(false);
    const [passwordData, setPasswordData] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
    });

    const handleLanguageChange = (event) => {
        const nextLang = event.target.value;
        setLanguage(nextLang);
        const langMessages = {
            en: 'Language switched to English',
            si: 'භාෂාව සිංහල වෙත මාරු කරන ලදී',
            ta: 'மொழி தமிழுக்கு மாற்றப்பட்டது',
        };
        setSnackbar({
            open: true,
            message: langMessages[nextLang] || 'Language updated',
            severity: 'success',
        });
    };

    const handleNotificationChange = (type) => (event) => {
        setNotifications({
            ...notifications,
            [type]: event.target.checked,
        });
    };

    const handleSecurityChange = (type) => (event) => {
        setSecuritySettings({
            ...securitySettings,
            [type]: event.target.checked,
        });
    };

    const handleSessionTimeoutChange = (event) => {
        setSecuritySettings({
            ...securitySettings,
            sessionTimeout: event.target.value,
        });
    };

    const handlePasswordChange = (event) => {
        setPasswordData({
            ...passwordData,
            [event.target.name]: event.target.value,
        });
    };

    const handleSaveSettings = async () => {
        setSavingAll(true);
        try {
            if (canEditOrgSettings && orgSettingsRef.current?.saveOrganizationSettings) {
                const orgResult = await orgSettingsRef.current.saveOrganizationSettings({ silent: true });
                if (!orgResult.success) {
                    setSnackbar({
                        open: true,
                        message: orgResult.message || 'Failed to save organization settings',
                        severity: 'error',
                    });
                    return;
                }
            }

            if (isTeachingWorkspaceRole && teacherAdminSettingsRef.current?.saveTeacherAdminPreferences) {
                const taResult = await teacherAdminSettingsRef.current.saveTeacherAdminPreferences({ silent: true });
                if (!taResult.success) {
                    setSnackbar({
                        open: true,
                        message: taResult.message || 'Failed to save workspace defaults',
                        severity: 'error',
                    });
                    return;
                }
            }

            const token = getStoredAuthToken();
            try {
                await fetch('http://localhost:5000/api/settings/update', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        twoFactor: securitySettings.twoFactor,
                        sessionTimeout: securitySettings.sessionTimeout,
                        notifications: notifications,
                        language: language
                    })
                });
            } catch (prefError) {
                console.warn('Preferences endpoint unavailable:', prefError);
            }

            setSnackbar({
                open: true,
                message: isTeacher
                    ? 'Teacher workspace defaults and account settings saved!'
                    : isTeacherAdmin
                        ? "Teacher's Admin defaults and account settings saved!"
                        : canEditOrgSettings
                            ? t('orgSettings.savedSuccess')
                            : t('settings.savedSuccess'),
                severity: 'success',
            });
        } catch (error) {
            console.error('Error saving settings:', error);
            setSnackbar({
                open: true,
                message: error.message || 'Failed to save settings',
                severity: 'error',
            });
        } finally {
            setSavingAll(false);
        }
    };

    const handleChangePassword = () => {
        // TODO: Implement password change functionality
        console.log('Changing password...');
        setOpenPasswordDialog(false);
    };

    return (
        <Box sx={{
            display: 'flex',
            flexDirection: 'column',
            width: '100%',
            minHeight: '100%',
            backgroundColor: 'var(--org-page-bg, #F8FAFC)',
            px: { xs: 2, md: 3 },
            pb: 3,
        }}>
            {/* Unified Admin Header (aligned with Reports & Dashboard pages) */}
            <Box sx={{
                display: 'flex',
                flexDirection: { xs: 'column', sm: 'row' },
                justifyContent: 'space-between',
                alignItems: { xs: 'flex-start', sm: 'center' },
                gap: 2,
                mb: 3,
                p: { xs: 2, sm: 2.5, md: 3 },
                background: darkMode
                    ? 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)'
                    : 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
                borderRadius: '16px',
                border: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}`,
                boxShadow: darkMode
                    ? '0 4px 20px rgba(0,0,0,0.3)'
                    : '0 4px 20px rgba(15, 23, 42, 0.06)',
            }}>
                <Box sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: { xs: 1.5, sm: 2 },
                    minWidth: 0,
                }}>
                    <Avatar
                        sx={{
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                            width: { xs: 46, sm: 52 },
                            height: { xs: 46, sm: 52 },
                            borderRadius: '14px',
                            boxShadow: '0 6px 16px var(--org-primary-border, rgba(79, 70, 229, 0.28))',
                            flexShrink: 0,
                        }}
                    >
                        <SettingsIcon sx={{ color: '#FFFFFF', fontSize: { xs: 24, sm: 26 } }} />
                    </Avatar>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
                            <Typography
                                variant="h4"
                                sx={{
                                    fontFamily: "'Plus Jakarta Sans', 'Inter', 'Noto Sans Sinhala', 'Noto Sans Tamil', sans-serif",
                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                    fontWeight: 800,
                                    fontSize: { xs: '1.35rem', sm: '1.65rem', md: '1.85rem' },
                                    lineHeight: 1.25,
                                }}
                            >
                                {isTeacher
                                    ? 'Teacher Settings'
                                    : isTeacherAdmin
                                        ? "Teacher's Admin Settings"
                                        : t('settings.title')}
                            </Typography>
                            {isTeachingWorkspaceRole && (
                                <Chip
                                    label={isTeacher ? 'Teacher' : "Teacher's Admin"}
                                    size="small"
                                    sx={{
                                        fontWeight: 700,
                                        backgroundColor: darkMode ? 'rgba(99, 102, 241, 0.18)' : 'var(--org-primary-soft, #EEF2FF)',
                                        color: darkMode ? '#C7D2FE' : 'var(--org-primary, #4338CA)',
                                        border: `1px solid ${darkMode ? 'rgba(129, 140, 248, 0.35)' : 'var(--org-primary-border, rgba(79, 70, 229, 0.25))'}`,
                                    }}
                                />
                            )}
                        </Box>
                        <Typography
                            variant="body2"
                            sx={{
                                color: darkMode ? '#94A3B8' : '#64748B',
                                fontSize: { xs: '0.85rem', sm: '0.92rem' },
                                mt: 0.25,
                            }}
                        >
                            {isTeachingWorkspaceRole
                                ? 'Manage your default recording paths, live class studio presets, and personal account preferences'
                                : t('settings.subtitle')}
                        </Typography>
                    </Box>
                </Box>
            </Box>

            {/* Organization Settings (Full for Super Admin, Limited Academic/Hall settings for Sub Admin) */}
            {canEditOrgSettings && (
                <OrganizationSettingsPanel
                    ref={orgSettingsRef}
                    mode={isSuperAdmin ? 'full' : 'limited'}
                    onNotify={(message, severity = 'success') =>
                        setSnackbar({ open: true, message, severity })
                    }
                />
            )}

            {/* Teacher / Teacher's Admin Exclusive Settings (Recording Default Path, Live Studio & MCQ Defaults) */}
            {isTeachingWorkspaceRole && (
                <TeacherAdminSettingsPanel
                    ref={teacherAdminSettingsRef}
                    onNotify={(message, severity = 'success') =>
                        setSnackbar({ open: true, message, severity })
                    }
                />
            )}

            {/* Bank Account Number Settings (Super Admin & Teacher) */}
            {(isSuperAdmin || isTeacher) && (
                <BankAccountSettingsPanel
                    onNotify={(message, severity = 'success') =>
                        setSnackbar({ open: true, message, severity })
                    }
                />
            )}

            {/* Personal Account Preferences Section Header */}
            {(canEditOrgSettings || isTeachingWorkspaceRole) && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2.5 }}>
                    <Avatar
                        sx={{
                            backgroundColor: 'var(--org-primary-soft, #4F46E515)',
                            border: '2px solid var(--org-primary, #4F46E5)',
                            width: 44,
                            height: 44,
                        }}
                    >
                        <AccountPrefsIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                    </Avatar>
                    <Box>
                        <Typography
                            variant="h6"
                            sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A', lineHeight: 1.25 }}
                        >
                            Personal Account Preferences
                        </Typography>
                        <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                            Customize appearance, display language, alerts, and sign-in security for your account
                        </Typography>
                    </Box>
                </Box>
            )}

            {/* Settings Grid (Clean symmetrical 2x2 layout) */}
            <Grid container spacing={3}>
                {/* Appearance Settings */}
                <Grid item xs={12} md={6}>
                    <Card
                        elevation={0}
                        sx={{
                            height: '100%',
                            background: darkMode
                                ? 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)'
                                : 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
                            border: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}`,
                            borderRadius: '16px',
                            boxShadow: darkMode ? '0 4px 20px rgba(0,0,0,0.28)' : '0 4px 20px rgba(15, 23, 42, 0.05)',
                            transition: 'all 0.25s ease',
                            '&:hover': {
                                borderColor: darkMode ? 'rgba(129, 140, 248, 0.45)' : 'var(--org-primary-border, rgba(79, 70, 229, 0.35))',
                                boxShadow: darkMode
                                    ? '0 10px 30px rgba(0,0,0,0.38)'
                                    : '0 10px 30px rgba(15, 23, 42, 0.09)',
                            },
                        }}
                    >
                        <CardContent sx={{ p: 3 }}>
                            <Box sx={{ 
                                display: 'flex', 
                                alignItems: 'center', 
                                gap: 2, 
                                mb: 3 
                            }}>
                                <Avatar
                                    sx={{
                                        backgroundColor: 'var(--org-primary-soft, #4F46E515)',
                                        width: 48,
                                        height: 48,
                                        border: `2px solid var(--org-primary, #4F46E5)`,
                                    }}
                                >
                                    <PaletteIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                                </Avatar>
                                <Box>
                                    <Typography
                                        variant="h6"
                                        sx={{
                                            color: darkMode ? '#ffffff' : '#2c3e50',
                                            fontWeight: 'bold',
                                            mb: 0.5,
                                        }}
                                    >
                                        {t('settings.appearance')}
                                    </Typography>
                                    <Typography
                                        variant="body2"
                                        sx={{
                                            color: darkMode ? '#b0b0b0' : '#546e7a',
                                        }}
                                    >
                                        {t('settings.appearanceSubtitle')}
                                    </Typography>
                                </Box>
                            </Box>
                            
                            <FormControlLabel
                                control={
                                    <Switch
                                        checked={darkMode}
                                        onChange={toggleDarkMode}
                                        color="primary"
                                    />
                                }
                                label={
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <DarkModeIcon sx={{ fontSize: '1.2rem' }} />
                                        <Typography sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                            {t('settings.darkMode')}
                                        </Typography>
                                    </Box>
                                }
                                sx={{ width: '100%' }}
                            />
                            
                            <Typography
                                variant="body2"
                                sx={{
                                    color: darkMode ? '#b0b0b0' : '#546e7a',
                                    mt: 2,
                                    fontSize: '0.875rem',
                                }}
                            >
                                {darkMode 
                                    ? t('settings.switchToLight')
                                    : t('settings.switchToDark')
                                }
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>

                {/* Language Settings */}
                <Grid item xs={12} md={6}>
                    <Card
                        elevation={0}
                        sx={{
                            height: '100%',
                            background: darkMode
                                ? 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)'
                                : 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
                            border: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}`,
                            borderRadius: '16px',
                            boxShadow: darkMode ? '0 4px 20px rgba(0,0,0,0.28)' : '0 4px 20px rgba(15, 23, 42, 0.05)',
                            transition: 'all 0.25s ease',
                            '&:hover': {
                                borderColor: darkMode ? 'rgba(129, 140, 248, 0.45)' : 'var(--org-primary-border, rgba(79, 70, 229, 0.35))',
                                boxShadow: darkMode
                                    ? '0 10px 30px rgba(0,0,0,0.38)'
                                    : '0 10px 30px rgba(15, 23, 42, 0.09)',
                            },
                        }}
                    >
                        <CardContent sx={{ p: 3 }}>
                            <Box sx={{ 
                                display: 'flex', 
                                alignItems: 'center', 
                                gap: 2, 
                                mb: 3 
                            }}>
                                <Avatar
                                    sx={{
                                        backgroundColor: 'var(--org-primary-soft, #4F46E515)',
                                        width: 48,
                                        height: 48,
                                        border: `2px solid var(--org-primary, #4F46E5)`,
                                    }}
                                >
                                    <TranslateIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                                </Avatar>
                                <Box>
                                    <Typography
                                        variant="h6"
                                        sx={{
                                            color: darkMode ? '#ffffff' : '#2c3e50',
                                            fontWeight: 'bold',
                                            mb: 0.5,
                                        }}
                                    >
                                        {t('settings.language')}
                                    </Typography>
                                    <Typography
                                        variant="body2"
                                        sx={{
                                            color: darkMode ? '#b0b0b0' : '#546e7a',
                                        }}
                                    >
                                        {t('settings.languageSubtitle')}
                                    </Typography>
                                </Box>
                            </Box>
                            
                            <FormControl fullWidth>
                                <InputLabel
                                    id="language-select-label"
                                    sx={{
                                        color: darkMode ? '#94A3B8' : '#475569',
                                        '&.Mui-focused': { color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)' },
                                    }}
                                >
                                    {t('settings.languageLabel')}
                                </InputLabel>
                                <Select
                                    labelId="language-select-label"
                                    value={language}
                                    label={t('settings.languageLabel')}
                                    onChange={handleLanguageChange}
                                    MenuProps={{
                                        PaperProps: {
                                            sx: {
                                                backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                                                color: darkMode ? '#F8FAFC' : '#0F172A',
                                                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.24)' : '#E2E8F0'}`,
                                                borderRadius: '12px',
                                                mt: 0.5,
                                                '& .MuiMenuItem-root': {
                                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                                    '&:hover': {
                                                        backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.16))' : 'var(--org-primary-soft, #EEF2FF)',
                                                    },
                                                    '&.Mui-selected': {
                                                        backgroundColor: darkMode ? 'var(--org-primary-border, rgba(79, 70, 229, 0.28))' : '#E0E7FF',
                                                        fontWeight: 600,
                                                    },
                                                },
                                            },
                                        },
                                    }}
                                    sx={{
                                        color: darkMode ? '#F8FAFC' : '#0F172A',
                                        borderRadius: '10px',
                                        '& .MuiSelect-icon': {
                                            color: darkMode ? '#94A3B8' : '#475569',
                                        },
                                        '& .MuiOutlinedInput-notchedOutline': {
                                            borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#CBD5E1',
                                        },
                                        '&:hover .MuiOutlinedInput-notchedOutline': {
                                            borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                        },
                                        '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                                            borderColor: 'var(--org-primary-light, #6366F1)',
                                        },
                                    }}
                                >
                                    <MenuItem value="en">English</MenuItem>
                                    <MenuItem value="si">සිංහල (Sinhala)</MenuItem>
                                    <MenuItem value="ta">தமிழ் (Tamil)</MenuItem>
                                </Select>
                            </FormControl>
                        </CardContent>
                    </Card>
                </Grid>

                {/* Notifications Settings */}
                <Grid item xs={12} md={6}>
                    <Card
                        elevation={0}
                        sx={{
                            height: '100%',
                            background: darkMode
                                ? 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)'
                                : 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
                            border: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}`,
                            borderRadius: '16px',
                            boxShadow: darkMode ? '0 4px 20px rgba(0,0,0,0.28)' : '0 4px 20px rgba(15, 23, 42, 0.05)',
                            transition: 'all 0.25s ease',
                            '&:hover': {
                                borderColor: darkMode ? 'rgba(129, 140, 248, 0.45)' : 'var(--org-primary-border, rgba(79, 70, 229, 0.35))',
                                boxShadow: darkMode
                                    ? '0 10px 30px rgba(0,0,0,0.38)'
                                    : '0 10px 30px rgba(15, 23, 42, 0.09)',
                            },
                        }}
                    >
                        <CardContent sx={{ p: 3 }}>
                            <Box sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 2,
                                mb: 3
                            }}>
                                <Avatar
                                    sx={{
                                        backgroundColor: 'var(--org-primary-soft, #4F46E515)',
                                        width: 48,
                                        height: 48,
                                        border: `2px solid var(--org-primary, #4F46E5)`,
                                    }}
                                >
                                    <NotificationsActiveIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                                </Avatar>
                                <Box>
                                    <Typography
                                        variant="h6"
                                        sx={{
                                            color: darkMode ? '#ffffff' : '#0F172A',
                                            fontWeight: 700,
                                            mb: 0.25,
                                        }}
                                    >
                                        {t('settings.notifications')}
                                    </Typography>
                                    <Typography
                                        variant="body2"
                                        sx={{
                                            color: darkMode ? '#94A3B8' : '#64748B',
                                        }}
                                    >
                                        {t('settings.notificationsSubtitle')}
                                    </Typography>
                                </Box>
                            </Box>

                            <Stack spacing={1.5}>
                                {[
                                    {
                                        key: 'email',
                                        label: t('settings.emailNotifications'),
                                        desc: t('settings.emailNotificationsDesc'),
                                    },
                                    {
                                        key: 'push',
                                        label: t('settings.pushNotifications'),
                                        desc: t('settings.pushNotificationsDesc'),
                                    },
                                    {
                                        key: 'sms',
                                        label: t('settings.smsNotifications'),
                                        desc: t('settings.smsNotificationsDesc'),
                                    },
                                ].map((item) => (
                                    <Box
                                        key={item.key}
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: 2,
                                            py: 1.25,
                                            px: 1.5,
                                            borderRadius: '12px',
                                            border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.14)' : '#E2E8F0'}`,
                                            backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#FFFFFF',
                                        }}
                                    >
                                        <Box sx={{ minWidth: 0, flex: 1 }}>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                                <Typography sx={{ color: darkMode ? '#F8FAFC' : '#0F172A', fontWeight: 600, fontSize: '0.92rem' }}>
                                                    {item.label}
                                                </Typography>
                                                {notifications[item.key] && <CheckCircleIcon sx={{ color: '#22C55E', fontSize: '1rem' }} />}
                                            </Box>
                                            <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mt: 0.25 }}>
                                                {item.desc}
                                            </Typography>
                                        </Box>
                                        <Switch
                                            checked={notifications[item.key]}
                                            onChange={handleNotificationChange(item.key)}
                                            color="primary"
                                            sx={{ flexShrink: 0 }}
                                        />
                                    </Box>
                                ))}
                            </Stack>
                        </CardContent>
                    </Card>
                </Grid>

                {/* Security Settings */}
                <Grid item xs={12} md={6}>
                    <Card
                        elevation={0}
                        sx={{
                            height: '100%',
                            background: darkMode
                                ? 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)'
                                : 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
                            border: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}`,
                            borderRadius: '16px',
                            boxShadow: darkMode ? '0 4px 20px rgba(0,0,0,0.28)' : '0 4px 20px rgba(15, 23, 42, 0.05)',
                            transition: 'all 0.25s ease',
                            '&:hover': {
                                borderColor: darkMode ? 'rgba(129, 140, 248, 0.45)' : 'var(--org-primary-border, rgba(79, 70, 229, 0.35))',
                                boxShadow: darkMode
                                    ? '0 10px 30px rgba(0,0,0,0.38)'
                                    : '0 10px 30px rgba(15, 23, 42, 0.09)',
                            },
                        }}
                    >
                        <CardContent sx={{ p: 3 }}>
                            <Box sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 2,
                                mb: 3
                            }}>
                                <Avatar
                                    sx={{
                                        backgroundColor: 'var(--org-primary-soft, #4F46E515)',
                                        width: 48,
                                        height: 48,
                                        border: `2px solid var(--org-primary, #4F46E5)`,
                                    }}
                                >
                                    <LockIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                                </Avatar>
                                <Box>
                                    <Typography
                                        variant="h6"
                                        sx={{
                                            color: darkMode ? '#ffffff' : '#0F172A',
                                            fontWeight: 700,
                                            mb: 0.25,
                                        }}
                                    >
                                        {t('settings.security')}
                                    </Typography>
                                    <Typography
                                        variant="body2"
                                        sx={{
                                            color: darkMode ? '#94A3B8' : '#64748B',
                                        }}
                                    >
                                        {t('settings.securitySubtitle')}
                                    </Typography>
                                </Box>
                            </Box>

                            <Stack spacing={1.5}>
                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 2,
                                        py: 1.25,
                                        px: 1.5,
                                        borderRadius: '12px',
                                        border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.14)' : '#E2E8F0'}`,
                                        backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#FFFFFF',
                                    }}
                                >
                                    <Box sx={{ minWidth: 0, flex: 1 }}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                            <Typography sx={{ color: darkMode ? '#F8FAFC' : '#0F172A', fontWeight: 600, fontSize: '0.92rem' }}>
                                                {t('settings.twoFactor')}
                                            </Typography>
                                            <CheckCircleIcon sx={{ color: '#22C55E', fontSize: '1rem' }} />
                                        </Box>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mt: 0.25 }}>
                                            {t('settings.twoFactorDesc')}
                                        </Typography>
                                    </Box>
                                    <Switch
                                        checked={true}
                                        disabled={true}
                                        color="primary"
                                        sx={{ flexShrink: 0 }}
                                    />
                                </Box>

                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 2,
                                        py: 1.25,
                                        px: 1.5,
                                        borderRadius: '12px',
                                        border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.14)' : '#E2E8F0'}`,
                                        backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#FFFFFF',
                                    }}
                                >
                                    <Box sx={{ minWidth: 0, flex: 1 }}>
                                        <Typography sx={{ color: darkMode ? '#F8FAFC' : '#0F172A', fontWeight: 600, fontSize: '0.92rem' }}>
                                            {t('settings.sessionTimeout')}
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mt: 0.25 }}>
                                            {t('settings.sessionTimeoutDesc')}
                                        </Typography>
                                    </Box>
                                    <Select
                                        value={securitySettings.sessionTimeout}
                                        onChange={handleSessionTimeoutChange}
                                        size="small"
                                        MenuProps={{
                                            PaperProps: {
                                                sx: {
                                                    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                                    border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.24)' : '#E2E8F0'}`,
                                                },
                                            },
                                        }}
                                        sx={{
                                            flexShrink: 0,
                                            minWidth: 112,
                                            borderRadius: '10px',
                                            color: darkMode ? '#F8FAFC' : '#0F172A',
                                            '& .MuiSelect-icon': {
                                                color: darkMode ? '#94A3B8' : '#475569',
                                            },
                                            '& .MuiOutlinedInput-notchedOutline': {
                                                borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#CBD5E1',
                                            },
                                            '&:hover .MuiOutlinedInput-notchedOutline': {
                                                borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                            },
                                            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                                                borderColor: 'var(--org-primary-light, #6366F1)',
                                            },
                                        }}
                                    >
                                        <MenuItem value={15}>{t('settings.15min')}</MenuItem>
                                        <MenuItem value={30}>{t('settings.30min')}</MenuItem>
                                        <MenuItem value={60}>{t('settings.1hour')}</MenuItem>
                                        <MenuItem value={120}>{t('settings.2hours')}</MenuItem>
                                    </Select>
                                </Box>

                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 2,
                                        py: 1.25,
                                        px: 1.5,
                                        borderRadius: '12px',
                                        border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.14)' : '#E2E8F0'}`,
                                        backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#FFFFFF',
                                    }}
                                >
                                    <Box sx={{ minWidth: 0, flex: 1 }}>
                                        <Typography sx={{ color: darkMode ? '#F8FAFC' : '#0F172A', fontWeight: 600, fontSize: '0.92rem' }}>
                                            {t('settings.changePassword')}
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mt: 0.25 }}>
                                            {t('settings.changePasswordDesc')}
                                        </Typography>
                                    </Box>
                                    <Button
                                        variant="outlined"
                                        size="small"
                                        onClick={() => setOpenPasswordDialog(true)}
                                        sx={{
                                            flexShrink: 0,
                                            borderRadius: '10px',
                                            textTransform: 'none',
                                            fontWeight: 600,
                                            color: darkMode ? '#A5B4FC' : 'var(--org-primary, #4F46E5)',
                                            borderColor: darkMode ? 'var(--org-primary-border, rgba(129, 140, 248, 0.5))' : 'var(--org-primary, #4F46E5)',
                                            '&:hover': {
                                                borderColor: 'var(--org-primary-light, #6366F1)',
                                                backgroundColor: 'var(--org-primary-soft, rgba(99, 102, 241, 0.12))',
                                            },
                                        }}
                                    >
                                        {t('settings.change')}
                                    </Button>
                                </Box>
                            </Stack>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            {/* Action Buttons */}
            <Box sx={{ 
                display: 'flex', 
                justifyContent: 'flex-end', 
                mt: 4,
                p: 3,
                background: darkMode 
                    ? 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)'
                    : 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
                borderRadius: '16px',
                border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                boxShadow: darkMode 
                    ? '0 4px 20px rgba(0,0,0,0.2)'
                    : '0 4px 20px rgba(0,0,0,0.08)',
            }}>
                <Button
                    variant="contained"
                    startIcon={<SaveIcon />}
                    disabled={savingAll}
                    onClick={handleSaveSettings}
                    sx={{
                        background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-dark, #4338CA) 100%)',
                        color: '#ffffff',
                        px: 4,
                        py: 1.5,
                        borderRadius: '12px',
                        fontWeight: 'bold',
                        fontSize: '1rem',
                        textTransform: 'none',
                        boxShadow: '0 4px 15px var(--org-primary-border, rgba(79, 70, 229, 0.3))',
                        '&:hover': {
                            background: 'linear-gradient(135deg, var(--org-primary-dark, #4338CA) 0%, #0d47a1 100%)',
                            boxShadow: '0 6px 20px var(--org-primary-border, rgba(79, 70, 229, 0.4))',
                            transform: 'translateY(-2px)',
                        },
                        transition: 'all 0.3s ease',
                    }}
                >
                    {t('settings.saveChanges')}
                </Button>
            </Box>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={3500}
                onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
                sx={{ zIndex: 10010, top: { xs: '72px !important', md: '82px !important' } }}
            >
                <Alert
                    onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                    severity={snackbar.severity}
                    variant="filled"
                    sx={{ borderRadius: '10px', fontWeight: 600 }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>

            <Dialog
                open={openPasswordDialog}
                onClose={() => setOpenPasswordDialog(false)}
                maxWidth="sm"
                fullWidth
                PaperProps={{
                    sx: {
                        background: darkMode 
                            ? 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)'
                            : 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
                        color: darkMode ? '#ffffff' : '#2c3e50',
                        borderRadius: '16px',
                        border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                        boxShadow: darkMode 
                            ? '0 12px 40px rgba(0,0,0,0.4)'
                            : '0 12px 40px rgba(0,0,0,0.15)',
                    }
                }}
            >
                <DialogTitle sx={{ 
                    borderBottom: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                    pb: 2,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2,
                }}>
                    <Avatar
                        sx={{
                            backgroundColor: 'var(--org-primary-soft, #4F46E515)',
                            width: 40,
                            height: 40,
                            border: `2px solid var(--org-primary, #4F46E5)`,
                        }}
                    >
                        <LockIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                    </Avatar>
                    <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                        {t('settings.changePassword')}
                    </Typography>
                </DialogTitle>
                <DialogContent sx={{ pt: '24px !important' }}>
                    <TextField
                        margin="dense"
                        name="currentPassword"
                        label={t('settings.currentPassword')}
                        type="password"
                        fullWidth
                        value={passwordData.currentPassword}
                        onChange={handlePasswordChange}
                        sx={{
                            mb: 3,
                            '& .MuiOutlinedInput-root': {
                                color: darkMode ? '#ffffff' : '#2c3e50',
                                borderRadius: '12px',
                                '& fieldset': {
                                    borderColor: darkMode ? '#333' : '#e0e0e0',
                                },
                                '&:hover fieldset': {
                                    borderColor: darkMode ? '#444' : '#bdbdbd',
                                },
                                '&.Mui-focused fieldset': {
                                    borderColor: 'var(--org-primary, #4F46E5)',
                                },
                            },
                            '& .MuiInputLabel-root': {
                                color: darkMode ? '#ffffff' : '#2c3e50',
                            },
                        }}
                    />
                    <TextField
                        margin="dense"
                        name="newPassword"
                        label={t('settings.newPassword')}
                        type="password"
                        fullWidth
                        value={passwordData.newPassword}
                        onChange={handlePasswordChange}
                        sx={{
                            mb: 3,
                            '& .MuiOutlinedInput-root': {
                                color: darkMode ? '#ffffff' : '#2c3e50',
                                borderRadius: '12px',
                                '& fieldset': {
                                    borderColor: darkMode ? '#333' : '#e0e0e0',
                                },
                                '&:hover fieldset': {
                                    borderColor: darkMode ? '#444' : '#bdbdbd',
                                },
                                '&.Mui-focused fieldset': {
                                    borderColor: 'var(--org-primary, #4F46E5)',
                                },
                            },
                            '& .MuiInputLabel-root': {
                                color: darkMode ? '#ffffff' : '#2c3e50',
                            },
                        }}
                    />
                    <TextField
                        margin="dense"
                        name="confirmPassword"
                        label={t('settings.confirmPassword')}
                        type="password"
                        fullWidth
                        value={passwordData.confirmPassword}
                        onChange={handlePasswordChange}
                        sx={{
                            '& .MuiOutlinedInput-root': {
                                color: darkMode ? '#ffffff' : '#2c3e50',
                                borderRadius: '12px',
                                '& fieldset': {
                                    borderColor: darkMode ? '#333' : '#e0e0e0',
                                },
                                '&:hover fieldset': {
                                    borderColor: darkMode ? '#444' : '#bdbdbd',
                                },
                                '&.Mui-focused fieldset': {
                                    borderColor: 'var(--org-primary, #4F46E5)',
                                },
                            },
                            '& .MuiInputLabel-root': {
                                color: darkMode ? '#ffffff' : '#2c3e50',
                            },
                        }}
                    />
                </DialogContent>
                <DialogActions sx={{ 
                    p: 3, 
                    pt: 2,
                    borderTop: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                }}>
                    <Button
                        onClick={() => setOpenPasswordDialog(false)}
                        sx={{
                            color: darkMode ? '#ffffff' : '#2c3e50',
                            px: 3,
                            py: 1,
                            borderRadius: '8px',
                            '&:hover': {
                                backgroundColor: darkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.04)',
                            },
                        }}
                    >
                        {t('settings.cancel')}
                    </Button>
                    <Button
                        onClick={handleChangePassword}
                        variant="contained"
                        sx={{
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-dark, #4338CA) 100%)',
                            color: '#ffffff',
                            px: 3,
                            py: 1,
                            borderRadius: '8px',
                            fontWeight: 'bold',
                            textTransform: 'none',
                            boxShadow: '0 4px 15px var(--org-primary-border, rgba(79, 70, 229, 0.3))',
                            '&:hover': {
                                background: 'linear-gradient(135deg, var(--org-primary-dark, #4338CA) 0%, #0d47a1 100%)',
                                boxShadow: '0 6px 20px var(--org-primary-border, rgba(79, 70, 229, 0.4))',
                                transform: 'translateY(-1px)',
                            },
                            transition: 'all 0.3s ease',
                        }}
                    >
                        {t('settings.changePassword')}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default Settings; 