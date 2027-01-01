import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
    Box, 
    Grid, 
    Paper, 
    Typography, 
    useTheme, 
    FormControl, 
    InputLabel, 
    Select, 
    MenuItem, 
    Button, 
    Table, 
    TableBody, 
    TableCell, 
    TableRow, 
    IconButton, 
    Tooltip, 
    Alert, 
    Snackbar,
    Card,
    CardContent,
    Avatar,
    Chip,
    Fade,
    Zoom,
    Container,
    Divider,
    LinearProgress,
    Stack
} from '@mui/material';
import {
    PeopleAlt as PeopleIcon,
    School as SchoolIcon,
    Payment as PaymentIcon,
    Assessment as AssessmentIcon,
    Person as PersonIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    TrendingUp as TrendingUpIcon,
    Insights as InsightsIcon,
    Timeline as TimelineIcon,
    Speed as SpeedIcon,
    AdminPanelSettings as AdminIcon,
    SpaceDashboard as DashboardHeaderIcon,
    Refresh as RefreshIcon,
} from '@mui/icons-material';
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip as RechartsTooltip,
    ResponsiveContainer,
} from 'recharts';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import useRealtimeSync from '../../hooks/useRealtimeSync';
import { useLanguage } from '../../context/LanguageContext';

const ModernStatCard = ({ title, value, icon: Icon, color, gradient, delay = 0 }) => {
    const { darkMode } = useThemeContext();

    return (
        <Zoom in timeout={600 + delay}>
            <Card
                sx={{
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
                        {/* Icon Section */}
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
                                    fontWeight: '500',
                                    fontSize: { xs: '0.7rem', sm: '0.75rem' }
                                }}
                            />
                        </Box>

                        {/* Value Section */}
                        <Box>
                            <Typography
                                variant="h4"
                                sx={{
                                    fontWeight: '700',
                                    color: darkMode ? '#f1f5f9' : '#1e293b',
                                    mb: 0.5,
                                    letterSpacing: '-0.02em',
                                    fontSize: { xs: '1.5rem', sm: '2rem', md: '2.125rem' }
                                }}
                            >
                                {value}
                            </Typography>
                            <Typography
                                variant="body2"
                                sx={{
                                    color: darkMode ? '#94a3b8' : '#64748b',
                                    fontWeight: '500',
                                    fontSize: { xs: '0.8rem', sm: '0.875rem' }
                                }}
                            >
                                {title}
                            </Typography>
                        </Box>

                        {/* Progress Bar */}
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
                                }
                            }}
                        />
                    </Stack>
                </CardContent>
            </Card>
        </Zoom>
    );
};

