import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  ListItemSecondaryAction,
  Chip,
  Paper,
  Divider,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Checkbox,
  FormControlLabel,
  LinearProgress,
  Avatar,
  Zoom,
  Fade
} from '@mui/material';
import {
  CloudUpload as CloudUploadIcon,
  Description as PaperIcon,
  Quiz as QuizIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Visibility as ViewIcon,
  Download as DownloadIcon,
  ExpandMore as ExpandMoreIcon,
  CheckCircle as CheckCircleIcon,
  Error as ErrorIcon,
  Warning as WarningIcon,
  School as SchoolIcon,
  Subject as SubjectIcon,
  CalendarToday as CalendarIcon,
  Language as LanguageIcon,
  Refresh as RefreshIcon,
  Speed as SpeedIcon,
  Assignment as AssignmentIcon,
  TrendingUp as TrendingUpIcon
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import McqPaperPreviewEditor from '../../components/McqPaperPreviewEditor';
import AnswerKeySheetEditor from '../../components/AnswerKeySheetEditor';
import axios from 'axios';

const QuestionPaperUpload = () => {
  const { darkMode } = useThemeContext();
  const [classes, setClasses] = useState([]);
  const [questionPapers, setQuestionPapers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [uploadDialog, setUploadDialog] = useState(false);
  const [previewDialog, setPreviewDialog] = useState(false);
  const [createQuizDialog, setCreateQuizDialog] = useState(false);
  const [selectedPaper, setSelectedPaper] = useState(null);
  const [uploadForm, setUploadForm] = useState({
    title: '',
    description: '',
    class_id: '',
    subject: '',
    year: new Date().getFullYear(),
    language: 'sinhala'
  });
  const [quizForm, setQuizForm] = useState({
    title: '',
    description: '',
    selected_questions: [],
    time_limit: 3600,
    passing_marks: 50,
    start_date: '',
    end_date: '',
    shuffle_questions: false,
    shuffle_options: false
  });
  const [uploadProgress, setUploadProgress] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [extractingPaperId, setExtractingPaperId] = useState(null);
  const [extractedQuestions, setExtractedQuestions] = useState([]);

  useEffect(() => {
    fetchClasses();
    fetchQuestionPapers();
  }, []);

  const fetchClasses = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/classes/teacher-admin', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setClasses(response.data);
    } catch (error) {
      console.error('Error fetching classes:', error);
    }
  };

  const fetchQuestionPapers = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/question-papers/teacher-admin', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setQuestionPapers(response.data);
    } catch (error) {
      setError('Failed to fetch question papers');
      console.error('Error fetching question papers:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async () => {
    try {
      setProcessing(true);
      const token = localStorage.getItem('token');
      const formData = new FormData();
      
      Object.keys(uploadForm).forEach(key => {
        if (uploadForm[key] !== null && uploadForm[key] !== undefined) {
          formData.append(key, uploadForm[key]);
      }
        });

      const response = await axios.post('http://localhost:5000/api/question-papers/upload', formData, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        },
        onUploadProgress: (progressEvent) => {
          const progress = Math.round((progressEvent.loaded / progressEvent.total) * 100);
          setUploadProgress(progress);
        }
      });

      setUploadDialog(false);
      setUploadForm({
        title: '',
        description: '',
        class_id: '',
        subject: '',
        year: new Date().getFullYear(),
        language: 'sinhala',
        answer_key: '',
        question_count: 50,
        file: null
      });
      await fetchQuestionPapers();
      setUploadProgress(0);
      setError(null);
      if (response.data?.material) {
        setSelectedPaper(response.data.material);
        setPreviewDialog(true);
      }
    } catch (error) {
      setError(error.response?.data?.message || 'Error uploading question paper');
      console.error('Error uploading question paper:', error);
    } finally {
      setProcessing(false);
    }
  };

  const handleFileUpload = (file) => {
    setUploadForm({
      ...uploadForm,
      file: file
    });
  };

  const handlePreview = async (paperId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`http://localhost:5000/api/question-papers/teacher-admin/${paperId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setSelectedPaper(response.data);
      setExtractedQuestions(response.data.extracted_questions || []);
      setPreviewDialog(true);
    } catch (error) {
      console.error('Error fetching paper details:', error);
    }
  };

  const handleCreateQuiz = (paper) => {
    setSelectedPaper(paper);
    setQuizForm({
      title: `${paper.title} - Quiz`,
      description: `Quiz created from ${paper.title}`,
      selected_questions: paper.extracted_questions?.map(q => q.question_number) || [],
      time_limit: 3600,
      passing_marks: 50,
      start_date: '',
      end_date: '',
      shuffle_questions: false,
      shuffle_options: false
    });
    setCreateQuizDialog(true);
  };

  const handleCreateQuizSubmit = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post('http://localhost:5000/api/question-papers/create-quiz', {
        ...quizForm,
        question_paper_id: selectedPaper.id
      }, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      setCreateQuizDialog(false);
      setSelectedPaper(null);
      setQuizForm({
        title: '',
        description: '',
        selected_questions: [],
        time_limit: 3600,
        passing_marks: 50,
        start_date: '',
        end_date: '',
        shuffle_questions: false,
        shuffle_options: false
      });
      
      // Show success message
      setError(null);
      
    } catch (error) {
      setError(error.response?.data?.message || 'Error creating quiz');
      console.error('Error creating quiz:', error);
    }
  };

  const handleDelete = async (paperId) => {
    if (window.confirm('Are you sure you want to delete this question paper? This action cannot be undone and will also delete all associated test results.')) {
      try {
        const token = localStorage.getItem('token');
        await axios.delete(`http://localhost:5000/api/question-papers/teacher-admin/${paperId}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        fetchQuestionPapers();
        setError(null);
        // Show success message
        console.log('Question paper deleted successfully');
      } catch (error) {
        setError(error.response?.data?.message || 'Error deleting question paper');
        console.error('Error deleting question paper:', error);
      }
    }
  };

  const handleExtractQuestions = async (paperId) => {
    try {
      setExtractingPaperId(paperId);
      const token = localStorage.getItem('token');
      const response = await axios.post(`http://localhost:5000/api/question-papers/extract-questions/${paperId}`, {}, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      console.log('Questions extracted:', response.data);
      fetchQuestionPapers();
      setError(null);
    } catch (error) {
      setError('Failed to extract questions from paper');
      console.error('Error extracting questions:', error);
    } finally {
      setExtractingPaperId(null);
    }
  };

  const getQuestionTypeIcon = (question) => {
    if (question.options && question.options.length > 0) {
      return <QuizIcon color="primary" />;
    }
    return <PaperIcon color="secondary" />;
  };

  const getStatusColor = (paper) => {
    if (paper.extracted_questions && paper.extracted_questions.length > 0) {
      return '#4caf50'; // Green for processed
    }
    return '#ff9800'; // Orange for pending
  };

  const getStatusText = (paper) => {
    if (paper.extracted_questions && paper.extracted_questions.length > 0) {
      return 'Processed';
    }
    return 'Pending Extraction';
  };

  if (loading) {
    return (
      <Box sx={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '60vh',
        backgroundColor: darkMode ? '#121212' : '#f5f5f5'
      }}>
        <CircularProgress size={60} />
      </Box>
    );
  }

  return (
    <Box sx={{ px: { xs: 2, md: 3 }, pb: 3 }}>
      {/* Header - Matches Super Admin & Sub Admin */}
      <Box
        sx={{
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
            <SpeedIcon sx={{ color: 'var(--org-primary-text, #FFFFFF)', fontSize: { xs: 24, sm: 28 } }} />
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
              MCQ Speed Test Management
            </Typography>
            <Typography
              variant="body2"
              sx={{
                color: darkMode ? '#94A3B8' : '#64748B',
                fontSize: { xs: '0.875rem', sm: '0.95rem' },
              }}
            >
              Upload and manage MCQ papers for speed tests
            </Typography>
          </Box>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setUploadDialog(true)}
          sx={{
            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
            color: 'var(--org-primary-text, #FFFFFF)',
            borderRadius: '10px',
            px: 3,
            py: 1.15,
            textTransform: 'none',
            fontWeight: 700,
            boxShadow: '0 6px 16px var(--org-primary-shadow, rgba(79, 70, 229, 0.28))',
            '&:hover': {
              background: 'linear-gradient(135deg, var(--org-primary-dark, #4338CA) 0%, var(--org-primary, #4F46E5) 100%)',
            },
          }}
        >
          Upload MCQ Paper
        </Button>
      </Box>

      {error && (
        <Alert 
          severity="error" 
          sx={{ 
            mb: 3,
            borderRadius: '12px',
            backgroundColor: darkMode ? '#f4433620' : '#ffebee',
            border: `1px solid ${darkMode ? '#f4433640' : '#f44336'}`,
          }}
        >
          {error}
        </Alert>
      )}

      {/* KPI Summary Row - Matches Super Admin Style */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        {[
          { label: 'TOTAL PAPERS', value: questionPapers.length, sub: 'Uploaded MCQ papers', color: darkMode ? '#F8FAFC' : '#0F172A' },
          { label: 'PROCESSED', value: questionPapers.filter(p => p.extracted_questions && p.extracted_questions.length > 0).length, sub: 'Ready for students', color: '#0D9488' },
          { label: 'TOTAL QUESTIONS', value: questionPapers.reduce((total, p) => total + (p.question_count || 0), 0), sub: 'Extracted questions', color: 'var(--org-primary, #4F46E5)' },
          { label: 'CLASSES', value: classes.length, sub: 'Assigned classes', color: '#D97706' },
        ].map((item) => (
          <Grid item xs={12} sm={6} md={3} key={item.label}>
            <Box
              sx={{
                p: 2.5,
                backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                borderRadius: '16px',
                border: '1px solid var(--org-card-border, #E2E8F0)',
                boxShadow: darkMode
                  ? '0 8px 24px rgba(0, 0, 0, 0.28)'
                  : '0 4px 20px rgba(15, 23, 42, 0.05)',
              }}
            >
              <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 700, letterSpacing: '0.05em' }}>
                {item.label}
              </Typography>
              <Typography variant="h5" sx={{ color: item.color, fontWeight: 800, mt: 0.75 }}>
                {item.value}
              </Typography>
              <Typography variant="caption" sx={{ color: darkMode ? '#64748B' : '#94A3B8' }}>
                {item.sub}
              </Typography>
            </Box>
          </Grid>
        ))}
      </Grid>

      {/* Question Papers List */}
      {questionPapers.length === 0 ? (
        <Box
          sx={{
            textAlign: 'center',
            py: 8,
            px: 3,
            backgroundColor: 'var(--org-card-bg, #FFFFFF)',
            borderRadius: '16px',
            border: '1px solid var(--org-card-border, #E2E8F0)',
            boxShadow: darkMode
              ? '0 8px 24px rgba(0, 0, 0, 0.28)'
              : '0 4px 20px rgba(15, 23, 42, 0.05)',
          }}
        >
          <SpeedIcon
            sx={{
              fontSize: 64,
              color: darkMode ? '#475569' : '#CBD5E1',
              mb: 2,
            }}
          />
          <Typography
            variant="h6"
            sx={{
              color: darkMode ? '#F8FAFC' : '#0F172A',
              mb: 0.75,
              fontWeight: 700,
            }}
          >
            No MCQ Papers Yet
          </Typography>
          <Typography
            variant="body2"
            sx={{
              color: darkMode ? '#94A3B8' : '#64748B',
              mb: 3,
            }}
          >
            Upload your first MCQ paper to create speed tests
          </Typography>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setUploadDialog(true)}
            sx={{
              background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
              color: 'var(--org-primary-text, #FFFFFF)',
              borderRadius: '10px',
              px: 3,
              py: 1.1,
              textTransform: 'none',
              fontWeight: 700,
            }}
          >
            Upload First Paper
          </Button>
        </Box>
      ) : (
      <Grid container spacing={2.5}>
          {questionPapers.map((paper, index) => (
          <Grid item xs={12} md={6} lg={4} key={paper.id}>
              <Zoom in={true} style={{ transitionDelay: `${index * 80}ms` }}>
            <Card
              elevation={0}
              sx={{
                backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                border: '1px solid var(--org-card-border, #E2E8F0)',
                borderRadius: '16px',
                boxShadow: darkMode
                  ? '0 8px 24px rgba(0, 0, 0, 0.28)'
                  : '0 4px 20px rgba(15, 23, 42, 0.05)',
                transition: 'all 0.25s ease',
                position: 'relative',
                overflow: 'hidden',
                '&:hover': {
                  transform: 'translateY(-4px)',
                  borderColor: 'var(--org-primary, #4F46E5)',
                },
              }}
            >
                  {/* Status Indicator */}
                  <Box
                    sx={{
                      position: 'absolute',
                      top: 0,
                      right: 0,
                      width: '4px',
                      height: '100%',
                      backgroundColor: getStatusColor(paper),
              }}
                  />
                  
                  <CardContent sx={{ p: 3 }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, mb: 2 }}>
                      <Avatar
                        sx={{
                          backgroundColor: `${getStatusColor(paper)}15`,
                          width: 48,
                          height: 48,
                        }}
                      >
                        <AssignmentIcon sx={{ color: getStatusColor(paper), fontSize: 24 }} />
                      </Avatar>
                      <Box sx={{ flex: 1 }}>
                    <Typography
                      variant="h6"
                      sx={{
                        color: darkMode ? '#ffffff' : '#2c3e50',
                            fontWeight: '700',
                        mb: 1,
                            lineHeight: 1.2,
                      }}
                    >
                      {paper.title}
                    </Typography>
                        <Chip
                          label={getStatusText(paper)}
                          size="small"
                          sx={{
                            backgroundColor: `${getStatusColor(paper)}15`,
                            color: getStatusColor(paper),
                            fontWeight: '600',
                            fontSize: '0.75rem',
                          }}
                        />
                      </Box>
                    </Box>

                    <Typography
                      variant="body2"
                      sx={{
                        color: darkMode ? '#b0b0b0' : '#546e7a',
                        mb: 3,
                        lineHeight: 1.5,
                      }}
                    >
                      {paper.description}
                    </Typography>

                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 3 }}>
                  <Chip
                    icon={<SchoolIcon />}
                    label={paper.class?.class_name || 'Unknown Class'}
                    size="small"
                        sx={{
                          backgroundColor: '#1976d215',
                          color: '#1976d2',
                          fontWeight: '500',
                        }}
                  />
                  <Chip
                    icon={<SubjectIcon />}
                    label={paper.subject}
                    size="small"
                        sx={{
                          backgroundColor: '#9c27b015',
                          color: '#9c27b0',
                          fontWeight: '500',
                        }}
                  />
                  <Chip
                    icon={<CalendarIcon />}
                    label={paper.year}
                    size="small"
                        sx={{
                          backgroundColor: '#ff980215',
                          color: '#ff9802',
                          fontWeight: '500',
                        }}
                  />
                  <Chip
                    icon={<LanguageIcon />}
                    label={paper.language}
                    size="small"
                        sx={{
                          backgroundColor: '#4caf5015',
                          color: '#4caf50',
                          fontWeight: '500',
                        }}
                  />
                </Box>

                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                    <Typography
                      variant="body2"
                      sx={{
                        color: darkMode ? '#bdc3c7' : '#7f8c8d',
                          fontWeight: '600',
                      }}
                    >
                      {paper.question_count || 0} Questions
                    </Typography>
                    </Box>

                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                      <Button
                        size="small"
                        startIcon={<ViewIcon />}
                        onClick={() => handlePreview(paper.id)}
                        sx={{
                          borderRadius: '8px',
                          textTransform: 'none',
                          fontWeight: '600',
                          backgroundColor: darkMode ? '#333' : '#f0f0f0',
                          color: darkMode ? '#fff' : '#333',
                          '&:hover': {
                            backgroundColor: darkMode ? '#444' : '#e0e0e0',
                          },
                        }}
                      >
                        Preview
                      </Button>
                      {(!paper.extracted_questions || paper.extracted_questions.length === 0) ? (
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={extractingPaperId === paper.id ? <CircularProgress size={16} /> : <AddIcon />}
                          onClick={() => handleExtractQuestions(paper.id)}
                          disabled={extractingPaperId === paper.id}
                          sx={{
                            borderRadius: '8px',
                            textTransform: 'none',
                            fontWeight: '600',
                            borderColor: '#ff9802',
                            color: '#ff9802',
                            '&:hover': {
                              borderColor: '#f57c00',
                              backgroundColor: '#ff980210',
                            },
                          }}
                        >
                          {extractingPaperId === paper.id ? 'Extracting...' : 'Extract Questions'}
                        </Button>
                      ) : (
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={extractingPaperId === paper.id ? <CircularProgress size={16} /> : <RefreshIcon />}
                          onClick={() => handleExtractQuestions(paper.id)}
                          disabled={extractingPaperId === paper.id}
                          sx={{
                            borderRadius: '8px',
                            textTransform: 'none',
                            fontWeight: '600',
                            borderColor: '#ff9802',
                            color: '#ff9802',
                            '&:hover': {
                              borderColor: '#f57c00',
                              backgroundColor: '#ff980210',
                            },
                          }}
                        >
                          {extractingPaperId === paper.id ? 'Re-extracting...' : 'Re-extract'}
                        </Button>
                      )}
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={<QuizIcon />}
                        onClick={() => handleCreateQuiz(paper)}
                        disabled={!paper.extracted_questions || paper.extracted_questions.length === 0}
                        sx={{
                          borderRadius: '8px',
                          textTransform: 'none',
                          fontWeight: '600',
                          background: 'linear-gradient(135deg, #4caf50 0%, #45a049 100%)',
                          '&:hover': {
                            background: 'linear-gradient(135deg, #45a049 0%, #3d8b40 100%)',
                          },
                          '&:disabled': {
                            background: '#ccc',
                            color: '#999',
                          },
                        }}
                      >
                        Create Quiz
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<DeleteIcon />}
                        onClick={() => handleDelete(paper.id)}
                        sx={{
                          borderRadius: '8px',
                          textTransform: 'none',
                          fontWeight: '600',
                          borderColor: '#f44336',
                          color: '#f44336',
                          '&:hover': {
                            borderColor: '#d32f2f',
                            backgroundColor: '#f4433610',
                          },
                        }}
                      >
                        Delete
                      </Button>
                  </Box>
              </CardContent>
            </Card>
              </Zoom>
          </Grid>
        ))}
      </Grid>
      )}

      {/* Upload Dialog */}
      <Dialog open={uploadDialog} onClose={() => setUploadDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>Upload MCQ Speed Test Paper</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth sx={{ mb: 2 }}>
                <InputLabel>Select Class</InputLabel>
                <Select
                  value={uploadForm.class_id}
                  onChange={(e) => setUploadForm({ ...uploadForm, class_id: e.target.value })}
                  label="Select Class"
                >
                  {classes.map((cls) => (
                    <MenuItem key={cls.class_id} value={cls.class_id}>
                      {cls.class_name} - {cls.subject}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Subject"
                value={uploadForm.subject}
                onChange={(e) => setUploadForm({ ...uploadForm, subject: e.target.value })}
                sx={{ mb: 2 }}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Title"
                value={uploadForm.title}
                onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
                sx={{ mb: 2 }}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Year"
                type="number"
                value={uploadForm.year}
                onChange={(e) => setUploadForm({ ...uploadForm, year: e.target.value })}
                sx={{ mb: 2 }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Description"
                multiline
                rows={3}
                value={uploadForm.description}
                onChange={(e) => setUploadForm({ ...uploadForm, description: e.target.value })}
                sx={{ mb: 2 }}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <FormControl fullWidth sx={{ mb: 2 }}>
                <InputLabel>Language / Medium</InputLabel>
                <Select
                  value={uploadForm.language}
                  onChange={(e) => setUploadForm({ ...uploadForm, language: e.target.value })}
                  label="Language / Medium"
                >
                  <MenuItem value="sinhala">Sinhala Medium (සිංහල)</MenuItem>
                  <MenuItem value="english">English Medium</MenuItem>
                  <MenuItem value="mixed">Bilingual (Sinhala + English)</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                type="number"
                label="MCQ Count (if scanned PDF)"
                value={uploadForm.question_count || 50}
                onChange={(e) => setUploadForm({ ...uploadForm, question_count: e.target.value })}
                inputProps={{ min: 5, max: 100 }}
                sx={{ mb: 2 }}
              />
            </Grid>
            <Grid item xs={12}>
              <Box sx={{ mb: 2 }}>
                <AnswerKeySheetEditor
                  value={uploadForm.answer_key || ''}
                  onChange={(nextKey) => setUploadForm({ ...uploadForm, answer_key: nextKey })}
                  questionCount={uploadForm.question_count || 50}
                  darkMode={darkMode}
                />
              </Box>
            </Grid>
            <Grid item xs={12}>
              <Button
                variant="outlined"
                component="label"
                fullWidth
                startIcon={<CloudUploadIcon />}
                sx={{ mb: 2 }}
              >
                Choose Sinhala / English MCQ PDF or Image
                <input
                  type="file"
                  hidden
                  accept=".pdf,image/*"
                  onChange={(e) => handleFileUpload(e.target.files[0])}
                />
              </Button>
              {uploadForm.file && (
                <Typography variant="body2" sx={{ mb: 2 }}>
                  Selected: {uploadForm.file.name}
                </Typography>
              )}
            </Grid>
          </Grid>

          {processing && (
            <Box sx={{ mt: 2, p: 2, borderRadius: 2, backgroundColor: darkMode ? 'rgba(79,70,229,0.14)' : '#EEF2FF', border: '1px solid rgba(79,70,229,0.3)' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
                <CircularProgress size={20} />
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {uploadProgress < 100
                    ? `Uploading PDF... ${uploadProgress}%`
                    : 'Extracting questions, diagrams & Sinhala/English options...'}
                </Typography>
              </Box>
              <LinearProgress
                variant={uploadProgress < 100 ? 'determinate' : 'indeterminate'}
                value={uploadProgress}
                sx={{ height: 6, borderRadius: 4 }}
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUploadDialog(false)} disabled={processing}>
            Cancel
          </Button>
          <Button 
            onClick={handleUpload} 
            variant="contained"
            disabled={processing || !uploadForm.file || !uploadForm.title || !uploadForm.class_id || !uploadForm.subject}
          >
            {processing ? 'Processing...' : 'Upload'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Split-Screen AI MCQ Preview, Answer Key & Training Studio */}
      <McqPaperPreviewEditor
        open={previewDialog}
        paper={selectedPaper}
        darkMode={darkMode}
        onClose={() => setPreviewDialog(false)}
        onSaved={() => fetchQuestionPapers()}
      />

      {/* Create Quiz Dialog */}
      <Dialog open={createQuizDialog} onClose={() => setCreateQuizDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>Create Quiz from Question Paper</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Quiz Title"
                value={quizForm.title}
                onChange={(e) => setQuizForm({ ...quizForm, title: e.target.value })}
                sx={{ mb: 2 }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Description"
                multiline
                rows={3}
                value={quizForm.description}
                onChange={(e) => setQuizForm({ ...quizForm, description: e.target.value })}
                sx={{ mb: 2 }}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Time Limit (seconds)"
                type="number"
                value={quizForm.time_limit}
                onChange={(e) => setQuizForm({ ...quizForm, time_limit: parseInt(e.target.value) })}
                sx={{ mb: 2 }}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Passing Marks (%)"
                type="number"
                value={quizForm.passing_marks}
                onChange={(e) => setQuizForm({ ...quizForm, passing_marks: parseInt(e.target.value) })}
                sx={{ mb: 2 }}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Start Date"
                type="datetime-local"
                value={quizForm.start_date}
                onChange={(e) => setQuizForm({ ...quizForm, start_date: e.target.value })}
                InputLabelProps={{ shrink: true }}
                sx={{ mb: 2 }}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="End Date"
                type="datetime-local"
                value={quizForm.end_date}
                onChange={(e) => setQuizForm({ ...quizForm, end_date: e.target.value })}
                InputLabelProps={{ shrink: true }}
                sx={{ mb: 2 }}
              />
            </Grid>
            <Grid item xs={12}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={quizForm.shuffle_questions}
                    onChange={(e) => setQuizForm({ ...quizForm, shuffle_questions: e.target.checked })}
                  />
                }
                label="Shuffle Questions"
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={quizForm.shuffle_options}
                    onChange={(e) => setQuizForm({ ...quizForm, shuffle_options: e.target.checked })}
                  />
                }
                label="Shuffle Options"
              />
            </Grid>
            <Grid item xs={12}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Select Questions ({selectedPaper?.extracted_questions?.length || 0} available)
              </Typography>
              <Box sx={{ maxHeight: 300, overflow: 'auto' }}>
                {selectedPaper?.extracted_questions?.map((question, index) => (
                  <FormControlLabel
                    key={index}
                    control={
                      <Checkbox
                        checked={quizForm.selected_questions.includes(question.question_number)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setQuizForm({
                              ...quizForm,
                              selected_questions: [...quizForm.selected_questions, question.question_number]
                            });
                          } else {
                            setQuizForm({
                              ...quizForm,
                              selected_questions: quizForm.selected_questions.filter(q => q !== question.question_number)
                            });
                          }
                        }}
                      />
                    }
                    label={`Question ${question.question_number}: ${question.question_text.substring(0, 50)}...`}
                  />
                ))}
              </Box>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateQuizDialog(false)}>Cancel</Button>
          <Button 
            onClick={handleCreateQuizSubmit} 
            variant="contained"
            disabled={quizForm.selected_questions.length === 0}
          >
            Create Quiz
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default QuestionPaperUpload; 