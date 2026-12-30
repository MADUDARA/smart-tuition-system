import React, { useState, useEffect } from 'react';
import {
    Box,
    Grid,
    Typography,
    Card,
    CardContent,
    IconButton,
    useTheme,
    CircularProgress,
    Alert,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    Chip,
    Avatar,
    Fade,
} from '@mui/material';
import {
    Grade as GradeIcon,
    Schedule as ScheduleIcon,
    Refresh as RefreshIcon,
    EmojiEvents as TrophyIcon,
    TrendingUp as TrendingUpIcon,
    School as SchoolIcon,
    Group as GroupIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import PortalPageHeader, { PortalStatCard, getUnifiedCardSx } from '../../components/PortalPageHeader';
import useRealtimeSync from '../../hooks/useRealtimeSync';

const Dashboard = () => {
    const { darkMode } = useThemeContext();
    const theme = useTheme();
    const [studentData, setStudentData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [stats, setStats] = useState({
        enrolledClasses: 0,
        averageGrade: 0,
        attendanceRate: 0,
        attendancePresent: 0,
        attendanceTotal: 0,
        attendanceScopeLabel: 'This month',
    });
    const [mcqData, setMcqData] = useState({
        studentResults: [],
        topPerformers: [],
        highestScore: 0,
        totalQuizzes: 0,
        averageScore: 0,
    });
    const [mcqLoading, setMcqLoading] = useState(true);

    const fetchStudentData = async ({ silent = false } = {}) => {
        try {
            if (!silent) setLoading(true);
            setError(null);
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const user = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}');
            
            if (!token || !user.id) {
                throw new Error('Authentication required');
            }

            const headers = { Authorization: `Bearer ${token}` };

            // Fetch real profile, classes, attendance, and MCQ results in parallel
            const [profileRes, classesRes, attendanceRes, mcqSummary] = await Promise.all([
                fetch(`http://localhost:5000/api/students/profile/${user.id}`, { headers }),
                fetch(`http://localhost:5000/api/students/${user.id}/classes`, { headers }).catch(() => null),
                fetch(`http://localhost:5000/api/students/${user.id}/attendance`, { headers }).catch(() => null),
                fetchMCQData(),
            ]);

            if (!profileRes.ok) {
                throw new Error('Failed to fetch student data');
            }

            const data = await profileRes.json();
            setStudentData(data);

            const classesArr = classesRes && classesRes.ok ? await classesRes.json().catch(() => []) : [];
            const attendanceArr = attendanceRes && attendanceRes.ok ? await attendanceRes.json().catch(() => []) : [];
            const safeAttendance = Array.isArray(attendanceArr) ? attendanceArr : [];

            const now = new Date();
            const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
            const monthAttendance = safeAttendance.filter((rec) =>
                String(rec.attendance_date || '').startsWith(currentMonthPrefix)
            );
            const scopedAttendance = monthAttendance.length > 0 ? monthAttendance : safeAttendance;
            const attendedCount = scopedAttendance.filter((rec) => {
                const st = String(rec.status || '').toLowerCase();
                return st === 'present' || st === 'late';
            }).length;
            const totalAttendance = scopedAttendance.length;
            const attendanceRate = totalAttendance > 0 ? Math.round((attendedCount / totalAttendance) * 100) : 0;

            setStats({
                enrolledClasses: Array.isArray(classesArr) ? classesArr.length : 0,
                averageGrade: mcqSummary?.averageScore || 0,
                attendanceRate,
                attendancePresent: attendedCount,
                attendanceTotal: totalAttendance,
                attendanceScopeLabel:
                    totalAttendance === 0
                        ? 'No attendance recorded yet'
                        : monthAttendance.length > 0
                            ? `${attendedCount} of ${totalAttendance} sessions this month`
                            : `${attendedCount} of ${totalAttendance} sessions overall`,
            });

        } catch (error) {
            console.error('Error fetching student data:', error);
            setError(error.message);
        } finally {
            setLoading(false);
        }
    };

    const fetchMCQData = async () => {
        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            
            if (!token) {
                console.log('No authentication token found');
                setMcqData({
                    studentResults: [],
                    topPerformers: [],
                    highestScore: 0,
                    totalQuizzes: 0,
                    averageScore: 0,
                });
                return;
            }

            // Fetch real MCQ test results
            const response = await fetch('http://localhost:5000/api/question-papers/student/results', {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: Failed to fetch MCQ results`);
            }

            const results = await response.json();
            console.log('MCQ Results received:', results);

            // Ensure results is an array
            const resultsArray = Array.isArray(results) ? results : [];

            // Transform the data for display with new point-based ranking
            const studentResults = resultsArray.map(result => ({
                id: result.id || Math.random(),
                material_title: String(result.paper?.title || result.title || 'Unknown Quiz'),
                class_name: String(result.paper?.subject || result.subject || 'Unknown Subject'),
                score: Number(result.overall_score || 0),
                points_score: Number(result.points_score || 0),
                total_points: Number(result.total_points || 0),
                earned_points: Number(result.earned_points || 0),
                correct_answers: Number(result.correct_answers || 0),
                wrong_answers: Number((result.total_questions || 0) - (result.correct_answers || 0)),
                total_questions: Number(result.total_questions || 0),
                time_taken: Number(result.time_taken || 0),
                submitted_at: result.created_at || result.submitted_at,
                student_rank: Number(result.rank || result.student_rank || 1),
                total_students: Number(result.total_students || 1)
            }));

            // Calculate stats safely
            const highestScore = studentResults.length > 0 ? Math.max(...studentResults.map(result => result.score)) : 0;
            const totalQuizzes = studentResults.length;
            const averageScore = totalQuizzes > 0 ? Math.round(studentResults.reduce((sum, result) => sum + result.score, 0) / totalQuizzes) : 0;

            const summary = {
                studentResults,
                topPerformers: [],
                highestScore,
                totalQuizzes,
                averageScore,
            };
            setMcqData(summary);
            return summary;

        } catch (error) {
            console.error('Error fetching MCQ data:', error);
            const emptySummary = {
                studentResults: [],
                topPerformers: [],
                highestScore: 0,
                totalQuizzes: 0,
                averageScore: 0,
            };
            setMcqData(emptySummary);
            return emptySummary;
        } finally {
            setMcqLoading(false);
        }
    };

    useEffect(() => {
        fetchStudentData();
    }, []);

    useRealtimeSync(
        ['students', 'enrollments', 'classes', 'attendance', 'results', 'payments', 'free_cards', 'student_access', 'materials'],
        () => fetchStudentData({ silent: true })
    );

    const StatCard = ({ title, value, icon, color, subtitle }) => (
        <Card
            sx={{
                height: '100%',
                backgroundColor: darkMode ? '#1E293B' : '#ffffff', borderRadius: '16px', border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                transition: 'all 0.3s ease',
                '&:hover': {
                    transform: 'translateY(-5px)',
                    boxShadow: theme.shadows[4],
                },
            }}
        >
            <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box>
                        <Typography
                            variant="h6"
                            sx={{
                                color: darkMode ? '#ffffff' : '#2c3e50',
                                mb: 1,
                            }}
                        >
                            {title}
                        </Typography>
                        <Typography
                            variant="h4"
                            sx={{
                                color: color,
                                fontWeight: 'bold',
                            }}
                        >
                            {value}
                        </Typography>
                        {subtitle && (
                            <Typography
                                variant="body2"
                                sx={{
                                    color: darkMode ? '#b0b0b0' : '#546e7a',
                                    mt: 1,
                                }}
                            >
                                {subtitle}
                            </Typography>
                        )}
                    </Box>
                    <IconButton
                        sx={{
                            backgroundColor: `${color}15`,
                            color: color,
                            '&:hover': {
                                backgroundColor: `${color}25`,
                            },
                        }}
                    >
                        {icon}
                    </IconButton>
                </Box>
            </CardContent>
        </Card>
    );



    const cardSx = getUnifiedCardSx(darkMode);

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
            <PortalPageHeader
                icon={SchoolIcon}
                title="Student Dashboard"
                badge="Student"
                subtitle="Your academic progress, attendance, and MCQ performance"
                onRefresh={fetchStudentData}
                refreshTooltip="Refresh dashboard"
            />

            {/* Stats Cards — Unified ModernStatCard Design */}
            <Grid container spacing={{ xs: 2, md: 3 }} sx={{ mb: 3 }}>
                <Grid item xs={12} sm={6} lg={3}>
                    <PortalStatCard
                        title="Average Grade"
                        value={mcqData.totalQuizzes > 0 ? `${stats.averageGrade}%` : '0%'}
                        icon={GradeIcon}
                        color="#D97706"
                        gradient="linear-gradient(135deg, #D97706 0%, #F59E0B 100%)"
                        subtitle={
                            mcqData.totalQuizzes > 0
                                ? `Across ${mcqData.totalQuizzes} MCQ ${mcqData.totalQuizzes === 1 ? 'test' : 'tests'}`
                                : 'No MCQ tests taken yet'
                        }
                        progress={Number(stats.averageGrade) || 0}
                        delay={0}
                    />
                </Grid>
                <Grid item xs={12} sm={6} lg={3}>
                    <PortalStatCard
                        title="Attendance"
                        value={`${stats.attendanceRate}%`}
                        icon={ScheduleIcon}
                        color="#7C3AED"
                        gradient="linear-gradient(135deg, #7C3AED 0%, #A78BFA 100%)"
                        subtitle={stats.attendanceScopeLabel}
                        progress={Number(stats.attendanceRate) || 0}
                        delay={80}
                    />
                </Grid>
                <Grid item xs={12} sm={6} lg={3}>
                    <PortalStatCard
                        title="Completed Quizzes"
                        value={mcqData.totalQuizzes}
                        icon={TrendingUpIcon}
                        color="#0284C7"
                        gradient="linear-gradient(135deg, #0284C7 0%, #38BDF8 100%)"
                        subtitle={
                            mcqData.studentResults.length > 0
                                ? `Best Rank #${Math.min(...mcqData.studentResults.map((r) => r.student_rank || 1))}`
                                : 'MCQ speed tests & quizzes'
                        }
                        delay={160}
                    />
                </Grid>
                <Grid item xs={12} sm={6} lg={3}>
                    <PortalStatCard
                        title="Total Points"
                        value={
                            mcqData.studentResults.length > 0
                                ? mcqData.studentResults.reduce((sum, r) => sum + (r.earned_points || 0), 0)
                                : 0
                        }
                        icon={TrophyIcon}
                        color="#059669"
                        gradient="linear-gradient(135deg, #059669 0%, #10B981 100%)"
                        subtitle={
                            mcqData.studentResults.length > 0
                                ? `of ${mcqData.studentResults.reduce((sum, r) => sum + (r.total_points || 0), 0)} possible`
                                : 'Points earned'
                        }
                        delay={240}
                    />
                </Grid>
            </Grid>

            {/* MCQ Results Table */}
            <Grid container spacing={{ xs: 2, md: 3 }}>
                <Grid item xs={12} xl={8}>
                    <Card elevation={0} sx={cardSx}>
                                <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                                    <Typography variant="h6" sx={{ color: darkMode ? '#ffffff' : '#2c3e50', mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <TrophyIcon color="primary" />
                                        My MCQ Performance (Point-Based Ranking)
                                    </Typography>
                                    <TableContainer component={Paper} sx={{ 
                                        backgroundColor: 'transparent',
                                        overflowX: 'auto',
                                        '&::-webkit-scrollbar': {
                                            height: '6px',
                                        },
                                        '&::-webkit-scrollbar-track': {
                                            background: darkMode ? '#1a1a1a' : '#f8f9fa',
                                        },
                                        '&::-webkit-scrollbar-thumb': {
                                            background: darkMode ? '#333' : '#c1c1c1',
                                            borderRadius: '3px',
                                        },
                                    }}>
                                        <Table size="small">
                                            <TableHead>
                                                <TableRow>
                                                    <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 'bold' }}>Quiz</TableCell>
                                                    <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 'bold' }}>Subject</TableCell>
                                                    <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 'bold' }}>Score</TableCell>
                                                    <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 'bold' }}>Points</TableCell>
                                                    <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 'bold' }}>Rank</TableCell>
                                                    <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 'bold' }}>Date</TableCell>
                                                </TableRow>
                                            </TableHead>
                                            <TableBody>
                                                {mcqData.studentResults.length > 0 ? (
                                                    mcqData.studentResults.map((result) => (
                                                    <TableRow key={result.id} hover>
                                                        <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                                            {String(result.material_title || '')}
                                                        </TableCell>
                                                        <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                                            {String(result.class_name || '')}
                                                        </TableCell>
                                                        <TableCell>
                                                            <Chip
                                                                label={String(`${result.score || 0}%`)}
                                                                color={result.score >= 80 ? 'success' : result.score >= 60 ? 'warning' : 'error'}
                                                                size="small"
                                                            />
                                                        </TableCell>
                                                        <TableCell>
                                                            <Chip
                                                                label={String(`${result.earned_points || 0}/${result.total_points || 0}`)}
                                                                color={result.earned_points >= (result.total_points * 0.8) ? 'success' : 
                                                                       result.earned_points >= (result.total_points * 0.6) ? 'warning' : 'error'}
                                                                size="small"
                                                            />
                                                        </TableCell>
                                                        <TableCell>
                                                            <Chip
                                                                label={String(`#${result.student_rank || 1}/${result.total_students || 1}`)}
                                                                color={(result.student_rank || 1) <= 3 ? 'primary' : 'default'}
                                                                size="small"
                                                            />
                                                        </TableCell>
                                                        <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                                            {String(result.submitted_at ? new Date(result.submitted_at).toLocaleDateString() : 'N/A')}
                                                        </TableCell>
                                                    </TableRow>
                                                    ))
                                                ) : (
                                                    <TableRow>
                                                        <TableCell colSpan={6} sx={{ textAlign: 'center', color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                                                            No speed test results yet. Take your first MCQ speed test to see your performance here!
                                                        </TableCell>
                                                    </TableRow>
                                                )}
                                            </TableBody>
                                        </Table>
                                    </TableContainer>
                                </CardContent>
                            </Card>
                        </Grid>

                        {/* Top Performers */}
                        <Grid item xs={12} md={4}>
                            <Card sx={{ backgroundColor: darkMode ? '#1E293B' : '#ffffff', borderRadius: '16px', border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}` }}>
                                <CardContent>
                                    <Typography variant="h6" sx={{ color: darkMode ? '#ffffff' : '#2c3e50', mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <TrophyIcon color="primary" />
                                        Top Performers
                                    </Typography>
                                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                        {mcqData.topPerformers.map((performer, index) => (
                                            <Box
                                                key={index}
                                        sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    p: 1,
                                                    borderRadius: 1,
                                                    backgroundColor: index === 0 ? 'rgba(255, 215, 0, 0.1)' : 
                                                                  index === 1 ? 'rgba(192, 192, 192, 0.1)' :
                                                                  index === 2 ? 'rgba(205, 127, 50, 0.1)' : 'transparent',
                                                    border: index < 3 ? '1px solid' : 'none',
                                                    borderColor: index === 0 ? '#ffd700' : 
                                                                index === 1 ? '#c0c0c0' : 
                                                                index === 2 ? '#cd7f32' : 'transparent'
                                                }}
                                            >
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <Typography
                                            variant="h6"
                                            sx={{
                                                            color: index === 0 ? '#ffd700' : 
                                                                   index === 1 ? '#c0c0c0' : 
                                                                   index === 2 ? '#cd7f32' : darkMode ? '#ffffff' : '#2c3e50',
                                                fontWeight: 'bold',
                                                            minWidth: '30px'
                                                        }}
                                                    >
                                                        #{performer.student_rank}
                                                    </Typography>
                                                    <Box>
                                                        <Typography variant="body2" sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 'bold' }}>
                                                            {performer.name}
                                        </Typography>
                                                        <Typography variant="caption" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                                                            {performer.subject}
                                        </Typography>
                                                    </Box>
                                                </Box>
                                        <Chip
                                                    label={String(`${performer.score || 0}%`)}
                                                    color={performer.score >= 90 ? 'success' : 'primary'}
                                            size="small"
                                        />
                                            </Box>
                                        ))}
                                    </Box>
                                </CardContent>
                            </Card>
                        </Grid>
                    </Grid>

        </Box>
    );
};

export default Dashboard; 