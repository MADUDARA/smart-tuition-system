import React, { useState, useEffect, useCallback } from 'react';
import {
    Box,
    Grid,
    Typography,
    Card,
    CardContent,
    IconButton,
    Button,
    Chip,
    Avatar,
    Fade,
    Zoom,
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
    AdminPanelSettings as AdminIcon,
    Schedule as ScheduleIcon,
    Person as PersonIcon,
    AccessTime as AccessTimeIcon,
    SpaceDashboard as DashboardHeaderIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import useRealtimeSync from '../../hooks/useRealtimeSync';
import { useLanguage } from '../../context/LanguageContext';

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

const Dashboard = () => {
    const { darkMode } = useThemeContext();
    const { t } = useLanguage();
    const navigate = useNavigate();
    const [stats, setStats] = useState({
        totalStudents: 0,
        totalTeachers: 0,
        totalClasses: 0,
        totalRevenue: 0,
    });
    const [ongoingClasses, setOngoingClasses] = useState([]);
    const [recentActivities, setRecentActivities] = useState([]);

    const fetchDashboardStats = useCallback(async () => {
        try {
            const token = localStorage.getItem('token');
            const response = await fetch('http://localhost:5000/api/sub-admin/dashboard/stats', {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!response.ok) throw new Error('Failed to fetch dashboard stats');
            const data = await response.json();
            setStats(data);
        } catch (error) {
            console.error('Error fetching dashboard stats:', error);
        }
    }, []);

    const fetchOngoingClasses = useCallback(async () => {
        try {
            const token = localStorage.getItem('token');
            const response = await fetch('http://localhost:5000/api/classes/ongoing', {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!response.ok) throw new Error('Failed to fetch ongoing classes');
            const data = await response.json();
            setOngoingClasses(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Error fetching ongoing classes:', error);
        }
    }, []);

    const fetchRecentActivities = useCallback(async () => {
        try {
            const token = localStorage.getItem('token');
            const response = await fetch('http://localhost:5000/api/sub-admin/dashboard/activities', {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!response.ok) throw new Error('Failed to fetch recent activities');
            const data = await response.json();
            setRecentActivities(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Error fetching recent activities:', error);
        }
    }, []);

    const handleRefreshAll = () => {
        fetchDashboardStats();
        fetchOngoingClasses();
        fetchRecentActivities();
    };

    useEffect(() => {
        fetchDashboardStats();
        fetchOngoingClasses();
        fetchRecentActivities();
    }, [fetchDashboardStats, fetchOngoingClasses, fetchRecentActivities]);

    useRealtimeSync(
        ['students', 'teachers', 'classes', 'enrollments', 'payments', 'finance', 'activities', 'stats', 'sub_admins'],
        () => {
            fetchDashboardStats();
            fetchOngoingClasses();
            fetchRecentActivities();
        }
    );

    const getActivityColor = (type) => {
        switch (type) {
            case 'registration':
                return '#4F46E5';
            case 'class':
                return '#0D9488';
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

    return (
        <Container maxWidth={false} disableGutters sx={{ px: { xs: 2, md: 3 }, pb: 3 }}>
            {/* Header - Matches Super Admin Dashboard */}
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
                                {t('dashboard.subAdminTitle', 'Sub Admin Dashboard')}
                            </Typography>
                            <Typography
                                variant="body2"
                                sx={{
                                    color: darkMode ? '#94A3B8' : '#64748B',
                                    fontSize: { xs: '0.875rem', sm: '0.95rem' },
                                }}
                            >
                                {t('dashboard.subtitle')}
                            </Typography>
                        </Box>
                    </Box>

                    <Tooltip title="Refresh dashboard">
                        <IconButton
                            onClick={handleRefreshAll}
                            sx={{
                                backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                color: 'var(--org-primary, #4F46E5)',
                                borderRadius: '12px',
                                width: 42,
                                height: 42,
                                alignSelf: { xs: 'flex-end', sm: 'center' },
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
                </Box>
            </Fade>

            {/* Stats Cards - Exact ModernStatCard Design */}
            <Grid container spacing={{ xs: 1.5, sm: 2, md: 3 }} sx={{ mb: { xs: 3, md: 4 } }}>
                <Grid item xs={12} sm={6} lg={4}>
                    <ModernStatCard
                        title={t('dashboard.totalStudents')}
                        value={stats.totalStudents}
                        icon={PeopleIcon}
                        color="#4F46E5"
                        gradient="linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)"
                        subtitle="Active enrollments"
                        delay={0}
                    />
                </Grid>
                <Grid item xs={12} sm={6} lg={4}>
                    <ModernStatCard
                        title={t('dashboard.totalTeachers')}
                        value={stats.totalTeachers}
                        icon={SchoolIcon}
                        color="#0D9488"
                        gradient="linear-gradient(135deg, #0D9488 0%, #14B8A6 100%)"
                        subtitle="Faculty members"
                        delay={100}
                    />
                </Grid>
                <Grid item xs={12} sm={12} lg={4}>
                    <ModernStatCard
                        title="Total Classes"
                        value={stats.totalClasses}
                        icon={AssessmentIcon}
                        color="#D97706"
                        gradient="linear-gradient(135deg, #D97706 0%, #F59E0B 100%)"
                        subtitle="Available courses"
                        delay={200}
                    />
                </Grid>
            </Grid>

            {/* Ongoing Classes & Recent Activities */}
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
                                            Ongoing Classes
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                            Live sessions running right now
                                        </Typography>
                                    </Box>
                                </Box>
                                <Chip
                                    label={`${ongoingClasses.length} Active`}
                                    color="success"
                                    size="small"
                                    sx={{ fontWeight: 700, borderRadius: '8px' }}
                                />
                            </Box>

                            {ongoingClasses.length === 0 ? (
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
                                        No Ongoing Classes
                                    </Typography>
                                    <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                        No classes are currently in session at the moment.
                                    </Typography>
                                </Box>
                            ) : (
                                <Grid container spacing={2}>
                                    {ongoingClasses.map((cls) => (
                                        <Grid item xs={12} key={cls.class_id}>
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
                                                            {cls.teacher_name || 'Teacher TBA'}
                                                        </Typography>
                                                    </Box>
                                                    <Chip
                                                        label="LIVE"
                                                        color="success"
                                                        size="small"
                                                        sx={{ fontWeight: 700, borderRadius: '8px' }}
                                                    />
                                                </Box>
                                                {cls.schedule?.slots?.length > 0 && (
                                                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1.25 }}>
                                                        {cls.schedule.slots.map((slot, idx) => (
                                                            <Chip
                                                                key={idx}
                                                                label={`${slot.day}: ${slot.startTime} - ${slot.endTime}`}
                                                                size="small"
                                                                variant="outlined"
                                                                color="success"
                                                                sx={{ borderRadius: '8px', fontSize: '0.72rem' }}
                                                            />
                                                        ))}
                                                    </Box>
                                                )}
                                                <Box
                                                    sx={{
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                        alignItems: 'center',
                                                        mt: 1.5,
                                                        pt: 1.25,
                                                        borderTop: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.14)' : '#E2E8F0'}`,
                                                    }}
                                                >
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                        <AccessTimeIcon sx={{ fontSize: 15, color: '#10B981' }} />
                                                        <Typography variant="caption" sx={{ color: '#10B981', fontWeight: 600 }}>
                                                            In Progress
                                                        </Typography>
                                                    </Box>
                                                    <Button
                                                        size="small"
                                                        variant="outlined"
                                                        onClick={() => navigate('/subadmin/class')}
                                                        sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 600 }}
                                                    >
                                                        View Classes
                                                    </Button>
                                                </Box>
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
                                    flexWrap: 'wrap',
                                    gap: 1.5,
                                    mb: 2.5,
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
                                        <AdminIcon sx={{ fontSize: 20, color: '#FFFFFF' }} />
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
                                            Latest actions across the system
                                        </Typography>
                                    </Box>
                                </Box>
                                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                                    <Chip
                                        label={`${recentActivities.length} Activities`}
                                        size="small"
                                        sx={{
                                            fontWeight: 700,
                                            borderRadius: '8px',
                                            backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                            color: 'var(--org-primary, #4F46E5)',
                                        }}
                                    />
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        onClick={() => navigate('/subadmin/activities')}
                                        sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 600 }}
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
                                    <AdminIcon
                                        sx={{ fontSize: 48, color: darkMode ? '#475569' : '#CBD5E1', mb: 1.5 }}
                                    />
                                    <Typography
                                        variant="subtitle1"
                                        sx={{ color: darkMode ? '#F8FAFC' : '#0F172A', fontWeight: 700, mb: 0.5 }}
                                    >
                                        No Recent Activities
                                    </Typography>
                                    <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                        System activities will appear here as they occur.
                                    </Typography>
                                </Box>
                            ) : (
                                <Stack spacing={1.5}>
                                    {recentActivities.slice(0, 6).map((activity) => {
                                        const color = getActivityColor(activity.type);
                                        return (
                                            <Box
                                                key={activity.id}
                                                sx={{
                                                    p: 2,
                                                    borderRadius: '12px',
                                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                                    border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                                                    borderLeft: `4px solid ${color}`,
                                                }}
                                            >
                                                <Box
                                                    sx={{
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                        alignItems: 'flex-start',
                                                        gap: 1,
                                                        mb: 0.75,
                                                    }}
                                                >
                                                    <Box sx={{ minWidth: 0 }}>
                                                        <Typography
                                                            variant="subtitle2"
                                                            sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}
                                                        >
                                                            {activity.title}
                                                        </Typography>
                                                        <Typography
                                                            variant="body2"
                                                            sx={{ color: darkMode ? '#94A3B8' : '#475569', mt: 0.25 }}
                                                        >
                                                            {activity.description}
                                                        </Typography>
                                                    </Box>
                                                    <Chip
                                                        label={activity.type || 'activity'}
                                                        size="small"
                                                        sx={{
                                                            backgroundColor: color,
                                                            color: '#FFFFFF',
                                                            fontWeight: 600,
                                                            textTransform: 'capitalize',
                                                            fontSize: '0.7rem',
                                                            borderRadius: '8px',
                                                            flexShrink: 0,
                                                        }}
                                                    />
                                                </Box>
                                                <Box
                                                    sx={{
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                        alignItems: 'center',
                                                        flexWrap: 'wrap',
                                                        gap: 1,
                                                        pt: 1,
                                                        borderTop: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.14)' : '#E2E8F0'}`,
                                                    }}
                                                >
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                        <PersonIcon sx={{ fontSize: 14, color }} />
                                                        <Typography
                                                            variant="caption"
                                                            sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}
                                                        >
                                                            {activity.user_name}
                                                        </Typography>
                                                        <Chip
                                                            label={activity.user_role}
                                                            size="small"
                                                            variant="outlined"
                                                            sx={{ fontSize: '0.68rem', height: 20, borderRadius: '6px' }}
                                                        />
                                                    </Box>
                                                    <Typography
                                                        variant="caption"
                                                        sx={{ color: darkMode ? '#64748B' : '#94A3B8' }}
                                                    >
                                                        {new Date(activity.timestamp).toLocaleString()}
                                                    </Typography>
                                                </Box>
                                            </Box>
                                        );
                                    })}
                                </Stack>
                            )}
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>
        </Container>
    );
};

export default Dashboard;
