import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box,
    Card,
    CardContent,
    Typography,
    Avatar,
    Button,
    TextField,
    Grid,
    Divider,
    CircularProgress,
    Alert,
    Snackbar,
    Chip,
    Stack,
    Tooltip,
} from '@mui/material';
import {
    PhotoCamera as PhotoCameraIcon,
    Save as SaveIcon,
    Close as CancelIcon,
    Person as PersonIcon,
    Email as EmailIcon,
    Phone as PhoneIcon,
    LocationOn as LocationIcon,
    Badge as BadgeIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../../context/ThemeContext';
import { useLanguage } from '../../../context/LanguageContext';

const formatRoleLabel = (role) => {
    if (role === 'superAdmin') return 'Super Admin';
    if (role === 'subAdmin') return 'Sub Admin';
    if (role === 'teachersAdmin') return 'Teacher Admin';
    if (role === 'teacher') return 'Teacher';
    if (role === 'student') return 'Student';
    return role || 'Administrator';
};

const EMPTY_FORM = {
    name: '',
    email: '',
    phone: '',
    countryCode: '+94',
    street: '',
    city: '',
    district: '',
    country: 'Sri Lanka',
    profileImage: null,
};

const Profile = () => {
    const navigate = useNavigate();
    const { darkMode } = useThemeContext();
    const { t } = useLanguage();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
    const [role, setRole] = useState('');
    const [imagePreview, setImagePreview] = useState(null);
    const [savedImagePreview, setSavedImagePreview] = useState(null);
    const [savedData, setSavedData] = useState(EMPTY_FORM);
    const [formData, setFormData] = useState(EMPTY_FORM);

    useEffect(() => {
        fetchUserProfile();
    }, []);

    const fetchUserProfile = async () => {
        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const response = await fetch('http://localhost:5000/api/users/profile', {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });

            if (!response.ok) {
                throw new Error('Failed to fetch profile');
            }

            const data = await response.json();
            const normalized = {
                name: data.name || '',
                email: data.email || '',
                phone: data.phone || '',
                countryCode: data.countryCode || '+94',
                street: data.street || '',
                city: data.city || '',
                district: data.district || '',
                country: data.country || 'Sri Lanka',
                profileImage: null,
            };
            setSavedData(normalized);
            setFormData(normalized);
            setRole(data.role || JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}')?.role || '');

            const rawImg = data.profile_image_path || data.profile_picture_path || null;
            const imgUrl = rawImg
                ? rawImg.startsWith('http') || rawImg.startsWith('data:')
                    ? rawImg
                    : `http://localhost:5000/${String(rawImg).replace(/^\/+/, '')}`
                : null;
            setImagePreview(imgUrl);
            setSavedImagePreview(imgUrl);
        } catch (err) {
            console.error('Error fetching profile:', err);
            setSnackbar({ open: true, message: 'Failed to load profile', severity: 'error' });
        } finally {
            setLoading(false);
        }
    };

    const hasChanges = useMemo(() => {
        if (formData.profileImage) return true;
        return (
            formData.name !== savedData.name ||
            formData.email !== savedData.email ||
            formData.phone !== savedData.phone ||
            formData.countryCode !== savedData.countryCode ||
            formData.street !== savedData.street ||
            formData.city !== savedData.city ||
            formData.district !== savedData.district ||
            formData.country !== savedData.country
        );
    }, [formData, savedData]);

    const handleImageChange = (event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                setSnackbar({ open: true, message: 'Image must be smaller than 5MB.', severity: 'warning' });
                return;
            }
            setFormData((prev) => ({ ...prev, profileImage: file }));
            const reader = new FileReader();
            reader.onloadend = () => {
                setImagePreview(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleCancel = () => {
        setFormData({ ...savedData, profileImage: null });
        setImagePreview(savedImagePreview);
        if (window.history.length > 1) {
            navigate(-1);
        } else {
            const fallbackPaths = {
                superAdmin: '/super-admin/dashboard',
                subAdmin: '/subadmin/dashboard',
                teachersAdmin: '/teachers-admin/dashboard',
                student: '/student/dashboard',
            };
            navigate(fallbackPaths[role] || '/super-admin/dashboard');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.name.trim()) {
            setSnackbar({ open: true, message: 'Full Name is required.', severity: 'error' });
            return;
        }
        if (!formData.email.trim()) {
            setSnackbar({ open: true, message: 'Email is required.', severity: 'error' });
            return;
        }

        setSaving(true);
        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const formDataToSend = new FormData();

            Object.keys(formData).forEach((key) => {
                if (key !== 'profileImage') {
                    formDataToSend.append(key, formData[key] ?? '');
                }
            });

            if (formData.profileImage) {
                formDataToSend.append('profileImage', formData.profileImage);
            }

            const response = await fetch('http://localhost:5000/api/users/profile', {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`,
                },
                body: formDataToSend,
            });

            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.message || 'Failed to update profile');
            }

            // Sync both sessionStorage & localStorage and notify Navbar immediately
            try {
                const storedUser = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}');
                const photoPath = result.user?.profile_image_path || result.user?.profile_picture_path || null;
                const updatedUser = {
                    ...storedUser,
                    name: result.user?.name || formData.name.trim(),
                    email: result.user?.email || formData.email.trim(),
                    ...(photoPath
                        ? { profile_picture_path: photoPath, profile_image_path: photoPath }
                        : {}),
                };
                if (sessionStorage.getItem('user')) {
                    sessionStorage.setItem('user', JSON.stringify(updatedUser));
                }
                localStorage.setItem('user', JSON.stringify(updatedUser));
                window.dispatchEvent(new CustomEvent('user-profile-updated', { detail: updatedUser }));
            } catch {
                // Ignore storage parse errors
            }

            setSnackbar({ open: true, message: 'Profile updated successfully!', severity: 'success' });
            await fetchUserProfile();
        } catch (err) {
            console.error('Error updating profile:', err);
            setSnackbar({ open: true, message: err.message || 'Failed to update profile', severity: 'error' });
        } finally {
            setSaving(false);
        }
    };

    const cardSx = {
        background: darkMode
            ? 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)'
            : 'linear-gradient(135deg, #FFFFFF 0%, #F8FAFC 100%)',
        border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.18)' : '#E2E8F0'}`,
        borderRadius: '16px',
        boxShadow: darkMode ? '0 8px 28px rgba(0, 0, 0, 0.28)' : '0 4px 20px rgba(15, 23, 42, 0.06)',
        transition: 'all 0.25s ease',
    };

    const textFieldStyles = {
        '& .MuiOutlinedInput-root': {
            color: darkMode ? '#F8FAFC' : '#0F172A',
            backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
            borderRadius: '10px',
            '& fieldset': {
                borderColor: darkMode ? 'rgba(148, 163, 184, 0.28)' : '#CBD5E1',
            },
            '&:hover fieldset': {
                borderColor: 'var(--org-primary, #4F46E5)',
            },
            '&.Mui-focused fieldset': {
                borderColor: 'var(--org-primary, #4F46E5)',
            },
        },
        '& .MuiInputLabel-root': {
            color: darkMode ? '#94A3B8' : '#475569',
            '&.Mui-focused': {
                color: 'var(--org-primary, #4F46E5)',
            },
        },
    };

    const locationSummary = [formData.city, formData.district, formData.country].filter(Boolean).join(', ');

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
                <CircularProgress />
            </Box>
        );
    }

    return (
        <Box
            className="org-page-surface"
            sx={{
                width: '100%',
                px: { xs: 2, md: 3 },
                pb: 4,
                backgroundColor: 'var(--org-page-bg, #F8FAFC)',
                minHeight: '100%',
                transition: 'all 0.25s ease',
            }}
        >
            {/* Modern Page Header Banner */}
            <Card elevation={0} sx={{ ...cardSx, mb: 3 }}>
                <CardContent
                    sx={{
                        p: { xs: 2, sm: 3 },
                        display: 'flex',
                        flexDirection: { xs: 'column', sm: 'row' },
                        alignItems: { xs: 'flex-start', sm: 'center' },
                        justifyContent: 'space-between',
                        gap: 2,
                    }}
                >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Avatar
                            sx={{
                                width: { xs: 48, sm: 54 },
                                height: { xs: 48, sm: 54 },
                                borderRadius: '14px',
                                background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                boxShadow: '0 8px 20px var(--org-primary-border, rgba(79, 70, 229, 0.28))',
                            }}
                        >
                            <PersonIcon sx={{ color: 'var(--org-primary-text, #FFFFFF)', fontSize: 28 }} />
                        </Avatar>
                        <Box>
                            <Typography
                                variant="h4"
                                component="h1"
                                sx={{
                                    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                    fontWeight: 800,
                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                    fontSize: { xs: '1.4rem', sm: '1.75rem' },
                                    lineHeight: 1.2,
                                }}
                            >
                                {t('profile.title')}
                            </Typography>
                            <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B', mt: 0.4 }}>
                                Manage your personal details, contact information, and profile picture
                            </Typography>
                        </Box>
                    </Box>

                    <Stack direction="row" spacing={1} alignItems="center">
                        <Chip
                            icon={<BadgeIcon sx={{ fontSize: 16 }} />}
                            label={formatRoleLabel(role)}
                            size="small"
                            sx={{
                                fontWeight: 700,
                                borderRadius: '8px',
                                backgroundColor: 'var(--org-primary-soft, rgba(79, 70, 229, 0.12))',
                                color: 'var(--org-primary, #4F46E5)',
                            }}
                        />
                        <Chip
                            label="Active"
                            size="small"
                            color="success"
                            sx={{ fontWeight: 700, borderRadius: '8px' }}
                        />
                    </Stack>
                </CardContent>
            </Card>

            <Grid container spacing={3} alignItems="stretch">
                {/* Left Column: Profile Avatar & Summary */}
                <Grid item xs={12} md={4}>
                    <Card elevation={0} sx={{ ...cardSx, height: '100%' }}>
                        <CardContent
                            sx={{
                                p: 3,
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                textAlign: 'center',
                                height: '100%',
                            }}
                        >
                            <Box sx={{ position: 'relative', mb: 2 }}>
                                <input
                                    accept="image/*"
                                    style={{ display: 'none' }}
                                    id="profile-image-upload"
                                    type="file"
                                    onChange={handleImageChange}
                                />
                                <Avatar
                                    src={imagePreview || undefined}
                                    sx={{
                                        width: 124,
                                        height: 124,
                                        fontSize: '2.75rem',
                                        fontWeight: 800,
                                        border: '3px solid var(--org-primary, #4F46E5)',
                                        background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                        color: 'var(--org-primary-text, #FFFFFF)',
                                        boxShadow: '0 8px 24px var(--org-primary-border, rgba(79, 70, 229, 0.25))',
                                    }}
                                >
                                    {!imagePreview && (formData.name ? formData.name.charAt(0).toUpperCase() : 'U')}
                                </Avatar>

                                <Tooltip title="Change profile photo" arrow>
                                    <Box
                                        component="label"
                                        htmlFor="profile-image-upload"
                                        sx={{
                                            position: 'absolute',
                                            bottom: 2,
                                            right: 2,
                                            width: 38,
                                            height: 38,
                                            borderRadius: '50%',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            backgroundColor: 'var(--org-primary, #4F46E5)',
                                            color: 'var(--org-primary-text, #FFFFFF)',
                                            border: `3px solid ${darkMode ? '#1E293B' : '#FFFFFF'}`,
                                            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.2)',
                                            cursor: 'pointer',
                                            transition: 'transform 0.2s ease',
                                            '&:hover': {
                                                transform: 'scale(1.08)',
                                                backgroundColor: 'var(--org-primary-dark, #4338CA)',
                                            },
                                        }}
                                    >
                                        <PhotoCameraIcon sx={{ fontSize: 18 }} />
                                    </Box>
                                </Tooltip>
                            </Box>

                            <Typography variant="h6" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                {formData.name || 'Unnamed User'}
                            </Typography>
                            <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B', mb: 1.5 }}>
                                {formatRoleLabel(role)}
                            </Typography>

                            {formData.profileImage ? (
                                <Chip
                                    size="small"
                                    label="New photo selected (unsaved)"
                                    color="warning"
                                    variant="outlined"
                                    sx={{ mb: 2, fontWeight: 600 }}
                                />
                            ) : (
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', mb: 2 }}>
                                    Click the camera icon to upload a photo (JPG/PNG, max 5MB)
                                </Typography>
                            )}

                            <Divider sx={{ width: '100%', my: 2, borderColor: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0' }} />

                            <Stack spacing={1.5} sx={{ width: '100%', textAlign: 'left' }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                                    <EmailIcon sx={{ fontSize: 18, color: 'var(--org-primary, #4F46E5)' }} />
                                    <Typography variant="body2" sx={{ color: darkMode ? '#CBD5E1' : '#334155', wordBreak: 'break-all' }}>
                                        {formData.email || 'No email set'}
                                    </Typography>
                                </Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                                    <PhoneIcon sx={{ fontSize: 18, color: 'var(--org-primary, #4F46E5)' }} />
                                    <Typography variant="body2" sx={{ color: darkMode ? '#CBD5E1' : '#334155' }}>
                                        {formData.phone ? `${formData.countryCode} ${formData.phone}` : 'No phone number set'}
                                    </Typography>
                                </Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                                    <LocationIcon sx={{ fontSize: 18, color: 'var(--org-primary, #4F46E5)' }} />
                                    <Typography variant="body2" sx={{ color: darkMode ? '#CBD5E1' : '#334155' }}>
                                        {locationSummary || 'No address set'}
                                    </Typography>
                                </Box>
                            </Stack>
                        </CardContent>
                    </Card>
                </Grid>

                {/* Right Column: Editable Form */}
                <Grid item xs={12} md={8}>
                    <Card elevation={0} sx={{ ...cardSx, height: '100%' }}>
                        <CardContent sx={{ p: 3 }}>
                            <form onSubmit={handleSubmit}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2.5 }}>
                                    <PersonIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                                    <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                        Personal Information
                                    </Typography>
                                </Box>

                                <Grid container spacing={2.5}>
                                    <Grid item xs={12} sm={6}>
                                        <TextField
                                            label={t('common.fullName')}
                                            value={formData.name}
                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                            fullWidth
                                            required
                                            sx={textFieldStyles}
                                        />
                                    </Grid>

                                    <Grid item xs={12} sm={6}>
                                        <TextField
                                            label={t('common.email')}
                                            type="email"
                                            value={formData.email}
                                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                            fullWidth
                                            required
                                            sx={textFieldStyles}
                                        />
                                    </Grid>

                                    <Grid item xs={12} sm={4}>
                                        <TextField
                                            label="Country Code"
                                            value={formData.countryCode}
                                            onChange={(e) => setFormData({ ...formData, countryCode: e.target.value })}
                                            fullWidth
                                            sx={textFieldStyles}
                                        />
                                    </Grid>

                                    <Grid item xs={12} sm={8}>
                                        <TextField
                                            label={t('common.phone')}
                                            value={formData.phone}
                                            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                            fullWidth
                                            sx={textFieldStyles}
                                        />
                                    </Grid>

                                    <Grid item xs={12}>
                                        <Divider sx={{ my: 1, borderColor: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0' }} />
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 2 }}>
                                            <LocationIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                                            <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                                {t('common.address')}
                                            </Typography>
                                        </Box>
                                    </Grid>

                                    <Grid item xs={12}>
                                        <TextField
                                            label="Street Address"
                                            value={formData.street}
                                            onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                                            fullWidth
                                            sx={textFieldStyles}
                                        />
                                    </Grid>

                                    <Grid item xs={12} sm={4}>
                                        <TextField
                                            label="City"
                                            value={formData.city}
                                            onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                                            fullWidth
                                            sx={textFieldStyles}
                                        />
                                    </Grid>

                                    <Grid item xs={12} sm={4}>
                                        <TextField
                                            label="District"
                                            value={formData.district}
                                            onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                                            fullWidth
                                            sx={textFieldStyles}
                                        />
                                    </Grid>

                                    <Grid item xs={12} sm={4}>
                                        <TextField
                                            label="Country"
                                            value={formData.country}
                                            onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                                            fullWidth
                                            sx={textFieldStyles}
                                        />
                                    </Grid>

                                    {/* Footer Actions: Cancel & Save Changes */}
                                    <Grid item xs={12}>
                                        <Divider sx={{ mb: 2.5, borderColor: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0' }} />
                                        <Box
                                            sx={{
                                                display: 'flex',
                                                flexDirection: { xs: 'column', sm: 'row' },
                                                alignItems: { xs: 'stretch', sm: 'center' },
                                                justifyContent: 'space-between',
                                                gap: 2,
                                            }}
                                        >
                                            <Box>
                                                {hasChanges && (
                                                    <Chip
                                                        size="small"
                                                        label="Unsaved changes"
                                                        color="warning"
                                                        variant="outlined"
                                                        sx={{ fontWeight: 600 }}
                                                    />
                                                )}
                                            </Box>
                                            <Stack direction="row" spacing={1.5} justifyContent="flex-end">
                                                <Button
                                                    type="button"
                                                    variant="outlined"
                                                    startIcon={<CancelIcon />}
                                                    disabled={saving}
                                                    onClick={handleCancel}
                                                    sx={{
                                                        px: 3,
                                                        py: 1,
                                                        borderRadius: '10px',
                                                        textTransform: 'none',
                                                        fontWeight: 600,
                                                        borderColor: darkMode ? 'rgba(148, 163, 184, 0.4)' : '#CBD5E1',
                                                        color: darkMode ? '#E2E8F0' : '#334155',
                                                        '&:hover': {
                                                            borderColor: darkMode ? '#94A3B8' : '#94A3B8',
                                                            backgroundColor: darkMode ? 'rgba(148, 163, 184, 0.1)' : '#F1F5F9',
                                                        },
                                                    }}
                                                >
                                                    {t('settings.cancel', 'Cancel')}
                                                </Button>
                                                <Button
                                                    type="submit"
                                                    variant="contained"
                                                    startIcon={saving ? <CircularProgress size={18} color="inherit" /> : <SaveIcon />}
                                                    disabled={saving}
                                                    sx={{
                                                        px: 3.5,
                                                        py: 1,
                                                        borderRadius: '10px',
                                                        textTransform: 'none',
                                                        fontWeight: 700,
                                                        background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-dark, #4338CA) 100%)',
                                                        color: 'var(--org-primary-text, #FFFFFF)',
                                                        boxShadow: '0 6px 16px var(--org-primary-border, rgba(79, 70, 229, 0.28))',
                                                        '&:hover': {
                                                            background: 'linear-gradient(135deg, var(--org-primary-dark, #4338CA) 0%, var(--org-primary, #4F46E5) 100%)',
                                                        },
                                                    }}
                                                >
                                                    {saving ? 'Saving...' : t('profile.saveProfile')}
                                                </Button>
                                            </Stack>
                                        </Box>
                                    </Grid>
                                </Grid>
                            </form>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={4000}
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
        </Box>
    );
};

export default Profile;
