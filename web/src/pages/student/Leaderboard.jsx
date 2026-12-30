import React, { useState, useEffect, useCallback } from 'react';
import {
    Box,
    Typography,
    Card,
    CardContent,
    Grid,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    Chip,
    Avatar,
    CircularProgress,
    Alert,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    IconButton,
    Tooltip,
    LinearProgress,
    Stack,
} from '@mui/material';
import {
    EmojiEvents as TrophyIcon,
    MilitaryTech as MedalIcon,
    Refresh as RefreshIcon,
    Timer as TimerIcon,
    CheckCircle as CheckIcon,
    WorkspacePremium as CrownIcon,
    People as PeopleIcon,
} from '@mui/icons-material';
import axios from 'axios';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import PortalPageHeader from '../../components/PortalPageHeader';
import useRealtimeSync from '../../hooks/useRealtimeSync';

const API_BASE_URL = 'http://localhost:5000';

const formatDuration = (seconds) => {
    const s = Math.max(0, Math.round(Number(seconds) || 0));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    if (hrs > 0) return `${hrs}h ${mins}m`;
    if (mins > 0) return `${mins}m ${secs}s`;
    return `${secs}s`;
};

const getInitials = (name) => {
    const parts = String(name || 'S').trim().split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return String(name || 'S').slice(0, 2).toUpperCase();
};

const PODIUM_STYLES = {
    1: {
        label: '1st Place · Champion',
        border: '#F59E0B',
        bgLight: 'linear-gradient(145deg, #FFFBEB 0%, #FEF3C7 100%)',
        bgDark: 'linear-gradient(145deg, rgba(245, 158, 11, 0.22) 0%, rgba(180, 83, 9, 0.12) 100%)',
        badgeBg: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
        accent: '#D97706',
        elevation: 1,
    },
    2: {
        label: '2nd Place',
        border: '#94A3B8',
        bgLight: 'linear-gradient(145deg, #F8FAFC 0%, #E2E8F0 100%)',
        bgDark: 'linear-gradient(145deg, rgba(148, 163, 184, 0.2) 0%, rgba(71, 85, 105, 0.12) 100%)',
        badgeBg: 'linear-gradient(135deg, #94A3B8 0%, #64748B 100%)',
        accent: '#475569',
        elevation: 0,
    },
    3: {
        label: '3rd Place',
        border: '#CD7F32',
        bgLight: 'linear-gradient(145deg, #FFF7ED 0%, #FFEDD5 100%)',
        bgDark: 'linear-gradient(145deg, rgba(234, 88, 12, 0.18) 0%, rgba(154, 52, 18, 0.12) 100%)',
        badgeBg: 'linear-gradient(135deg, #EA580C 0%, #C2410C 100%)',
        accent: '#C2410C',
        elevation: 0,
    },
};

