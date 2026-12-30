import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box,
    Grid,
    Typography,
    Card,
    CardContent,
    CardHeader,
    Chip,
    Button,
    CircularProgress,
    Alert,
    Avatar,
    List,
    ListItem,
    ListItemText,
    ListItemIcon,
    Divider,
    useTheme,
    Paper,
    IconButton,
    Tooltip,
    Fade,
} from '@mui/material';
import {
    School as SchoolIcon,
    Schedule as ScheduleIcon,
    Person as PersonIcon,
    Group as GroupIcon,
    CalendarToday as CalendarIcon,
    AccessTime as TimeIcon,
    LocationOn as LocationIcon,
    Book as BookIcon,
    Assignment as AssignmentIcon,
    VideoLibrary as VideoIcon,
    Description as NotesIcon,
    Quiz as QuizIcon,
    Refresh as RefreshIcon,
    Lock as LockIcon,
    LockOpen as LockOpenIcon,
    VerifiedUser as VerifiedUserIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import PortalPageHeader from '../../components/PortalPageHeader';
import useRealtimeSync from '../../hooks/useRealtimeSync';

const Classes = () => {
    const { darkMode } = useThemeContext();
    const navigate = useNavigate();
    const theme = useTheme();
    const [classes, setClasses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedClass, setSelectedClass] = useState(null);
    const [showClassDetails, setShowClassDetails] = useState(false);

    const fetchClasses = async ({ silent = false } = {}) => {
        try {
            if (!silent) setLoading(true);
            setError(null);
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const user = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}');
            
            if (!token || !user.id) {
                setError('Authentication required. Please log in again.');
                setLoading(false);
                return;
            }

            // Fetch student's enrolled classes
            const response = await fetch(`http://localhost:5000/api/students/${user.id}/classes`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (!response.ok) {
                if (response.status === 401) {
                    setError('Authentication failed. Please log in again.');
                } else if (response.status === 404) {
                    setError('No classes found for this student.');
                } else {
                    setError(`Failed to fetch classes (Error ${response.status})`);
                }
                setLoading(false);
                return;
            }

            const data = await response.json();
            const classesArray = Array.isArray(data) ? data : [];
            
            // Ensure all class data has safe string values
            const safeClasses = classesArray.map(cls => ({
                ...cls,
                class_name: String(cls.class_name || 'Unnamed Class'),
                subject: String(cls.subject || 'Unknown Subject'),
                teacher_name: String(cls.teacher_name || 'Unknown Teacher'),
                status: String(cls.status || 'active'),
                schedule: cls.schedule || {},
                description: String(cls.description || '')
            }));
            
            setClasses(safeClasses);

        } catch (error) {
            console.error('Error fetching classes:', error);
            setError(`Failed to load classes: ${error.message}`);
            setClasses([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchClasses();
    }, []);

    useRealtimeSync(
        ['classes', 'enrollments', 'students', 'payments', 'free_cards', 'student_access', 'materials'],
        () => fetchClasses({ silent: true })
    );

    const handleRefresh = () => {
        setLoading(true);
        fetchClasses();
    };

    const handleClassClick = (classData) => {
        if (classData?.class_id) {
            navigate(`/student/classes/${encodeURIComponent(classData.class_id)}`);
            return;
        }
        setSelectedClass(classData);
        setShowClassDetails(true);
    };

    const getStatusColor = (status) => {
        switch (status?.toLowerCase()) {
            case 'active':
                return 'success';
            case 'inactive':
                return 'error';
            case 'pending':
                return 'warning';
            default:
                return 'default';
        }
    };

    const getMaterialIcon = (materialType) => {
        switch (materialType?.toLowerCase()) {
            case 'quiz':
                return <QuizIcon />;
            case 'video':
                return <VideoIcon />;
            case 'assignment':
                return <AssignmentIcon />;
            case 'notes':
                return <NotesIcon />;
            default:
                return <BookIcon />;
        }
    };

    const formatSchedule = (schedule) => {
        if (!schedule) return 'Schedule not available';
        
        try {
            const scheduleData = typeof schedule === 'string' ? JSON.parse(schedule) : schedule;
            if (Array.isArray(scheduleData) && scheduleData.length > 0) {
                return scheduleData.map((item, index) => (
                    <Box key={index} sx={{ mb: 1 }}>
                        <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
                            {item.day}: {item.time}
                        </Typography>
                    </Box>
                ));
            }
            return 'Schedule not available';
        } catch (error) {
            return 'Schedule not available';
        }
    };

    const resolveCoverUrl = (coverImage) => {
        if (!coverImage) return '';
        if (coverImage.startsWith('http://') || coverImage.startsWith('https://') || coverImage.startsWith('data:')) {
            return coverImage;
        }
        return `http://localhost:5000${coverImage.startsWith('/') ? '' : '/'}${coverImage}`;
    };

    const formatScheduleSummary = (schedule) => {
        if (!schedule) return 'Schedule TBA';
        try {
            const parsed = typeof schedule === 'string' ? JSON.parse(schedule) : schedule;
            const slots = Array.isArray(parsed?.slots) ? parsed.slots : Array.isArray(parsed) ? parsed : [];
            if (slots.length > 0) {
                return slots
                    .map((s) => `${s.day || ''} ${s.startTime || s.time || ''}${s.endTime ? ` - ${s.endTime}` : ''}`.trim())
                    .filter(Boolean)
                    .join(', ');
            }
            if (parsed?.day) return `${parsed.day} ${parsed.startTime || parsed.time || ''}`.trim();
        } catch {
            if (typeof schedule === 'string') return schedule;
        }
        return 'Schedule TBA';
    };

    const ClassCard = ({ classData }) => {
        const coverUrl = resolveCoverUrl(classData.cover_image);
        return (
            <Card
                elevation={0}
                onClick={() => handleClassClick(classData)}
                sx={{
                    backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                    borderRadius: '16px',
                    border: '1px solid var(--org-card-border, #E2E8F0)',
                    boxShadow: darkMode
                        ? '0 8px 24px rgba(0, 0, 0, 0.28)'
                        : '0 4px 20px rgba(15, 23, 42, 0.05)',
                    transition: 'all 0.25s ease',
                    cursor: 'pointer',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    '&:hover': {
                        transform: 'translateY(-4px)',
                        boxShadow: darkMode
                            ? '0 14px 32px rgba(0, 0, 0, 0.4)'
                            : '0 12px 28px var(--org-primary-soft, rgba(79, 70, 229, 0.14))',
                        borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                    },
                }}
            >
                {/* Cover Image Header — Matches Super Admin, Sub Admin, Teacher's Admin & Teacher */}
                <Box
                    sx={{
                        position: 'relative',
                        height: { xs: '130px', sm: '150px' },
                        background: coverUrl
                            ? `linear-gradient(rgba(0,0,0,0.28), rgba(0,0,0,0.28)), url(${coverUrl})`
                            : 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    {!coverUrl && <SchoolIcon sx={{ fontSize: '2.75rem', color: '#FFFFFF' }} />}
                    <Chip
                        label={String(classData.status || 'Active')}
                        size="small"
                        sx={{
                            position: 'absolute',
                            top: 12,
                            right: 12,
                            backgroundColor:
                                String(classData.status || 'active').toLowerCase() === 'active'
                                    ? 'rgba(34, 197, 94, 0.92)'
                                    : 'rgba(100, 116, 139, 0.9)',
                            color: '#FFFFFF',
                            fontWeight: 700,
                            fontSize: '0.72rem',
                            textTransform: 'capitalize',
                        }}
                    />
                    {classData.has_access === false ? (
                        <Chip
                            icon={<LockIcon sx={{ fontSize: '14px !important', color: '#FFFFFF !important' }} />}
                            label="Access Locked"
                            size="small"
                            sx={{
                                position: 'absolute',
                                top: 12,
                                left: 12,
                                backgroundColor: 'rgba(220, 38, 38, 0.92)',
                                color: '#FFFFFF',
                                fontWeight: 700,
                                fontSize: '0.72rem',
                            }}
                        />
                    ) : classData.access_source === 'manual_grant' ? (
                        <Chip
                            icon={<VerifiedUserIcon sx={{ fontSize: '14px !important', color: '#FFFFFF !important' }} />}
                            label="Manual Access"
                            size="small"
                            sx={{
                                position: 'absolute',
                                top: 12,
                                left: 12,
                                backgroundColor: 'rgba(2, 132, 199, 0.92)',
                                color: '#FFFFFF',
                                fontWeight: 700,
                                fontSize: '0.72rem',
                            }}
                        />
                    ) : null}
                </Box>

                <CardContent sx={{ p: 2.25, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <Box>
                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600, display: 'block', mb: 0.5 }}>
                            {classData.class_id || ''}
                        </Typography>
                        <Typography variant="h6" sx={{ color: darkMode ? '#F8FAFC' : '#0F172A', fontWeight: 700, lineHeight: 1.25, mb: 1.25 }}>
                            {classData.class_name || classData.subject}
                        </Typography>
                        <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mb: 2 }}>
                            {classData.al_year && (
                                <Chip
                                    label={`A/L ${classData.al_year}`}
                                    size="small"
                                    sx={{
                                        backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                        color: 'var(--org-primary, #4F46E5)',
                                        fontWeight: 600,
                                        fontSize: '0.72rem',
                                    }}
                                />
                            )}
                            {classData.class_type && (
                                <Chip
                                    label={classData.class_type}
                                    size="small"
                                    sx={{
                                        backgroundColor: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#F1F5F9',
                                        color: darkMode ? '#CBD5E1' : '#475569',
                                        fontWeight: 600,
                                        fontSize: '0.72rem',
                                    }}
                                />
                            )}
                        </Box>

                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mb: 2 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <PersonIcon sx={{ fontSize: 17, color: darkMode ? '#94A3B8' : '#64748B' }} />
                                <Typography variant="body2" sx={{ color: darkMode ? '#E2E8F0' : '#334155', fontWeight: 500 }}>
                                    {classData.teacher_name || 'Instructor'}
                                </Typography>
                            </Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <BookIcon sx={{ fontSize: 17, color: darkMode ? '#94A3B8' : '#64748B' }} />
                                <Typography variant="body2" sx={{ color: darkMode ? '#E2E8F0' : '#334155', fontWeight: 500 }}>
                                    {classData.subject || 'Subject'}
                                </Typography>
                            </Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <ScheduleIcon sx={{ fontSize: 17, color: darkMode ? '#94A3B8' : '#64748B' }} />
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                    {formatScheduleSummary(classData.schedule)}
                                </Typography>
                            </Box>
                        </Box>
                    </Box>

                    <Button
                        fullWidth
                        variant="contained"
                        size="small"
                        startIcon={classData.has_access === false ? <LockIcon sx={{ fontSize: 16 }} /> : <LockOpenIcon sx={{ fontSize: 16 }} />}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            py: 0.9,
                            background:
                                classData.has_access === false
                                    ? 'linear-gradient(135deg, #DC2626 0%, #EF4444 100%) !important'
                                    : 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                            color: '#FFFFFF !important',
                        }}
                    >
                        {classData.has_access === false
                            ? classData.access_label || 'Payment Required'
                            : 'Open Class LMS'}
                    </Button>
                </CardContent>
            </Card>
        );
    };

    const ClassDetailsDialog = () => (
        <Box
            sx={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
                zIndex: 1300,
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                p: 2,
            }}
            onClick={() => setShowClassDetails(false)}
        >
            <Paper
                sx={{
                    maxWidth: 800,
                    width: '100%',
                    maxHeight: '90vh',
                    overflow: 'auto',
                    backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                }}
                onClick={(e) => e.stopPropagation()}
            >
                <Box sx={{ p: 3 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                        <Typography
                            variant="h5"
                            sx={{
                                color: darkMode ? '#ffffff' : '#2c3e50',
                                fontWeight: 600,
                            }}
                        >
                            {selectedClass?.class_name || selectedClass?.subject}
                        </Typography>
                        <Chip
                            label={selectedClass?.status || 'Active'}
                            color={getStatusColor(selectedClass?.status)}
                        />
                    </Box>

                    <Grid container spacing={3}>
                        <Grid item xs={12} md={6}>
                            <Card sx={{ backgroundColor: darkMode ? '#2a2a2a' : '#f8f9fa' }}>
                                <CardHeader
                                    title="Class Information"
                                    titleTypographyProps={{
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                    }}
                                />
                                <CardContent>
                                    <List dense>
                                        <ListItem>
                                            <ListItemIcon>
                                                <SchoolIcon color="primary" />
                                            </ListItemIcon>
                                            <ListItemText
                                                primary="Subject"
                                                secondary={selectedClass?.subject}
                                                primaryTypographyProps={{
                                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                                }}
                                                secondaryTypographyProps={{
                                                    color: darkMode ? '#b0b0b0' : '#546e7a',
                                                }}
                                            />
                                        </ListItem>
                                        <ListItem>
                                            <ListItemIcon>
                                                <CalendarIcon color="primary" />
                                            </ListItemIcon>
                                            <ListItemText
                                                primary="AL Year"
                                                secondary={selectedClass?.al_year}
                                                primaryTypographyProps={{
                                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                                }}
                                                secondaryTypographyProps={{
                                                    color: darkMode ? '#b0b0b0' : '#546e7a',
                                                }}
                                            />
                                        </ListItem>
                                        <ListItem>
                                            <ListItemIcon>
                                                <GroupIcon color="primary" />
                                            </ListItemIcon>
                                            <ListItemText
                                                primary="Class Type"
                                                secondary={selectedClass?.class_type || 'Regular'}
                                                primaryTypographyProps={{
                                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                                }}
                                                secondaryTypographyProps={{
                                                    color: darkMode ? '#b0b0b0' : '#546e7a',
                                                }}
                                            />
                                        </ListItem>
                                        <ListItem>
                                            <ListItemIcon>
                                                <PersonIcon color="primary" />
                                            </ListItemIcon>
                                            <ListItemText
                                                primary="Teacher"
                                                secondary={selectedClass?.teacher_name || 'Not assigned'}
                                                primaryTypographyProps={{
                                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                                }}
                                                secondaryTypographyProps={{
                                                    color: darkMode ? '#b0b0b0' : '#546e7a',
                                                }}
                                            />
                                        </ListItem>
                                    </List>
                                </CardContent>
                            </Card>
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <Card sx={{ backgroundColor: darkMode ? '#2a2a2a' : '#f8f9fa' }}>
                                <CardHeader
                                    title="Schedule"
                                    titleTypographyProps={{
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                    }}
                                />
                                <CardContent>
                                    {selectedClass?.schedule ? (
                                        <Box>
                                            {formatSchedule(selectedClass.schedule)}
                                        </Box>
                                    ) : (
                                        <Typography
                                            variant="body2"
                                            sx={{
                                                color: darkMode ? '#b0b0b0' : '#546e7a',
                                                fontStyle: 'italic',
                                            }}
                                        >
                                            Schedule not available
                                        </Typography>
                                    )}
                                </CardContent>
                            </Card>
                        </Grid>

                        <Grid item xs={12}>
                            <Card sx={{ backgroundColor: darkMode ? '#2a2a2a' : '#f8f9fa' }}>
                                <CardHeader
                                    title="Recent Materials"
                                    titleTypographyProps={{
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                    }}
                                />
                                <CardContent>
                                    <Typography
                                        variant="body2"
                                        sx={{
                                            color: darkMode ? '#b0b0b0' : '#546e7a',
                                            fontStyle: 'italic',
                                        }}
                                    >
                                        Materials will be displayed here when available
                                    </Typography>
                                </CardContent>
                            </Card>
                        </Grid>
                    </Grid>

                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 3 }}>
                        <Button
                            variant="outlined"
                            onClick={() => setShowClassDetails(false)}
                        >
                            Close
                        </Button>
                    </Box>
                </Box>
            </Paper>
        </Box>
    );

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <CircularProgress />
            </Box>
        );
    }

    if (error) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <Alert severity="error">{error}</Alert>
            </Box>
        );
    }

    return (
        <Box sx={{ width: '100%', px: { xs: 2, md: 3 }, pb: 3 }}>
                    <Box sx={{ maxWidth: '100%', mx: 'auto' }}>
                        <PortalPageHeader
                            icon={SchoolIcon}
                            title="My Classes"
                            subtitle="Your enrolled classes, live sessions, materials, and question papers"
                            onRefresh={handleRefresh}
                            refreshTooltip="Refresh classes"
                        />

                        {classes.length === 0 ? (
                            <Card
                                sx={{
                                    backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                                    textAlign: 'center',
                                    p: 4,
                                    maxWidth: 600,
                                    mx: 'auto'
                                }}
                            >
                                <SchoolIcon sx={{ fontSize: 64, color: theme.palette.primary.main, mb: 2 }} />
                                <Typography
                                    variant="h6"
                                    sx={{
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                        mb: 1,
                                    }}
                                >
                                    No Classes Enrolled
                                </Typography>
                                <Typography
                                    variant="body2"
                                    sx={{
                                        color: darkMode ? '#b0b0b0' : '#546e7a',
                                    }}
                                >
                                    You are not enrolled in any classes yet. Contact your administrator to get enrolled.
                                </Typography>
                            </Card>
                        ) : (
                            <Grid container spacing={3}>
                                {classes.map((classData) => (
                                    <Grid item xs={12} sm={6} md={4} lg={3} xl={3} key={classData.class_id}>
                                        <ClassCard classData={classData} />
                                    </Grid>
                                ))}
                            </Grid>
                        )}
                    </Box>
            {showClassDetails && selectedClass && <ClassDetailsDialog />}
        </Box>
    );
};

export default Classes; 