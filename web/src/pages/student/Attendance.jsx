import React, { useState, useEffect } from 'react';
import {
    Box,
    Grid,
    Typography,
    Card,
    CardContent,
    CardHeader,
    CircularProgress,
    Alert,
    Chip,
    useTheme,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    TextField,
    Button,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    IconButton,
    Tooltip,
    Avatar,
    List,
    ListItem,
    ListItemText,
    ListItemIcon,
    Divider,
    Fade,
} from '@mui/material';
import {
    CheckCircle as PresentIcon,
    Cancel as AbsentIcon,
    Schedule as LateIcon,
    EventNote as ExcusedIcon,
    CalendarToday as CalendarIcon,
    School as SchoolIcon,
    Person as PersonIcon,
    Refresh as RefreshIcon,
    TrendingUp as TrendingUpIcon,
    Assessment as AssessmentIcon,
    DateRange as DateRangeIcon,
    Group as GroupIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import PortalPageHeader, { PortalStatCard, getUnifiedCardSx } from '../../components/PortalPageHeader';
import useRealtimeSync from '../../hooks/useRealtimeSync';

const Attendance = () => {
    const { darkMode } = useThemeContext();
    const theme = useTheme();
    const [attendance, setAttendance] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [classes, setClasses] = useState([]);
    const [selectedClass, setSelectedClass] = useState('all');
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [stats, setStats] = useState({
        totalDays: 0,
        presentDays: 0,
        absentDays: 0,
        lateDays: 0,
        excusedDays: 0,
        attendanceRate: 0,
    });

    const fetchAttendance = async ({ silent = false } = {}) => {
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

            // Fetch student's attendance
            const response = await fetch(`http://localhost:5000/api/students/${user.id}/attendance`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (!response.ok) {
                if (response.status === 401) {
                    setError('Authentication failed. Please log in again.');
                } else if (response.status === 404) {
                    setError('No attendance records found.');
                } else {
                    setError(`Failed to fetch attendance (Error ${response.status})`);
                }
                setLoading(false);
                return;
            }

            const data = await response.json();
            const attendanceArray = Array.isArray(data) ? data : [];
            
            // Ensure all attendance data has safe values
            const safeAttendance = attendanceArray.map(record => ({
                ...record,
                class_name: String(record.class_name || 'Unknown Class'),
                status: String(record.status || 'unknown'),
                attendance_date: record.attendance_date || new Date().toISOString(),
                check_in_time: record.check_in_time,
                check_out_time: record.check_out_time,
                notes: String(record.notes || '')
            }));
            
            setAttendance(safeAttendance);

            // Extract unique classes safely
            const uniqueClasses = [...new Set(safeAttendance.map(record => record.class_name))];
            setClasses(uniqueClasses);

            // Calculate statistics
            calculateStats(safeAttendance);

        } catch (error) {
            console.error('Error fetching attendance:', error);
            setError(`Failed to load attendance: ${error.message}`);
            setAttendance([]);
            setClasses([]);
        } finally {
            setLoading(false);
        }
    };

    const calculateStats = (data) => {
        const filteredData = data.filter(record => {
            const recordDate = new Date(record.attendance_date);
            const matchesClass = selectedClass === 'all' || record.class_name === selectedClass;
            const matchesMonth = recordDate.getMonth() === selectedMonth;
            const matchesYear = recordDate.getFullYear() === selectedYear;
            
            return matchesClass && matchesMonth && matchesYear;
        });

        const totalDays = filteredData.length;
        const presentDays = filteredData.filter(record => record.status === 'present').length;
        const absentDays = filteredData.filter(record => record.status === 'absent').length;
        const lateDays = filteredData.filter(record => record.status === 'late').length;
        const excusedDays = filteredData.filter(record => record.status === 'excused').length;
        const attendanceRate = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

        setStats({
            totalDays,
            presentDays,
            absentDays,
            lateDays,
            excusedDays,
            attendanceRate,
        });
    };

    useEffect(() => {
        fetchAttendance();
    }, []);

    useRealtimeSync(['attendance', 'classes', 'enrollments'], () => {
        fetchAttendance({ silent: true });
    });

    useEffect(() => {
        calculateStats(attendance);
    }, [selectedClass, selectedMonth, selectedYear, attendance]);

    const handleRefresh = () => {
        setLoading(true);
        fetchAttendance();
    };

    const getStatusIcon = (status) => {
        switch (status?.toLowerCase()) {
            case 'present':
                return <PresentIcon color="success" />;
            case 'absent':
                return <AbsentIcon color="error" />;
            case 'late':
                return <LateIcon color="warning" />;
            case 'excused':
                return <ExcusedIcon color="info" />;
            default:
                return <PresentIcon color="default" />;
        }
    };

    const getStatusColor = (status) => {
        switch (status?.toLowerCase()) {
            case 'present':
                return 'success';
            case 'absent':
                return 'error';
            case 'late':
                return 'warning';
            case 'excused':
                return 'info';
            default:
                return 'default';
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'Unknown date';
        return new Date(dateString).toLocaleDateString('en-US', {
            weekday: 'short',
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    };

    const formatTime = (timeString) => {
        if (!timeString) return 'N/A';
        return new Date(timeString).toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const getMonthName = (monthIndex) => {
        const months = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        return months[monthIndex];
    };

    const filteredAttendance = attendance.filter(record => {
        const recordDate = new Date(record.attendance_date);
        const matchesClass = selectedClass === 'all' || record.class_name === selectedClass;
        const matchesMonth = recordDate.getMonth() === selectedMonth;
        const matchesYear = recordDate.getFullYear() === selectedYear;
        
        return matchesClass && matchesMonth && matchesYear;
    }).sort((a, b) => new Date(b.attendance_date) - new Date(a.attendance_date));

    const cardSx = getUnifiedCardSx(darkMode);

    const StatCard = ({ title, value, icon, color, subtitle }) => (
        <PortalStatCard
            title={title}
            value={value}
            icon={() => React.cloneElement(icon, { sx: { fontSize: 22, color: '#fff' } })}
            color={color}
            gradient={`linear-gradient(135deg, ${color} 0%, ${color}cc 100%)`}
            subtitle={subtitle}
        />
    );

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
                <Alert severity="error" sx={{ borderRadius: '12px' }}>{error}</Alert>
            </Box>
        );
    }

    return (
        <Box sx={{ width: '100%', px: { xs: 2, md: 3 }, pb: 3 }}>
            <Box sx={{ maxWidth: '100%', mx: 'auto' }}>
                <PortalPageHeader
                    icon={CalendarIcon}
                    title="Attendance Record"
                    subtitle="Track your class attendance and monthly presence rate"
                    onRefresh={handleRefresh}
                    refreshTooltip="Refresh attendance"
                />

                {/* Filters */}
                <Card elevation={0} sx={{ ...cardSx, mb: 3 }}>
                            <CardContent>
                                <Grid container spacing={2} alignItems="center">
                                    <Grid item xs={12} sm={4}>
                                        <FormControl fullWidth size="small">
                                            <InputLabel>Class</InputLabel>
                                            <Select
                                                value={selectedClass}
                                                onChange={(e) => setSelectedClass(e.target.value)}
                                                label="Class"
                                            >
                                                <MenuItem value="all">All Classes</MenuItem>
                                                {classes.map((className) => (
                                                    <MenuItem key={className} value={className}>
                                                        {className}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                    </Grid>
                                    <Grid item xs={12} sm={4}>
                                        <FormControl fullWidth size="small">
                                            <InputLabel>Month</InputLabel>
                                            <Select
                                                value={selectedMonth}
                                                onChange={(e) => setSelectedMonth(e.target.value)}
                                                label="Month"
                                            >
                                                {Array.from({ length: 12 }, (_, i) => (
                                                    <MenuItem key={i} value={i}>
                                                        {getMonthName(i)}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>
                                    </Grid>
                                    <Grid item xs={12} sm={4}>
                                        <FormControl fullWidth size="small">
                                            <InputLabel>Year</InputLabel>
                                            <Select
                                                value={selectedYear}
                                                onChange={(e) => setSelectedYear(e.target.value)}
                                                label="Year"
                                            >
                                                {Array.from({ length: 5 }, (_, i) => {
                                                    const year = new Date().getFullYear() - 2 + i;
                                                    return (
                                                        <MenuItem key={year} value={year}>
                                                            {year}
                                                        </MenuItem>
                                                    );
                                                })}
                                            </Select>
                                        </FormControl>
                                    </Grid>
                                </Grid>
                            </CardContent>
                        </Card>

                        {/* Statistics */}
                        <Grid container spacing={3} sx={{ mb: 3 }}>
                            <Grid item xs={12} sm={6} md={3}>
                                <StatCard
                                    title="Total Days"
                                    value={stats.totalDays}
                                    icon={<CalendarIcon />}
                                    color={theme.palette.primary.main}
                                />
                            </Grid>
                            <Grid item xs={12} sm={6} md={3}>
                                <StatCard
                                    title="Present"
                                    value={stats.presentDays}
                                    icon={<PresentIcon />}
                                    color={theme.palette.success.main}
                                />
                            </Grid>
                            <Grid item xs={12} sm={6} md={3}>
                                <StatCard
                                    title="Absent"
                                    value={stats.absentDays}
                                    icon={<AbsentIcon />}
                                    color={theme.palette.error.main}
                                />
                            </Grid>
                            <Grid item xs={12} sm={6} md={3}>
                                <StatCard
                                    title="Attendance Rate"
                                    value={`${stats.attendanceRate}%`}
                                    icon={<TrendingUpIcon />}
                                    color={theme.palette.info.main}
                                    subtitle={`${stats.presentDays}/${stats.totalDays} days`}
                                />
                            </Grid>
                        </Grid>

                        {/* Attendance Table */}
                        <Card
                            sx={{
                                backgroundColor: darkMode ? '#1E293B' : '#ffffff', borderRadius: '16px', border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                            }}
                        >
                            <CardHeader
                                title={`Attendance Records - ${getMonthName(selectedMonth)} ${selectedYear}`}
                                titleTypographyProps={{
                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                }}
                                action={
                                    <Box sx={{ display: 'flex', gap: 1 }}>
                                        <Chip
                                            label={String(`${stats.lateDays || 0} Late`)}
                                            color="warning"
                                            size="small"
                                        />
                                        <Chip
                                            label={String(`${stats.excusedDays || 0} Excused`)}
                                            color="info"
                                            size="small"
                                        />
                                    </Box>
                                }
                            />
                            <CardContent>
                                {filteredAttendance.length === 0 ? (
                                    <Box sx={{ textAlign: 'center', py: 4 }}>
                                        <CalendarIcon sx={{ fontSize: 64, color: theme.palette.primary.main, mb: 2 }} />
                                        <Typography
                                            variant="h6"
                                            sx={{
                                                color: darkMode ? '#ffffff' : '#2c3e50',
                                                mb: 1,
                                            }}
                                        >
                                            No Attendance Records
                                        </Typography>
                                        <Typography
                                            variant="body2"
                                            sx={{
                                                color: darkMode ? '#b0b0b0' : '#546e7a',
                                            }}
                                        >
                                            No attendance records found for the selected period.
                                        </Typography>
                                    </Box>
                                ) : (
                                    <TableContainer component={Paper} sx={{ backgroundColor: 'transparent' }}>
                                        <Table>
                                            <TableHead>
                                                <TableRow>
                                                    <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                                                        Date
                                                    </TableCell>
                                                    <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                                                        Class
                                                    </TableCell>
                                                    <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                                                        Status
                                                    </TableCell>
                                                    <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                                                        Check In
                                                    </TableCell>
                                                    <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                                                        Check Out
                                                    </TableCell>
                                                    <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                                                        Notes
                                                    </TableCell>
                                                </TableRow>
                                            </TableHead>
                                            <TableBody>
                                                {filteredAttendance.map((record, index) => (
                                                    <TableRow
                                                        key={index}
                                                        sx={{
                                                            '&:hover': {
                                                                backgroundColor: darkMode ? '#2a2a2a' : '#f5f5f5',
                                                            },
                                                        }}
                                                    >
                                                        <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                                            {String(formatDate(record.attendance_date) || '')}
                                                        </TableCell>
                                                        <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                                            {String(record.class_name || '')}
                                                        </TableCell>
                                                        <TableCell>
                                                            <Chip
                                                                icon={getStatusIcon(record.status)}
                                                                label={String(record.status || '')}
                                                                color={getStatusColor(record.status)}
                                                                size="small"
                                                            />
                                                        </TableCell>
                                                        <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                                            {String(formatTime(record.check_in_time) || '')}
                                                        </TableCell>
                                                        <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                                            {String(record.check_out_time ? formatTime(record.check_out_time) : 'N/A')}
                                                        </TableCell>
                                                        <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                                            {String(record.notes || '-')}
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </TableContainer>
                                )}
                            </CardContent>
                        </Card>
            </Box>
        </Box>
    );
};

export default Attendance; 