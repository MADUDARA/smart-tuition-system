import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box,
    Grid,
    Typography,
    Card,
    CardContent,
    IconButton,
    Chip,
    Alert,
    CircularProgress,
    Button,
    Zoom,
    Fade,
    Avatar,
    Container,
    LinearProgress,
    Stack,
    Tooltip,
} from '@mui/material';
import {
    PeopleAlt as PeopleIcon,
    School as SchoolIcon,
    Assessment as AssessmentIcon,
    Refresh as RefreshIcon,
    Schedule as ScheduleIcon,
    Person as PersonIcon,
    AccessTime as AccessTimeIcon,
    SpaceDashboard as DashboardHeaderIcon,
    PendingActions as PendingIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import useRealtimeSync from '../../hooks/useRealtimeSync';
import { useLanguage } from '../../context/LanguageContext';
import axios from 'axios';

const ModernStatCard = ({ title, value, icon: Icon, color, gradient, subtitle, delay = 0 }) => {
    const { darkMode } = useThemeContext();

    return (
        <Zoom in timeout={600 + delay}>
            <Card
                sx={{
                    height: '100%',
                    background: darkMode
                        ? 'rgba(30, 41, 59, 0.8)'
                        : 'linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0%, rgba(245, 243, 255, 0.95) 100%)',
                    backdropFilter: 'blur(10px)',
                    borderRadius: '16px',
                    border: darkMode
                        ? '1px solid rgba(71, 85, 105, 0.3)'
                        : '1px solid rgba(226, 232, 240, 0.8)',
                    boxShadow: darkMode
                        ? '0 4px 20px rgba(0, 0, 0, 0.1)'
                        : '0 4px 20px rgba(0, 0, 0, 0.08)',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    position: 'relative',
                    overflow: 'hidden',
                    '&:hover': {
                        transform: 'translateY(-4px)',
                        boxShadow: darkMode
                            ? '0 8px 32px rgba(0, 0, 0, 0.15)'
                            : '0 8px 32px rgba(0, 0, 0, 0.12)',
                    },
                }}
            >
                <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                    <Stack spacing={{ xs: 1.5, sm: 2 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <Avatar
                                sx={{
                                    width: { xs: 40, sm: 48 },
                                    height: { xs: 40, sm: 48 },
                                    background: gradient,
                                    boxShadow: `0 4px 12px ${color}20`,
                                }}
                            >
                                <Icon sx={{ fontSize: { xs: 20, sm: 24 }, color: '#fff' }} />
                            </Avatar>
                            <Chip
                                label="Live"
                                size="small"
                                sx={{
                                    backgroundColor: darkMode ? '#10b981' : '#059669',
                                    color: '#fff',
                                    fontWeight: 500,
                                    fontSize: { xs: '0.7rem', sm: '0.75rem' },
                                }}
                            />
                        </Box>

                        <Box>
                            <Typography
                                variant="h4"
                                sx={{
                                    fontWeight: 700,
                                    color: darkMode ? '#f1f5f9' : '#1e293b',
                                    mb: 0.5,
                                    letterSpacing: '-0.02em',
                                    fontSize: { xs: '1.5rem', sm: '2rem', md: '2.125rem' },
                                }}
                            >
                                {Number(value || 0).toLocaleString()}
                            </Typography>
                            <Typography
                                variant="body2"
                                sx={{
                                    color: darkMode ? '#94a3b8' : '#64748b',
                                    fontWeight: 500,
                                    fontSize: { xs: '0.8rem', sm: '0.875rem' },
                                }}
                            >
                                {title}
                            </Typography>
                            {subtitle && (
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: darkMode ? '#64748B' : '#94A3B8',
                                        display: 'block',
                                        mt: 0.25,
                                    }}
                                >
                                    {subtitle}
                                </Typography>
                            )}
                        </Box>

                        <LinearProgress
                            variant="determinate"
                            value={75}
                            sx={{
                                height: 4,
                                borderRadius: 2,
                                backgroundColor: darkMode ? 'rgba(71, 85, 105, 0.3)' : 'rgba(226, 232, 240, 0.6)',
                                '& .MuiLinearProgress-bar': {
                                    borderRadius: 2,
                                    background: gradient,
                                },
                            }}
                        />
                    </Stack>
                </CardContent>
            </Card>
        </Zoom>
    );
};

const TeachersAdminDashboard = () => {
    const { darkMode } = useThemeContext();
    const { t } = useLanguage();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [stats, setStats] = useState({
        totalStudents: 0,
        totalClasses: 0,
        activeClasses: 0,
        pendingApprovals: 0,
        totalAssessments: 0,
    });
    const [recentActivities, setRecentActivities] = useState([]);
    const [todaysClasses, setTodaysClasses] = useState([]);

    const fetchDashboardStats = useCallback(async ({ silent = false } = {}) => {
        try {
            if (!silent) setLoading(true);
            setError(null);
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const response = await axios.get('http://localhost:5000/api/teacher-admin/dashboard/stats', {
                headers: { Authorization: `Bearer ${token}` },
            });
            setStats(response.data || {});
        } catch (err) {
            console.error('Error fetching dashboard stats:', err);
            if (!silent) setError('Failed to load dashboard statistics');
        } finally {
            if (!silent) setLoading(false);
        }
    }, []);

    const fetchRecentActivities = useCallback(async () => {
        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const response = await axios.get('http://localhost:5000/api/teacher-admin/dashboard/activities', {
                headers: { Authorization: `Bearer ${token}` },
            });
            setRecentActivities(Array.isArray(response.data) ? response.data : []);
        } catch (err) {
            console.error('Error fetching recent activities:', err);
        }
    }, []);

    const fetchTodaysClasses = useCallback(async () => {
        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const response = await axios.get('http://localhost:5000/api/teacher-admin/dashboard/upcoming-classes', {
                headers: { Authorization: `Bearer ${token}` },
            });
            setTodaysClasses(Array.isArray(response.data) ? response.data : []);
        } catch (err) {
            console.error("Error fetching today's classes:", err);
        }
    }, []);

    const handleRefreshAll = useCallback((options = {}) => {
        fetchDashboardStats(options);
        fetchRecentActivities();
        fetchTodaysClasses();
    }, [fetchDashboardStats, fetchRecentActivities, fetchTodaysClasses]);

    useEffect(() => {
        handleRefreshAll();
    }, [handleRefreshAll]);

    useRealtimeSync(
        ['students', 'classes', 'enrollments', 'attendance', 'payments', 'free_cards', 'materials', 'teacher_admins', 'activities', 'stats'],
        () => handleRefreshAll({ silent: true })
    );

    const getActivityColor = (type) => {
        switch (type) {
            case 'registration':
                return '#4F46E5';
            case 'class':
                return '#10B981';
            case 'approval':
                return '#D97706';
            case 'delete':
                return '#EF4444';
            case 'rejection':
                return '#9333EA';
            case 'login':
                return '#475569';
            default:
                return '#4F46E5';
        }
    };

    const panelCardSx = {
        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
        borderRadius: '16px',
        border: '1px solid var(--org-card-border, #E2E8F0)',
        boxShadow: darkMode ? '0 8px 24px rgba(0, 0, 0, 0.28)' : '0 4px 20px rgba(15, 23, 42, 0.05)',
    };

    if (loading) {
        return (
            <Box
                sx={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    minHeight: '60vh',
                }}
            >
                <CircularProgress />
            </Box>
        );
    }

    return (
        <Container maxWidth={false} disableGutters sx={{ px: { xs: 2, md: 3 }, pb: 3 }}>
            {/* Header - Matches Super Admin & Sub Admin Dashboard */}
            <Fade in timeout={400}>
                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: { xs: 'column', sm: 'row' },
                        justifyContent: 'space-between',
                        alignItems: { xs: 'stretch', sm: 'center' },
                        mb: 3,
                        p: { xs: 2.5, sm: 3 },
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        borderRadius: '16px',
                        border: '1px solid var(--org-card-border, #E2E8F0)',
                        boxShadow: darkMode
                            ? '0 8px 24px rgba(0, 0, 0, 0.28)'
                            : '0 4px 20px rgba(15, 23, 42, 0.05)',
                        gap: 2,
                    }}
                >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Avatar
                            sx={{
                                background:
                                    'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                width: { xs: 48, sm: 54 },
                                height: { xs: 48, sm: 54 },
                                borderRadius: '14px',
                                boxShadow: '0 8px 20px var(--org-primary-shadow, rgba(79, 70, 229, 0.3))',
                            }}
                        >
                            <DashboardHeaderIcon
                                sx={{ color: 'var(--org-primary-text, #FFFFFF)', fontSize: { xs: 24, sm: 28 } }}
                            />
                        </Avatar>
                        <Box>
                            <Typography
                                variant="h4"
                                sx={{
                                    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                    fontWeight: 800,
                                    mb: 0.5,
                                    fontSize: { xs: '1.4rem', sm: '1.75rem', md: '2rem' },
                                }}
                            >
                                {t('dashboard.teacherAdminTitle', "Teacher's Admin Dashboard")}
                            </Typography>
                            <Typography
                                variant="body2"
                                sx={{
                                    color: darkMode ? '#94A3B8' : '#64748B',
                                    fontSize: { xs: '0.875rem', sm: '0.95rem' },
                                }}
                            >
                                Manage teachers, classes, and academic activities
                            </Typography>
                        </Box>
                    </Box>

                    <Stack direction="row" spacing={1.25} alignItems="center" sx={{ alignSelf: { xs: 'flex-end', sm: 'center' } }}>
                        <Button
                            variant="contained"
                            size="small"
                            onClick={() => navigate('/teachers-admin/classes')}
                            sx={{
                                borderRadius: '10px',
                                textTransform: 'none',
                                fontWeight: 700,
                                px: 2,
                                py: 1,
                                background:
                                    'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                            }}
                        >
                            Open Classes
                        </Button>
                        <Tooltip title="Refresh dashboard">
                            <IconButton
                                onClick={handleRefreshAll}
                                sx={{
                                    backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                    color: 'var(--org-primary, #4F46E5)',
                                    borderRadius: '12px',
                                    width: 42,
                                    height: 42,
                                    '&:hover': {
                                        backgroundColor: 'var(--org-primary-border, #C7D2FE)',
                                        transform: 'rotate(180deg)',
                                    },
                                    transition: 'all 0.3s ease',
                                }}
                            >
                                <RefreshIcon />
                            </IconButton>
                        </Tooltip>
                    </Stack>
                </Box>
            </Fade>

            {error && (
                <Alert severity="error" sx={{ mb: 3, borderRadius: '12px' }}>
                    {error}
                </Alert>
            )}

            {/* Stats Cards - Exact ModernStatCard Design */}
            <Grid container spacing={{ xs: 1.5, sm: 2, md: 3 }} sx={{ mb: { xs: 3, md: 4 } }}>
                <Grid item xs={12} sm={6} lg={4}>
                    <ModernStatCard
                        title={t('dashboard.totalStudents')}
                        value={stats.totalStudents}
                        icon={PeopleIcon}
                        color="#4F46E5"
                        gradient="linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)"
                        subtitle="Enrolled students"
                        delay={0}
                    />
                </Grid>
                <Grid item xs={12} sm={6} lg={4}>
                    <ModernStatCard
                        title="Active Classes"
                        value={stats.activeClasses}
                        icon={SchoolIcon}
                        color="#0D9488"
                        gradient="linear-gradient(135deg, #0D9488 0%, #14B8A6 100%)"
                        subtitle="Currently running"
                        delay={100}
                    />
                </Grid>
                <Grid item xs={12} sm={12} lg={4}>
                    <ModernStatCard
                        title="Pending Approvals"
                        value={stats.pendingApprovals}
                        icon={PendingIcon}
                        color="#D97706"
                        gradient="linear-gradient(135deg, #D97706 0%, #F59E0B 100%)"
                        subtitle="Awaiting review"
                        delay={200}
                    />
                </Grid>
            </Grid>

            {/* Today's Classes & Recent Activities */}
            <Grid container spacing={{ xs: 2, md: 3 }}>
                <Grid item xs={12} lg={6}>
                    <Card elevation={0} sx={{ ...panelCardSx, height: '100%' }}>
                        <CardContent sx={{ p: 3 }}>
                            <Box
                                sx={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    mb: 2.5,
                                    gap: 1.5,
                                }}
                            >
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                    <Avatar
                                        sx={{
                                            width: 40,
                                            height: 40,
                                            borderRadius: '12px',
                                            background: 'linear-gradient(135deg, #0D9488 0%, #14B8A6 100%)',
                                        }}
                                    >
                                        <SchoolIcon sx={{ fontSize: 20, color: '#FFFFFF' }} />
                                    </Avatar>
                                    <Box>
                                        <Typography
                                            variant="h6"
                                            sx={{
                                                fontWeight: 700,
                                                color: darkMode ? '#F8FAFC' : '#0F172A',
                                                lineHeight: 1.2,
                                            }}
                                        >
                                            Today&apos;s Classes
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                            Scheduled sessions for today
                                        </Typography>
                                    </Box>
                                </Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <Chip
                                        label={`${todaysClasses.length} Scheduled`}
                                        color="success"
                                        size="small"
                                        sx={{ fontWeight: 700, borderRadius: '8px' }}
                                    />
                                    <Button
                                        size="small"
                                        onClick={() => navigate('/teachers-admin/classes')}
                                        sx={{
                                            textTransform: 'none',
                                            fontWeight: 600,
                                            borderRadius: '8px',
                                            color: 'var(--org-primary, #4F46E5)',
                                            backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                            px: 1.5,
                                            '&:hover': {
                                                backgroundColor: 'var(--org-primary-border, #C7D2FE)',
                                            },
                                        }}
                                    >
                                        View All
                                    </Button>
                                </Box>
                            </Box>

                            {todaysClasses.length === 0 ? (
                                <Box
                                    sx={{
                                        py: 5,
                                        px: 2,
                                        textAlign: 'center',
                                        borderRadius: '12px',
                                        backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.4)' : '#F8FAFC',
                                        border: `1px dashed ${darkMode ? 'rgba(148, 163, 184, 0.25)' : '#CBD5E1'}`,
                                    }}
                                >
                                    <ScheduleIcon
                                        sx={{ fontSize: 48, color: darkMode ? '#475569' : '#CBD5E1', mb: 1.5 }}
                                    />
                                    <Typography
                                        variant="subtitle1"
                                        sx={{ color: darkMode ? '#F8FAFC' : '#0F172A', fontWeight: 700, mb: 0.5 }}
                                    >
                                        No classes scheduled for today
                                    </Typography>
                                    <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                        Your scheduled classes will appear here.
                                    </Typography>
                                </Box>
                            ) : (
                                <Grid container spacing={2}>
                                    {todaysClasses.map((cls, index) => (
                                        <Grid item xs={12} key={cls.class_id || index}>
                                            <Box
                                                sx={{
                                                    p: 2,
                                                    borderRadius: '12px',
                                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                                    border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.18)' : '#E2E8F0'}`,
                                                    borderLeft: '4px solid #10B981',
                                                }}
                                            >
                                                <Box
                                                    sx={{
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                        alignItems: 'flex-start',
                                                        mb: 1,
                                                    }}
                                                >
                                                    <Box>
                                                        <Typography
                                                            variant="subtitle1"
                                                            sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}
                                                        >
                                                            {cls.class_name || cls.subject}
                                                        </Typography>
                                                        <Typography
                                                            variant="body2"
                                                            sx={{
                                                                color: darkMode ? '#94A3B8' : '#64748B',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                gap: 0.5,
                                                            }}
                                                        >
                                                            <PersonIcon sx={{ fontSize: 16 }} />
                                                            {cls.teacher_name || 'Assigned Teacher'}
                                                        </Typography>
                                                    </Box>
                                                    <Chip
                                                        label={`${cls.student_count || 0} Students`}
                                                        size="small"
                                                        sx={{
                                                            fontWeight: 700,
                                                            fontSize: '0.72rem',
                                                            borderRadius: '8px',
                                                            backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                                            color: 'var(--org-primary, #4F46E5)',
                                                        }}
                                                    />
                                                </Box>
                                                {cls.schedule && (
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                                                        <AccessTimeIcon sx={{ fontSize: 15, color: darkMode ? '#94A3B8' : '#64748B' }} />
                                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
                                                            {cls.schedule.day} {cls.schedule.startTime} – {cls.schedule.endTime}
                                                        </Typography>
                                                    </Box>
                                                )}
                                            </Box>
                                        </Grid>
                                    ))}
                                </Grid>
                            )}
                        </CardContent>
                    </Card>
                </Grid>

                <Grid item xs={12} lg={6}>
                    <Card elevation={0} sx={{ ...panelCardSx, height: '100%' }}>
                        <CardContent sx={{ p: 3 }}>
                            <Box
                                sx={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    mb: 2.5,
                                    gap: 1.5,
                                    flexWrap: 'wrap',
                                }}
                            >
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                    <Avatar
                                        sx={{
                                            width: 40,
                                            height: 40,
                                            borderRadius: '12px',
                                            background:
                                                'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                        }}
                                    >
                                        <AssessmentIcon sx={{ fontSize: 20, color: 'var(--org-primary-text, #FFFFFF)' }} />
                                    </Avatar>
                                    <Box>
                                        <Typography
                                            variant="h6"
                                            sx={{
                                                fontWeight: 700,
                                                color: darkMode ? '#F8FAFC' : '#0F172A',
                                                lineHeight: 1.2,
                                            }}
                                        >
                                            Recent Activities
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                            Latest system and academic events
                                        </Typography>
                                    </Box>
                                </Box>

                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <Chip
                                        label={`${recentActivities.length} Activities`}
                                        size="small"
                                        variant="outlined"
                                        sx={{
                                            borderColor: 'var(--org-primary, #4F46E5)',
                                            color: 'var(--org-primary, #4F46E5)',
                                            fontWeight: 600,
                                            borderRadius: '8px',
                                        }}
                                    />
                                    <Button
                                        size="small"
                                        onClick={() => navigate('/teachers-admin/activities')}
                                        sx={{
                                            textTransform: 'none',
                                            fontWeight: 600,
                                            borderRadius: '8px',
                                            color: 'var(--org-primary, #4F46E5)',
                                            backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                            px: 1.5,
                                            '&:hover': {
                                                backgroundColor: 'var(--org-primary-border, #C7D2FE)',
                                            },
                                        }}
                                    >
                                        View All
                                    </Button>
                                </Box>
                            </Box>

                            {recentActivities.length === 0 ? (
                                <Box
                                    sx={{
                                        py: 5,
                                        px: 2,
                                        textAlign: 'center',
                                        borderRadius: '12px',
                                        backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.4)' : '#F8FAFC',
                                        border: `1px dashed ${darkMode ? 'rgba(148, 163, 184, 0.25)' : '#CBD5E1'}`,
                                    }}
                                >
                                    <AssessmentIcon
                                        sx={{ fontSize: 48, color: darkMode ? '#475569' : '#CBD5E1', mb: 1.5 }}
                                    />
                                    <Typography
                                        variant="subtitle1"
                                        sx={{ color: darkMode ? '#F8FAFC' : '#0F172A', fontWeight: 700, mb: 0.5 }}
                                    >
                                        No recent activities
                                    </Typography>
                                    <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                        Activities will appear here when users interact with the system.
                                    </Typography>
                                </Box>
                            ) : (
                                <Stack spacing={1.5}>
                                    {recentActivities.slice(0, 5).map((activity, index) => (
                                        <Box
                                            key={activity.id || index}
                                            sx={{
                                                p: 2,
                                                borderRadius: '12px',
                                                backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                                                transition: 'all 0.2s ease',
                                                '&:hover': {
                                                    borderColor: 'var(--org-primary, #4F46E5)',
                                                },
                                            }}
                                        >
                                            <Box
                                                sx={{
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'flex-start',
                                                    gap: 1.5,
                                                    mb: 0.75,
                                                }}
                                            >
                                                <Typography
                                                    variant="subtitle2"
                                                    sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}
                                                >
                                                    {activity.title}
                                                </Typography>
                                                <Chip
                                                    label={activity.type || 'activity'}
                                                    size="small"
                                                    sx={{
                                                        backgroundColor: getActivityColor(activity.type),
                                                        color: '#FFFFFF',
                                                        fontWeight: 600,
                                                        fontSize: '0.7rem',
                                                        height: 22,
                                                        textTransform: 'capitalize',
                                                        borderRadius: '6px',
                                                    }}
                                                />
                                            </Box>
                                            <Typography
                                                variant="body2"
                                                sx={{ color: darkMode ? '#CBD5E1' : '#475569', mb: 1, fontSize: '0.85rem' }}
                                            >
                                                {activity.description}
                                            </Typography>
                                            <Box
                                                sx={{
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center',
                                                    flexWrap: 'wrap',
                                                    gap: 1,
                                                }}
                                            >
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        color: darkMode ? '#94A3B8' : '#64748B',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: 0.5,
                                                    }}
                                                >
                                                    <PersonIcon sx={{ fontSize: 14 }} />
                                                    {activity.user || 'System'}
                                                </Typography>
                                                <Typography variant="caption" sx={{ color: darkMode ? '#64748B' : '#94A3B8' }}>
                                                    {activity.timestamp}
                                                </Typography>
                                            </Box>
                                        </Box>
                                    ))}
                                </Stack>
                            )}
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>
        </Container>
    );
};

export default TeachersAdminDashboard;