const ModernRevenueChart = ({ data, summary, onRefresh, loading }) => {
    const { darkMode } = useThemeContext();

    const getMetricLabel = () => {
        return 'Institute Revenue';
    };

    const getMetricFormatter = (value) => {
        return `LKR ${Number(value || 0).toLocaleString()}`;
    };

    return (
        <Fade in timeout={1000}>
            <Card
                sx={{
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
                    height: '100%',
                    minHeight: '400px',
                    transition: 'all 0.3s ease',
                    position: 'relative',
                    overflow: 'hidden',
                }}
            >
                <CardContent sx={{ p: 3, height: '100%', display: 'flex', flexDirection: 'column' }}>
                    {/* Header Section */}
                    <Box sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        mb: 3,
                        flexWrap: 'wrap',
                        gap: 2
                    }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                            <Avatar
                                sx={{
                                    width: 40,
                                    height: 40,
                                    background: 'linear-gradient(135deg, #667eea 0%, #9f7aea 100%)',
                                    boxShadow: '0 4px 12px rgba(79, 70, 229, 0.2)',
                                }}
                            >
                                <TimelineIcon sx={{ fontSize: 20, color: '#fff' }} />
                            </Avatar>
                            <Box>
                                <Typography
                                    variant="h6"
                                    sx={{
                                        fontWeight: '600',
                                        color: darkMode ? '#f1f5f9' : '#1e293b',
                                        mb: 0.5
                                    }}
                                >
                                    Institute Revenue Overview (Teachers&apos; Share)
                                </Typography>
                                <Typography
                                    variant="body2"
                                    sx={{
                                        color: darkMode ? '#94a3b8' : '#64748b',
                                    }}
                                >
                                    Institute Share Total: {getMetricFormatter(summary?.totalRevenue)} • This Month: {getMetricFormatter(summary?.currentMonthRevenue)} • Gross Student Fees: {getMetricFormatter(summary?.grossStudentFees)} ({summary?.transactionCount || 0} {summary?.transactionCount === 1 ? 'payment' : 'payments'})
                                </Typography>
                            </Box>
                        </Box>
                        
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Chip
                                label="Live Data"
                                size="small"
                                sx={{
                                    backgroundColor: darkMode ? '#10b981' : '#059669',
                                    color: '#fff',
                                    fontWeight: '500',
                                    fontSize: '0.75rem'
                                }}
                            />
                            {onRefresh && (
                                <Tooltip title="Refresh live revenue">
                                    <IconButton
                                        size="small"
                                        onClick={onRefresh}
                                        disabled={loading}
                                        sx={{
                                            color: darkMode ? '#94a3b8' : '#64748b',
                                            border: `1px solid ${darkMode ? 'rgba(71, 85, 105, 0.4)' : 'rgba(203, 213, 225, 0.8)'}`,
                                        }}
                                    >
                                        <RefreshIcon fontSize="small" />
                                    </IconButton>
                                </Tooltip>
                            )}
                        </Box>
                    </Box>

                    {/* Chart Container */}
                    <Box sx={{
                        flex: 1,
                        width: '100%',
                        height: '100%',
                        minHeight: '300px',
                        position: 'relative',
                        background: darkMode 
                            ? 'rgba(15, 23, 42, 0.3)'
                            : 'rgba(248, 250, 252, 0.5)',
                        borderRadius: '12px',
                        p: 2
                    }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart
                                data={data}
                                margin={{
                                    top: 20,
                                    right: 30,
                                    left: 0,
                                    bottom: 20,
                                }}
                            >
                                <defs>
                                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.05} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid
                                    strokeDasharray="3 3"
                                    stroke={darkMode ? 'rgba(71, 85, 105, 0.3)' : 'rgba(226, 232, 240, 0.6)'}
                                />
                                <XAxis
                                    dataKey="month"
                                    stroke={darkMode ? '#94a3b8' : '#64748b'}
                                    tick={{ fontSize: 12, fontWeight: '500' }}
                                    tickMargin={15}
                                />
                                <YAxis
                                    tickFormatter={getMetricFormatter}
                                    stroke={darkMode ? '#94a3b8' : '#64748b'}
                                    tick={{ fontSize: 12, fontWeight: '500' }}
                                    tickMargin={15}
                                    width={100}
                                />
                                <RechartsTooltip
                                    formatter={(value, _name, props) => {
                                        const payload = props?.payload || {};
                                        const parts = [];
                                        if (payload.ownerShare > 0) {
                                            parts.push(`Owner 100%: ${getMetricFormatter(payload.ownerShare)}`);
                                        }
                                        if (payload.percentageShare > 0) {
                                            parts.push(`% Share: ${getMetricFormatter(payload.percentageShare)}`);
                                        }
                                        if (payload.rentalShare > 0) {
                                            parts.push(`Rental: ${getMetricFormatter(payload.rentalShare)}`);
                                        }
                                        if (payload.grossStudentFees > 0) {
                                            parts.push(`Gross Fees: ${getMetricFormatter(payload.grossStudentFees)}`);
                                        }
                                        const detailStr = parts.length > 0 ? ` (${parts.join(' | ')})` : '';
                                        return [`${getMetricFormatter(value)}${detailStr}`, 'Institute Share'];
                                    }}
                                    contentStyle={{
                                        backgroundColor: darkMode ? 'rgba(30, 41, 59, 0.95)' : 'rgba(255, 255, 255, 0.95)',
                                        border: `1px solid ${darkMode ? 'rgba(71, 85, 105, 0.3)' : 'rgba(226, 232, 240, 0.8)'}`,
                                        borderRadius: '8px',
                                        color: darkMode ? '#f1f5f9' : '#1e293b',
                                        backdropFilter: 'blur(10px)',
                                        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
                                        fontWeight: '500'
                                    }}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="revenue"
                                    stroke="#4F46E5"
                                    strokeWidth={2}
                                    dot={{ r: 4, fill: '#4F46E5', strokeWidth: 2, stroke: '#ffffff' }}
                                    activeDot={{ r: 6, fill: '#4F46E5' }}
                                    fillOpacity={1}
                                    fill="url(#colorRevenue)"
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </Box>
                </CardContent>
            </Card>
        </Fade>
    );
};

