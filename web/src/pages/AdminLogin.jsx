import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box,
    Button,
    Container,
    TextField,
    Typography,
    Alert,
    Divider,
    Avatar,
    Card,
    CardContent,
    IconButton,
    Chip,
    InputAdornment,
    Tooltip,
    CircularProgress,
} from '@mui/material';
import {
    AdminPanelSettings as AdminIcon,
    Lock as LockIcon,
    Email as EmailIcon,
    School as SchoolIcon,
    ArrowBack as ArrowBackIcon,
    Visibility as VisibilityIcon,
    VisibilityOff as VisibilityOffIcon,
    LightMode as LightModeIcon,
    DarkMode as DarkModeIcon,
    Login as LoginIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import { useOrganization } from '../context/OrganizationContext';
import { isCustomAdminRole, getCustomPortalLandingPath } from '../utils/customRoleUtils';

const AdminLogin = () => {
    const navigate = useNavigate();
    const { darkMode, toggleDarkMode } = useThemeContext();
    const { hideNotification } = useNotification();
    const { settings: orgSettings } = useOrganization();
    const orgName = orgSettings.organizationName || 'Genesis';

    const [formData, setFormData] = useState({
        email: '',
        password: '',
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    // Clear any leftover dashboard toast notifications and show session-expired/blocked notice if redirected
    useEffect(() => {
        if (hideNotification) {
            hideNotification();
        }
        const blockedNotice = sessionStorage.getItem('blockedNotice');
        if (blockedNotice) {
            setError(blockedNotice);
            sessionStorage.removeItem('blockedNotice');
        }
        const sessionExpiredNotice = sessionStorage.getItem('sessionExpiredNotice');
        if (sessionExpiredNotice) {
            setError((prev) => prev || sessionExpiredNotice);
            sessionStorage.removeItem('sessionExpiredNotice');
        }
    }, [hideNotification]);

    const headingFont = "'Plus Jakarta Sans', 'Inter', sans-serif";

    const colors = useMemo(
        () => ({
            pageBg: darkMode
                ? 'linear-gradient(135deg, #090E1E 0%, #171A45 55%, #0F2942 100%)'
                : 'linear-gradient(135deg, #1E1B4B 0%, #312E81 50%, #1D4ED8 100%)',
            surface: darkMode ? '#1E293B' : '#FFFFFF',
            inputBg: darkMode ? '#0F172A' : '#F8FAFC',
            border: darkMode ? 'rgba(148, 163, 184, 0.22)' : '#E2E8F0',
            textPrimary: darkMode ? '#F8FAFC' : '#0F172A',
            textSecondary: darkMode ? '#CBD5E1' : '#475569',
            textMuted: darkMode ? '#94A3B8' : '#64748B',
            brand: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
            brandDark: darkMode ? 'var(--org-primary-light, #6366F1)' : 'var(--org-primary-dark, #4338CA)',
            brandSoft: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.16))' : 'var(--org-primary-soft, #EEF2FF)',
            brandGradient: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
            stripeGradient: 'linear-gradient(90deg, var(--org-primary, #4F46E5) 0%, var(--org-secondary, #0D9488) 100%)',
        }),
        [darkMode]
    );

    const inputSx = {
        '& .MuiOutlinedInput-root': {
            borderRadius: 2.5,
            backgroundColor: colors.inputBg,
            color: colors.textPrimary,
            '& fieldset': { borderColor: colors.border },
            '&:hover fieldset': { borderColor: colors.brand },
            '&.Mui-focused fieldset': {
                borderColor: colors.brand,
                borderWidth: '2px',
            },
        },
        '& .MuiInputLabel-root': {
            color: colors.textMuted,
        },
        '& .MuiInputLabel-root.Mui-focused': {
            color: colors.brand,
        },
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleTogglePassword = () => {
        setShowPassword((prev) => !prev);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const response = await fetch('http://localhost:5000/api/auth/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify(formData),
            });

            const responseText = await response.text();
            let data;
            try {
                data = JSON.parse(responseText);
            } catch (parseError) {
                throw new Error('Server returned invalid response format');
            }

            if (!response.ok) {
                throw new Error(data.message || 'Login failed');
            }

            const adminRoles = ['superAdmin', 'subAdmin', 'teachersAdmin', 'teacher'];
            if (!adminRoles.includes(data.user.role) && !isCustomAdminRole(data.user.role)) {
                throw new Error('Access denied. This login is for administrators only.');
            }

            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));

            if (isCustomAdminRole(data.user.role)) {
                navigate(getCustomPortalLandingPath(data.user));
                return;
            }

            switch (data.user.role) {
                case 'superAdmin':
                    navigate('/super-admin/dashboard');
                    break;
                case 'subAdmin':
                    navigate('/subadmin/dashboard');
                    break;
                case 'teachersAdmin':
                    navigate('/teachers-admin/dashboard');
                    break;
                case 'teacher':
                    navigate('/teacher/dashboard');
                    break;
                default:
                    navigate('/admin/login');
            }
        } catch (err) {
            console.error('Admin login error:', err);
            setError(err.message || 'Failed to connect to the server. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Box
            sx={{
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: colors.pageBg,
                position: 'relative',
                overflow: 'hidden',
                py: 4,
                px: 2,
            }}
        >
            {/* Soft Ambient Glows matching Home Page */}
            <Box
                aria-hidden="true"
                sx={{
                    position: 'absolute',
                    inset: 0,
                    backgroundImage:
                        'radial-gradient(circle at 20% 25%, var(--org-primary-border, rgba(99, 102, 241, 0.35)) 0%, transparent 45%), radial-gradient(circle at 82% 78%, rgba(20, 184, 166, 0.24) 0%, transparent 45%)',
                    pointerEvents: 'none',
                }}
            />

            <Container maxWidth="xs" sx={{ position: 'relative', zIndex: 2, px: 0 }}>
                <Card
                    elevation={0}
                    sx={{
                        width: '100%',
                        backgroundColor: colors.surface,
                        color: colors.textPrimary,
                        borderRadius: 4,
                        border: `1px solid ${colors.border}`,
                        boxShadow: '0 24px 60px rgba(0, 0, 0, 0.28)',
                        overflow: 'hidden',
                    }}
                >
                    {/* Top Brand Accent Stripe */}
                    <Box sx={{ height: 5, background: colors.stripeGradient }} />

                    <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
                        {/* Top Navigation Controls */}
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                mb: 2,
                            }}
                        >
                            <Tooltip title="Back to Home">
                                <IconButton
                                    aria-label="Back to Home"
                                    onClick={() => navigate('/')}
                                    size="small"
                                    sx={{
                                        color: colors.textSecondary,
                                        backgroundColor: colors.inputBg,
                                        border: `1px solid ${colors.border}`,
                                        '&:hover': {
                                            color: colors.brand,
                                            backgroundColor: colors.brandSoft,
                                            borderColor: colors.brand,
                                        },
                                    }}
                                >
                                    <ArrowBackIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>

                            <Tooltip title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}>
                                <IconButton
                                    aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                                    onClick={toggleDarkMode}
                                    size="small"
                                    sx={{
                                        color: colors.textSecondary,
                                        backgroundColor: colors.inputBg,
                                        border: `1px solid ${colors.border}`,
                                        '&:hover': {
                                            color: colors.brand,
                                            backgroundColor: colors.brandSoft,
                                            borderColor: colors.brand,
                                        },
                                    }}
                                >
                                    {darkMode ? <LightModeIcon fontSize="small" /> : <DarkModeIcon fontSize="small" />}
                                </IconButton>
                            </Tooltip>
                        </Box>

                        {/* Header */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 3 }}>
                            <Avatar
                                src={orgSettings.organizationLogo || undefined}
                                sx={{
                                    width: 58,
                                    height: 58,
                                    mb: 1.75,
                                    background: colors.brandGradient,
                                    boxShadow: '0 8px 20px var(--org-primary-border, rgba(79, 70, 229, 0.35))',
                                }}
                            >
                                {!orgSettings.organizationLogo && <AdminIcon sx={{ fontSize: 30, color: '#FFFFFF' }} />}
                            </Avatar>

                            <Chip
                                label={`${orgName} Admin Portal`}
                                size="small"
                                sx={{
                                    mb: 1.5,
                                    backgroundColor: colors.brandSoft,
                                    color: colors.brand,
                                    fontWeight: 700,
                                    fontSize: '0.78rem',
                                }}
                            />

                            <Typography
                                component="h1"
                                variant="h4"
                                sx={{
                                    fontFamily: headingFont,
                                    fontWeight: 800,
                                    fontSize: { xs: '1.6rem', sm: '1.85rem' },
                                    color: colors.textPrimary,
                                    textAlign: 'center',
                                    mb: 0.75,
                                }}
                            >
                                Administrator Sign In
                            </Typography>

                            <Typography
                                variant="body2"
                                sx={{
                                    color: colors.textSecondary,
                                    textAlign: 'center',
                                    lineHeight: 1.5,
                                }}
                            >
                                Sign in to manage classes, faculty, students, and approvals
                            </Typography>
                        </Box>

                        {error && (
                            <Alert
                                severity="error"
                                sx={{
                                    width: '100%',
                                    mb: 2.5,
                                    borderRadius: 2.5,
                                    ...(darkMode && {
                                        backgroundColor: 'rgba(239, 68, 68, 0.14)',
                                        color: '#FCA5A5',
                                        border: '1px solid rgba(239, 68, 68, 0.3)',
                                        '& .MuiAlert-icon': { color: '#F87171' },
                                    }),
                                }}
                            >
                                {error}
                            </Alert>
                        )}

                        <Box component="form" onSubmit={handleSubmit} sx={{ width: '100%' }}>
                            <TextField
                                margin="normal"
                                required
                                fullWidth
                                id="email"
                                label="Admin Email"
                                name="email"
                                type="email"
                                autoComplete="email"
                                autoFocus
                                value={formData.email}
                                onChange={handleChange}
                                InputProps={{
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <EmailIcon sx={{ color: colors.brand, fontSize: 20 }} />
                                        </InputAdornment>
                                    ),
                                }}
                                sx={inputSx}
                            />

                            <TextField
                                margin="normal"
                                required
                                fullWidth
                                name="password"
                                label="Password"
                                type={showPassword ? 'text' : 'password'}
                                id="password"
                                autoComplete="current-password"
                                value={formData.password}
                                onChange={handleChange}
                                InputProps={{
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <LockIcon sx={{ color: colors.brand, fontSize: 20 }} />
                                        </InputAdornment>
                                    ),
                                    endAdornment: (
                                        <InputAdornment position="end">
                                            <IconButton
                                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                                                onClick={handleTogglePassword}
                                                edge="end"
                                                sx={{ color: colors.textMuted }}
                                            >
                                                {showPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                                            </IconButton>
                                        </InputAdornment>
                                    ),
                                }}
                                sx={inputSx}
                            />

                            <Button
                                type="submit"
                                fullWidth
                                variant="contained"
                                disabled={loading}
                                startIcon={
                                    loading ? (
                                        <CircularProgress size={18} sx={{ color: '#FFFFFF' }} />
                                    ) : (
                                        <LoginIcon fontSize="small" />
                                    )
                                }
                                sx={{
                                    mt: 3,
                                    mb: 2,
                                    py: 1.45,
                                    background: colors.brandGradient,
                                    color: '#FFFFFF',
                                    borderRadius: 2.5,
                                    fontSize: '0.98rem',
                                    fontWeight: 700,
                                    textTransform: 'none',
                                    boxShadow: '0 8px 20px var(--org-primary-border, rgba(79, 70, 229, 0.35))',
                                    '&:hover': {
                                        background: colors.brandDark,
                                        transform: 'translateY(-1px)',
                                        boxShadow: '0 10px 24px var(--org-primary-border, rgba(79, 70, 229, 0.45))',
                                    },
                                    '&:disabled': {
                                        opacity: 0.7,
                                        color: '#FFFFFF',
                                    },
                                    transition: 'all 0.2s ease',
                                }}
                            >
                                {loading ? 'Signing In...' : 'Sign In as Administrator'}
                            </Button>
                        </Box>

                        <Divider sx={{ my: 2.5, borderColor: colors.border }}>
                            <Typography variant="caption" sx={{ color: colors.textMuted, fontWeight: 600 }}>
                                OR
                            </Typography>
                        </Divider>

                        <Button
                            fullWidth
                            variant="outlined"
                            onClick={() => navigate('/login')}
                            startIcon={<SchoolIcon fontSize="small" />}
                            sx={{
                                borderColor: colors.border,
                                color: colors.textPrimary,
                                borderRadius: 2.5,
                                py: 1.2,
                                fontWeight: 600,
                                textTransform: 'none',
                                '&:hover': {
                                    borderColor: colors.brand,
                                    color: colors.brand,
                                    backgroundColor: colors.brandSoft,
                                },
                            }}
                        >
                            Go to Student & Teacher Login
                        </Button>
                    </CardContent>
                </Card>
            </Container>
        </Box>
    );
};

export default AdminLogin;
