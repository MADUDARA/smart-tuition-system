import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box,
    Button,
    Container,
    TextField,
    Typography,
    Alert,
    InputAdornment,
    IconButton,
    Link,
    Divider,
    Avatar,
    Card,
    CardContent,
    Chip,
    Tooltip,
    CircularProgress,
} from '@mui/material';
import {
    Email as EmailIcon,
    Lock as LockIcon,
    Visibility,
    VisibilityOff,
    School as SchoolIcon,
    ArrowBack as ArrowBackIcon,
    LightMode as LightModeIcon,
    DarkMode as DarkModeIcon,
    AdminPanelSettings as AdminIcon,
    Login as LoginIcon,
    HowToReg as RegisterIcon,
    DevicesOther as DevicesOtherIcon,
    Send as SendIcon,
    CheckCircleOutline as CheckCircleOutlineIcon,
    Schedule as ScheduleIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import { useOrganization } from '../context/OrganizationContext';
import { isCustomRole, getCustomPortalLandingPath } from '../utils/customRoleUtils';
import { getDeviceId, getDeviceName } from '../utils/deviceFingerprint';

const Login = () => {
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
    const [infoMessage, setInfoMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [deviceRestriction, setDeviceRestriction] = useState(null);
    const [deviceChangeReason, setDeviceChangeReason] = useState('');
    const [submittingDeviceRequest, setSubmittingDeviceRequest] = useState(false);
    const [deviceRequestSuccess, setDeviceRequestSuccess] = useState('');

    // Clear any leftover dashboard toast notifications and show blocked/session-expired notice if redirected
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
            teal: darkMode ? '#2DD4BF' : 'var(--org-secondary, #0D9488)',
            tealSoft: darkMode ? 'rgba(45, 212, 191, 0.16)' : '#CCFBF1',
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
        if (deviceRestriction) {
            setDeviceRestriction(null);
            setDeviceRequestSuccess('');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setInfoMessage('');
        setDeviceRestriction(null);
        setDeviceRequestSuccess('');
        setLoading(true);

        try {
            const device_id = getDeviceId();
            const device_name = getDeviceName();

            const response = await fetch('http://localhost:5000/api/auth/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify({
                    ...formData,
                    device_id,
                    device_name,
                }),
            });

            const responseText = await response.text();
            let data;
            try {
                data = JSON.parse(responseText);
            } catch (parseError) {
                throw new Error('Server returned invalid response format');
            }

            if (!response.ok) {
                if (response.status === 403 && data.deviceRestricted) {
                    setDeviceRestriction({
                        registeredDeviceName: data.registeredDeviceName || 'Another registered device',
                        currentDeviceName: data.currentDeviceName || device_name,
                        hasPendingRequest: Boolean(data.hasPendingRequest),
                        pendingRequest: data.pendingRequest || null,
                        message: data.message,
                    });
                    return;
                }
                throw new Error(data.message || 'Login failed');
            }

            sessionStorage.setItem('token', data.token);
            sessionStorage.setItem('user', JSON.stringify(data.user));
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));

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
                case 'student':
                    navigate('/student/dashboard');
                    break;
                default:
                    if (isCustomRole(data.user.role)) {
                        navigate(getCustomPortalLandingPath(data.user));
                    } else {
                        navigate('/');
                    }
            }
        } catch (err) {
            console.error('Login error:', err);
            setError(err.message || 'Failed to connect to the server. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleRequestDeviceChange = async () => {
        setError('');
        setDeviceRequestSuccess('');
        const reason = deviceChangeReason.trim();
        if (reason.length < 5) {
            setError('Please enter a short reason for switching your device (at least 5 characters).');
            return;
        }

        try {
            setSubmittingDeviceRequest(true);
            const response = await fetch('http://localhost:5000/api/device-requests/submit', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify({
                    email: formData.email,
                    password: formData.password,
                    new_device_id: getDeviceId(),
                    new_device_name: getDeviceName(),
                    reason,
                }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.message || 'Could not submit device change request');
            }

            setDeviceRequestSuccess(
                data.message || "Request sent to your Teacher's Admin. Once approved, you can sign in from this device."
            );
            setDeviceRestriction((prev) =>
                prev
                    ? {
                          ...prev,
                          hasPendingRequest: true,
                          pendingRequest: data.request || prev.pendingRequest,
                      }
                    : prev
            );
            setDeviceChangeReason('');
        } catch (err) {
            setError(err.message || 'Failed to submit device change request.');
        } finally {
            setSubmittingDeviceRequest(false);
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
                                {!orgSettings.organizationLogo && <SchoolIcon sx={{ fontSize: 30, color: '#FFFFFF' }} />}
                            </Avatar>

                            <Chip
                                label="Student & Teacher Portal"
                                size="small"
                                sx={{
                                    mb: 1.5,
                                    backgroundColor: colors.tealSoft,
                                    color: colors.teal,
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
                                Welcome to {orgName}
                            </Typography>

                            <Typography
                                variant="body2"
                                sx={{
                                    color: colors.textSecondary,
                                    textAlign: 'center',
                                    lineHeight: 1.5,
                                }}
                            >
                                Sign in to view your classes, study materials, and progress
                            </Typography>
                        </Box>

                        {error && (
                            <Alert
                                severity="error"
                                sx={{
                                    width: '100%',
                                    mb: 2,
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

                        {infoMessage && (
                            <Alert
                                severity="info"
                                sx={{
                                    width: '100%',
                                    mb: 2,
                                    borderRadius: 2.5,
                                    ...(darkMode && {
                                        backgroundColor: 'rgba(56, 189, 248, 0.14)',
                                        color: '#BAE6FD',
                                        border: '1px solid rgba(56, 189, 248, 0.3)',
                                        '& .MuiAlert-icon': { color: '#38BDF8' },
                                    }),
                                }}
                            >
                                {infoMessage}
                            </Alert>
                        )}

                        {deviceRestriction && (
                            <Box
                                sx={{
                                    width: '100%',
                                    mb: 2.5,
                                    p: 2,
                                    borderRadius: 2.5,
                                    backgroundColor: darkMode ? 'rgba(245, 158, 11, 0.1)' : '#FFFBEB',
                                    border: `1px solid ${darkMode ? 'rgba(245, 158, 11, 0.35)' : '#FDE68A'}`,
                                }}
                            >
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <DevicesOtherIcon sx={{ color: darkMode ? '#FBBF24' : '#D97706', fontSize: 20 }} />
                                        <Typography
                                            variant="subtitle2"
                                            sx={{ fontWeight: 800, color: darkMode ? '#FDE68A' : '#92400E', lineHeight: 1.2 }}
                                        >
                                            Single-Device Restriction
                                        </Typography>
                                    </Box>
                                    <Link
                                        component="button"
                                        type="button"
                                        variant="caption"
                                        onClick={() => {
                                            setDeviceRestriction(null);
                                            setDeviceRequestSuccess('');
                                            setDeviceChangeReason('');
                                        }}
                                        sx={{
                                            color: darkMode ? '#FCD34D' : '#B45309',
                                            fontWeight: 700,
                                            textDecoration: 'none',
                                            '&:hover': { textDecoration: 'underline' },
                                        }}
                                    >
                                        Dismiss
                                    </Link>
                                </Box>

                                <Typography
                                    variant="body2"
                                    sx={{ color: darkMode ? '#FEF3C7' : '#78350F', fontSize: '0.81rem', mb: 1.5, lineHeight: 1.45 }}
                                >
                                    Only one device is allowed per student account. Submit a request to your Teacher&apos;s Admin to switch to this device.
                                </Typography>

                                <Box
                                    sx={{
                                        p: 1.25,
                                        borderRadius: 2,
                                        backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.55)' : '#FFFFFF',
                                        border: `1px solid ${colors.border}`,
                                        mb: 1.5,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: 0.6,
                                    }}
                                >
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                                        <Typography variant="caption" sx={{ color: colors.textMuted, fontWeight: 600 }}>
                                            Registered Device
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: colors.textPrimary, fontWeight: 700, textAlign: 'right' }}>
                                            {deviceRestriction.registeredDeviceName}
                                        </Typography>
                                    </Box>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                                        <Typography variant="caption" sx={{ color: colors.textMuted, fontWeight: 600 }}>
                                            This Device
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: colors.brand, fontWeight: 700, textAlign: 'right' }}>
                                            {deviceRestriction.currentDeviceName}
                                        </Typography>
                                    </Box>
                                </Box>

                                {deviceRequestSuccess ? (
                                    <Alert
                                        icon={<CheckCircleOutlineIcon fontSize="small" />}
                                        severity="success"
                                        sx={{ borderRadius: 2, fontSize: '0.82rem' }}
                                    >
                                        {deviceRequestSuccess}
                                    </Alert>
                                ) : deviceRestriction.hasPendingRequest ? (
                                    <Alert
                                        icon={<ScheduleIcon fontSize="small" />}
                                        severity="info"
                                        sx={{ borderRadius: 2, fontSize: '0.82rem' }}
                                    >
                                        A device change request is already pending Teacher&apos;s Admin approval. Once approved, sign in again here.
                                    </Alert>
                                ) : (
                                    <Box>
                                        <TextField
                                            fullWidth
                                            size="small"
                                            multiline
                                            minRows={2}
                                            label="Reason for changing device"
                                            placeholder="e.g., Switched to my new phone or laptop..."
                                            value={deviceChangeReason}
                                            onChange={(e) => setDeviceChangeReason(e.target.value)}
                                            sx={{ ...inputSx, mb: 1.5 }}
                                        />
                                        <Button
                                            fullWidth
                                            variant="contained"
                                            disabled={submittingDeviceRequest}
                                            onClick={handleRequestDeviceChange}
                                            startIcon={
                                                submittingDeviceRequest ? (
                                                    <CircularProgress size={16} sx={{ color: '#FFFFFF' }} />
                                                ) : (
                                                    <SendIcon sx={{ fontSize: 17 }} />
                                                )
                                            }
                                            sx={{
                                                py: 1.1,
                                                px: 2,
                                                borderRadius: 2.25,
                                                textTransform: 'none',
                                                fontSize: '0.88rem',
                                                fontWeight: 700,
                                                whiteSpace: 'nowrap',
                                                background: 'linear-gradient(135deg, #D97706 0%, #F59E0B 100%) !important',
                                                color: '#FFFFFF !important',
                                                boxShadow: '0 6px 16px rgba(217, 119, 6, 0.32)',
                                                '& .MuiButton-startIcon': {
                                                    color: '#FFFFFF !important',
                                                },
                                                '&:hover': {
                                                    background: 'linear-gradient(135deg, #B45309 0%, #D97706 100%) !important',
                                                    boxShadow: '0 8px 20px rgba(217, 119, 6, 0.42)',
                                                },
                                                '&:disabled': {
                                                    opacity: 0.7,
                                                    color: '#FFFFFF !important',
                                                },
                                            }}
                                        >
                                            {submittingDeviceRequest
                                                ? 'Sending Request...'
                                                : 'Request Device Change'}
                                        </Button>
                                    </Box>
                                )}
                            </Box>
                        )}

                        <Box component="form" onSubmit={handleSubmit} sx={{ width: '100%' }}>
                            <TextField
                                margin="normal"
                                required
                                fullWidth
                                id="email"
                                label="Email Address"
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
                                                onClick={() => setShowPassword((prev) => !prev)}
                                                edge="end"
                                                sx={{ color: colors.textMuted }}
                                            >
                                                {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                                            </IconButton>
                                        </InputAdornment>
                                    ),
                                }}
                                sx={inputSx}
                            />

                            <Box sx={{ textAlign: 'right', mt: 0.75 }}>
                                <Link
                                    component="button"
                                    type="button"
                                    variant="body2"
                                    onClick={() =>
                                        setInfoMessage(
                                            `Please contact your institute administrator or email ${orgSettings.supportEmail || 'support@genesistuition.edu'} to reset your password.`
                                        )
                                    }
                                    sx={{
                                        color: darkMode ? '#A5B4FC' : colors.brand,
                                        fontWeight: 600,
                                        textDecoration: 'none',
                                        '&:hover': { textDecoration: 'underline' },
                                    }}
                                >
                                    Forgot your password?
                                </Link>
                            </Box>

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
                                    mt: 2.5,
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
                                {loading ? 'Signing in...' : 'Sign In'}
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
                            onClick={() => navigate('/register')}
                            startIcon={<RegisterIcon fontSize="small" />}
                            sx={{
                                mb: 1.5,
                                borderColor: colors.brand,
                                color: colors.brand,
                                backgroundColor: colors.brandSoft,
                                borderRadius: 2.5,
                                py: 1.2,
                                fontWeight: 700,
                                textTransform: 'none',
                                '&:hover': {
                                    borderColor: colors.brandDark,
                                    backgroundColor: colors.brandSoft,
                                    filter: 'brightness(0.97)',
                                },
                            }}
                        >
                            New Student? Register Online
                        </Button>

                        <Button
                            fullWidth
                            variant="outlined"
                            onClick={() => navigate('/admin/login')}
                            startIcon={<AdminIcon fontSize="small" />}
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
                            Administrator Portal
                        </Button>
                    </CardContent>
                </Card>
            </Container>
        </Box>
    );
};

export default Login;
