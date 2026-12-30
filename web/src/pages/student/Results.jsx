import React, { useState, useEffect } from 'react';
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
  CircularProgress,
  Alert,
  Tabs,
  Tab,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  LinearProgress,
  IconButton,
  Tooltip
} from '@mui/material';
import {
  Assessment as AssessmentIcon,
  TrendingUp as TrendingUpIcon,
  Timer as TimerIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  ExpandMore as ExpandMoreIcon,
  Visibility as ViewIcon,
  Download as DownloadIcon,
  School as SchoolIcon,
  Subject as SubjectIcon,
  CalendarToday as CalendarIcon,
  Grade as GradeIcon
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import PortalPageHeader, { PortalStatCard } from '../../components/PortalPageHeader';
import useRealtimeSync from '../../hooks/useRealtimeSync';
import axios from 'axios';

const Results = () => {
  const { darkMode } = useThemeContext();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState(0);
  const [results, setResults] = useState({
    mcqResults: [],
    quizResults: [],
    overallStats: {
      totalTests: 0,
      averageScore: 0,
      highestScore: 0,
      totalTimeSpent: 0
    }
  });

  useEffect(() => {
    fetchResults();
  }, []);

  useRealtimeSync(['results', 'question_papers'], () => {
    fetchResults();
  });

  const fetchResults = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = sessionStorage.getItem('token') || localStorage.getItem('token');
      
      if (!token) {
        setError('Authentication required. Please log in again.');
        setLoading(false);
        return;
      }
      
      // Fetch MCQ results with better error handling
      let mcqResults = [];
      try {
        const mcqResponse = await axios.get('http://localhost:5000/api/question-papers/student/results', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        mcqResults = Array.isArray(mcqResponse.data) ? mcqResponse.data : [];
      } catch (mcqError) {
        console.warn('Failed to fetch MCQ results:', mcqError);
        mcqResults = [];
      }

      // Fetch quiz results with error handling
      let quizResults = [];
      try {
        const quizResponse = await axios.get('http://localhost:5000/api/materials/student-quiz-results', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        quizResults = Array.isArray(quizResponse.data) ? quizResponse.data : [];
      } catch (quizError) {
        console.warn('Failed to fetch quiz results:', quizError);
        quizResults = [];
      }

      // Transform MCQ results to match expected format
      const transformedMcqResults = mcqResults.map(result => ({
        id: result.id || Math.random(),
        material_title: String(result.paper?.title || result.title || 'Unknown Test'),
        class_name: String(result.paper?.class?.class_name || result.paper?.subject || result.subject || 'Unknown Class'),
        score: Number(result.overall_score || 0),
        correct_answers: Number(result.correct_answers || 0),
        wrong_answers: Number(result.incorrect_answers || ((result.total_questions || 0) - (result.correct_answers || 0))),
        total_questions: Number(result.total_questions || 0),
        time_taken: Number(result.time_taken || 0),
        submitted_at: result.created_at || result.submitted_at,
        student_rank: Number(result.student_rank || 1),
        total_students: Number(result.total_students || 1),
        unit_results: result.unit_results || {},
        answers: Array.isArray(result.answers) ? result.answers : []
      }));

      // Calculate overall stats safely
      const allResults = [...transformedMcqResults, ...quizResults];
      const totalTests = allResults.length;
      const averageScore = totalTests > 0 ? 
        Math.round(allResults.reduce((sum, result) => sum + (Number(result.score) || 0), 0) / totalTests) : 0;
      const highestScore = totalTests > 0 ? Math.max(...allResults.map(result => Number(result.score) || 0)) : 0;
      const totalTimeSpent = allResults.reduce((sum, result) => sum + (Number(result.time_taken) || 0), 0);

      setResults({
        mcqResults: transformedMcqResults,
        quizResults: quizResults,
        overallStats: {
          totalTests,
          averageScore,
          highestScore,
          totalTimeSpent
        }
      });

    } catch (error) {
      console.error('Error fetching results:', error);
      setError('Failed to load results. Please try again later.');
      
      // Set safe empty state
      setResults({
        mcqResults: [],
        quizResults: [],
        overallStats: {
          totalTests: 0,
          averageScore: 0,
          highestScore: 0,
          totalTimeSpent: 0
        }
      });
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}h ${minutes}m`;
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getScoreColor = (score) => {
    if (score >= 80) return 'success';
    if (score >= 60) return 'warning';
    return 'error';
  };

  const getRankColor = (rank) => {
    if (rank <= 3) return 'primary';
    if (rank <= 10) return 'secondary';
    return 'default';
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ px: { xs: 2, md: 3 }, pb: 3 }}>
      <PortalPageHeader
        icon={AssessmentIcon}
        title="My Results & Performance"
        subtitle="Track your MCQ speed test scores, class rankings, and quiz history"
        onRefresh={fetchResults}
        refreshTooltip="Refresh results"
      />

      {error && (
        <Alert severity="error" sx={{ mb: 3, borderRadius: '12px' }}>
          {error}
        </Alert>
      )}

      {/* Overall Stats Cards — Unified ModernStatCard Design */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <PortalStatCard
            title="Total Tests"
            value={results.overallStats.totalTests}
            icon={AssessmentIcon}
            color="#4F46E5"
            gradient="linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)"
            subtitle="Completed assessments"
            delay={0}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <PortalStatCard
            title="Average Score"
            value={`${results.overallStats.averageScore}%`}
            icon={TrendingUpIcon}
            color="#059669"
            gradient="linear-gradient(135deg, #059669 0%, #10B981 100%)"
            subtitle="Across all tests"
            progress={Number(results.overallStats.averageScore) || 0}
            delay={80}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <PortalStatCard
            title="Highest Score"
            value={`${results.overallStats.highestScore}%`}
            icon={GradeIcon}
            color="#D97706"
            gradient="linear-gradient(135deg, #D97706 0%, #F59E0B 100%)"
            subtitle="Personal best"
            progress={Number(results.overallStats.highestScore) || 0}
            delay={160}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <PortalStatCard
            title="Total Time"
            value={formatTime(results.overallStats.totalTimeSpent)}
            icon={TimerIcon}
            color="#0284C7"
            gradient="linear-gradient(135deg, #0284C7 0%, #38BDF8 100%)"
            subtitle="Practice time logged"
            delay={240}
          />
        </Grid>
      </Grid>

      {/* Tabs for different result types */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs 
          value={activeTab} 
          onChange={(e, newValue) => setActiveTab(newValue)}
          sx={{
            '& .MuiTab-root': {
              color: darkMode ? '#bdc3c7' : '#7f8c8d',
              '&.Mui-selected': {
                color: darkMode ? '#ffffff' : '#2c3e50'
              }
            }
          }}
        >
          <Tab label={String(`MCQ Speed Tests (${results.mcqResults?.length || 0})`)} />
          <Tab label={String(`Quizzes (${results.quizResults?.length || 0})`)} />
        </Tabs>
      </Box>

      {/* MCQ Speed Test Results */}
      {activeTab === 0 && (
        <Box>
          {results.mcqResults.length === 0 ? (
            <Alert severity="info">No MCQ speed test results available.</Alert>
          ) : (
            <Grid container spacing={3}>
              {results.mcqResults.map((result) => (
                <Grid item xs={12} key={result.id}>
                  <Card sx={{ backgroundColor: darkMode ? '#1E293B' : '#ffffff', borderRadius: '16px', border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}` }}>
                    <CardContent>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                        <Box>
                          <Typography variant="h6" sx={{ color: darkMode ? '#ffffff' : '#2c3e50', mb: 1 }}>
                            {result.material_title}
                          </Typography>
                          <Typography variant="body2" sx={{ color: darkMode ? '#bdc3c7' : '#7f8c8d', mb: 1 }}>
                            {result.class_name}
                          </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                          <Chip
                            label={String(`${result.score || 0}%`)}
                            color={getScoreColor(result.score)}
                            size="small"
                          />
                          <Chip
                            label={String(`Rank #${result.student_rank || 1}`)}
                            color={getRankColor(result.student_rank)}
                            size="small"
                          />
                        </Box>
                      </Box>

                      <Grid container spacing={2} sx={{ mb: 2 }}>
                        <Grid item xs={6} sm={3}>
                          <Box sx={{ textAlign: 'center' }}>
                            <Typography variant="h6" color="success.main">
                              {result.correct_answers}
                            </Typography>
                            <Typography variant="body2" sx={{ color: darkMode ? '#bdc3c7' : '#7f8c8d' }}>
                              Correct
                            </Typography>
                          </Box>
                        </Grid>
                        <Grid item xs={6} sm={3}>
                          <Box sx={{ textAlign: 'center' }}>
                            <Typography variant="h6" color="error.main">
                              {result.wrong_answers}
                            </Typography>
                            <Typography variant="body2" sx={{ color: darkMode ? '#bdc3c7' : '#7f8c8d' }}>
                              Wrong
                            </Typography>
                          </Box>
                        </Grid>
                        <Grid item xs={6} sm={3}>
                          <Box sx={{ textAlign: 'center' }}>
                            <Typography variant="h6" color="info.main">
                              {result.total_questions}
                            </Typography>
                            <Typography variant="body2" sx={{ color: darkMode ? '#bdc3c7' : '#7f8c8d' }}>
                              Total
                            </Typography>
                          </Box>
                        </Grid>
                        <Grid item xs={6} sm={3}>
                          <Box sx={{ textAlign: 'center' }}>
                            <Typography variant="h6" color="warning.main">
                              {formatTime(result.time_taken)}
                            </Typography>
                            <Typography variant="body2" sx={{ color: darkMode ? '#bdc3c7' : '#7f8c8d' }}>
                              Time
                            </Typography>
                          </Box>
                        </Grid>
                      </Grid>

                      {/* Unit-wise Performance */}
                      {result.unit_results && Object.keys(result.unit_results).length > 0 && (
                        <Accordion sx={{ backgroundColor: 'transparent', mb: 1 }}>
                          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Unit-wise Performance</Typography>
                          </AccordionSummary>
                          <AccordionDetails>
                            <Grid container spacing={2}>
                              {Object.entries(result.unit_results).map(([unit, data]) => {
                                const computedAccuracy =
                                  typeof data.accuracy === 'number'
                                    ? data.accuracy
                                    : data.total > 0
                                      ? Math.round((data.correct / data.total) * 100)
                                      : 0;
                                return (
                                  <Grid item xs={12} sm={6} md={4} key={unit}>
                                    <Paper sx={{ p: 2, backgroundColor: darkMode ? '#2a2a2a' : '#f8f9fa' }}>
                                      <Typography variant="subtitle2" sx={{ mb: 1 }}>
                                        {unit}
                                      </Typography>
                                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                                        <Typography variant="body2">
                                          {data.correct}/{data.total}
                                        </Typography>
                                        <Typography variant="body2" color="primary">
                                          {computedAccuracy}%
                                        </Typography>
                                      </Box>
                                      <LinearProgress 
                                        variant="determinate" 
                                        value={computedAccuracy} 
                                        sx={{ height: 6, borderRadius: 3 }}
                                      />
                                    </Paper>
                                  </Grid>
                                );
                              })}
                            </Grid>
                          </AccordionDetails>
                        </Accordion>
                      )}

                      {/* Question-by-Question Student Answer vs Official Answer Key Analysis */}
                      {Array.isArray(result.answers) && result.answers.length > 0 && (
                        <Accordion sx={{ backgroundColor: 'transparent' }}>
                          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                              Answer Sheet Analysis ({result.correct_answers}/{result.total_questions} Correct)
                            </Typography>
                          </AccordionSummary>
                          <AccordionDetails>
                            <TableContainer>
                              <Table size="small">
                                <TableHead>
                                  <TableRow>
                                    <TableCell sx={{ fontWeight: 700 }}>Q.No</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Unit</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Your Answer</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Answer Key</TableCell>
                                    <TableCell sx={{ fontWeight: 700 }}>Result</TableCell>
                                  </TableRow>
                                </TableHead>
                                <TableBody>
                                  {result.answers.map((item, idx) => (
                                    <TableRow key={item.question_number || idx}>
                                      <TableCell sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                                        {String(item.question_number || idx + 1).padStart(2, '0')}.
                                      </TableCell>
                                      <TableCell>{item.unit || 'General'}</TableCell>
                                      <TableCell sx={{ fontWeight: 700 }}>
                                        {item.student_answer ? `(${item.student_answer})` : 'Unanswered'}
                                      </TableCell>
                                      <TableCell sx={{ fontWeight: 700, color: 'primary.main' }}>
                                        {item.correct_answer === 'ALL'
                                          ? 'ALL (Free Mark)'
                                          : item.correct_answer
                                            ? `(${item.correct_answer})`
                                            : 'Not Set'}
                                      </TableCell>
                                      <TableCell>
                                        <Chip
                                          size="small"
                                          icon={item.is_correct ? <CheckCircleIcon /> : <CancelIcon />}
                                          label={item.is_correct ? 'Correct' : item.has_answer_key ? 'Wrong' : 'Pending Key'}
                                          color={item.is_correct ? 'success' : item.has_answer_key ? 'error' : 'default'}
                                        />
                                      </TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </TableContainer>
                          </AccordionDetails>
                        </Accordion>
                      )}

                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2 }}>
                        <Typography variant="body2" sx={{ color: darkMode ? '#bdc3c7' : '#7f8c8d' }}>
                          Submitted: {formatDate(result.submitted_at)}
                        </Typography>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                          <Tooltip title="View Details">
                            <IconButton size="small">
                              <ViewIcon />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Download Certificate">
                            <IconButton size="small">
                              <DownloadIcon />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </Box>
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          )}
        </Box>
      )}

      {/* Quiz Results */}
      {activeTab === 1 && (
        <Box>
          {results.quizResults.length === 0 ? (
            <Alert severity="info">No quiz results available.</Alert>
          ) : (
            <TableContainer component={Paper} sx={{ backgroundColor: darkMode ? '#1E293B' : '#ffffff', borderRadius: '16px', border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}` }}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 'bold' }}>
                      Quiz Name
                    </TableCell>
                    <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 'bold' }}>
                      Subject
                    </TableCell>
                    <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 'bold' }}>
                      Score
                    </TableCell>
                    <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 'bold' }}>
                      Rank
                    </TableCell>
                    <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 'bold' }}>
                      Date
                    </TableCell>
                    <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 'bold' }}>
                      Actions
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {results.quizResults.map((result) => (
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
                          color={getScoreColor(result.score)}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={String(`#${result.student_rank || 1}`)}
                          color={getRankColor(result.student_rank)}
                          size="small"
                        />
                      </TableCell>
                      <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                        {String(formatDate(result.submitted_at))}
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                          <Tooltip title="View Details">
                            <IconButton size="small">
                              <ViewIcon />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Download Certificate">
                            <IconButton size="small">
                              <DownloadIcon />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Box>
      )}
    </Box>
  );
};

export default Results; 