const Leaderboard = () => {
    const { darkMode } = useThemeContext();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedClass, setSelectedClass] = useState('all');
    const [selectedPaper, setSelectedPaper] = useState('all');
    const [data, setData] = useState({
        leaderboard: [],
        top_student: null,
        my_rank: null,
        total_participants: 0,
        classes: [],
        papers: [],
    });

    const fetchLeaderboard = useCallback(async ({ silent = false } = {}) => {
        try {
            if (!silent) setLoading(true);
            setError('');
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            if (!token) {
                setError('Please sign in to view the leaderboard.');
                return;
            }
            const params = {};
            if (selectedClass !== 'all') params.class_id = selectedClass;
            if (selectedPaper !== 'all') params.paper_id = selectedPaper;

            const res = await axios.get(`${API_BASE_URL}/api/question-papers/leaderboard`, {
                headers: { Authorization: `Bearer ${token}` },
                params,
            });
            setData({
                leaderboard: Array.isArray(res.data?.leaderboard) ? res.data.leaderboard : [],
                top_student: res.data?.top_student || null,
                my_rank: res.data?.my_rank || null,
                total_participants: Number(res.data?.total_participants || 0),
                classes: Array.isArray(res.data?.classes) ? res.data.classes : [],
                papers: Array.isArray(res.data?.papers) ? res.data.papers : [],
            });
        } catch (err) {
            console.error('Error fetching leaderboard:', err);
            if (!silent) setError('Failed to load leaderboard. Please try again.');
        } finally {
            if (!silent) setLoading(false);
        }
    }, [selectedClass, selectedPaper]);

    useEffect(() => {
        fetchLeaderboard();
    }, [fetchLeaderboard]);

    useRealtimeSync(['results', 'question_papers'], () => {
        fetchLeaderboard({ silent: true });
    });

    const handleClassChange = (val) => {
        setSelectedClass(val);
        setSelectedPaper('all');
    };

    const top3 = data.leaderboard.slice(0, 3);
    // Order podium visually: #2 on left, #1 elevated in center, #3 on right (when 3 exist)
    const podiumOrdered =
        top3.length === 3
            ? [top3[1], top3[0], top3[2]]
            : top3;

    const getScoreChipColor = (score) => {
        if (score >= 75) return 'success';
        if (score >= 50) return 'warning';
        return 'error';
    };

    return (
        <Box sx={{ width: '100%', px: { xs: 2, md: 3 }, pb: 4 }}>
            <PortalPageHeader
                icon={TrophyIcon}
                title="Leaderboard"
                subtitle="See who is #1 and track live class & MCQ paper rankings"
                actions={
                    <Tooltip title="Refresh Leaderboard">
                        <IconButton
                            onClick={() => fetchLeaderboard()}
                            sx={{
                                backgroundColor: darkMode ? 'rgba(99,102,241,0.16)' : '#EEF2FF',
                                color: 'var(--org-primary, #4F46E5)',
                                borderRadius: '12px',
                            }}
                        >
                            <RefreshIcon />
                        </IconButton>
                    </Tooltip>
                }
            />

            {/* Filters & Live Participant Summary */}
            <Paper
                elevation={0}
                sx={{
                    p: 2.25,
                    mb: 3,
                    borderRadius: '16px',
                    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                    border: `1px solid ${darkMode ? 'rgba(148,163,184,0.18)' : '#E2E8F0'}`,
                }}
            >
                <Grid container spacing={2} alignItems="center">
                    <Grid item xs={12} sm={4}>
                        <FormControl fullWidth size="small">
                            <InputLabel>Filter by Class</InputLabel>
                            <Select
                                value={selectedClass}
                                label="Filter by Class"
                                onChange={(e) => handleClassChange(e.target.value)}
                                sx={{ borderRadius: '10px' }}
                            >
                                <MenuItem value="all">All Classes</MenuItem>
                                {data.classes.map((cls) => (
                                    <MenuItem key={cls.class_id} value={cls.class_id}>
                                        {cls.class_name}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={5}>
                        <FormControl fullWidth size="small">
                            <InputLabel>Filter by MCQ Paper</InputLabel>
                            <Select
                                value={selectedPaper}
                                label="Filter by MCQ Paper"
                                onChange={(e) => setSelectedPaper(e.target.value)}
                                sx={{ borderRadius: '10px' }}
                            >
                                <MenuItem value="all">All Papers (Overall Average)</MenuItem>
                                {data.papers.map((paper) => (
                                    <MenuItem key={paper.paper_id} value={String(paper.paper_id)}>
                                        {paper.title}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={3}>
                        <Stack direction="row" spacing={1} justifyContent={{ xs: 'flex-start', sm: 'flex-end' }}>
                            <Chip
                                icon={<PeopleIcon />}
                                label={`${data.total_participants} Ranked ${data.total_participants === 1 ? 'Student' : 'Students'}`}
                                color="primary"
                                variant="outlined"
                                sx={{ fontWeight: 700 }}
                            />
                        </Stack>
                    </Grid>
                </Grid>
            </Paper>

            {error && (
                <Alert severity="error" sx={{ mb: 3, borderRadius: '12px' }}>
                    {error}
                </Alert>
            )}

            {loading ? (
                <Box sx={{ py: 8, textAlign: 'center' }}>
                    <CircularProgress />
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                        Loading live rankings...
                    </Typography>
                </Box>
            ) : data.leaderboard.length === 0 ? (
                <Paper
                    elevation={0}
                    sx={{
                        p: 5,
                        textAlign: 'center',
                        borderRadius: '16px',
                        backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                        border: `1px solid ${darkMode ? 'rgba(148,163,184,0.18)' : '#E2E8F0'}`,
                    }}
                >
                    <TrophyIcon sx={{ fontSize: 56, color: '#F59E0B', mb: 1.5 }} />
                    <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.75 }}>
                        No rankings yet
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        Complete an MCQ Speed Test in any of your classes to claim the #1 spot on the leaderboard!
                    </Typography>
                </Paper>
            ) : (
                <>
                    {/* Your Position Highlight Banner */}
                    {data.my_rank && (
                        <Alert
                            severity={data.my_rank.rank === 1 ? 'success' : 'info'}
                            icon={data.my_rank.rank === 1 ? <CrownIcon /> : <MedalIcon />}
                            sx={{ mb: 3, borderRadius: '14px', fontWeight: 600 }}
                        >
                            {data.my_rank.rank === 1 ? (
                                <>
                                    <strong>You are #1 on the Leaderboard!</strong> Leading with{' '}
                                    <strong>{data.my_rank.score}%</strong> ({data.my_rank.correct_answers}/{data.my_rank.total_questions} correct) out of {data.my_rank.total_participants}{' '}
                                    {data.my_rank.total_participants === 1 ? 'student' : 'students'}.
                                </>
                            ) : (
                                <>
                                    <strong>Your Current Rank: #{data.my_rank.rank}</strong> of {data.my_rank.total_participants} students · Your Score:{' '}
                                    <strong>{data.my_rank.score}%</strong> ·{' '}
                                    {data.my_rank.gap_to_first > 0
                                        ? `${data.my_rank.gap_to_first}% behind #1 (${data.top_student?.student_name})`
                                        : `Tied on score with #1 (${data.top_student?.student_name}) — beat their time to take #1!`}
                                </>
                            )}
                        </Alert>
                    )}

                    {/* Top 3 Champions Podium */}
                    <Grid container spacing={2.5} alignItems="flex-end" justifyContent="center" sx={{ mb: 3.5 }}>
                        {podiumOrdered.map((student) => {
                            const style = PODIUM_STYLES[student.rank] || PODIUM_STYLES[3];
                            const isFirst = student.rank === 1;
                            return (
                                <Grid item xs={12} md={4} key={student.student_id}>
                                    <Card
                                        elevation={0}
                                        sx={{
                                            borderRadius: '18px',
                                            background: darkMode ? style.bgDark : style.bgLight,
                                            border: `2px solid ${style.border}`,
                                            position: 'relative',
                                            transform: isFirst ? { md: 'translateY(-10px)' } : 'none',
                                            boxShadow: isFirst
                                                ? '0 14px 32px rgba(245, 158, 11, 0.22)'
                                                : darkMode
                                                    ? '0 6px 20px rgba(0,0,0,0.25)'
                                                    : '0 6px 20px rgba(15, 23, 42, 0.06)',
                                        }}
                                    >
                                        <CardContent sx={{ p: 2.75, textAlign: 'center' }}>
                                            <Chip
                                                icon={isFirst ? <CrownIcon sx={{ color: '#fff !important' }} /> : <MedalIcon sx={{ color: '#fff !important' }} />}
                                                label={style.label}
                                                size="small"
                                                sx={{
                                                    mb: 2,
                                                    fontWeight: 800,
                                                    color: '#FFFFFF',
                                                    background: style.badgeBg,
                                                    px: 0.75,
                                                }}
                                            />

                                            <Avatar
                                                sx={{
                                                    width: isFirst ? 72 : 60,
                                                    height: isFirst ? 72 : 60,
                                                    mx: 'auto',
                                                    mb: 1.5,
                                                    fontSize: isFirst ? '1.5rem' : '1.25rem',
                                                    fontWeight: 800,
                                                    background: style.badgeBg,
                                                    border: '3px solid #FFFFFF',
                                                    boxShadow: '0 6px 16px rgba(0,0,0,0.15)',
                                                }}
                                            >
                                                {getInitials(student.student_name)}
                                            </Avatar>

                                            <Typography
                                                variant="h6"
                                                sx={{
                                                    fontWeight: 800,
                                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    gap: 0.75,
                                                    flexWrap: 'wrap',
                                                }}
                                            >
                                                {student.student_name}
                                                {student.is_current_user && (
                                                    <Chip label="You" size="small" color="primary" sx={{ height: 20, fontWeight: 800, fontSize: '0.7rem' }} />
                                                )}
                                            </Typography>

                                            <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mb: 1.5 }}>
                                                {student.latest_class_name || student.student_id}
                                            </Typography>

                                            <Typography
                                                variant="h3"
                                                sx={{
                                                    fontWeight: 900,
                                                    color: darkMode ? '#FFFFFF' : style.accent,
                                                    lineHeight: 1.1,
                                                    mb: 1,
                                                }}
                                            >
                                                {student.score}%
                                            </Typography>

                                            <Stack direction="row" spacing={1.5} justifyContent="center" sx={{ color: darkMode ? '#CBD5E1' : '#475569' }}>
                                                <Typography variant="caption" sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 0.35 }}>
                                                    <CheckIcon sx={{ fontSize: 15, color: '#10B981' }} />
                                                    {student.correct_answers}/{student.total_questions}
                                                </Typography>
                                                <Typography variant="caption" sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 0.35 }}>
                                                    <TimerIcon sx={{ fontSize: 15, color: '#0284C7' }} />
                                                    {formatDuration(student.time_taken)}
                                                </Typography>
                                            </Stack>
                                        </CardContent>
                                    </Card>
                                </Grid>
                            );
                        })}
                    </Grid>

                    {/* Full Ranked Table */}
                    <Paper
                        elevation={0}
                        sx={{
                            borderRadius: '16px',
                            overflow: 'hidden',
                            backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                            border: `1px solid ${darkMode ? 'rgba(148,163,184,0.18)' : '#E2E8F0'}`,
                        }}
                    >
                        <Box sx={{ px: 3, py: 2, borderBottom: `1px solid ${darkMode ? 'rgba(148,163,184,0.14)' : '#E2E8F0'}` }}>
                            <Typography variant="h6" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                Full Rankings
                            </Typography>
                        </Box>
                        <TableContainer>
                            <Table>
                                <TableHead>
                                    <TableRow>
                                        <TableCell sx={{ fontWeight: 800, width: 90 }}>Rank</TableCell>
                                        <TableCell sx={{ fontWeight: 800 }}>Student</TableCell>
                                        <TableCell sx={{ fontWeight: 800, minWidth: 160 }}>Score</TableCell>
                                        <TableCell sx={{ fontWeight: 800 }}>Correct / Total</TableCell>
                                        <TableCell sx={{ fontWeight: 800 }}>Tests</TableCell>
                                        <TableCell sx={{ fontWeight: 800 }}>Time</TableCell>
                                        <TableCell sx={{ fontWeight: 800 }}>Latest Paper</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {data.leaderboard.map((row) => (
                                        <TableRow
                                            key={row.student_id}
                                            sx={{
                                                backgroundColor: row.is_current_user
                                                    ? darkMode
                                                        ? 'rgba(79, 70, 229, 0.16)'
                                                        : 'rgba(79, 70, 229, 0.06)'
                                                    : 'transparent',
                                                '&:hover': {
                                                    backgroundColor: darkMode ? 'rgba(148,163,184,0.08)' : '#F8FAFC',
                                                },
                                            }}
                                        >
                                            <TableCell>
                                                {row.rank <= 3 ? (
                                                    <Chip
                                                        icon={row.rank === 1 ? <CrownIcon sx={{ color: '#fff !important' }} /> : <MedalIcon sx={{ color: '#fff !important' }} />}
                                                        label={`#${row.rank}`}
                                                        size="small"
                                                        sx={{
                                                            fontWeight: 800,
                                                            color: '#FFFFFF',
                                                            background: PODIUM_STYLES[row.rank].badgeBg,
                                                        }}
                                                    />
                                                ) : (
                                                    <Typography variant="subtitle2" sx={{ fontWeight: 800, pl: 1 }}>
                                                        #{row.rank}
                                                    </Typography>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                                                    <Avatar
                                                        sx={{
                                                            width: 34,
                                                            height: 34,
                                                            fontSize: '0.82rem',
                                                            fontWeight: 800,
                                                            backgroundColor: row.rank === 1 ? '#F59E0B' : 'var(--org-primary, #4F46E5)',
                                                        }}
                                                    >
                                                        {getInitials(row.student_name)}
                                                    </Avatar>
                                                    <Box>
                                                        <Typography variant="body2" sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                                            {row.student_name}
                                                            {row.is_current_user && (
                                                                <Chip label="You" size="small" color="primary" sx={{ height: 19, fontWeight: 800, fontSize: '0.68rem' }} />
                                                            )}
                                                        </Typography>
                                                        <Typography variant="caption" color="text.secondary">
                                                            {row.student_id}
                                                        </Typography>
                                                    </Box>
                                                </Box>
                                            </TableCell>
                                            <TableCell>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                                                    <Chip
                                                        label={`${row.score}%`}
                                                        size="small"
                                                        color={getScoreChipColor(row.score)}
                                                        sx={{ fontWeight: 800, minWidth: 56 }}
                                                    />
                                                    <LinearProgress
                                                        variant="determinate"
                                                        value={Math.min(100, row.score)}
                                                        sx={{ flex: 1, height: 6, borderRadius: 3, minWidth: 60 }}
                                                    />
                                                </Box>
                                            </TableCell>
                                            <TableCell sx={{ fontWeight: 700 }}>
                                                {row.correct_answers} / {row.total_questions}
                                            </TableCell>
                                            <TableCell>{row.tests_completed}</TableCell>
                                            <TableCell>{formatDuration(row.time_taken)}</TableCell>
                                            <TableCell>
                                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                    {row.latest_paper_title}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary">
                                                    {row.latest_class_name}
                                                </Typography>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Paper>
                </>
            )}
        </Box>
    );
};

export default Leaderboard;
