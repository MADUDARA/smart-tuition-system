import React, { useState, useEffect } from 'react';
import {
    Box,
    Paper,
    Typography,
    Card,
    CardContent,
    Chip,
    Button,
    TextField,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Grid,
    IconButton,
    Pagination,
    CircularProgress,
    Alert,
    Fade,
    useTheme,
} from '@mui/material';
import {
    Assessment as AssessmentIcon,
    Refresh as RefreshIcon,
    FilterList as FilterIcon,
    Clear as ClearIcon,
    Schedule as ScheduleIcon,
    CheckCircle as CheckCircleIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';

const Activities = () => {
    const { darkMode } = useThemeContext();
    const theme = useTheme();
    const [activities, setActivities] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [filters, setFilters] = useState({
        userRole: '',
        actionType: '',
        entityType: '',
        dateRange: '7'
    });

    console.log('SubAdmin Activities component loaded'); // Debug log

    const fetchActivities = async (pageNum = 1, filterParams = filters) => {
        try {
            setLoading(true);
            const token = localStorage.getItem('token');
            const queryParams = new URLSearchParams({
                page: pageNum,
                limit: 20,
                ...filterParams
            });

            const response = await fetch(`http://localhost:5000/api/sub-admin/activities?${queryParams}`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (!response.ok) {
                throw new Error('Failed to fetch activities');
            }

            const data = await response.json();
            setActivities(data.activities);
            setTotalPages(data.totalPages);
            setPage(pageNum);
        } catch (error) {
            console.error('Error fetching activities:', error);
            setError('Failed to load activities');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchActivities();
    }, []);

    const handleFilterChange = (field, value) => {
        const newFilters = { ...filters, [field]: value };
        setFilters(newFilters);
        fetchActivities(1, newFilters);
    };

    const clearFilters = () => {
        const clearedFilters = {
            userRole: '',
            actionType: '',
            entityType: '',
            dateRange: '7'
        };
        setFilters(clearedFilters);
        fetchActivities(1, clearedFilters);
    };

    const handlePageChange = (event, value) => {
        fetchActivities(value);
    };

    const getActivityColor = (type) => {
        switch (type) {
            case 'registration':
                return '#2196f3';
            case 'class':
                return '#4caf50';
            case 'approval':
                return '#ff9800';
            case 'delete':
                return '#f44336';
            case 'rejection':
                return '#9c27b0';
            case 'login':
                return '#607d8b';
            default:
                return '#2196f3';
        }
    };

    const formatTimestamp = (timestamp) => {
        return new Date(timestamp).toLocaleString();
    };

    const ActivityCard = ({ activity, index }) => (
        <Fade in={true} timeout={300 + index * 100}>
            <Card
                sx={{
                    mb: 2,
                    background: darkMode 
                        ? 'rgba(30, 41, 59, 0.6)'
                        : 'rgba(255, 255, 255, 0.8)',
                    backdropFilter: 'blur(8px)',
                    border: darkMode 
                        ? '1px solid rgba(71, 85, 105, 0.2)'
                        : '1px solid rgba(226, 232, 240, 0.6)',
                    borderRadius: '12px',
                    transition: 'all 0.2s ease',
                    '&:hover': {
                        transform: 'translateX(4px)',
                        borderColor: darkMode ? '#475569' : '#cbd5e1',
                        boxShadow: darkMode 
                            ? '0 4px 12px rgba(0, 0, 0, 0.1)'
                            : '0 4px 12px rgba(0, 0, 0, 0.08)',
                    },
                }}
            >
                <CardContent sx={{ p: 2.5 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <Box sx={{ flex: 1 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                <CheckCircleIcon sx={{ fontSize: 16, color: '#059669' }} />
                                <Chip 
                                    label={activity.type || 'general'} 
                                    size="small" 
                                    sx={{ 
                                        backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(25, 118, 210, 0.2))' : 'var(--org-primary-soft, rgba(25, 118, 210, 0.1))',
                                        color: 'var(--org-primary, #1976D2)',
                                        fontSize: '0.7rem',
                                        height: '20px',
                                        fontWeight: '500'
                                    }} 
                                />
                            </Box>
                            <Typography
                                variant="subtitle1"
                                sx={{
                                    color: darkMode ? '#f1f5f9' : '#1e293b',
                                    fontWeight: 600,
                                    mb: 0.5,
                                }}
                            >
                                {activity.title}
                            </Typography>
                            <Typography
                                variant="body2"
                                sx={{
                                    color: darkMode ? '#94a3b8' : '#64748b',
                                    mb: 1,
                                }}
                            >
                                {activity.description}
                            </Typography>
                            <Typography
                                variant="caption"
                                sx={{
                                    color: darkMode ? '#94a3b8' : '#64748b',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 0.5,
                                    fontSize: '0.75rem'
                                }}
                            >
                                <ScheduleIcon sx={{ fontSize: 12 }} />
                                {formatTimestamp(activity.timestamp)} • {activity.user_name} ({activity.user_role})
                            </Typography>
                        </Box>
                    </Box>
                </CardContent>
            </Card>
        </Fade>
    );

    if (loading && activities.length === 0) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <CircularProgress />
            </Box>
        );
    }

    return (
        <Box sx={{ p: { xs: 2, md: 3 } }}>
            {/* Test Message */}
            <Typography variant="h4" sx={{ color: 'red', mb: 2 }}>
                SubAdmin Activities Page - Component is Loading!
            </Typography>
            
            {/* Header */}
            <Fade in={true} timeout={500}>
                <Paper
                    elevation={3}
                    sx={{
                        p: { xs: 2, sm: 3 },
                        background: darkMode 
                            ? 'linear-gradient(135deg, #1a1a1a 0%, #242424 100%)'
                            : 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
                        border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                        borderRadius: '20px',
                        mb: 3,
                    }}
                >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box
                                sx={{
                                    backgroundColor: '#1976d215',
                                    borderRadius: '12px',
                                    p: 1,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                <AssessmentIcon sx={{ fontSize: 24, color: 'var(--org-primary, #1976D2)' }} />
                            </Box>
                            <Typography
                                variant="h4"
                                sx={{
                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                    fontWeight: 700,
                                }}
                            >
                                All Activities
                            </Typography>
                        </Box>
                        <IconButton
                            onClick={() => fetchActivities(page)}
                            disabled={loading}
                            sx={{
                                backgroundColor: '#1976d210',
                                color: 'var(--org-primary, #1976D2)',
                                '&:hover': {
                                    backgroundColor: '#1976d220',
                                },
                            }}
                        >
                            <RefreshIcon />
                        </IconButton>
                    </Box>
                </Paper>
            </Fade>

            {/* Filters */}
            <Fade in={true} timeout={600}>
                <Paper
                    elevation={2}
                    sx={{
                        p: 3,
                        background: darkMode ? '#1a1a1a' : '#ffffff',
                        border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                        borderRadius: '16px',
                        mb: 3,
                    }}
                >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                        <FilterIcon sx={{ color: 'var(--org-primary, #1976D2)' }} />
                        <Typography variant="h6" sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                            Filters
                        </Typography>
                    </Box>
                    
                    <Grid container spacing={2}>
                        <Grid item xs={12} sm={6} md={3}>
                            <FormControl fullWidth size="small">
                                <InputLabel>User Role</InputLabel>
                                <Select
                                    value={filters.userRole}
                                    onChange={(e) => handleFilterChange('userRole', e.target.value)}
                                    label="User Role"
                                >
                                    <MenuItem value="">All Roles</MenuItem>
                                    <MenuItem value="subAdmin">Sub Admin</MenuItem>
                                    <MenuItem value="teachersAdmin">Teacher Admin</MenuItem>
                                    <MenuItem value="teacher">Teacher</MenuItem>
                                    <MenuItem value="student">Student</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>
                        <Grid item xs={12} sm={6} md={3}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Action Type</InputLabel>
                                <Select
                                    value={filters.actionType}
                                    onChange={(e) => handleFilterChange('actionType', e.target.value)}
                                    label="Action Type"
                                >
                                    <MenuItem value="">All Actions</MenuItem>
                                    <MenuItem value="create">Create</MenuItem>
                                    <MenuItem value="update">Update</MenuItem>
                                    <MenuItem value="delete">Delete</MenuItem>
                                    <MenuItem value="login">Login</MenuItem>
                                    <MenuItem value="logout">Logout</MenuItem>
                                    <MenuItem value="approve">Approve</MenuItem>
                                    <MenuItem value="reject">Reject</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>
                        <Grid item xs={12} sm={6} md={3}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Entity Type</InputLabel>
                                <Select
                                    value={filters.entityType}
                                    onChange={(e) => handleFilterChange('entityType', e.target.value)}
                                    label="Entity Type"
                                >
                                    <MenuItem value="">All Entities</MenuItem>
                                    <MenuItem value="user">User</MenuItem>
                                    <MenuItem value="class">Class</MenuItem>
                                    <MenuItem value="student">Student</MenuItem>
                                    <MenuItem value="teacher">Teacher</MenuItem>
                                    <MenuItem value="material">Material</MenuItem>
                                    <MenuItem value="attendance">Attendance</MenuItem>
                                    <MenuItem value="payment">Payment</MenuItem>
                                    <MenuItem value="question_paper">Question Paper</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>
                        <Grid item xs={12} sm={6} md={3}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Date Range</InputLabel>
                                <Select
                                    value={filters.dateRange}
                                    onChange={(e) => handleFilterChange('dateRange', e.target.value)}
                                    label="Date Range"
                                >
                                    <MenuItem value="1">Last 24 hours</MenuItem>
                                    <MenuItem value="7">Last 7 days</MenuItem>
                                    <MenuItem value="30">Last 30 days</MenuItem>
                                    <MenuItem value="90">Last 90 days</MenuItem>
                                    <MenuItem value="all">All time</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>
                    </Grid>
                    
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
                        <Button
                            variant="outlined"
                            startIcon={<ClearIcon />}
                            onClick={clearFilters}
                            sx={{ borderRadius: '8px' }}
                        >
                            Clear Filters
                        </Button>
                    </Box>
                </Paper>
            </Fade>

            {/* Error Alert */}
            {error && (
                <Alert severity="error" sx={{ mb: 3 }}>
                    {error}
                </Alert>
            )}

            {/* Activities List */}
            <Fade in={true} timeout={700}>
                <Box>
                    {activities.length === 0 ? (
                        <Paper
                            elevation={2}
                            sx={{
                                p: 6,
                                textAlign: 'center',
                                background: darkMode ? '#1a1a1a' : '#ffffff',
                                border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                                borderRadius: '16px',
                            }}
                        >
                            <AssessmentIcon 
                                sx={{ 
                                    fontSize: 64, 
                                    color: darkMode ? '#555' : '#ddd',
                                    mb: 2 
                                }} 
                            />
                            <Typography
                                variant="h6"
                                sx={{
                                    color: darkMode ? '#b0b0b0' : '#546e7a',
                                    mb: 1,
                                }}
                            >
                                No activities found
                            </Typography>
                            <Typography
                                variant="body2"
                                sx={{
                                    color: darkMode ? '#777' : '#999',
                                }}
                            >
                                Try adjusting your filters or check back later
                            </Typography>
                        </Paper>
                    ) : (
                        <>
                            {activities.map((activity, index) => (
                                <ActivityCard key={activity.id} activity={activity} index={index} />
                            ))}
                            
                            {/* Pagination */}
                            {totalPages > 1 && (
                                <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
                                    <Pagination
                                        count={totalPages}
                                        page={page}
                                        onChange={handlePageChange}
                                        color="primary"
                                        size="large"
                                        sx={{
                                            '& .MuiPaginationItem-root': {
                                                color: darkMode ? '#ffffff' : '#2c3e50',
                                            },
                                        }}
                                    />
                                </Box>
                            )}
                        </>
                    )}
                </Box>
            </Fade>
        </Box>
    );
};

export default Activities; 