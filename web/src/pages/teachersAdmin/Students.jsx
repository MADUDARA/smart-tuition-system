import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box,
    Typography,
    Grid,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    CircularProgress,
    Alert,
    Chip,
    IconButton,
    TextField,
    InputAdornment,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Avatar,
    Tooltip,
    Button,
    TablePagination,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Divider,
    Tabs,
    Tab,
} from '@mui/material';
import {
    Search as SearchIcon,
    School as SchoolIcon,
    Person as PersonIcon,
    CheckCircle as CheckCircleIcon,
    Download as DownloadIcon,
    Visibility as VisibilityIcon,
    Groups as GroupsIcon,
    Class as ClassIcon,
    Close as CloseIcon,
    DevicesOther as DevicesOtherIcon,
    PhonelinkErase as ResetDeviceIcon,
    LockOpen as LockOpenIcon,
    Lock as LockIcon,
    CardGiftcard as FreeCardIcon,
    VerifiedUser as VerifiedUserIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import useRealtimeSync from '../../hooks/useRealtimeSync';
import DeviceChangeRequestsPanel from '../../components/DeviceChangeRequestsPanel';

const API_BASE_URL = 'http://localhost:5000';

const Students = () => {
    const { darkMode } = useThemeContext();
    const navigate = useNavigate();
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedClass, setSelectedClass] = useState('all');
    const [selectedStatus, setSelectedStatus] = useState('all');
    const [selectedAccess, setSelectedAccess] = useState('all');
    const [classes, setClasses] = useState([]);
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [viewingStudent, setViewingStudent] = useState(null);
    const [activeTab, setActiveTab] = useState(0);
    const [deviceRequests, setDeviceRequests] = useState([]);
    const [deviceRequestsLoading, setDeviceRequestsLoading] = useState(false);
    const [pendingDeviceCount, setPendingDeviceCount] = useState(0);
    const [resettingStudent, setResettingStudent] = useState(null);
    const [resettingLoading, setResettingLoading] = useState(false);
    const [accessModal, setAccessModal] = useState(null); // { student, action: 'grant' | 'revoke' }
    const [accessScope, setAccessScope] = useState('current_month');
    const [accessReason, setAccessReason] = useState('');
    const [accessSubmitting, setAccessSubmitting] = useState(false);
    const [actionMessage, setActionMessage] = useState({ type: '', text: '' });

    useEffect(() => {
        fetchTeacherAdminData();
        fetchDeviceRequests();
    }, []);

    useRealtimeSync(
        ['students', 'enrollments', 'classes', 'payments', 'free_cards', 'student_access', 'device_requests', 'teacher_admins'],
        () => {
            fetchTeacherAdminData({ silent: true });
            fetchDeviceRequests({ silent: true });
        }
    );

    const fetchDeviceRequests = async ({ silent = false } = {}) => {
        try {
            if (!silent) setDeviceRequestsLoading(true);
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            if (!token) return;
            const res = await fetch(`${API_BASE_URL}/api/device-requests`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (!res.ok) return;
            const data = await res.json();
            setDeviceRequests(Array.isArray(data.requests) ? data.requests : []);
            setPendingDeviceCount(Number(data.pendingCount || 0));
        } catch (err) {
            console.error('Error fetching device requests:', err);
        } finally {
            setDeviceRequestsLoading(false);
        }
    };

    const handleResetStudentDevice = async () => {
        if (!resettingStudent) return;
        try {
            setResettingLoading(true);
            setActionMessage({ type: '', text: '' });
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const res = await fetch(`${API_BASE_URL}/api/device-requests/reset/${resettingStudent.id}`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.message || 'Failed to reset student device');
            }
            setActionMessage({
                type: 'success',
                text: data.message || `Device lock reset for ${resettingStudent.name}.`,
            });
            setResettingStudent(null);
            await Promise.all([fetchTeacherAdminData(), fetchDeviceRequests()]);
        } catch (err) {
            setActionMessage({ type: 'error', text: err.message || 'Failed to reset student device.' });
        } finally {
            setResettingLoading(false);
        }
    };

    const handleSubmitAccessAction = async () => {
        if (!accessModal?.student) return;
        try {
            setAccessSubmitting(true);
            setActionMessage({ type: '', text: '' });
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const isGrant = accessModal.action === 'grant';
            const endpoint = isGrant
                ? `${API_BASE_URL}/api/student-access/grant`
                : `${API_BASE_URL}/api/student-access/revoke`;

            const body = isGrant
                ? {
                      student_id: accessModal.student.id,
                      class_id: accessModal.student.class_id,
                      scope: accessScope,
                      reason: accessReason.trim(),
                  }
                : {
                      student_id: accessModal.student.id,
                      class_id: accessModal.student.class_id,
                      mode: accessModal.student.access_source === 'manual_grant' ? 'auto' : 'manual_revoke',
                      reason: accessReason.trim(),
                  };

            const res = await fetch(endpoint, {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(body),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.message || 'Failed to update student class access');
            }

            setActionMessage({
                type: 'success',
                text: data.message || 'Student class access updated successfully.',
            });
            setAccessModal(null);
            setAccessReason('');
            await fetchTeacherAdminData();
        } catch (err) {
            setActionMessage({ type: 'error', text: err.message || 'Failed to update student class access.' });
        } finally {
            setAccessSubmitting(false);
        }
    };

    const fetchTeacherAdminData = async ({ silent = false } = {}) => {
        try {
            if (!silent) setLoading(true);
            setError(null);
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');

            if (!token) {
                setError('Authentication required. Please log in again.');
                return;
            }

            const headers = {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            };

            const [classesRes, studentsRes] = await Promise.all([
                fetch(`${API_BASE_URL}/api/classes/teacher-admin`, { headers }),
                fetch(`${API_BASE_URL}/api/students/teacher-admin`, { headers }),
            ]);

            if (!classesRes.ok) {
                const errBody = await classesRes.json().catch(() => ({}));
                const msg = errBody?.message || 'Failed to fetch classes';
                if (classesRes.status === 401 || (classesRes.status === 403 && /expired|invalid/i.test(msg))) {
                    localStorage.removeItem('token');
                    localStorage.removeItem('user');
                    navigate('/admin/login', { replace: true });
                    return;
                }
                throw new Error(msg);
            }
            if (!studentsRes.ok) {
                const errBody = await studentsRes.json().catch(() => ({}));
                const msg = errBody?.message || 'Failed to fetch students';
                if (studentsRes.status === 401 || (studentsRes.status === 403 && /expired|invalid/i.test(msg))) {
                    localStorage.removeItem('token');
                    localStorage.removeItem('user');
                    navigate('/admin/login', { replace: true });
                    return;
                }
                throw new Error(msg);
            }

            const classesData = await classesRes.json();
            const studentsData = await studentsRes.json();

            setClasses(Array.isArray(classesData) ? classesData : []);
            setStudents(Array.isArray(studentsData) ? studentsData : []);
        } catch (err) {
            console.error('Error fetching teacher admin data:', err);
            setError(err.message || 'Failed to fetch data');
        } finally {
            setLoading(false);
        }
    };

    const stats = useMemo(() => {
        const uniqueStudents = new Set(students.map((s) => s.id)).size;
        const activeStudents = new Set(
            students.filter((s) => String(s.status || 'active').toLowerCase() === 'active').map((s) => s.id)
        ).size;
        const totalClasses = classes.length;
        const averagePerClass = totalClasses > 0 ? Math.round(students.length / totalClasses) : 0;
        return { totalStudents: uniqueStudents, activeStudents, totalClasses, averagePerClass };
    }, [students, classes]);

    const filteredStudents = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return students.filter((student) => {
            const matchesSearch =
                !q ||
                student.id?.toLowerCase().includes(q) ||
                student.name?.toLowerCase().includes(q) ||
                student.email?.toLowerCase().includes(q) ||
                student.phone?.toLowerCase().includes(q) ||
                student.class_name?.toLowerCase().includes(q);
            const matchesClass = selectedClass === 'all' || student.class_id === selectedClass;
            const matchesStatus =
                selectedStatus === 'all' ||
                String(student.status || 'active').toLowerCase() === selectedStatus;
            const matchesAccess =
                selectedAccess === 'all' ||
                (selectedAccess === 'open' && student.has_access !== false) ||
                (selectedAccess === 'locked' && student.has_access === false) ||
                (selectedAccess === 'manual' && student.access_source === 'manual_grant');
            return matchesSearch && matchesClass && matchesStatus && matchesAccess;
        });
    }, [students, searchQuery, selectedClass, selectedStatus, selectedAccess]);

    const paginatedStudents = useMemo(
        () => filteredStudents.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage),
        [filteredStudents, page, rowsPerPage]
    );

    const getStudentsByClass = (classId) => students.filter((s) => s.class_id === classId);

    const exportToCSV = () => {
        if (filteredStudents.length === 0) return;
        const escapeCell = (val) => {
            const str = String(val ?? '');
            return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
        };
        const headers = ['Student ID', 'Full Name', 'Email', 'Phone', 'Class', 'Shy Attempt', 'Parent Name', 'Status'];
        const rows = filteredStudents.map((s) => [
            s.id,
            s.name,
            s.email,
            s.phone || '-',
            s.class_name || '-',
            s.shy_attempt || '-',
            s.parentName || '-',
            s.status || 'active',
        ]);
        const csvContent = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'my-students.csv';
        link.click();
        URL.revokeObjectURL(url);
    };

    const cardSurfaceSx = {
        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
        borderRadius: '16px',
        border: '1px solid var(--org-card-border, #E2E8F0)',
        boxShadow: darkMode
            ? '0 8px 24px rgba(0, 0, 0, 0.28)'
            : '0 4px 20px rgba(15, 23, 42, 0.05)',
    };

    const inputSx = {
        '& .MuiOutlinedInput-root': {
            backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
            color: darkMode ? '#F8FAFC' : '#0F172A',
            borderRadius: '10px',
            '& fieldset': { borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#CBD5E1' },
            '&:hover fieldset': { borderColor: 'var(--org-primary, #4F46E5)' },
            '&.Mui-focused fieldset': { borderColor: 'var(--org-primary, #4F46E5)' },
        },
        '& .MuiInputLabel-root': { color: darkMode ? '#94A3B8' : '#64748B' },
        '& .MuiSelect-icon': { color: darkMode ? '#94A3B8' : '#64748B' },
    };

    const tableHeadCellSx = {
        backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
        color: darkMode ? '#94A3B8' : '#475569',
        fontWeight: 700,
        fontSize: '0.75rem',
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
        py: 1.75,
    };

    const tableBodyCellSx = {
        color: darkMode ? '#E2E8F0' : '#0F172A',
        borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.1)' : '#F1F5F9'}`,
        fontSize: '0.875rem',
        py: 1.75,
    };

    const kpiCards = [
        {
            label: 'TOTAL STUDENTS',
            value: stats.totalStudents,
            subtitle: 'Enrolled in your classes',
            icon: <PersonIcon sx={{ fontSize: 20, color: '#FFFFFF' }} />,
            iconBg: 'linear-gradient(135deg, #0284C7 0%, #0EA5E9 100%)',
        },
        {
            label: 'ACTIVE STUDENTS',
            value: stats.activeStudents,
            subtitle: 'Currently active',
            icon: <CheckCircleIcon sx={{ fontSize: 20, color: '#FFFFFF' }} />,
            iconBg: 'linear-gradient(135deg, #0D9488 0%, #14B8A6 100%)',
        },
        {
            label: 'MANAGED CLASSES',
            value: stats.totalClasses,
            subtitle: 'Assigned classes',
            icon: <ClassIcon sx={{ fontSize: 20, color: '#FFFFFF' }} />,
            iconBg: 'linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)',
        },
        {
            label: 'AVG PER CLASS',
            value: stats.averagePerClass,
            subtitle: 'Students per class',
            icon: <GroupsIcon sx={{ fontSize: 20, color: '#FFFFFF' }} />,
            iconBg: 'linear-gradient(135deg, #D97706 0%, #F59E0B 100%)',
        },
    ];

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
                <CircularProgress />
            </Box>
        );
    }

    if (error) {
        return (
            <Box sx={{ px: { xs: 2, md: 3 }, pb: 3 }}>
                <Alert severity="error" sx={{ borderRadius: '12px' }}>
                    {error}
                </Alert>
            </Box>
        );
    }

    return (
        <Box sx={{ width: '100%', px: { xs: 2, md: 3 }, pb: 3 }}>
            {/* Header - Matches Super Admin & Sub Admin */}
            <Box
                sx={{
                    ...cardSurfaceSx,
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    justifyContent: 'space-between',
                    alignItems: { xs: 'stretch', sm: 'center' },
                    mb: 3,
                    p: { xs: 2.5, sm: 3 },
                    gap: 2,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Avatar
                        sx={{
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                            width: { xs: 48, sm: 54 },
                            height: { xs: 48, sm: 54 },
                            borderRadius: '14px',
                            boxShadow: '0 8px 20px var(--org-primary-shadow, rgba(79, 70, 229, 0.3))',
                        }}
                    >
                        <SchoolIcon sx={{ color: 'var(--org-primary-text, #FFFFFF)', fontSize: { xs: 24, sm: 28 } }} />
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
                            Student Management
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                color: darkMode ? '#94A3B8' : '#64748B',
                                fontSize: { xs: '0.875rem', sm: '0.95rem' },
                            }}
                        >
                            View and manage students enrolled in your assigned classes
                        </Typography>
                    </Box>
                </Box>
                <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
                    <Button
                        variant="outlined"
                        startIcon={<DownloadIcon />}
                        onClick={exportToCSV}
                        disabled={filteredStudents.length === 0}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 600,
                            px: 2.5,
                            py: 1,
                            borderColor: 'var(--org-primary, #4F46E5)',
                            color: 'var(--org-primary, #4F46E5)',
                            '&:hover': {
                                borderColor: 'var(--org-primary-dark, #4338CA)',
                                backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                            },
                        }}
                    >
                        Export CSV
                    </Button>
                </Box>
            </Box>

            {/* KPI Summary Row - Matches Super Admin Payments KPI Cards */}
            <Grid container spacing={2.5} sx={{ mb: 3 }}>
                {kpiCards.map((card) => (
                    <Grid item xs={12} sm={6} lg={3} key={card.label}>
                        <Box
                            sx={{
                                ...cardSurfaceSx,
                                p: 2.5,
                                height: '100%',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'flex-start',
                            }}
                        >
                            <Box>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: darkMode ? '#94A3B8' : '#64748B',
                                        fontWeight: 700,
                                        letterSpacing: '0.05em',
                                        fontSize: '0.72rem',
                                    }}
                                >
                                    {card.label}
                                </Typography>
                                <Typography
                                    variant="h5"
                                    sx={{
                                        fontWeight: 800,
                                        color: darkMode ? '#F8FAFC' : '#0F172A',
                                        mt: 0.75,
                                        mb: 0.25,
                                    }}
                                >
                                    {card.value}
                                </Typography>
                                <Typography variant="caption" sx={{ color: darkMode ? '#64748B' : '#94A3B8' }}>
                                    {card.subtitle}
                                </Typography>
                            </Box>
                            <Box
                                sx={{
                                    width: 38,
                                    height: 38,
                                    borderRadius: '10px',
                                    background: card.iconBg,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0,
                                }}
                            >
                                {card.icon}
                            </Box>
                        </Box>
                    </Grid>
                ))}
            </Grid>

            {/* Section Tabs: Enrolled Students & Device Change Requests */}
            <Box sx={{ ...cardSurfaceSx, px: 2, pt: 0.5, mb: 3 }}>
                <Tabs
                    value={activeTab}
                    onChange={(_, newValue) => setActiveTab(newValue)}
                    variant="scrollable"
                    scrollButtons="auto"
                    sx={{
                        '& .MuiTab-root': {
                            textTransform: 'none',
                            fontWeight: 700,
                            fontSize: '0.92rem',
                            color: darkMode ? '#94A3B8' : '#64748B',
                            minHeight: 52,
                        },
                        '& .Mui-selected': {
                            color: 'var(--org-primary, #4F46E5) !important',
                        },
                        '& .MuiTabs-indicator': {
                            backgroundColor: 'var(--org-primary, #4F46E5)',
                            height: 3,
                            borderRadius: '3px 3px 0 0',
                        },
                    }}
                >
                    <Tab
                        icon={<PersonIcon sx={{ fontSize: 19 }} />}
                        iconPosition="start"
                        label={`Enrolled Students (${stats.totalStudents})`}
                    />
                    <Tab
                        icon={<DevicesOtherIcon sx={{ fontSize: 19 }} />}
                        iconPosition="start"
                        label={
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <span>Device Change Requests</span>
                                {pendingDeviceCount > 0 && (
                                    <Chip
                                        size="small"
                                        label={`${pendingDeviceCount} Pending`}
                                        sx={{
                                            height: 20,
                                            fontSize: '0.7rem',
                                            fontWeight: 800,
                                            backgroundColor: '#D97706',
                                            color: '#FFFFFF',
                                        }}
                                    />
                                )}
                            </Box>
                        }
                    />
                </Tabs>
            </Box>

            {actionMessage.text && (
                <Alert
                    severity={actionMessage.type === 'error' ? 'error' : 'success'}
                    onClose={() => setActionMessage({ type: '', text: '' })}
                    sx={{ mb: 2.5, borderRadius: '12px' }}
                >
                    {actionMessage.text}
                </Alert>
            )}

            {activeTab === 0 && pendingDeviceCount > 0 && (
                <Alert
                    severity="warning"
                    icon={<DevicesOtherIcon />}
                    action={
                        <Button
                            color="inherit"
                            size="small"
                            onClick={() => setActiveTab(1)}
                            sx={{ fontWeight: 700, textTransform: 'none' }}
                        >
                            Review Requests
                        </Button>
                    }
                    sx={{ mb: 2.5, borderRadius: '12px' }}
                >
                    You have <strong>{pendingDeviceCount}</strong> pending student device change{' '}
                    {pendingDeviceCount === 1 ? 'request' : 'requests'} waiting for approval.
                </Alert>
            )}

            {activeTab === 1 ? (
                <DeviceChangeRequestsPanel
                    requests={deviceRequests}
                    loading={deviceRequestsLoading}
                    onRefresh={fetchDeviceRequests}
                    onActionComplete={async () => {
                        await Promise.all([fetchDeviceRequests(), fetchTeacherAdminData()]);
                    }}
                />
            ) : (
                <>
            {/* Search & Filter Bar - Matches Super Admin Student Management */}
            <Box sx={{ ...cardSurfaceSx, p: { xs: 2, sm: 2.5 }, mb: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                    <SearchIcon sx={{ fontSize: 19, color: 'var(--org-primary, #4F46E5)' }} />
                    <Typography
                        variant="subtitle1"
                        sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A', fontSize: '0.95rem' }}
                    >
                        Search Students
                    </Typography>
                </Box>
                <Grid container spacing={2} alignItems="center">
                    <Grid item xs={12} md={4}>
                        <TextField
                            fullWidth
                            size="small"
                            placeholder="Search by name, ID, email, phone, or class..."
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value);
                                setPage(0);
                            }}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon sx={{ fontSize: 18, color: darkMode ? '#64748B' : '#94A3B8' }} />
                                    </InputAdornment>
                                ),
                            }}
                            sx={inputSx}
                        />
                    </Grid>
                    <Grid item xs={12} sm={4} md={3}>
                        <FormControl fullWidth size="small" sx={inputSx}>
                            <InputLabel>Class</InputLabel>
                            <Select
                                value={selectedClass}
                                label="Class"
                                onChange={(e) => {
                                    setSelectedClass(e.target.value);
                                    setPage(0);
                                }}
                            >
                                <MenuItem value="all">All Classes</MenuItem>
                                {classes.map((cls) => (
                                    <MenuItem key={cls.class_id} value={cls.class_id}>
                                        {cls.class_name || cls.subject} ({getStudentsByClass(cls.class_id).length})
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={4} md={2.5}>
                        <FormControl fullWidth size="small" sx={inputSx}>
                            <InputLabel>Class Access</InputLabel>
                            <Select
                                value={selectedAccess}
                                label="Class Access"
                                onChange={(e) => {
                                    setSelectedAccess(e.target.value);
                                    setPage(0);
                                }}
                            >
                                <MenuItem value="all">All Access</MenuItem>
                                <MenuItem value="open">Access Open</MenuItem>
                                <MenuItem value="locked">Unpaid / Locked</MenuItem>
                                <MenuItem value="manual">Manual Access</MenuItem>
                            </Select>
                        </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={4} md={2.5}>
                        <FormControl fullWidth size="small" sx={inputSx}>
                            <InputLabel>Status</InputLabel>
                            <Select
                                value={selectedStatus}
                                label="Status"
                                onChange={(e) => {
                                    setSelectedStatus(e.target.value);
                                    setPage(0);
                                }}
                            >
                                <MenuItem value="all">All Statuses</MenuItem>
                                <MenuItem value="active">Active</MenuItem>
                                <MenuItem value="inactive">Inactive</MenuItem>
                                <MenuItem value="blocked">Blocked</MenuItem>
                            </Select>
                        </FormControl>
                    </Grid>
                </Grid>
            </Box>

            {/* Students Table - Matches Super Admin & Sub Admin */}
            <Paper elevation={0} sx={{ ...cardSurfaceSx, overflow: 'hidden' }}>
                <TableContainer>
                    <Table>
                        <TableHead>
                            <TableRow>
                                <TableCell sx={tableHeadCellSx}>Student ID</TableCell>
                                <TableCell sx={tableHeadCellSx}>Full Name</TableCell>
                                <TableCell sx={tableHeadCellSx}>Email</TableCell>
                                <TableCell sx={tableHeadCellSx}>Phone</TableCell>
                                <TableCell sx={tableHeadCellSx}>Class</TableCell>
                                <TableCell sx={tableHeadCellSx}>Class Access</TableCell>
                                <TableCell sx={tableHeadCellSx}>Registered Device</TableCell>
                                <TableCell sx={tableHeadCellSx}>Status</TableCell>
                                <TableCell align="center" sx={tableHeadCellSx}>Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {paginatedStudents.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={9} align="center" sx={{ ...tableBodyCellSx, py: 6 }}>
                                        <PersonIcon sx={{ fontSize: 48, color: darkMode ? '#475569' : '#CBD5E1', mb: 1 }} />
                                        <Typography variant="subtitle1" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                            {searchQuery || selectedClass !== 'all' || selectedStatus !== 'all'
                                                ? 'No students match your filters'
                                                : 'No students found in your classes'}
                                        </Typography>
                                        <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B', mt: 0.5 }}>
                                            Students enrolled in your assigned classes will appear here.
                                        </Typography>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paginatedStudents.map((student) => (
                                    <TableRow
                                        key={`${student.id}-${student.class_id}`}
                                        hover
                                        sx={{
                                            '&:hover': {
                                                backgroundColor: darkMode ? 'rgba(148, 163, 184, 0.06)' : '#F8FAFC',
                                            },
                                        }}
                                    >
                                        <TableCell sx={{ ...tableBodyCellSx, fontWeight: 600 }}>
                                            {student.id}
                                        </TableCell>
                                        <TableCell sx={{ ...tableBodyCellSx, fontWeight: 600 }}>
                                            {student.name || 'Unknown'}
                                        </TableCell>
                                        <TableCell sx={tableBodyCellSx}>
                                            {student.email || '-'}
                                        </TableCell>
                                        <TableCell sx={tableBodyCellSx}>
                                            {student.phone || '-'}
                                        </TableCell>
                                        <TableCell sx={tableBodyCellSx}>
                                            <Chip
                                                size="small"
                                                label={student.class_name || '-'}
                                                sx={{
                                                    fontWeight: 600,
                                                    fontSize: '0.75rem',
                                                    borderRadius: '8px',
                                                    backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                                    color: 'var(--org-primary, #4F46E5)',
                                                }}
                                            />
                                        </TableCell>
                                        <TableCell sx={tableBodyCellSx}>
                                            {student.access_source === 'free_card' ? (
                                                <Chip
                                                    size="small"
                                                    icon={<FreeCardIcon sx={{ fontSize: '15px !important' }} />}
                                                    label="Free Card"
                                                    sx={{
                                                        fontWeight: 700,
                                                        fontSize: '0.73rem',
                                                        borderRadius: '8px',
                                                        backgroundColor: darkMode ? 'rgba(124, 58, 237, 0.24)' : '#EDE9FE',
                                                        color: darkMode ? '#C4B5FD' : '#6D28D9',
                                                        '& .MuiChip-icon': { color: 'inherit' },
                                                    }}
                                                />
                                            ) : student.access_source === 'paid' ? (
                                                <Chip
                                                    size="small"
                                                    icon={<CheckCircleIcon sx={{ fontSize: '15px !important' }} />}
                                                    label={student.access_label || 'Paid'}
                                                    sx={{
                                                        fontWeight: 700,
                                                        fontSize: '0.73rem',
                                                        borderRadius: '8px',
                                                        backgroundColor: darkMode ? 'rgba(22, 163, 74, 0.24)' : '#DCFCE7',
                                                        color: darkMode ? '#86EFAC' : '#15803D',
                                                        '& .MuiChip-icon': { color: 'inherit' },
                                                    }}
                                                />
                                            ) : student.access_source === 'manual_grant' ? (
                                                <Tooltip
                                                    title={
                                                        student.manual_override?.reason
                                                            ? `Granted by ${student.manual_override.updated_by_name || 'Admin'}: ${student.manual_override.reason}`
                                                            : 'Manual access granted'
                                                    }
                                                >
                                                    <Chip
                                                        size="small"
                                                        icon={<VerifiedUserIcon sx={{ fontSize: '15px !important' }} />}
                                                        label={student.access_label || 'Manual Access'}
                                                        sx={{
                                                            fontWeight: 700,
                                                            fontSize: '0.73rem',
                                                            borderRadius: '8px',
                                                            backgroundColor: darkMode ? 'rgba(2, 132, 199, 0.24)' : '#E0F2FE',
                                                            color: darkMode ? '#7DD3FC' : '#0369A1',
                                                            '& .MuiChip-icon': { color: 'inherit' },
                                                        }}
                                                    />
                                                </Tooltip>
                                            ) : (
                                                <Chip
                                                    size="small"
                                                    icon={<LockIcon sx={{ fontSize: '15px !important' }} />}
                                                    label={student.access_label || 'Unpaid • Locked'}
                                                    sx={{
                                                        fontWeight: 700,
                                                        fontSize: '0.73rem',
                                                        borderRadius: '8px',
                                                        backgroundColor: darkMode ? 'rgba(220, 38, 38, 0.22)' : '#FEE2E2',
                                                        color: darkMode ? '#FCA5A5' : '#B91C1C',
                                                        '& .MuiChip-icon': { color: 'inherit' },
                                                    }}
                                                />
                                            )}
                                        </TableCell>
                                        <TableCell sx={tableBodyCellSx}>
                                            {student.registered_device_id ? (
                                                <Chip
                                                    size="small"
                                                    icon={<DevicesOtherIcon sx={{ fontSize: '15px !important' }} />}
                                                    label={student.registered_device_name || 'Linked Device'}
                                                    sx={{
                                                        fontWeight: 600,
                                                        fontSize: '0.73rem',
                                                        borderRadius: '8px',
                                                        backgroundColor: darkMode ? 'rgba(14, 165, 233, 0.16)' : '#E0F2FE',
                                                        color: darkMode ? '#7DD3FC' : '#0369A1',
                                                        '& .MuiChip-icon': { color: 'inherit' },
                                                    }}
                                                />
                                            ) : (
                                                <Typography variant="caption" sx={{ color: darkMode ? '#64748B' : '#94A3B8' }}>
                                                    Not linked yet
                                                </Typography>
                                            )}
                                        </TableCell>
                                        <TableCell sx={tableBodyCellSx}>
                                            <Chip
                                                size="small"
                                                label={student.status || 'Active'}
                                                sx={{
                                                    fontWeight: 700,
                                                    fontSize: '0.74rem',
                                                    textTransform: 'capitalize',
                                                    borderRadius: '8px',
                                                    backgroundColor:
                                                        String(student.status || 'active').toLowerCase() === 'active'
                                                            ? '#2E7D32'
                                                            : '#DC2626',
                                                    color: '#FFFFFF',
                                                }}
                                            />
                                        </TableCell>
                                        <TableCell align="center" sx={tableBodyCellSx}>
                                            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 0.75, flexWrap: 'nowrap' }}>
                                                {student.has_access === false ? (
                                                    <Tooltip title="Student has not paid — manually give class LMS access">
                                                        <Button
                                                            size="small"
                                                            variant="contained"
                                                            color="success"
                                                            startIcon={<LockOpenIcon sx={{ fontSize: '15px !important' }} />}
                                                            onClick={() => {
                                                                setAccessScope('current_month');
                                                                setAccessReason('');
                                                                setAccessModal({ student, action: 'grant' });
                                                            }}
                                                            sx={{
                                                                borderRadius: '8px',
                                                                textTransform: 'none',
                                                                fontWeight: 700,
                                                                fontSize: '0.74rem',
                                                                px: 1.25,
                                                                py: 0.45,
                                                                whiteSpace: 'nowrap',
                                                            }}
                                                        >
                                                            Give Access
                                                        </Button>
                                                    </Tooltip>
                                                ) : (
                                                    <Tooltip
                                                        title={
                                                            student.access_source === 'manual_grant'
                                                                ? 'Remove Manual Access (revert to payment check)'
                                                                : 'Lock Class Access for this Student'
                                                        }
                                                    >
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => {
                                                                setAccessReason('');
                                                                setAccessModal({ student, action: 'revoke' });
                                                            }}
                                                            sx={{
                                                                width: 32,
                                                                height: 32,
                                                                borderRadius: '8px',
                                                                backgroundColor: darkMode ? 'rgba(239, 68, 68, 0.16)' : '#FEE2E2',
                                                                color: darkMode ? '#FCA5A5' : '#DC2626',
                                                                '&:hover': {
                                                                    backgroundColor: darkMode ? 'rgba(239, 68, 68, 0.28)' : '#FECACA',
                                                                },
                                                            }}
                                                        >
                                                            <LockIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                )}
                                                <Tooltip title="View Student Details">
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => setViewingStudent(student)}
                                                        sx={{
                                                            width: 32,
                                                            height: 32,
                                                            borderRadius: '8px',
                                                            backgroundColor: darkMode ? 'rgba(59, 130, 246, 0.16)' : '#EFF6FF',
                                                            color: darkMode ? '#60A5FA' : '#0284C7',
                                                            '&:hover': {
                                                                backgroundColor: darkMode ? 'rgba(59, 130, 246, 0.28)' : '#DBEAFE',
                                                            },
                                                        }}
                                                    >
                                                        <VisibilityIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                {student.registered_device_id && (
                                                    <Tooltip title="Reset Device Lock (allow student to register a new device)">
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => setResettingStudent(student)}
                                                            sx={{
                                                                width: 32,
                                                                height: 32,
                                                                borderRadius: '8px',
                                                                backgroundColor: darkMode ? 'rgba(245, 158, 11, 0.16)' : '#FEF3C7',
                                                                color: darkMode ? '#FBBF24' : '#B45309',
                                                                '&:hover': {
                                                                    backgroundColor: darkMode ? 'rgba(245, 158, 11, 0.28)' : '#FDE68A',
                                                                },
                                                            }}
                                                        >
                                                            <ResetDeviceIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                )}
                                            </Box>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>

                <TablePagination
                    component="div"
                    count={filteredStudents.length}
                    page={page}
                    onPageChange={(_, newPage) => setPage(newPage)}
                    rowsPerPage={rowsPerPage}
                    onRowsPerPageChange={(e) => {
                        setRowsPerPage(parseInt(e.target.value, 10));
                        setPage(0);
                    }}
                    rowsPerPageOptions={[5, 10, 25, 50]}
                    sx={{
                        borderTop: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                        color: darkMode ? '#CBD5E1' : '#475569',
                    }}
                />
            </Paper>
                </>
            )}

            {/* Manual Class Access Grant / Revoke Dialog */}
            <Dialog
                open={Boolean(accessModal)}
                onClose={() => !accessSubmitting && setAccessModal(null)}
                maxWidth="xs"
                fullWidth
                PaperProps={{
                    sx: {
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        color: darkMode ? '#F8FAFC' : '#0F172A',
                        borderRadius: '16px',
                        border: '1px solid var(--org-card-border, #E2E8F0)',
                    },
                }}
            >
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
                    {accessModal?.action === 'grant'
                        ? 'Give Manual Class Access'
                        : accessModal?.student?.access_source === 'manual_grant'
                            ? 'Remove Manual Access'
                            : 'Lock Student Class Access'}
                    <IconButton size="small" disabled={accessSubmitting} onClick={() => setAccessModal(null)}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <Divider />
                {accessModal?.student && (
                    <DialogContent sx={{ pt: 2.25 }}>
                        <Typography variant="body2" sx={{ mb: 2, color: darkMode ? '#CBD5E1' : '#334155', lineHeight: 1.55 }}>
                            {accessModal.action === 'grant' ? (
                                <>
                                    Manually unlock <strong>{accessModal.student.class_name}</strong> for{' '}
                                    <strong>{accessModal.student.name}</strong> ({accessModal.student.id}) even though payment for{' '}
                                    <strong>{accessModal.student.target_month_label || 'this month'}</strong> is not recorded?
                                </>
                            ) : accessModal.student.access_source === 'manual_grant' ? (
                                <>
                                    Remove manual access for <strong>{accessModal.student.name}</strong> in{' '}
                                    <strong>{accessModal.student.class_name}</strong>? Access will return to automatic monthly payment checks.
                                </>
                            ) : (
                                <>
                                    Lock <strong>{accessModal.student.name}</strong> ({accessModal.student.id}) from accessing{' '}
                                    <strong>{accessModal.student.class_name}</strong> LMS &amp; live sessions?
                                </>
                            )}
                        </Typography>

                        {accessModal.action === 'grant' && (
                            <FormControl fullWidth size="small" sx={{ ...inputSx, mb: 2 }}>
                                <InputLabel>Access Duration</InputLabel>
                                <Select
                                    value={accessScope}
                                    label="Access Duration"
                                    onChange={(e) => setAccessScope(e.target.value)}
                                >
                                    <MenuItem value="current_month">
                                        This Month Only ({accessModal.student.target_month_label || 'Current Month'})
                                    </MenuItem>
                                    <MenuItem value="ongoing">Ongoing (Until Manually Revoked)</MenuItem>
                                </Select>
                            </FormControl>
                        )}

                        <TextField
                            fullWidth
                            size="small"
                            multiline
                            minRows={2}
                            label="Reason / Note (optional)"
                            placeholder={
                                accessModal.action === 'grant'
                                    ? 'e.g., Promised to pay next week / Paid in cash at hall'
                                    : 'e.g., Payment overdue'
                            }
                            value={accessReason}
                            onChange={(e) => setAccessReason(e.target.value)}
                            sx={inputSx}
                        />
                    </DialogContent>
                )}
                <DialogActions sx={{ px: 3, pb: 2.25, gap: 1 }}>
                    <Button
                        onClick={() => setAccessModal(null)}
                        disabled={accessSubmitting}
                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={handleSubmitAccessAction}
                        disabled={accessSubmitting}
                        variant="contained"
                        color={accessModal?.action === 'grant' ? 'success' : 'error'}
                        startIcon={
                            accessModal?.action === 'grant' ? (
                                <LockOpenIcon fontSize="small" />
                            ) : (
                                <LockIcon fontSize="small" />
                            )
                        }
                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                    >
                        {accessSubmitting
                            ? 'Saving...'
                            : accessModal?.action === 'grant'
                                ? 'Give Access'
                                : accessModal?.student?.access_source === 'manual_grant'
                                    ? 'Remove Manual Access'
                                    : 'Lock Access'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Reset Device Lock Confirmation Dialog */}
            <Dialog
                open={Boolean(resettingStudent)}
                onClose={() => !resettingLoading && setResettingStudent(null)}
                maxWidth="xs"
                fullWidth
                PaperProps={{
                    sx: {
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        color: darkMode ? '#F8FAFC' : '#0F172A',
                        borderRadius: '16px',
                        border: '1px solid var(--org-card-border, #E2E8F0)',
                    },
                }}
            >
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
                    Reset Student Device Lock
                    <IconButton size="small" disabled={resettingLoading} onClick={() => setResettingStudent(null)}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <Divider />
                {resettingStudent && (
                    <DialogContent sx={{ pt: 2 }}>
                        <Typography variant="body2" sx={{ color: darkMode ? '#CBD5E1' : '#334155', lineHeight: 1.55 }}>
                            Are you sure you want to unlink <strong>{resettingStudent.registered_device_name || 'the current device'}</strong> from{' '}
                            <strong>{resettingStudent.name}</strong> ({resettingStudent.id})?
                        </Typography>
                        <Typography variant="caption" sx={{ display: 'block', mt: 1.25, color: darkMode ? '#94A3B8' : '#64748B' }}>
                            Their active session will be signed out immediately, and the next device they sign in from will automatically become their single registered device.
                        </Typography>
                    </DialogContent>
                )}
                <DialogActions sx={{ px: 3, pb: 2.25, gap: 1 }}>
                    <Button
                        onClick={() => setResettingStudent(null)}
                        disabled={resettingLoading}
                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={handleResetStudentDevice}
                        disabled={resettingLoading}
                        variant="contained"
                        color="warning"
                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                    >
                        {resettingLoading ? 'Resetting...' : 'Reset Device'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Student Details Dialog */}
            <Dialog
                open={Boolean(viewingStudent)}
                onClose={() => setViewingStudent(null)}
                maxWidth="sm"
                fullWidth
                PaperProps={{
                    sx: {
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        color: darkMode ? '#F8FAFC' : '#0F172A',
                        borderRadius: '16px',
                        border: '1px solid var(--org-card-border, #E2E8F0)',
                    },
                }}
            >
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
                    Student Details
                    <IconButton size="small" onClick={() => setViewingStudent(null)}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <Divider />
                {viewingStudent && (
                    <DialogContent sx={{ pt: 2.5 }}>
                        <Grid container spacing={2}>
                            <Grid item xs={6}>
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>STUDENT ID</Typography>
                                <Typography variant="body2" sx={{ fontWeight: 700, mt: 0.25 }}>{viewingStudent.id}</Typography>
                            </Grid>
                            <Grid item xs={6}>
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>FULL NAME</Typography>
                                <Typography variant="body2" sx={{ fontWeight: 700, mt: 0.25 }}>{viewingStudent.name}</Typography>
                            </Grid>
                            <Grid item xs={6}>
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>EMAIL</Typography>
                                <Typography variant="body2" sx={{ mt: 0.25 }}>{viewingStudent.email || '-'}</Typography>
                            </Grid>
                            <Grid item xs={6}>
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>PHONE</Typography>
                                <Typography variant="body2" sx={{ mt: 0.25 }}>{viewingStudent.phone || '-'}</Typography>
                            </Grid>
                            <Grid item xs={6}>
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>CLASS</Typography>
                                <Typography variant="body2" sx={{ mt: 0.25 }}>{viewingStudent.class_name || '-'}</Typography>
                            </Grid>
                            <Grid item xs={6}>
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>SHY ATTEMPT</Typography>
                                <Typography variant="body2" sx={{ mt: 0.25 }}>{viewingStudent.shy_attempt || '-'}</Typography>
                            </Grid>
                            <Grid item xs={6}>
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>SCHOOL</Typography>
                                <Typography variant="body2" sx={{ mt: 0.25 }}>{viewingStudent.school_name || '-'}</Typography>
                            </Grid>
                            <Grid item xs={6}>
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>A/L YEAR</Typography>
                                <Typography variant="body2" sx={{ mt: 0.25 }}>{viewingStudent.al_exam_year || '-'}</Typography>
                            </Grid>
                            <Grid item xs={6}>
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>PARENT NAME</Typography>
                                <Typography variant="body2" sx={{ mt: 0.25 }}>{viewingStudent.parentName || '-'}</Typography>
                            </Grid>
                            <Grid item xs={6}>
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>PARENT PHONE</Typography>
                                <Typography variant="body2" sx={{ mt: 0.25 }}>{viewingStudent.parentPhone || '-'}</Typography>
                            </Grid>
                            <Grid item xs={12}>
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>REGISTERED DEVICE</Typography>
                                <Typography variant="body2" sx={{ mt: 0.25, fontWeight: 600 }}>
                                    {viewingStudent.registered_device_name || 'Not linked yet'}
                                </Typography>
                            </Grid>
                            <Grid item xs={12}>
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>ADDRESS</Typography>
                                <Typography variant="body2" sx={{ mt: 0.25 }}>{viewingStudent.address || '-'}</Typography>
                            </Grid>
                        </Grid>
                    </DialogContent>
                )}
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button
                        onClick={() => setViewingStudent(null)}
                        variant="contained"
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 600,
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                        }}
                    >
                        Close
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default Students;
