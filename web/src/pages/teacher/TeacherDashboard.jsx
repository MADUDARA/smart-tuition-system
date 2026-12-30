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
    Class as ClassIcon,
    Refresh as RefreshIcon,
    Schedule as ScheduleIcon,
    AccessTime as AccessTimeIcon,
    SpaceDashboard as DashboardHeaderIcon,
    CheckCircle as ActiveIcon,
    ArrowForward as ArrowForwardIcon,
    MenuBook as SubjectIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import { getStoredAuthToken, getStoredAuthUser } from '../../utils/teacherAdminPreferences';
import useRealtimeSync from '../../hooks/useRealtimeSync';

const API_BASE_URL = 'http://localhost:5000';

const ModernStatCard = ({ title, value, icon: Icon, color, gradient, subtitle, delay = 0, onClick }) => {
    const { darkMode } = useThemeContext();

    return (
        <Zoom in timeout={600 + delay}>
            <Card
                onClick={onClick}
                sx={{
                    height: '100%',
                    cursor: onClick ? 'pointer' : 'default',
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

const TeacherDashboard = () => {
    const { darkMode } = useThemeContext();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [teacherData, setTeacherData] = useState({});
    const [myClasses, setMyClasses] = useState([]);
    const [scheduleList, setScheduleList] = useState([]);
    const [stats, setStats] = useState({
        totalClasses: 0,
        activeClasses: 0,
        totalStudents: 0,
        scheduledSessions: 0,
    });

    const loadDashboard = useCallback(async ({ silent = false } = {}) => {
        try {
            if (!silent) setLoading(true);
            setError(null);
            const token = getStoredAuthToken();
            const user = getStoredAuthUser();
            if (!token || !user?.id) {
                setError('Authentication required. Please log in again.');
                return;
            }
            const headers = { Authorization: `Bearer ${token}` };

            const [profileRes, classesRes, studentsRes, scheduleRes] = await Promise.allSettled([
                fetch(`${API_BASE_URL}/api/teacher/${encodeURIComponent(user.id)}`, { headers }),
                fetch(`${API_BASE_URL}/api/teacher/${encodeURIComponent(user.id)}/classes`, { headers }),
                fetch(`${API_BASE_URL}/api/teacher/${encodeURIComponent(user.id)}/students`, { headers }),
                fetch(`${API_BASE_URL}/api/teacher/${encodeURIComponent(user.id)}/schedule/today`, { headers }),
            ]);

            if (profileRes.status === 'fulfilled' && profileRes.value.ok) {
                const profile = await profileRes.value.json();
                setTeacherData(profile || {});
            } else {
                setTeacherData({ name: user.name || 'Teacher', email: user.email || '' });
            }

            let loadedClasses = [];
            if (classesRes.status === 'fulfilled' && classesRes.value.ok) {
                const data = await classesRes.value.json();
                loadedClasses = Array.isArray(data) ? data : [];
                setMyClasses(loadedClasses);
            }

            let uniqueStudentCount = 0;
            if (studentsRes.status === 'fulfilled' && studentsRes.value.ok) {
                const stData = await studentsRes.value.json();
                if (Array.isArray(stData)) {
                    uniqueStudentCount = new Set(stData.map((s) => s.id)).size;
                }
            } else {
                uniqueStudentCount = loadedClasses.reduce((sum, cls) => sum + (cls.studentCount || 0), 0);
            }

            let loadedSchedule = [];
            if (scheduleRes.status === 'fulfilled' && scheduleRes.value.ok) {
                const scData = await scheduleRes.value.json();
                loadedSchedule = Array.isArray(scData) ? scData : [];
                setScheduleList(loadedSchedule);
            }

            setStats({
                totalClasses: loadedClasses.length,
                activeClasses: loadedClasses.filter((c) => String(c.status || 'active').toLowerCase() === 'active').length,
                totalStudents: uniqueStudentCount,
                scheduledSessions: loadedSchedule.length,
            });
        } catch (err) {
            console.error('Error loading teacher dashboard:', err);
            if (!silent) setError('Failed to load dashboard statistics');
        } finally {
            if (!silent) setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadDashboard();
    }, [loadDashboard]);

    useRealtimeSync(
        ['students', 'classes', 'enrollments', 'teachers', 'attendance', 'materials', 'stats'],
        () => loadDashboard({ silent: true })
    );

    const panelCardSx = {
        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
        borderRadius: '16px',
        border: '1px solid var(--org-card-border, #E2E8F0)',
        boxShadow: darkMode ? '0 8px 24px rgba(0, 0, 0, 0.28)' : '0 4px 20px rgba(15, 23, 42, 0.05)',
        height: '100%',
    };

    const getScheduleStatusStyle = (status) => {
        switch (String(status || '').toLowerCase()) {
            case 'ongoing':
                return { label: 'Live Now', bg: '#DCFCE7', color: '#15803D', darkBg: 'rgba(34, 197, 94, 0.2)', darkColor: '#86EFAC' };
            case 'completed':
                return { label: 'Completed', bg: '#E0F2FE', color: '#0369A1', darkBg: 'rgba(14, 165, 233, 0.2)', darkColor: '#7DD3FC' };
            case 'upcoming':
                return { label: 'Upcoming Today', bg: '#FEF3C7', color: '#B45309', darkBg: 'rgba(245, 158, 11, 0.2)', darkColor: '#FCD34D' };
            default:
                return { label: 'Scheduled', bg: '#EEF2FF', color: '#4338CA', darkBg: 'rgba(99, 102, 241, 0.2)', darkColor: '#C7D2FE' };
        }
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
            {/* Unified Header Card (matches Super Admin, Sub Admin, Teacher's Admin) */}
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
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
                                <Typography
                                    variant="h4"
                                    sx={{
                                        fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                        color: darkMode ? '#F8FAFC' : '#0F172A',
                                        fontWeight: 800,
                                        fontSize: { xs: '1.35rem', sm: '1.75rem', md: '1.9rem' },
                                        lineHeight: 1.25,
                                    }}
                                >
                                    Welcome, {teacherData.name || 'Teacher'}
                                </Typography>
                                <Chip
                                    label="Teacher"
                                    size="small"
                                    sx={{
                                        fontWeight: 700,
                                        backgroundColor: darkMode ? 'rgba(99, 102, 241, 0.18)' : 'var(--org-primary-soft, #EEF2FF)',
                                        color: darkMode ? '#C7D2FE' : 'var(--org-primary, #4338CA)',
                                        border: `1px solid ${darkMode ? 'rgba(129, 140, 248, 0.35)' : 'var(--org-primary-border, rgba(79, 70, 229, 0.25))'}`,
                                    }}
                                />
                            </Box>
                            <Typography
                                variant="body2"
                                sx={{
                                    color: darkMode ? '#94A3B8' : '#64748B',
                                    mt: 0.4,
                                    fontSize: { xs: '0.85rem', sm: '0.92rem' },
                                }}
                            >
                                {teacherData.subjects ? `Subject: ${teacherData.subjects}` : 'Assigned Academic Classes'}
                                {teacherData.qualification ? ` • ${teacherData.qualification}` : ''}
                                {teacherData.experience !== undefined && teacherData.experience !== ''
                                    ? ` • ${teacherData.experience} yrs experience`
                                    : ''}
                            </Typography>
                        </Box>
                    </Box>

                    <Stack direction="row" spacing={1.25} alignItems="center" sx={{ justifyContent: { xs: 'flex-end', sm: 'flex-end' } }}>
                        <Button
                            variant="contained"
                            size="small"
                            endIcon={<ArrowForwardIcon />}
                            onClick={() => navigate('/teacher/classes')}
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
                            Open My Classes
                        </Button>
                        <Tooltip title="Refresh Dashboard">
                            <IconButton
                                onClick={loadDashboard}
                                sx={{
                                    border: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}`,
                                    borderRadius: '12px',
                                    color: darkMode ? '#E2E8F0' : '#475569',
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

            {/* 4-Column Stat Cards (aligned with Super Admin, Sub Admin, Teacher's Admin) */}
            <Grid container spacing={3} sx={{ mb: 3 }}>
                <Grid item xs={12} sm={6} lg={3}>
                    <ModernStatCard
                        title="My Classes"
                        value={stats.totalClasses}
                        subtitle="Assigned tuition classes"
                        icon={ClassIcon}
                        color="#4F46E5"
                        gradient="linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)"
                        delay={0}
                        onClick={() => navigate('/teacher/classes')}
                    />
                </Grid>
                <Grid item xs={12} sm={6} lg={3}>
                    <ModernStatCard
                        title="Total Students"
                        value={stats.totalStudents}
                        subtitle="Enrolled across your classes"
                        icon={PeopleIcon}
                        color="#10B981"
                        gradient="linear-gradient(135deg, #059669 0%, #10B981 100%)"
                        delay={100}
                        onClick={() => navigate('/teacher/students')}
                    />
                </Grid>
                <Grid item xs={12} sm={6} lg={3}>
                    <ModernStatCard
                        title="Active Classes"
                        value={stats.activeClasses}
                        subtitle="Currently running courses"
                        icon={ActiveIcon}
                        color="#0EA5E9"
                        gradient="linear-gradient(135deg, #0284C7 0%, #38BDF8 100%)"
                        delay={200}
                        onClick={() => navigate('/teacher/classes')}
                    />
                </Grid>
                <Grid item xs={12} sm={6} lg={3}>
                    <ModernStatCard
                        title="Scheduled Sessions"
                        value={stats.scheduledSessions}
                        subtitle="Timetable slots"
                        icon={ScheduleIcon}
                        color="#F59E0B"
                        gradient="linear-gradient(135deg, #D97706 0%, #F59E0B 100%)"
                        delay={300}
                        onClick={() => navigate('/teacher/attendance')}
                    />
                </Grid>
            </Grid>

            {/* Bottom Two-Column Section: My Classes + Class Schedule */}
            <Grid container spacing={3}>
                {/* My Classes Panel */}
                <Grid item xs={12} md={6}>
                    <Card elevation={0} sx={panelCardSx}>
                        <CardContent sx={{ p: 3 }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2.5 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                    <Avatar
                                        sx={{
                                            width: 40,
                                            height: 40,
                                            backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                            color: 'var(--org-primary, #4F46E5)',
                                            border: '1.5px solid var(--org-primary-border, rgba(79,70,229,0.25))',
                                        }}
                                    >
                                        <SchoolIcon fontSize="small" />
                                    </Avatar>
                                    <Box>
                                        <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                            My Assigned Classes
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                            Click any class to open its LMS, materials, and live studio
                                        </Typography>
                                    </Box>
                                </Box>
                                <Button
                                    size="small"
                                    onClick={() => navigate('/teacher/classes')}
                                    sx={{ textTransform: 'none', fontWeight: 600 }}
                                >
                                    View All
                                </Button>
                            </Box>

                            {myClasses.length === 0 ? (
                                <Box
                                    sx={{
                                        textAlign: 'center',
                                        py: 5,
                                        px: 2,
                                        borderRadius: '12px',
                                        backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#F8FAFC',
                                        border: `1px dashed ${darkMode ? '#334155' : '#CBD5E1'}`,
                                    }}
                                >
                                    <SchoolIcon sx={{ fontSize: 38, color: darkMode ? '#475569' : '#CBD5E1', mb: 1 }} />
                                    <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                        No classes assigned to your account yet.
                                    </Typography>
                                </Box>
                            ) : (
                                <Stack spacing={1.5}>
                                    {myClasses.map((cls) => (
                                        <Box
                                            key={cls.class_id}
                                            onClick={() => navigate(`/teacher/classes/${encodeURIComponent(cls.class_id)}`)}
                                            sx={{
                                                p: 2,
                                                borderRadius: '12px',
                                                cursor: 'pointer',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                gap: 2,
                                                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                                                backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#FFFFFF',
                                                transition: 'all 0.2s ease',
                                                '&:hover': {
                                                    borderColor: 'var(--org-primary, #4F46E5)',
                                                    transform: 'translateX(4px)',
                                                },
                                            }}
                                        >
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                                                <Avatar
                                                    sx={{
                                                        width: 42,
                                                        height: 42,
                                                        borderRadius: '10px',
                                                        background:
                                                            'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                                        flexShrink: 0,
                                                    }}
                                                >
                                                    <SubjectIcon sx={{ fontSize: 20, color: '#fff' }} />
                                                </Avatar>
                                                <Box sx={{ minWidth: 0 }}>
                                                    <Typography
                                                        variant="subtitle2"
                                                        sx={{
                                                            fontWeight: 700,
                                                            color: darkMode ? '#F8FAFC' : '#0F172A',
                                                            whiteSpace: 'nowrap',
                                                            overflow: 'hidden',
                                                            textOverflow: 'ellipsis',
                                                        }}
                                                    >
                                                        {cls.class_name}
                                                    </Typography>
                                                    <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                        {cls.subject || 'Subject'}
                                                        {cls.al_year ? ` • A/L ${cls.al_year}` : ''} • {cls.studentCount || 0} student
                                                        {cls.studentCount === 1 ? '' : 's'}
                                                    </Typography>
                                                </Box>
                                            </Box>
                                            <Stack direction="row" spacing={1} alignItems="center" sx={{ flexShrink: 0 }}>
                                                <Chip
                                                    label={cls.status || 'active'}
                                                    size="small"
                                                    sx={{
                                                        textTransform: 'capitalize',
                                                        fontWeight: 600,
                                                        backgroundColor:
                                                            String(cls.status || 'active').toLowerCase() === 'active'
                                                                ? darkMode
                                                                    ? 'rgba(34, 197, 94, 0.2)'
                                                                    : '#DCFCE7'
                                                                : darkMode
                                                                    ? 'rgba(148, 163, 184, 0.2)'
                                                                    : '#F1F5F9',
                                                        color:
                                                            String(cls.status || 'active').toLowerCase() === 'active'
                                                                ? darkMode
                                                                    ? '#86EFAC'
                                                                    : '#15803D'
                                                                : darkMode
                                                                    ? '#CBD5E1'
                                                                    : '#475569',
                                                    }}
                                                />
                                                <ArrowForwardIcon sx={{ fontSize: 18, color: 'var(--org-primary, #4F46E5)' }} />
                                            </Stack>
                                        </Box>
                                    ))}
                                </Stack>
                            )}
                        </CardContent>
                    </Card>
                </Grid>

                {/* Class Schedule Panel */}
                <Grid item xs={12} md={6}>
                    <Card elevation={0} sx={panelCardSx}>
                        <CardContent sx={{ p: 3 }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2.5 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                    <Avatar
                                        sx={{
                                            width: 40,
                                            height: 40,
                                            backgroundColor: darkMode ? 'rgba(245, 158, 11, 0.16)' : '#FEF3C7',
                                            color: '#D97706',
                                            border: '1.5px solid rgba(245, 158, 11, 0.35)',
                                        }}
                                    >
                                        <ScheduleIcon fontSize="small" />
                                    </Avatar>
                                    <Box>
                                        <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                            Class Schedule
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                            Your active weekly timetable slots
                                        </Typography>
                                    </Box>
                                </Box>
                                <Tooltip title="Refresh Schedule">
                                    <IconButton size="small" onClick={loadDashboard}>
                                        <RefreshIcon fontSize="small" />
                                    </IconButton>
                                </Tooltip>
                            </Box>

                            {scheduleList.length === 0 ? (
                                <Box
                                    sx={{
                                        textAlign: 'center',
                                        py: 5,
                                        px: 2,
                                        borderRadius: '12px',
                                        backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#F8FAFC',
                                        border: `1px dashed ${darkMode ? '#334155' : '#CBD5E1'}`,
                                    }}
                                >
                                    <AccessTimeIcon sx={{ fontSize: 38, color: darkMode ? '#475569' : '#CBD5E1', mb: 1 }} />
                                    <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                        No class schedule slots configured yet.
                                    </Typography>
                                </Box>
                            ) : (
                                <Stack spacing={1.5}>
                                    {scheduleList.map((item, idx) => {
                                        const st = getScheduleStatusStyle(item.status);
                                        return (
                                            <Box
                                                key={`${item.class_id}-${idx}`}
                                                onClick={() => navigate(`/teacher/classes/${encodeURIComponent(item.class_id)}`)}
                                                sx={{
                                                    p: 2,
                                                    borderRadius: '12px',
                                                    cursor: 'pointer',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    gap: 2,
                                                    border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                                                    backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#FFFFFF',
                                                    transition: 'all 0.2s ease',
                                                    '&:hover': {
                                                        borderColor: 'var(--org-primary, #4F46E5)',
                                                    },
                                                }}
                                            >
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                                                    <Avatar
                                                        sx={{
                                                            width: 40,
                                                            height: 40,
                                                            borderRadius: '10px',
                                                            backgroundColor: darkMode ? 'rgba(56, 189, 248, 0.16)' : '#E0F2FE',
                                                            color: darkMode ? '#38BDF8' : '#0284C7',
                                                            flexShrink: 0,
                                                        }}
                                                    >
                                                        <AccessTimeIcon fontSize="small" />
                                                    </Avatar>
                                                    <Box sx={{ minWidth: 0 }}>
                                                        <Typography
                                                            variant="subtitle2"
                                                            sx={{
                                                                fontWeight: 700,
                                                                color: darkMode ? '#F8FAFC' : '#0F172A',
                                                                whiteSpace: 'nowrap',
                                                                overflow: 'hidden',
                                                                textOverflow: 'ellipsis',
                                                            }}
                                                        >
                                                            {item.class_name}
                                                        </Typography>
                                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                            {item.day} • {item.start_time} – {item.end_time}
                                                        </Typography>
                                                    </Box>
                                                </Box>
                                                <Chip
                                                    label={st.label}
                                                    size="small"
                                                    sx={{
                                                        flexShrink: 0,
                                                        fontWeight: 600,
                                                        backgroundColor: darkMode ? st.darkBg : st.bg,
                                                        color: darkMode ? st.darkColor : st.color,
                                                    }}
                                                />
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

export default TeacherDashboard;
