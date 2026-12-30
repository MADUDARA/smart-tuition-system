import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    Box,
    Typography,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Chip,
    TextField,
    InputAdornment,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Button,
    CircularProgress,
    Alert,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    IconButton,
    Divider,
    Tooltip,
    Grid,
} from '@mui/material';
import {
    Search as SearchIcon,
    Refresh as RefreshIcon,
    Visibility as VisibilityIcon,
    Close as CloseIcon,
    School as SchoolIcon,
    CheckCircle as PresentIcon,
    Schedule as LateIcon,
    Cancel as AbsentIcon,
    Groups as GroupsIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';
import useRealtimeSync from '../hooks/useRealtimeSync';

const API_BASE_URL = 'http://localhost:5000';

const getCurrentMonthStr = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const MultiClassAttendanceTracker = () => {
    const { darkMode } = useThemeContext();
    const [month, setMonth] = useState(getCurrentMonthStr());
    const [classType, setClassType] = useState('all');
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [trackerData, setTrackerData] = useState({
        available_class_types: [],
        classes: [],
        students: [],
    });
    const [selectedStudent, setSelectedStudent] = useState(null);

    const fetchTracker = useCallback(async ({ silent = false } = {}) => {
        try {
            if (!silent) setLoading(true);
            setError('');
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const params = new URLSearchParams({
                month,
                class_type: classType,
            });
            const res = await fetch(`${API_BASE_URL}/api/attendance/student-tracker?${params.toString()}`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.message || 'Failed to load multi-class attendance tracker');
            }
            setTrackerData({
                available_class_types: Array.isArray(data.available_class_types) ? data.available_class_types : [],
                classes: Array.isArray(data.classes) ? data.classes : [],
                students: Array.isArray(data.students) ? data.students : [],
            });
        } catch (err) {
            if (!silent) setError(err.message || 'Failed to load tracker');
        } finally {
            if (!silent) setLoading(false);
        }
    }, [month, classType]);

    useEffect(() => {
        fetchTracker();
    }, [fetchTracker]);

    useRealtimeSync(['attendance', 'students', 'enrollments', 'classes', 'payments', 'free_cards'], () => {
        fetchTracker({ silent: true });
    });

    const filteredStudents = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return trackerData.students;
        return trackerData.students.filter(
            (s) =>
                s.student_id?.toLowerCase().includes(q) ||
                s.name?.toLowerCase().includes(q) ||
                s.email?.toLowerCase().includes(q) ||
                (s.class_breakdown || []).some(
                    (c) =>
                        c.class_name?.toLowerCase().includes(q) ||
                        c.class_type?.toLowerCase().includes(q)
                )
        );
    }, [trackerData.students, search]);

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

    return (
        <Box>
            {error && (
                <Alert severity="error" sx={{ mb: 2.5, borderRadius: '12px' }}>
                    {error}
                </Alert>
            )}

            {/* Filters Bar */}
            <Box sx={{ ...cardSurfaceSx, p: { xs: 2, sm: 2.5 }, mb: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                    <GroupsIcon sx={{ color: 'var(--org-primary, #4F46E5)', fontSize: 21 }} />
                    <Box>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                            Student Attendance Across All Class Types
                        </Typography>
                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                            Track the same student separately across Theory, Revision, Paper Class, and other classes under this teacher.
                        </Typography>
                    </Box>
                </Box>

                <Grid container spacing={2} alignItems="center">
                    <Grid item xs={12} md={5}>
                        <TextField
                            fullWidth
                            size="small"
                            placeholder="Search student by name, ID, email, or class type..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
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
                        <TextField
                            fullWidth
                            size="small"
                            type="month"
                            label="Month"
                            value={month}
                            onChange={(e) => setMonth(e.target.value)}
                            InputLabelProps={{ shrink: true }}
                            sx={inputSx}
                        />
                    </Grid>
                    <Grid item xs={12} sm={4} md={2.5}>
                        <FormControl fullWidth size="small" sx={inputSx}>
                            <InputLabel>Class Type</InputLabel>
                            <Select
                                value={classType}
                                label="Class Type"
                                onChange={(e) => setClassType(e.target.value)}
                            >
                                <MenuItem value="all">All Class Types</MenuItem>
                                {trackerData.available_class_types.map((ct) => (
                                    <MenuItem key={ct} value={ct}>
                                        {ct}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={4} md={1.5}>
                        <Button
                            fullWidth
                            variant="outlined"
                            size="small"
                            startIcon={loading ? <CircularProgress size={16} /> : <RefreshIcon />}
                            onClick={fetchTracker}
                            disabled={loading}
                            sx={{
                                borderRadius: '10px',
                                textTransform: 'none',
                                fontWeight: 700,
                                py: 0.9,
                            }}
                        >
                            Refresh
                        </Button>
                    </Grid>
                </Grid>
            </Box>

            {/* Student Multi-Class Breakdown Table */}
            <Paper elevation={0} sx={{ ...cardSurfaceSx, overflow: 'hidden' }}>
                <TableContainer>
                    <Table>
                        <TableHead>
                            <TableRow>
                                <TableCell sx={tableHeadCellSx}>Student</TableCell>
                                <TableCell sx={tableHeadCellSx}>Attendance by Class &amp; Type ({month})</TableCell>
                                <TableCell align="center" sx={tableHeadCellSx}>Total Present / Late</TableCell>
                                <TableCell align="center" sx={tableHeadCellSx}>History</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={4} align="center" sx={{ ...tableBodyCellSx, py: 6 }}>
                                        <CircularProgress size={30} />
                                    </TableCell>
                                </TableRow>
                            ) : filteredStudents.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} align="center" sx={{ ...tableBodyCellSx, py: 6 }}>
                                        <SchoolIcon sx={{ fontSize: 44, color: darkMode ? '#475569' : '#CBD5E1', mb: 1 }} />
                                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                            No student attendance records found
                                        </Typography>
                                        <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B', mt: 0.5 }}>
                                            Scan student QR passes during each class session to track attendance by class type here.
                                        </Typography>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredStudents.map((student) => (
                                    <TableRow
                                        key={student.student_id}
                                        hover
                                        sx={{
                                            '&:hover': {
                                                backgroundColor: darkMode ? 'rgba(148, 163, 184, 0.06)' : '#F8FAFC',
                                            },
                                        }}
                                    >
                                        <TableCell sx={tableBodyCellSx}>
                                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                {student.name}
                                            </Typography>
                                            <Typography variant="caption" sx={{ display: 'block', color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                {student.student_id} {student.class_count > 1 ? `• ${student.class_count} classes` : ''}
                                            </Typography>
                                        </TableCell>

                                        <TableCell sx={tableBodyCellSx}>
                                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                                                {(student.class_breakdown || []).map((cls) => (
                                                    <Tooltip
                                                        key={cls.class_id}
                                                        title={`${cls.class_name} (${cls.class_type}) — Present: ${cls.present}, Late: ${cls.late}, Absent: ${cls.absent}${cls.last_attended_date ? ` • Last attended: ${cls.last_attended_date}` : ''}`}
                                                    >
                                                        <Box
                                                            sx={{
                                                                px: 1.25,
                                                                py: 0.6,
                                                                borderRadius: '10px',
                                                                backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.7)' : '#F8FAFC',
                                                                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0'}`,
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: 0.75,
                                                            }}
                                                        >
                                                            <Chip
                                                                size="small"
                                                                label={cls.class_type}
                                                                sx={{
                                                                    height: 20,
                                                                    fontSize: '0.68rem',
                                                                    fontWeight: 800,
                                                                    backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                                                    color: 'var(--org-primary, #4F46E5)',
                                                                }}
                                                            />
                                                            <Typography variant="caption" sx={{ fontWeight: 700 }}>
                                                                {cls.class_name}:
                                                            </Typography>
                                                            <Typography
                                                                variant="caption"
                                                                sx={{
                                                                    fontWeight: 800,
                                                                    color: cls.present + cls.late > 0 ? '#16A34A' : darkMode ? '#94A3B8' : '#64748B',
                                                                }}
                                                            >
                                                                {cls.present}P{cls.late > 0 ? ` / ${cls.late}L` : ''}{cls.absent > 0 ? ` / ${cls.absent}A` : ''}
                                                            </Typography>
                                                        </Box>
                                                    </Tooltip>
                                                ))}
                                            </Box>
                                        </TableCell>

                                        <TableCell align="center" sx={tableBodyCellSx}>
                                            <Chip
                                                size="small"
                                                label={`${student.totals.present + student.totals.late} Attended`}
                                                sx={{
                                                    fontWeight: 700,
                                                    backgroundColor:
                                                        student.totals.present + student.totals.late > 0
                                                            ? darkMode ? 'rgba(22, 163, 74, 0.22)' : '#DCFCE7'
                                                            : darkMode ? 'rgba(148, 163, 184, 0.16)' : '#F1F5F9',
                                                    color:
                                                        student.totals.present + student.totals.late > 0
                                                            ? darkMode ? '#86EFAC' : '#15803D'
                                                            : darkMode ? '#94A3B8' : '#64748B',
                                                }}
                                            />
                                        </TableCell>

                                        <TableCell align="center" sx={tableBodyCellSx}>
                                            <Tooltip title="View Attendance Log Across All Classes">
                                                <IconButton
                                                    size="small"
                                                    onClick={() => setSelectedStudent(student)}
                                                    sx={{
                                                        width: 32,
                                                        height: 32,
                                                        borderRadius: '8px',
                                                        backgroundColor: darkMode ? 'rgba(59, 130, 246, 0.16)' : '#EFF6FF',
                                                        color: darkMode ? '#60A5FA' : '#0284C7',
                                                    }}
                                                >
                                                    <VisibilityIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Paper>

            {/* Student Cross-Class Attendance History Dialog */}
            <Dialog
                open={Boolean(selectedStudent)}
                onClose={() => setSelectedStudent(null)}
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
                    <Box>
                        <Typography variant="h6" sx={{ fontWeight: 800 }}>
                            {selectedStudent?.name} — Attendance Log ({month})
                        </Typography>
                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                            {selectedStudent?.student_id} • Showing all class types
                        </Typography>
                    </Box>
                    <IconButton size="small" onClick={() => setSelectedStudent(null)}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <Divider />
                <DialogContent sx={{ pt: 2 }}>
                    {!selectedStudent?.records || selectedStudent.records.length === 0 ? (
                        <Typography variant="body2" sx={{ textAlign: 'center', py: 4, color: darkMode ? '#94A3B8' : '#64748B' }}>
                            No attendance records logged for this student in {month}.
                        </Typography>
                    ) : (
                        <TableContainer>
                            <Table size="small">
                                <TableHead>
                                    <TableRow>
                                        <TableCell sx={tableHeadCellSx}>Date</TableCell>
                                        <TableCell sx={tableHeadCellSx}>Class &amp; Type</TableCell>
                                        <TableCell sx={tableHeadCellSx}>Status</TableCell>
                                        <TableCell sx={tableHeadCellSx}>Check-in</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {selectedStudent.records.map((rec) => (
                                        <TableRow key={rec.id}>
                                            <TableCell sx={tableBodyCellSx}>{rec.attendance_date}</TableCell>
                                            <TableCell sx={tableBodyCellSx}>
                                                <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.82rem' }}>
                                                    {rec.class_name}
                                                </Typography>
                                                <Chip
                                                    size="small"
                                                    label={rec.class_type}
                                                    sx={{
                                                        mt: 0.25,
                                                        height: 18,
                                                        fontSize: '0.67rem',
                                                        fontWeight: 700,
                                                        backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                                        color: 'var(--org-primary, #4F46E5)',
                                                    }}
                                                />
                                            </TableCell>
                                            <TableCell sx={tableBodyCellSx}>
                                                <Chip
                                                    size="small"
                                                    icon={
                                                        rec.status === 'present' ? (
                                                            <PresentIcon sx={{ fontSize: '14px !important' }} />
                                                        ) : rec.status === 'late' ? (
                                                            <LateIcon sx={{ fontSize: '14px !important' }} />
                                                        ) : (
                                                            <AbsentIcon sx={{ fontSize: '14px !important' }} />
                                                        )
                                                    }
                                                    label={rec.status}
                                                    sx={{
                                                        textTransform: 'capitalize',
                                                        fontWeight: 700,
                                                        fontSize: '0.72rem',
                                                    }}
                                                    color={rec.status === 'present' ? 'success' : rec.status === 'late' ? 'warning' : 'error'}
                                                />
                                            </TableCell>
                                            <TableCell sx={tableBodyCellSx}>
                                                {rec.check_in_time
                                                    ? new Date(rec.check_in_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                                                    : '-'}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    )}
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button variant="contained" onClick={() => setSelectedStudent(null)} sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}>
                        Close
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default MultiClassAttendanceTracker;