const SuperAdminDashboard = () => {
    const theme = useTheme();
    const navigate = useNavigate();
    const { darkMode } = useThemeContext();
    const { t } = useLanguage();
    const [totalStudents, setTotalStudents] = useState('0');
    const [totalTeachers, setTotalTeachers] = useState('0');
    const [totalSubAdmins, setTotalSubAdmins] = useState('0');
    const [totalTeachersAdmins, setTotalTeachersAdmins] = useState('0');
    const [monthlyRevenueData, setMonthlyRevenueData] = useState([]);
    const [revenueSummary, setRevenueSummary] = useState({
        totalRevenue: 0,
        currentMonthRevenue: 0,
        transactionCount: 0,
    });
    const [revenueLoading, setRevenueLoading] = useState(false);

    const fetchMonthlyRevenue = useCallback(async () => {
        const token = localStorage.getItem('token');
        if (!token) return;
        try {
            setRevenueLoading(true);
            const response = await fetch('http://localhost:5000/api/stats/revenue/monthly?months=6', {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            if (!response.ok) {
                throw new Error('Failed to fetch monthly revenue');
            }
            const data = await response.json();
            setMonthlyRevenueData(Array.isArray(data.monthly) ? data.monthly : []);
            if (data.summary) {
                setRevenueSummary(data.summary);
            }
        } catch (error) {
            console.error('Error fetching live monthly revenue:', error);
            setMonthlyRevenueData([]);
        } finally {
            setRevenueLoading(false);
        }
    }, []);

    const fetchAllCounts = useCallback(async () => {
        const token = localStorage.getItem('token');
        if (!token) return;
        const headers = {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
        };

        const fetchCount = async (url, setter, fallback = '0') => {
            try {
                const response = await fetch(url, { headers });
                if (!response.ok) throw new Error('Failed to fetch count');
                const data = await response.json();
                setter(Number(data.total || 0).toLocaleString());
            } catch (error) {
                console.error(`Error fetching ${url}:`, error);
                setter(fallback);
            }
        };

        await Promise.all([
            fetchCount('http://localhost:5000/api/stats/students/total', setTotalStudents, 'Error'),
            fetchCount('http://localhost:5000/api/stats/teachers/total', setTotalTeachers, 'Error'),
            fetchCount('http://localhost:5000/api/stats/sub-admins/total', setTotalSubAdmins, '0'),
            fetchCount('http://localhost:5000/api/stats/teachers-admins/total', setTotalTeachersAdmins, '0'),
        ]);
    }, []);

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token) {
            navigate('/login');
            return;
        }

        fetchMonthlyRevenue();
        fetchAllCounts();
    }, [navigate, fetchMonthlyRevenue, fetchAllCounts]);

    useRealtimeSync(
        ['students', 'teachers', 'sub_admins', 'teacher_admins', 'users', 'payments', 'finance', 'free_cards', 'classes', 'stats'],
        () => {
            fetchAllCounts();
            fetchMonthlyRevenue();
        }
    );

    return (
        <Container maxWidth={false} disableGutters sx={{ px: { xs: 2, md: 3 }, pb: 3 }}>
            {/* Header - Same style as Sub Admin Management */}
            <Fade in timeout={400}>
                <Box sx={{ 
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
                }}>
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
                            <DashboardHeaderIcon sx={{ color: 'var(--org-primary-text, #FFFFFF)', fontSize: { xs: 24, sm: 28 } }} />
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
                                {t('dashboard.title')}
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
                </Box>
            </Fade>

            {/* Stats Cards */}
            <Grid container spacing={{ xs: 1.5, sm: 2, md: 3 }} sx={{ mb: { xs: 3, md: 4 } }}>
                <Grid item xs={12} sm={6} lg={3}>
                    <ModernStatCard
                        title={t('dashboard.totalStudents')}
                        value={totalStudents}
                        icon={PeopleIcon}
                        color="#4F46E5"
                        gradient="linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)"
                        delay={0}
                    />
                </Grid>
                <Grid item xs={12} sm={6} lg={3}>
                    <ModernStatCard
                        title={t('dashboard.totalTeachers')}
                        value={totalTeachers}
                        icon={SchoolIcon}
                        color="#0D9488"
                        gradient="linear-gradient(135deg, #0D9488 0%, #14B8A6 100%)"
                        delay={100}
                    />
                </Grid>
                <Grid item xs={12} sm={6} lg={3}>
                    <ModernStatCard
                        title={t('dashboard.totalSubAdmins')}
                        value={totalSubAdmins}
                        icon={AdminIcon}
                        color="#a18cd1"
                        gradient="linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)"
                        delay={200}
                    />
                </Grid>
                <Grid item xs={12} sm={6} lg={3}>
                    <ModernStatCard
                        title={t('dashboard.totalTeacherAdmins')}
                        value={totalTeachersAdmins}
                        icon={AdminIcon}
                        color="#66a6ff"
                        gradient="linear-gradient(135deg, #89f7fe 0%, #66a6ff 100%)"
                        delay={300}
                    />
                </Grid>
            </Grid>

            {/* Revenue Chart */}
            <Box sx={{ 
                height: { xs: '250px', sm: '350px', md: 'calc(100vh - 400px)' }, 
                minHeight: { xs: '250px', sm: '350px', md: '500px' },
                mb: { xs: 2, md: 0 }
            }}>
                <ModernRevenueChart
                    data={monthlyRevenueData}
                    summary={revenueSummary}
                    onRefresh={fetchMonthlyRevenue}
                    loading={revenueLoading}
                />
            </Box>
        </Container>
    );
};

export default SuperAdminDashboard; 