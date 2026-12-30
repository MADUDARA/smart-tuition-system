import React, { useState, useEffect, useMemo } from 'react';
import {
    Box,
    Typography,
    Card,
    CardContent,
    Grid,
    Button,
    Chip,
    List,
    ListItem,
    ListItemText,
    ListItemSecondaryAction,
    IconButton,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    Alert,
    CircularProgress,
    Paper,
    Tooltip,
    Autocomplete,
    Checkbox,
    FormControlLabel,
    Avatar,
} from '@mui/material';
import {
    Add as AddIcon,
    RemoveCircleOutline as RemoveIcon,
    School as SchoolIcon,
    Person as PersonIcon,
    CheckCircle as CheckCircleIcon,
    RadioButtonUnchecked as UncheckedIcon,
    Group as GroupIcon,
    Class as ClassIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';

const MultipleClassEnrollment = ({
    open,
    onClose,
    studentId = null,
    studentName = null,
    onSuccess,
}) => {
    const { darkMode } = useThemeContext();
    const [classes, setClasses] = useState([]);
    const [selectedClasses, setSelectedClasses] = useState([]);
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [currentEnrollments, setCurrentEnrollments] = useState([]);
    const [bulkMode, setBulkMode] = useState(!studentId);
    const [selectedStudents, setSelectedStudents] = useState([]);
    const [students, setStudents] = useState([]);

    const fetchClasses = async () => {
        try {
            setLoading(true);
            const token = localStorage.getItem('token');
            const response = await fetch('http://localhost:5000/api/classes', {
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
            });

            if (response.ok) {
                const data = await response.json();
                setClasses(Array.isArray(data) ? data.filter((cls) => cls.status === 'active') : []);
            } else {
                throw new Error('Failed to fetch classes');
            }
        } catch (err) {
            console.error('Error fetching classes:', err);
            setError('Failed to load classes');
        } finally {
            setLoading(false);
        }
    };

    const fetchCurrentEnrollments = async (targetStudentId) => {
        if (!targetStudentId) return;

        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`http://localhost:5000/api/enrollments/student/${targetStudentId}?status=active`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
            });

            if (response.ok) {
                const data = await response.json();
                setCurrentEnrollments(data.data || []);
            }
        } catch (err) {
            console.error('Error fetching current enrollments:', err);
        }
    };

    const fetchStudents = async () => {
        try {
            const token = localStorage.getItem('token');
            const response = await fetch('http://localhost:5000/api/students', {
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
            });

            if (response.ok) {
                const data = await response.json();
                // Deduplicate students by id
                const uniqueMap = new Map();
                (Array.isArray(data) ? data : []).forEach((s) => {
                    if (s?.id && !uniqueMap.has(s.id)) {
                        uniqueMap.set(s.id, s);
                    }
                });
                setStudents(Array.from(uniqueMap.values()));
            }
        } catch (err) {
            console.error('Error fetching students:', err);
        }
    };

    // Sync initial mode whenever the dialog opens
    useEffect(() => {
        if (open) {
            setBulkMode(!studentId);
            setError('');
            setSuccess('');
            setSelectedClasses([]);
            setSelectedStudents([]);
            fetchClasses();
            if (studentId) {
                fetchCurrentEnrollments(studentId);
            } else {
                setCurrentEnrollments([]);
            }
        }
    }, [open, studentId]);

    useEffect(() => {
        if (open && bulkMode) {
            fetchStudents();
        }
    }, [open, bulkMode]);

    const handleClassSelection = (classId) => {
        setSelectedClasses((prev) =>
            prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId]
        );
    };

    const handleBulkEnrollment = async () => {
        if (selectedClasses.length === 0 || selectedStudents.length === 0) {
            setError('Please select at least one student and one class.');
            return;
        }

        setSubmitting(true);
        setError('');
        setSuccess('');

        try {
            const token = localStorage.getItem('token');

            for (const targetStudentId of selectedStudents) {
                for (const classId of selectedClasses) {
                    const response = await fetch('http://localhost:5000/api/enrollments/enroll', {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${token}`,
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            student_id: targetStudentId,
                            class_id: classId,
                            enrollment_type: 'regular',
                        }),
                    });

                    if (!response.ok) {
                        const errorData = await response.json();
                        throw new Error(`Failed to enroll ${targetStudentId} in class ${classId}: ${errorData.message}`);
                    }
                }
            }

            setSuccess(
                `Successfully enrolled ${selectedStudents.length} student${selectedStudents.length > 1 ? 's' : ''} in ${selectedClasses.length} class${selectedClasses.length > 1 ? 'es' : ''}.`
            );
            setSelectedClasses([]);
            setSelectedStudents([]);

            if (onSuccess) {
                onSuccess();
            }
        } catch (err) {
            console.error('Error in bulk enrollment:', err);
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleSingleEnrollment = async () => {
        if (!studentId) {
            setError('No student selected. Please switch to Bulk Enrollment Mode.');
            return;
        }
        if (selectedClasses.length === 0) {
            setError('Please select at least one class.');
            return;
        }

        setSubmitting(true);
        setError('');
        setSuccess('');

        try {
            const token = localStorage.getItem('token');

            for (const classId of selectedClasses) {
                const response = await fetch('http://localhost:5000/api/enrollments/enroll', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        student_id: studentId,
                        class_id: classId,
                        enrollment_type: 'regular',
                    }),
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(`Failed to enroll in class ${classId}: ${errorData.message}`);
                }
            }

            setSuccess(
                `Successfully enrolled ${studentName || studentId} in ${selectedClasses.length} class${selectedClasses.length > 1 ? 'es' : ''}.`
            );
            setSelectedClasses([]);
            fetchCurrentEnrollments(studentId);

            if (onSuccess) {
                onSuccess();
            }
        } catch (err) {
            console.error('Error in enrollment:', err);
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleRemoveEnrollment = async (enrollmentId) => {
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`http://localhost:5000/api/enrollments/${enrollmentId}/status`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    enrollment_status: 'dropped',
                    notes: 'Removed by administrator',
                }),
            });

            if (response.ok) {
                fetchCurrentEnrollments(studentId);
                setSuccess('Enrollment removed successfully.');
            } else {
                throw new Error('Failed to remove enrollment');
            }
        } catch (err) {
            console.error('Error removing enrollment:', err);
            setError('Failed to remove enrollment');
        }
    };

    const isAlreadyEnrolled = (classId) =>
        currentEnrollments.some((enrollment) => enrollment.class_id === classId);

    const handleClose = () => {
        setSelectedClasses([]);
        setSelectedStudents([]);
        setError('');
        setSuccess('');
        setCurrentEnrollments([]);
        onClose();
    };

    const isStudentBlocked = (student) => {
        const s = String(student?.status || 'active').toLowerCase();
        return s === 'blocked' || s === 'inactive';
    };

    const activeStudents = useMemo(
        () => students.filter((s) => !isStudentBlocked(s)),
        [students]
    );

    const selectedStudentObjects = useMemo(
        () => students.filter((s) => selectedStudents.includes(s.id) && !isStudentBlocked(s)),
        [students, selectedStudents]
    );

    const canSubmit =
        !submitting &&
        selectedClasses.length > 0 &&
        (bulkMode ? selectedStudents.length > 0 : Boolean(studentId));

    return (
        <Dialog
            open={open}
            onClose={handleClose}
            maxWidth="md"
            fullWidth
            PaperProps={{
                sx: {
                    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                    color: darkMode ? '#F8FAFC' : '#0F172A',
                    borderRadius: { xs: 0, sm: 3 },
                    border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.18)' : '#E2E8F0'}`,
                    boxShadow: darkMode
                        ? '0 24px 48px rgba(0, 0, 0, 0.5)'
                        : '0 24px 48px rgba(15, 23, 42, 0.14)',
                    overflow: 'hidden',
                    position: 'relative',
                    '&::before': {
                        content: '""',
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        height: 4,
                        background: 'linear-gradient(90deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 55%, var(--org-secondary, #0D9488) 100%)',
                    },
                },
            }}
        >
            <DialogTitle
                sx={{
                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                    borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                    py: 2.5,
                    px: { xs: 2, sm: 3 },
                }}
            >
                <Box display="flex" alignItems="center" gap={2}>
                    <Avatar
                        sx={{
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                            width: 44,
                            height: 44,
                            borderRadius: '12px',
                            boxShadow: '0 6px 16px var(--org-primary-border, rgba(79, 70, 229, 0.3))',
                        }}
                    >
                        {bulkMode ? (
                            <GroupIcon sx={{ color: '#FFFFFF', fontSize: 22 }} />
                        ) : (
                            <SchoolIcon sx={{ color: '#FFFFFF', fontSize: 22 }} />
                        )}
                    </Avatar>
                    <Box>
                        <Typography
                            variant="h6"
                            sx={{
                                fontWeight: 700,
                                color: darkMode ? '#F8FAFC' : '#0F172A',
                                fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                lineHeight: 1.25,
                            }}
                        >
                            {bulkMode
                                ? 'Bulk Class Enrollment'
                                : `Enroll ${studentName || 'Student'} in Classes`}
                        </Typography>
                        <Typography
                            variant="caption"
                            sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mt: 0.25 }}
                        >
                            {bulkMode
                                ? 'Select one or more students and assign them to active classes at once'
                                : 'Manage current enrollments or assign additional active classes'}
                        </Typography>
                    </Box>
                </Box>
            </DialogTitle>

            <DialogContent
                sx={{
                    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                    px: { xs: 2, sm: 3 },
                    py: 3,
                }}
            >
                {error && (
                    <Alert
                        severity="error"
                        onClose={() => setError('')}
                        sx={{
                            mb: 2.5,
                            borderRadius: '10px',
                            backgroundColor: darkMode ? 'rgba(239, 68, 68, 0.14)' : '#FEF2F2',
                            color: darkMode ? '#FCA5A5' : '#991B1B',
                            border: `1px solid ${darkMode ? 'rgba(248, 113, 113, 0.3)' : '#FECACA'}`,
                            '& .MuiAlert-icon': { color: darkMode ? '#F87171' : '#DC2626' },
                        }}
                    >
                        {error}
                    </Alert>
                )}

                {success && (
                    <Alert
                        severity="success"
                        onClose={() => setSuccess('')}
                        sx={{
                            mb: 2.5,
                            borderRadius: '10px',
                            backgroundColor: darkMode ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5',
                            color: darkMode ? '#6EE7B7' : '#065F46',
                            border: `1px solid ${darkMode ? 'rgba(52, 211, 153, 0.3)' : '#A7F3D0'}`,
                            '& .MuiAlert-icon': { color: darkMode ? '#34D399' : '#059669' },
                        }}
                    >
                        {success}
                    </Alert>
                )}

                {/* Mode Toggle (only shown when opened from a specific student row) */}
                {studentId && (
                    <Box
                        sx={{
                            mb: 3,
                            px: 2,
                            py: 1,
                            borderRadius: '12px',
                            backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                            border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                        }}
                    >
                        <FormControlLabel
                            control={
                                <Checkbox
                                    checked={bulkMode}
                                    onChange={(e) => {
                                        setBulkMode(e.target.checked);
                                        setSelectedClasses([]);
                                    }}
                                    sx={{
                                        color: darkMode ? '#94A3B8' : '#64748B',
                                        '&.Mui-checked': { color: 'var(--org-primary-light, #6366F1)' },
                                    }}
                                />
                            }
                            label={
                                <Typography
                                    variant="body2"
                                    sx={{ fontWeight: 600, color: darkMode ? '#F8FAFC' : '#0F172A' }}
                                >
                                    Switch to Bulk Enrollment Mode (Multiple Students)
                                </Typography>
                            }
                        />
                    </Box>
                )}

                {/* Bulk Mode - Student Selection */}
                {bulkMode && (
                    <Box sx={{ mb: 3.5 }}>
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                mb: 1.5,
                            }}
                        >
                            <Typography
                                variant="subtitle1"
                                sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}
                            >
                                1. Select Students
                            </Typography>
                            {activeStudents.length > 0 && (
                                <Box sx={{ display: 'flex', gap: 1 }}>
                                    <Button
                                        size="small"
                                        onClick={() => setSelectedStudents(activeStudents.map((s) => s.id))}
                                        sx={{
                                            textTransform: 'none',
                                            fontWeight: 600,
                                            fontSize: '0.78rem',
                                            color: darkMode ? '#A5B4FC' : 'var(--org-primary, #4F46E5)',
                                        }}
                                    >
                                        Select All Active ({activeStudents.length})
                                    </Button>
                                    {selectedStudents.length > 0 && (
                                        <Button
                                            size="small"
                                            onClick={() => setSelectedStudents([])}
                                            sx={{
                                                textTransform: 'none',
                                                fontWeight: 600,
                                                fontSize: '0.78rem',
                                                color: darkMode ? '#94A3B8' : '#64748B',
                                            }}
                                        >
                                            Clear
                                        </Button>
                                    )}
                                </Box>
                            )}
                        </Box>

                        <Autocomplete
                            multiple
                            openOnFocus
                            options={students}
                            getOptionDisabled={(option) => isStudentBlocked(option)}
                            getOptionLabel={(option) => `${option.name} (${option.id || option.email})`}
                            isOptionEqualToValue={(option, value) => option.id === value.id}
                            value={selectedStudentObjects}
                            onChange={(event, newValue) => {
                                setSelectedStudents(
                                    newValue.filter((student) => !isStudentBlocked(student)).map((student) => student.id)
                                );
                            }}
                            renderOption={(props, option) => {
                                const blocked = isStudentBlocked(option);
                                return (
                                    <li {...props} key={option.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: blocked ? 0.55 : 1 }}>
                                        <span>{option.name} ({option.id || option.email})</span>
                                        {blocked && (
                                            <Chip
                                                label="Blocked"
                                                size="small"
                                                color="error"
                                                sx={{ ml: 1, height: 20, fontSize: '0.7rem', fontWeight: 700 }}
                                            />
                                        )}
                                    </li>
                                );
                            }}
                            componentsProps={{
                                paper: {
                                    sx: {
                                        backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
                                        color: darkMode ? '#F8FAFC' : '#0F172A',
                                        border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.24)' : '#E2E8F0'}`,
                                        borderRadius: 2,
                                        boxShadow: darkMode
                                            ? '0 12px 32px rgba(0, 0, 0, 0.55)'
                                            : '0 10px 28px rgba(15, 23, 42, 0.12)',
                                        '& .MuiAutocomplete-option': {
                                            '&:hover, &.Mui-focused': {
                                                backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.18))' : 'var(--org-primary-soft, #EEF2FF)',
                                            },
                                            '&[aria-selected="true"]': {
                                                backgroundColor: darkMode ? 'var(--org-primary-border, rgba(79, 70, 229, 0.28))' : '#E0E7FF',
                                            },
                                        },
                                    },
                                },
                            }}
                            renderInput={(params) => (
                                <TextField
                                    {...params}
                                    label="Select Students"
                                    placeholder="Search by student name, ID, or email..."
                                    sx={{
                                        '& .MuiOutlinedInput-root': {
                                            color: darkMode ? '#F8FAFC' : '#0F172A',
                                            backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
                                            borderRadius: '12px',
                                            '& fieldset': {
                                                borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#CBD5E1',
                                            },
                                            '&:hover fieldset': {
                                                borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                            },
                                            '&.Mui-focused fieldset': {
                                                borderColor: 'var(--org-primary-light, #6366F1)',
                                            },
                                        },
                                        '& .MuiInputLabel-root': {
                                            color: darkMode ? '#94A3B8' : '#475569',
                                            '&.Mui-focused': {
                                                color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                            },
                                        },
                                    }}
                                />
                            )}
                            renderTags={(value, getTagProps) =>
                                value.map((option, index) => (
                                    <Chip
                                        label={`${option.name} (${option.id})`}
                                        size="small"
                                        {...getTagProps({ index })}
                                        key={option.id}
                                        sx={{
                                            backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(99, 102, 241, 0.22))' : 'var(--org-primary-soft, #EEF2FF)',
                                            color: darkMode ? 'var(--org-primary-border, #C7D2FE)' : 'var(--org-primary-dark, #3730A3)',
                                            border: `1px solid ${darkMode ? 'var(--org-primary-border, rgba(129, 140, 248, 0.35))' : 'var(--org-primary-border, #C7D2FE)'}`,
                                            fontWeight: 600,
                                            '& .MuiChip-deleteIcon': {
                                                color: darkMode ? '#A5B4FC' : 'var(--org-primary, #4F46E5)',
                                                '&:hover': { color: darkMode ? '#FFFFFF' : '#312E81' },
                                            },
                                        }}
                                    />
                                ))
                            }
                            sx={{
                                '& .MuiAutocomplete-popupIndicator, & .MuiAutocomplete-clearIndicator': {
                                    color: darkMode ? '#94A3B8' : '#475569',
                                },
                            }}
                        />
                    </Box>
                )}

                {/* Current Enrollments (Single Mode) */}
                {!bulkMode && studentId && currentEnrollments.length > 0 && (
                    <Box sx={{ mb: 3.5 }}>
                        <Typography
                            variant="subtitle1"
                            sx={{ mb: 1.5, fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}
                        >
                            Current Enrollments ({currentEnrollments.length})
                        </Typography>
                        <Paper
                            elevation={0}
                            sx={{
                                p: 1,
                                borderRadius: '12px',
                                backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                            }}
                        >
                            <List dense disablePadding>
                                {currentEnrollments.map((enrollment) => (
                                    <ListItem
                                        key={enrollment.enrollment_id}
                                        sx={{
                                            borderRadius: '8px',
                                            '&:hover': {
                                                backgroundColor: darkMode
                                                    ? 'rgba(148, 163, 184, 0.08)'
                                                    : 'rgba(15, 23, 42, 0.03)',
                                            },
                                        }}
                                    >
                                        <ListItemText
                                            primary={enrollment.class?.class_name || 'Unknown Class'}
                                            secondary={`${enrollment.class?.subject || ''} • A/L ${enrollment.class?.al_year || ''}`}
                                            primaryTypographyProps={{
                                                fontWeight: 600,
                                                color: darkMode ? '#F8FAFC' : '#0F172A',
                                            }}
                                            secondaryTypographyProps={{
                                                color: darkMode ? '#94A3B8' : '#64748B',
                                            }}
                                        />
                                        <ListItemSecondaryAction>
                                            <Tooltip title="Remove Enrollment">
                                                <IconButton
                                                    edge="end"
                                                    onClick={() => handleRemoveEnrollment(enrollment.enrollment_id)}
                                                    size="small"
                                                    sx={{
                                                        color: darkMode ? '#F87171' : '#DC2626',
                                                        '&:hover': {
                                                            backgroundColor: 'rgba(239, 68, 68, 0.14)',
                                                        },
                                                    }}
                                                >
                                                    <RemoveIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                        </ListItemSecondaryAction>
                                    </ListItem>
                                ))}
                            </List>
                        </Paper>
                    </Box>
                )}

                {/* Class Selection */}
                <Box sx={{ mb: 2 }}>
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            mb: 1.5,
                        }}
                    >
                        <Typography
                            variant="subtitle1"
                            sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}
                        >
                            {bulkMode ? '2. Select Classes to Enroll' : 'Select Classes to Enroll'}
                        </Typography>
                        {selectedClasses.length > 0 && (
                            <Chip
                                size="small"
                                label={`${selectedClasses.length} selected`}
                                sx={{
                                    backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(99, 102, 241, 0.22))' : 'var(--org-primary-soft, #EEF2FF)',
                                    color: darkMode ? '#A5B4FC' : 'var(--org-primary, #4F46E5)',
                                    fontWeight: 700,
                                    fontSize: '0.75rem',
                                }}
                            />
                        )}
                    </Box>

                    {loading ? (
                        <Box display="flex" justifyContent="center" p={4}>
                            <CircularProgress sx={{ color: 'var(--org-primary-light, #6366F1)' }} />
                        </Box>
                    ) : classes.length === 0 ? (
                        <Box
                            sx={{
                                p: 4,
                                textAlign: 'center',
                                borderRadius: '12px',
                                backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                border: `1px dashed ${darkMode ? 'rgba(148, 163, 184, 0.24)' : '#CBD5E1'}`,
                            }}
                        >
                            <ClassIcon sx={{ fontSize: 36, color: darkMode ? '#64748B' : '#94A3B8', mb: 1 }} />
                            <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                No active classes found.
                            </Typography>
                        </Box>
                    ) : (
                        <Grid container spacing={2}>
                            {classes.map((cls) => {
                                const isSelected = selectedClasses.includes(cls.class_id);
                                const isEnrolled = !bulkMode && isAlreadyEnrolled(cls.class_id);

                                return (
                                    <Grid item xs={12} sm={6} md={4} key={cls.class_id}>
                                        <Card
                                            elevation={0}
                                            sx={{
                                                height: '100%',
                                                cursor: isEnrolled ? 'not-allowed' : 'pointer',
                                                opacity: isEnrolled ? 0.65 : 1,
                                                borderRadius: '14px',
                                                border: isSelected
                                                    ? '2px solid var(--org-primary-light, #6366F1)'
                                                    : `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0'}`,
                                                backgroundColor: isSelected
                                                    ? (darkMode ? 'var(--org-primary-soft, rgba(79, 70, 229, 0.18))' : 'var(--org-primary-soft, #EEF2FF)')
                                                    : (darkMode ? '#0F172A' : '#F8FAFC'),
                                                transition: 'all 0.2s ease',
                                                '&:hover': isEnrolled
                                                    ? {}
                                                    : {
                                                          borderColor: isSelected
                                                              ? 'var(--org-primary-light, #6366F1)'
                                                              : (darkMode ? 'var(--org-primary-border, rgba(129, 140, 248, 0.5))' : '#A5B4FC'),
                                                          transform: 'translateY(-2px)',
                                                          boxShadow: darkMode
                                                              ? '0 8px 20px rgba(0, 0, 0, 0.35)'
                                                              : '0 8px 20px var(--org-primary-soft, rgba(79, 70, 229, 0.1))',
                                                      },
                                            }}
                                            onClick={() => !isEnrolled && handleClassSelection(cls.class_id)}
                                        >
                                            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                                                <Box
                                                    display="flex"
                                                    alignItems="flex-start"
                                                    justifyContent="space-between"
                                                    gap={1}
                                                    mb={1}
                                                >
                                                    <Typography
                                                        variant="subtitle2"
                                                        sx={{
                                                            fontWeight: 700,
                                                            color: darkMode ? '#F8FAFC' : '#0F172A',
                                                            lineHeight: 1.35,
                                                        }}
                                                    >
                                                        {cls.class_name}
                                                    </Typography>
                                                    {isSelected ? (
                                                        <CheckCircleIcon
                                                            sx={{ fontSize: 20, color: 'var(--org-primary-light, #6366F1)', flexShrink: 0 }}
                                                        />
                                                    ) : (
                                                        !isEnrolled && (
                                                            <UncheckedIcon
                                                                sx={{
                                                                    fontSize: 20,
                                                                    color: darkMode ? '#475569' : '#CBD5E1',
                                                                    flexShrink: 0,
                                                                }}
                                                            />
                                                        )
                                                    )}
                                                </Box>

                                                <Typography
                                                    variant="body2"
                                                    sx={{
                                                        color: darkMode ? '#CBD5E1' : '#475569',
                                                        fontSize: '0.82rem',
                                                        mb: 1,
                                                    }}
                                                >
                                                    {cls.subject} • A/L {cls.al_year}
                                                </Typography>

                                                <Box display="flex" alignItems="center" gap={0.75}>
                                                    <PersonIcon
                                                        sx={{
                                                            fontSize: 15,
                                                            color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                                        }}
                                                    />
                                                    <Typography
                                                        variant="caption"
                                                        sx={{
                                                            color: darkMode ? '#94A3B8' : '#64748B',
                                                            fontWeight: 500,
                                                        }}
                                                    >
                                                        {cls.teacher_name || 'No teacher assigned'}
                                                    </Typography>
                                                </Box>

                                                {isEnrolled && (
                                                    <Chip
                                                        label="Already Enrolled"
                                                        size="small"
                                                        sx={{
                                                            mt: 1.25,
                                                            fontWeight: 600,
                                                            fontSize: '0.7rem',
                                                            backgroundColor: darkMode
                                                                ? 'rgba(245, 158, 11, 0.18)'
                                                                : '#FEF3C7',
                                                            color: darkMode ? '#FCD34D' : '#B45309',
                                                        }}
                                                    />
                                                )}
                                            </CardContent>
                                        </Card>
                                    </Grid>
                                );
                            })}
                        </Grid>
                    )}
                </Box>

                {/* Summary */}
                {selectedClasses.length > 0 && (
                    <Box
                        sx={{
                            mt: 2.5,
                            p: 2,
                            borderRadius: '12px',
                            backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(79, 70, 229, 0.14))' : 'var(--org-primary-soft, #EEF2FF)',
                            border: `1px solid ${darkMode ? 'var(--org-primary-border, rgba(129, 140, 248, 0.3))' : 'var(--org-primary-border, #C7D2FE)'}`,
                        }}
                    >
                        <Typography
                            variant="subtitle2"
                            sx={{ mb: 0.25, fontWeight: 700, color: darkMode ? 'var(--org-primary-border, #C7D2FE)' : 'var(--org-primary-dark, #3730A3)' }}
                        >
                            Enrollment Summary
                        </Typography>
                        <Typography variant="body2" sx={{ color: darkMode ? '#E2E8F0' : '#334155' }}>
                            {bulkMode
                                ? `Ready to enroll ${selectedStudents.length} student${selectedStudents.length === 1 ? '' : 's'} into ${selectedClasses.length} class${selectedClasses.length === 1 ? '' : 'es'}.`
                                : `Ready to enroll ${studentName || studentId} into ${selectedClasses.length} class${selectedClasses.length === 1 ? '' : 'es'}.`}
                        </Typography>
                    </Box>
                )}
            </DialogContent>

            <DialogActions
                sx={{
                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                    borderTop: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                    px: 3,
                    py: 2,
                    gap: 1,
                }}
            >
                <Button
                    onClick={handleClose}
                    disabled={submitting}
                    sx={{
                        color: darkMode ? '#94A3B8' : '#475569',
                        textTransform: 'none',
                        fontWeight: 600,
                        '&:hover': {
                            backgroundColor: darkMode ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.04)',
                        },
                    }}
                >
                    Cancel
                </Button>
                <Button
                    variant="contained"
                    onClick={bulkMode ? handleBulkEnrollment : handleSingleEnrollment}
                    disabled={!canSubmit}
                    startIcon={submitting ? <CircularProgress size={18} color="inherit" /> : <AddIcon />}
                    sx={{
                        background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                        color: '#FFFFFF',
                        px: 3,
                        py: 1,
                        borderRadius: '10px',
                        fontWeight: 700,
                        textTransform: 'none',
                        boxShadow: '0 6px 16px var(--org-primary-border, rgba(79, 70, 229, 0.3))',
                        '&:hover': {
                            background: 'linear-gradient(135deg, var(--org-primary-dark, #4338CA) 0%, var(--org-primary, #4F46E5) 100%)',
                        },
                        '&.Mui-disabled': {
                            background: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0',
                            color: darkMode ? '#64748B' : '#94A3B8',
                            boxShadow: 'none',
                        },
                    }}
                >
                    {submitting ? 'Enrolling...' : 'Enroll'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default MultipleClassEnrollment;
