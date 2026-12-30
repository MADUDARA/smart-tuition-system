import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Card,
  CardContent,
  CardHeader,
  Button,
  Radio,
  RadioGroup,
  FormControlLabel,
  FormControl,
  LinearProgress,
  Alert,
  Chip,
  Paper,
  Grid,
  IconButton,
  CircularProgress,
  Avatar,
  Fade,
  Stack,
  Tooltip,
  useTheme
} from '@mui/material';
import {
  Timer as TimerIcon,
  PlayArrow as PlayIcon,
  Pause as PauseIcon,
  Quiz as QuizIcon,
  School as SchoolIcon,
  Subject as SubjectIcon,
  Group as GroupIcon,
  PictureAsPdf as PdfIcon,
  AutoAwesome as AiIcon,
  FactCheck as SheetIcon,
  ArrowBack as ArrowBackIcon,
  CheckCircleOutline as SubmitIcon
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import PortalPageHeader from '../../components/PortalPageHeader';
import ProtectedVideoWatermark from '../../components/ProtectedVideoWatermark';
import RichExamContent from '../../components/RichExamContent';
import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000';

const getAuthToken = () => sessionStorage.getItem('token') || localStorage.getItem('token');

const resolvePaperFileUrl = (filePath) => {
  if (!filePath) return '';
  if (filePath.startsWith('http://') || filePath.startsWith('https://')) return filePath;
  return `${API_BASE_URL}${filePath.startsWith('/') ? '' : '/'}${filePath}`;
};

const UniformCropImg = ({ src, alt, scale = 0.56, maxHeight, darkMode = false, style = {} }) => {
  const [displayWidth, setDisplayWidth] = useState(null);
  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      onContextMenu={(e) => e.preventDefault()}
      onLoad={(e) => {
        const nw = e.currentTarget.naturalWidth;
        if (nw > 0) setDisplayWidth(Math.round(nw * scale));
      }}
      style={{
        width: displayWidth ? `${displayWidth}px` : 'auto',
        maxWidth: '100%',
        maxHeight: maxHeight || 'none',
        height: 'auto',
        display: 'block',
        mixBlendMode: darkMode ? 'normal' : 'multiply',
        ...style,
      }}
    />
  );
};

const isImageFilePath = (filePath = '') => /\.(png|jpe?g|webp|gif|bmp)$/i.test(filePath);

/**
 * Strips duplicated trailing "(1) ... (2) ... (3) ..." option blocks from question_text
 * when the options array already renders (1)-(5) below, AND strips empty stub "(a)/(b)/(c)/(d)"
 * lines when those labeled structures are already shown inside the diagram SVG.
 */
const stripDuplicateOptionsFromStem = (stemText, options = [], hasDiagramVisual = false) => {
  let raw = String(stemText || '').trim();
  if (!raw) return raw;

  if (hasDiagramVisual) {
    // Remove empty label-only lines like "(a)", "(b)", "(c)", "(d)" when structures are inside the diagram
    const lines = raw.split(/\r?\n/);
    const emptyMarkerLines = lines.filter((l) => /^\s*\([a-eA-E]\)\s*$/.test(l)).length;
    if (emptyMarkerLines >= 2) {
      const filtered = lines.filter((l) => !/^\s*\([a-eA-E]\)\s*$/.test(l)).join('\n').trim();
      if (filtered.length >= 8) raw = filtered;
    }
  }

  if (!Array.isArray(options) || options.length < 3) return raw;
  const hasRealOptions = options.some((o) => {
    const t = String(o?.optionText || o?.text || '').trim();
    return Boolean(o?.option_svg) || (t && !/^Option\s*\(\d\)$/i.test(t));
  });
  if (!hasRealOptions) return raw;

  // 1) Multi-line trailing block starting with "(1) ..." followed by "(2) ..." and "(3) ..."
  const multiLineMatch = raw.match(/(?:\r?\n)\s*\(1\)\s+[\s\S]*$/);
  if (multiLineMatch && /\(2\)\s+/.test(multiLineMatch[0]) && /\(3\)\s+/.test(multiLineMatch[0])) {
    const cleaned = raw.slice(0, multiLineMatch.index).trim();
    if (cleaned.length >= 8) return cleaned;
  }

  // 2) Inline trailing "(1) ... (2) ... (3) ... (4) ... (5) ..." on the last line
  const inlineMatch = raw.match(/\s*\(1\)\s+[^\n]*\(2\)\s+[^\n]*\(3\)\s+[\s\S]*$/);
  if (inlineMatch && inlineMatch.index > 8) {
    const cleaned = raw.slice(0, inlineMatch.index).trim();
    if (cleaned.length >= 8) return cleaned;
  }
  return raw;
};

const normalizeQuestionsForPaper = (paper) => {
  if (!paper) return [];
  if (Array.isArray(paper.extracted_questions) && paper.extracted_questions.length > 0) {
    return paper.extracted_questions;
  }
  if (paper.file_path) {
    const count = Math.min(Math.max(Number(paper.question_count) || 50, 1), 100);
    return Array.from({ length: count }, (_, idx) => ({
      question_number: idx + 1,
      question_text: `Question ${idx + 1} — Refer to the attached A/L MCQ PDF`,
      options: [1, 2, 3, 4, 5].map((n) => ({
        option_number: n,
        text: `Option (${n})`,
        optionText: `Option (${n})`,
      })),
      correct_answer: '',
      unit: 'General',
      requires_pdf_view: true,
    }));
  }
  return [];
};

const isPdfFirstPaper = (paper, questions) => {
  if (!paper?.file_path) return false;
  if (!Array.isArray(questions) || questions.length === 0) return true;
  // If questions have crisp cropped visual question cards, Interactive Mode renders every
  // Sinhala/English question, diagram & graph option natively!
  const hasVisualCards = questions.some((q) => Boolean(q.question_image));
  if (hasVisualCards) return false;
  const placeholderCount = questions.filter((q) => {
    const text = String(q.question_text || q.questionText || '');
    return (
      q.requires_pdf_view ||
      q.source === 'pdf_answer_sheet' ||
      /Refer to the (attached|uploaded).*PDF/i.test(text) ||
      /PDF ප්‍රශ්න පත්‍රය/.test(text)
    );
  }).length;
  return placeholderCount >= Math.ceil(questions.length * 0.6);
};

const detectPaperLanguageLabel = (paper) => {
  const qs = Array.isArray(paper?.extracted_questions) ? paper.extracted_questions : [];
  const sampleText = `${paper?.title || ''} ${qs.slice(0, 5).map((q) => q.question_text || q.questionText || '').join(' ')}`;
  const hasSinhala = /[\u0D80-\u0DFF]/.test(sampleText);
  const hasEnglish = /[A-Za-z]{4,}/.test(qs.slice(0, 5).map((q) => q.question_text || q.questionText || '').join(' '));
  if (hasSinhala && hasEnglish) return 'Sinhala & English';
  if (hasSinhala) return 'සිංහල (Sinhala)';
  return 'English / A/L';
};

const MCQSpeedTest = () => {
  const { darkMode } = useThemeContext();
  const theme = useTheme();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const autoStartedRef = useRef(false);

  const [mcqPapers, setMcqPapers] = useState([]);
  const [selectedPaper, setSelectedPaper] = useState(null);
  const [activeQuestions, setActiveQuestions] = useState([]);
  const [viewMode, setViewMode] = useState('interactive'); // 'interactive' (Digital Q&A) | 'pdf' (PDF + Answer Sheet)
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [isTestActive, setIsTestActive] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [testStartTime, setTestStartTime] = useState(null);
  const [testEndTime, setTestEndTime] = useState(null);
  const [analyticsResults, setAnalyticsResults] = useState(null);

  const handleBackToClass = () => {
    const backClassId =
      searchParams.get('classId') ||
      selectedPaper?.class_id ||
      selectedPaper?.class?.class_id;
    if (backClassId) {
      navigate(`/student/classes/${encodeURIComponent(backClassId)}?tab=mcq`, { replace: true });
    } else {
      navigate('/student/classes', { replace: true });
    }
  };

  useEffect(() => {
    const requestedPaperId = searchParams.get('paperId');
    if (!requestedPaperId) {
      navigate('/student/classes', { replace: true });
      return;
    }
    fetchMCQPapers();
  }, []);

  // Sync the active MCQ paper's class screenshot & recording permissions with StudentProtectionGuard
  useEffect(() => {
    const cls = selectedPaper?.class;
    if (!cls) return;
    const nextPermissions = {
      classId: cls.class_id || selectedPaper.class_id || null,
      allowScreenshots: Boolean(cls.allow_student_screenshots),
      allowRecording: Boolean(cls.allow_student_recording),
      teacherName: cls.teacher_name || '',
    };
    window.__studentClassProtection = nextPermissions;
    window.dispatchEvent(new CustomEvent('student-class-protection-change', { detail: nextPermissions }));
  }, [selectedPaper]);

  useEffect(() => {
    return () => {
      const resetPermissions = { classId: null, allowScreenshots: false, allowRecording: false, teacherName: '' };
      window.__studentClassProtection = resetPermissions;
      window.dispatchEvent(new CustomEvent('student-class-protection-change', { detail: resetPermissions }));
    };
  }, []);

  useEffect(() => {
    if (loading || autoStartedRef.current || mcqPapers.length === 0) return;
    const requestedPaperId = searchParams.get('paperId');
    const requestedMode = searchParams.get('mode');
    if (requestedPaperId) {
      const matched = mcqPapers.find((p) => String(p.id) === String(requestedPaperId));
      if (matched) {
        autoStartedRef.current = true;
        startTest(matched, requestedMode === 'pdf' || requestedMode === 'interactive' ? requestedMode : undefined);
      }
    }
  }, [loading, mcqPapers, searchParams]);

  useEffect(() => {
    let timer;
    if (isTestActive && !isPaused && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            handleTestComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isTestActive, isPaused, timeLeft]);

  const initializePaperSession = (paper, preferredMode) => {
    const normalizedQs = normalizeQuestionsForPaper(paper);
    const hasFile = Boolean(paper?.file_path);
    let initialMode = preferredMode;
    if (initialMode === 'pdf' && !hasFile) {
      initialMode = 'interactive';
    }
    if (!initialMode) {
      initialMode = isPdfFirstPaper(paper, normalizedQs) ? 'pdf' : 'interactive';
    }

    setSelectedPaper(paper);
    setActiveQuestions(normalizedQs);
    setViewMode(initialMode);
    setCurrentQuestionIndex(0);
    setAnswers({});
    setTimeLeft(paper.time_limit || 3600);
    setIsTestActive(true);
    setIsPaused(false);
    setShowResults(false);
    setAnalyticsResults(null);
    setTestStartTime(new Date());
    setTestEndTime(null);
  };

  const fetchMCQPapers = async () => {
    try {
      setLoading(true);
      const token = getAuthToken();

      const response = await axios.get('http://localhost:5000/api/question-papers/student', {
        headers: { 'Authorization': `Bearer ${token}` },
        params: { _t: Date.now() }
      });
      const list = Array.isArray(response.data) ? response.data : [];
      setMcqPapers(list);
      setError(null);

      const requestedPaperId = searchParams.get('paperId');
      const requestedMode = searchParams.get('mode');
      if (requestedPaperId) {
        const matched = list.find((p) => String(p.id) === String(requestedPaperId));
        if (matched) {
          autoStartedRef.current = true;
          initializePaperSession(
            matched,
            requestedMode === 'pdf' || requestedMode === 'interactive' ? requestedMode : undefined
          );
        } else {
          setError('This MCQ question paper was not found or is no longer available.');
        }
      }
    } catch (error) {
      setError('Failed to load MCQ question paper. Please try again.');
      console.error('Error fetching MCQ papers:', error);
    } finally {
      setLoading(false);
    }
  };

  const startTest = async (paper, preferredMode) => {
    let freshPaper = paper;
    try {
      const token = getAuthToken();
      if (token && paper?.id) {
        const latestRes = await axios.get('http://localhost:5000/api/question-papers/student', {
          headers: { 'Authorization': `Bearer ${token}` },
          params: { _t: Date.now() }
        });
        if (Array.isArray(latestRes.data)) {
          setMcqPapers(latestRes.data);
          const found = latestRes.data.find((p) => String(p.id) === String(paper.id));
          if (found) freshPaper = found;
        }
      }
    } catch {
      // Fallback gracefully to passed paper object
    }
    initializePaperSession(freshPaper, preferredMode);
  };

  const handleAnswerSelect = (questionIndex, answer) => {
    setAnswers(prev => ({
      ...prev,
      [questionIndex]: String(answer)
    }));
  };

  const handleNextQuestion = () => {
    if (currentQuestionIndex < activeQuestions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    }
  };

  const handlePreviousQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    }
  };

  const handlePauseTest = () => {
    setIsPaused(true);
  };

  const handleResumeTest = () => {
    setIsPaused(false);
  };

  const handleTestComplete = async () => {
    if (submitting) return;
    const endNow = new Date();
    setSubmitting(true);
    setIsTestActive(false);
    setTestEndTime(endNow);
    
    try {
      const token = getAuthToken();
      const timeTakenSeconds = testStartTime ? Math.max(1, Math.round((endNow - testStartTime) / 1000)) : 0;
      const response = await axios.post('http://localhost:5000/api/question-papers/submit-results', {
        paper_id: selectedPaper.id,
        answers: answers,
        time_taken: timeTakenSeconds,
        start_time: testStartTime,
        end_time: endNow
      }, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      setAnalyticsResults(response.data);
      setShowResults(true);
    } catch (error) {
      console.error('Error submitting results:', error);
      setShowResults(true); // Still show local results
    } finally {
      setSubmitting(false);
    }
  };

  const calculateResults = () => {
    if (!selectedPaper || !activeQuestions || activeQuestions.length === 0) return null;

    let correctAnswers = 0;
    let totalQuestions = activeQuestions.length;
    let gradedQuestions = 0;
    let answeredQuestions = 0;

    activeQuestions.forEach((question, index) => {
      const rawCorrect = question.correctAnswer ?? question.correct_answer;
      const cleanCorrect = rawCorrect !== undefined && rawCorrect !== null ? String(rawCorrect).trim().toUpperCase() : '';
      const hasKey = cleanCorrect !== '';
      if (hasKey) gradedQuestions++;
      const studentAns = answers[index] !== undefined ? String(answers[index]).trim() : '';
      if (studentAns !== '') {
        answeredQuestions++;
      }
      if (hasKey) {
        if (cleanCorrect === 'ALL') {
          correctAnswers++;
        } else if (studentAns !== '' && cleanCorrect.split('/').map((s) => s.trim()).includes(studentAns)) {
          correctAnswers++;
        }
      }
    });

    const denominator = gradedQuestions > 0 ? gradedQuestions : totalQuestions;
    const score = denominator > 0 ? Math.round((correctAnswers / denominator) * 100) : 0;
    const timeTaken = testStartTime && testEndTime
      ? Math.max(0, Math.round((testEndTime - testStartTime) / 1000))
      : 0;

    return {
      correctAnswers,
      totalQuestions,
      gradedQuestions,
      answeredQuestions,
      score,
      timeTaken,
      answers
    };
  };

  const formatTime = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const currentQuestion = activeQuestions?.[currentQuestionIndex];
  const answeredCount = Object.values(answers).filter((v) => v !== undefined && String(v).trim() !== '').length;

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  if (isTestActive && selectedPaper) {
    const totalQs = activeQuestions.length || 1;
    const progress = (answeredCount / totalQs) * 100;
    const paperFileUrl = resolvePaperFileUrl(selectedPaper.file_path);
    const hasPaperFile = Boolean(paperFileUrl);
    const isPaperImage = isImageFilePath(selectedPaper.file_path || '');

    return (
      <Box sx={{ p: { xs: 1.5, md: 3 } }}>
        {/* Test Header with Dual-Mode Switcher */}
        <Paper
          sx={{
            p: { xs: 2, md: 2.5 },
            mb: 2.5,
            borderRadius: 3,
            backgroundColor: darkMode ? '#1a1a1a' : '#f8fafc',
            border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
              <IconButton
                size="small"
                onClick={handleBackToClass}
                title="Back to Class MCQ Papers"
                sx={{ border: `1px solid ${darkMode ? '#334155' : '#cbd5e1'}` }}
              >
                <ArrowBackIcon fontSize="small" />
              </IconButton>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 800, color: darkMode ? '#ffffff' : '#0f172a', lineHeight: 1.2 }}>
                  {selectedPaper.title}
                </Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 0.5 }} flexWrap="wrap" useFlexGap>
                  <Chip size="small" label={detectPaperLanguageLabel(selectedPaper)} color="info" variant="outlined" />
                  <Chip size="small" label={`${answeredCount} / ${activeQuestions.length} Answered`} color={answeredCount === activeQuestions.length ? 'success' : 'default'} />
                </Stack>
              </Box>
            </Box>

            {/* Dual Mode Switcher */}
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
              <Box
                sx={{
                  display: 'inline-flex',
                  p: 0.5,
                  borderRadius: '12px',
                  backgroundColor: darkMode ? '#0f172a' : '#e2e8f0',
                }}
              >
                <Button
                  size="small"
                  variant={viewMode === 'interactive' ? 'contained' : 'text'}
                  startIcon={<AiIcon fontSize="small" />}
                  onClick={() => setViewMode('interactive')}
                  sx={{
                    borderRadius: '9px',
                    textTransform: 'none',
                    fontWeight: 700,
                    px: 1.5,
                    color: viewMode === 'interactive' ? '#fff' : (darkMode ? '#cbd5e1' : '#334155'),
                  }}
                >
                  Digital Q&A
                </Button>
                <Tooltip title={hasPaperFile ? 'Read original Sinhala/English PDF & mark Digital Answer Sheet' : 'No PDF file attached to this paper'}>
                  <span>
                    <Button
                      size="small"
                      disabled={!hasPaperFile}
                      variant={viewMode === 'pdf' ? 'contained' : 'text'}
                      color="error"
                      startIcon={<PdfIcon fontSize="small" />}
                      onClick={() => setViewMode('pdf')}
                      sx={{
                        borderRadius: '9px',
                        textTransform: 'none',
                        fontWeight: 700,
                        px: 1.5,
                        color: viewMode === 'pdf' ? '#fff' : (darkMode ? '#cbd5e1' : '#334155'),
                      }}
                    >
                      View PDF + Answer Sheet
                    </Button>
                  </span>
                </Tooltip>
              </Box>

              <Chip
                icon={<TimerIcon />}
                label={formatTime(timeLeft)}
                color={timeLeft < 300 ? 'error' : 'primary'}
                variant="outlined"
                sx={{ fontWeight: 700, fontSize: '0.95rem' }}
              />
              {isPaused ? (
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<PlayIcon />}
                  onClick={handleResumeTest}
                  color="success"
                  sx={{ textTransform: 'none', fontWeight: 700, borderRadius: 2 }}
                >
                  Resume
                </Button>
              ) : (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<PauseIcon />}
                  onClick={handlePauseTest}
                  sx={{ textTransform: 'none', fontWeight: 700, borderRadius: 2 }}
                >
                  Pause
                </Button>
              )}
              <Button
                size="small"
                variant="contained"
                color="success"
                startIcon={<SubmitIcon />}
                onClick={handleTestComplete}
                disabled={submitting}
                sx={{ textTransform: 'none', fontWeight: 700, borderRadius: 2 }}
              >
                {submitting ? 'Submitting...' : 'Submit Test'}
              </Button>
            </Stack>
          </Box>

          <LinearProgress
            variant="determinate"
            value={progress}
            sx={{ height: 8, borderRadius: 4 }}
          />
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 0.75 }}>
            <Typography variant="caption" sx={{ color: darkMode ? '#94a3b8' : '#64748b', fontWeight: 600 }}>
              {viewMode === 'pdf'
                ? 'Split-Screen A/L Exam Mode — Read the protected paper on the left and mark your answers on the Digital OMR Sheet on the right'
                : `Question ${currentQuestionIndex + 1} of ${activeQuestions.length}`}
            </Typography>
            <Typography variant="caption" sx={{ color: darkMode ? '#94a3b8' : '#64748b', fontWeight: 600 }}>
              {Math.round(progress)}% Answered
            </Typography>
          </Box>
        </Paper>

        {isPaused ? (
          <Paper sx={{ p: 6, textAlign: 'center', borderRadius: 3 }}>
            <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
              Test Paused
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Your answers and remaining time ({formatTime(timeLeft)}) are safely saved.
            </Typography>
            <Button variant="contained" color="success" startIcon={<PlayIcon />} onClick={handleResumeTest}>
              Resume Test
            </Button>
          </Paper>
        ) : viewMode === 'pdf' && hasPaperFile ? (
          /* SPLIT-SCREEN MODE: Protected PDF Viewer + Digital OMR Answer Sheet */
          <Grid container spacing={2}>
            <Grid item xs={12} md={7} lg={7.5}>
              <Paper
                onContextMenu={(e) => e.preventDefault()}
                sx={{
                  position: 'relative',
                  height: { xs: '55vh', md: '72vh' },
                  minHeight: 500,
                  borderRadius: 3,
                  overflow: 'hidden',
                  border: `1px solid ${darkMode ? '#334155' : '#cbd5e1'}`,
                  backgroundColor: darkMode ? '#0f172a' : '#ffffff',
                  userSelect: 'none',
                }}
              >
                {isPaperImage ? (
                  <Box sx={{ width: '100%', height: '100%', overflow: 'auto', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', p: 1 }}>
                    <img
                      src={paperFileUrl}
                      alt={selectedPaper.title}
                      draggable={false}
                      onContextMenu={(e) => e.preventDefault()}
                      style={{ maxWidth: '100%', height: 'auto', display: 'block', borderRadius: 8 }}
                    />
                  </Box>
                ) : (
                  <iframe
                    src={`${paperFileUrl}#toolbar=0&navpanes=0`}
                    title={selectedPaper.title}
                    width="100%"
                    height="100%"
                    style={{ border: 0, display: 'block' }}
                  />
                )}
                <ProtectedVideoWatermark active showBadge />
              </Paper>
            </Grid>

            <Grid item xs={12} md={5} lg={4.5}>
              <Paper
                sx={{
                  height: { xs: 'auto', md: '72vh' },
                  minHeight: 500,
                  display: 'flex',
                  flexDirection: 'column',
                  borderRadius: 3,
                  overflow: 'hidden',
                  border: `1px solid ${darkMode ? '#334155' : '#cbd5e1'}`,
                  backgroundColor: darkMode ? '#1e293b' : '#ffffff',
                }}
              >
                <Box
                  sx={{
                    p: 2,
                    borderBottom: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <SheetIcon color="primary" fontSize="small" />
                    <Box>
                      <Typography variant="subtitle1" sx={{ fontWeight: 800, lineHeight: 1.2 }}>
                        Digital Answer Sheet
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Click (1)–(5) to mark each Sri Lankan A/L MCQ
                      </Typography>
                    </Box>
                  </Box>
                  <Chip
                    size="small"
                    color={answeredCount === activeQuestions.length ? 'success' : 'primary'}
                    label={`${answeredCount}/${activeQuestions.length}`}
                    sx={{ fontWeight: 700 }}
                  />
                </Box>

                <Box sx={{ flex: 1, overflowY: 'auto', p: 1.5 }}>
                  <Stack spacing={1}>
                    {activeQuestions.map((q, idx) => {
                      const qNum = q.questionNumber || q.question_number || idx + 1;
                      const selectedVal = answers[idx] ? String(answers[idx]) : '';
                      const optionNums = (Array.isArray(q.options) && q.options.length > 0)
                        ? q.options.map((o, oi) => String(o.optionNumber || o.option_number || oi + 1))
                        : ['1', '2', '3', '4', '5'];
                      const isActiveRow = idx === currentQuestionIndex;

                      return (
                        <Box
                          key={idx}
                          onClick={() => setCurrentQuestionIndex(idx)}
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 1,
                            px: 1.5,
                            py: 1,
                            borderRadius: 2,
                            cursor: 'pointer',
                            border: '1px solid',
                            borderColor: isActiveRow
                              ? theme.palette.primary.main
                              : selectedVal
                                ? (darkMode ? 'rgba(34,197,94,0.4)' : '#bbf7d0')
                                : (darkMode ? '#334155' : '#e2e8f0'),
                            backgroundColor: isActiveRow
                              ? (darkMode ? 'rgba(59,130,246,0.12)' : '#eff6ff')
                              : selectedVal
                                ? (darkMode ? 'rgba(34,197,94,0.08)' : '#f0fdf4')
                                : 'transparent',
                          }}
                        >
                          <Box sx={{ minWidth: 52 }}>
                            <Typography variant="body2" sx={{ fontWeight: 800, color: darkMode ? '#f8fafc' : '#0f172a' }}>
                              Q{String(qNum).padStart(2, '0')}
                            </Typography>
                            {(q.unit || q.unitName) && (q.unit || q.unitName) !== 'General' && (
                              <Typography variant="caption" noWrap sx={{ display: 'block', maxWidth: 90, color: 'text.secondary', fontSize: '0.68rem' }}>
                                {q.unit || q.unitName}
                              </Typography>
                            )}
                          </Box>

                          <Stack direction="row" spacing={0.75}>
                            {optionNums.map((optNum) => {
                              const isChosen = selectedVal === optNum;
                              return (
                                <Button
                                  key={optNum}
                                  size="small"
                                  variant={isChosen ? 'contained' : 'outlined'}
                                  color={isChosen ? 'primary' : 'inherit'}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCurrentQuestionIndex(idx);
                                    handleAnswerSelect(idx, optNum);
                                  }}
                                  sx={{
                                    minWidth: 34,
                                    height: 32,
                                    p: 0,
                                    borderRadius: '50%',
                                    fontWeight: 800,
                                    fontSize: '0.8rem',
                                    borderColor: isChosen ? undefined : (darkMode ? '#475569' : '#cbd5e1'),
                                  }}
                                >
                                  {optNum}
                                </Button>
                              );
                            })}
                          </Stack>
                        </Box>
                      );
                    })}
                  </Stack>
                </Box>

                <Box
                  sx={{
                    p: 1.5,
                    borderTop: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                    backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 1,
                  }}
                >
                  <Typography variant="caption" color="text.secondary">
                    Unanswered: {activeQuestions.length - answeredCount}
                  </Typography>
                  <Button
                    variant="contained"
                    color="success"
                    startIcon={<SubmitIcon />}
                    onClick={handleTestComplete}
                    disabled={submitting}
                    sx={{ textTransform: 'none', fontWeight: 700, borderRadius: 2 }}
                  >
                    {submitting ? 'Submitting...' : 'Finish & Grade Test'}
                  </Button>
                </Box>
              </Paper>
            </Grid>
          </Grid>
        ) : (
          /* DIGITAL TYPING MODE (100% Pure Digital Sinhala/English + LaTeX + Clean Vector SVG Diagrams — Zero PDF Screenshots!) */
          <>
            {currentQuestion && (() => {
              // Pure digital vector SVG options (never show PDF cropped screenshots!)
              const hasVisualGraphOptions =
                Array.isArray(currentQuestion.options) &&
                currentQuestion.options.some((o) => Boolean(o.option_svg));
              // Allow teacher hand-drawn pad diagrams (/drawn/) or pure vector diagram_svg — never raw PDF screenshots
              const drawnPadImage =
                currentQuestion.diagram_image && String(currentQuestion.diagram_image).includes('/drawn/')
                  ? resolvePaperFileUrl(currentQuestion.diagram_image)
                  : '';
              const hasDiagramFigure = Boolean(currentQuestion.diagram_svg || drawnPadImage);
              const qText = stripDuplicateOptionsFromStem(
                currentQuestion.questionText || currentQuestion.question_text || '',
                currentQuestion.options,
                hasDiagramFigure
              );

              return (
                <Card
                  sx={{
                    mb: 3,
                    borderRadius: 3,
                    backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                    border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                    boxShadow: darkMode ? 'none' : '0 4px 18px rgba(15,23,42,0.04)',
                  }}
                >
                  <CardContent sx={{ p: { xs: 2, md: 3 } }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2.5 }}>
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Chip
                          label={`Question ${currentQuestion.questionNumber || currentQuestion.question_number || currentQuestionIndex + 1}`}
                          color="primary"
                          sx={{ fontWeight: 800 }}
                        />
                        {(currentQuestion.unit || currentQuestion.unitName) && (
                          <Chip
                            size="small"
                            variant="outlined"
                            color="info"
                            label={currentQuestion.unit || currentQuestion.unitName}
                          />
                        )}
                        {(currentQuestion.has_diagram || hasDiagramFigure || hasVisualGraphOptions) && (
                          <Chip
                            size="small"
                            label="Digital Diagram / Graph"
                            sx={{ fontWeight: 700, backgroundColor: 'rgba(139,92,246,0.14)', color: '#7C3AED' }}
                          />
                        )}
                      </Stack>
                      <Stack direction="row" spacing={1} alignItems="center">
                        {hasPaperFile && (
                          <Button
                            size="small"
                            variant="outlined"
                            color="error"
                            startIcon={<PdfIcon fontSize="small" />}
                            onClick={() => setViewMode('pdf')}
                            sx={{ textTransform: 'none', fontWeight: 700, borderRadius: 2 }}
                          >
                            Open Full PDF
                          </Button>
                        )}
                      </Stack>
                    </Box>

                    {/* 1) Uniform Typed Question Stem + Digital Vector SVG Diagram */}
                    <Box sx={{ position: 'relative', mb: 3, color: darkMode ? '#ffffff' : '#0f172a' }}>
                      <RichExamContent
                        text={qText}
                        imageUrl={drawnPadImage}
                        svg={currentQuestion.diagram_svg}
                        darkMode={darkMode}
                        variant="h6"
                        sx={{ fontWeight: 600 }}
                      />
                    </Box>

                    {/* 2) Uniform Clickable Digital Answer Options (1)-(5) */}
                    {hasVisualGraphOptions ? (() => {
                      // Wide horizontal structures (e.g. paired organic formulas with viewBox aspect >= 2.2)
                      // render in a spacious 2-column exam grid (just like the official A/L paper) so every
                      // subscript & bond is crisp and large; compact square graphs stay 3-per-row.
                      const hasWideOptionSvgs = (currentQuestion.options || []).some((opt) => {
                        const m = String(opt.option_svg || '').match(/viewBox\s*=\s*["'][\d.]+\s+[\d.]+\s+([\d.]+)\s+([\d.]+)["']/i);
                        return m && Number(m[2]) > 0 && (Number(m[1]) / Number(m[2])) >= 2.2;
                      });
                      return (
                      <Grid container spacing={1.75}>
                        {currentQuestion.options?.map((option, optionIndex) => {
                          const optNum = String(option.optionNumber || option.option_number || (optionIndex + 1));
                          const optLabel = option.optionText || option.text || '';
                          const isSelected = String(answers[currentQuestionIndex] || '') === optNum;
                          return (
                            <Grid item xs={12} sm={6} md={hasWideOptionSvgs ? 6 : 4} key={optionIndex}>
                              <Paper
                                elevation={0}
                                onClick={() => handleAnswerSelect(currentQuestionIndex, optNum)}
                                sx={{
                                  position: 'relative',
                                  p: hasWideOptionSvgs ? 1.75 : 1.5,
                                  borderRadius: 2.5,
                                  cursor: 'pointer',
                                  height: '100%',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 1.25,
                                  transition: 'all 0.15s ease',
                                  border: isSelected ? `2px solid ${theme.palette.primary.main}` : `1.5px solid ${darkMode ? '#334155' : '#cbd5e1'}`,
                                  backgroundColor: isSelected
                                    ? (darkMode ? 'rgba(59,130,246,0.18)' : '#eff6ff')
                                    : (darkMode ? '#1e293b' : '#ffffff'),
                                  '&:hover': { borderColor: theme.palette.primary.main },
                                }}
                              >
                                <RichExamContent
                                  text={option.option_svg ? '' : optLabel}
                                  svg={option.option_svg}
                                  darkMode={darkMode}
                                  compact
                                  sx={{ display: 'flex', justifyContent: 'center', width: '100%' }}
                                />
                                <Chip
                                  size="small"
                                  label={`(${optNum})`}
                                  color={isSelected ? 'primary' : 'default'}
                                  sx={{ fontWeight: 800, px: 0.75 }}
                                />
                              </Paper>
                            </Grid>
                          );
                        })}
                      </Grid>
                      );
                    })() : Array.isArray(currentQuestion.option_headers) && currentQuestion.option_headers.length >= 2 ? (
                      /* Aligned Tabular MCQ Options with Column Headers (e.g., Q14 & Q25) */
                      (() => {
                        const headers = currentQuestion.option_headers;
                        const colCount = headers.length;
                        const isOrbitalOptions = (currentQuestion.options || []).some((opt) =>
                          /\[\[(?:ORBITAL|OBOX):/i.test(String(opt.optionText || opt.text || ''))
                        );
                        const gridTemplate = isOrbitalOptions
                          ? `68px ${headers.map((_, hi) => (hi === 0 ? 'minmax(110px, 0.8fr)' : 'minmax(170px, 1.4fr)')).join(' ')}`
                          : colCount === 2
                            ? '68px minmax(180px, 1.8fr) minmax(110px, 1fr)'
                            : colCount === 3
                              ? '68px minmax(240px, 2.6fr) minmax(90px, 0.9fr) minmax(120px, 1.1fr)'
                              : `68px repeat(${colCount}, minmax(95px, 1fr))`;

                        return (
                          <Box sx={{ width: '100%', overflowX: 'auto' }}>
                            <Box sx={{ minWidth: isOrbitalOptions ? 360 : (colCount >= 3 ? 600 : 420), maxWidth: isOrbitalOptions ? 560 : '100%' }}>
                              {/* Column Headers Row */}
                              <Box
                                sx={{
                                  display: 'grid',
                                  gridTemplateColumns: gridTemplate,
                                  alignItems: 'center',
                                  gap: 1.5,
                                  px: 1.75,
                                  py: 1.15,
                                  mb: 1,
                                  borderRadius: 2,
                                  backgroundColor: darkMode ? 'rgba(30, 41, 59, 0.9)' : '#F1F5F9',
                                  border: `1px solid ${darkMode ? '#334155' : '#CBD5E1'}`,
                                }}
                              >
                                <Typography variant="caption" sx={{ fontWeight: 800, color: darkMode ? '#94A3B8' : '#475569' }}>
                                  #
                                </Typography>
                                {headers.map((h, hi) => (
                                  <Box
                                    key={hi}
                                    sx={{
                                      textAlign: isOrbitalOptions ? 'center' : (hi === 0 ? 'left' : 'center'),
                                      fontWeight: 800,
                                      fontSize: '0.88rem',
                                      color: darkMode ? '#F8FAFC' : '#0F172A',
                                    }}
                                  >
                                    <RichExamContent text={h} darkMode={darkMode} variant="body2" compact sx={{ fontWeight: 800 }} />
                                  </Box>
                                ))}
                              </Box>

                              {/* Clickable Aligned Option Rows */}
                              <Stack spacing={1}>
                                {currentQuestion.options?.map((option, optionIndex) => {
                                  const optNum = String(option.optionNumber || option.option_number || (optionIndex + 1));
                                  const optLabel = String(option.optionText || option.text || `Option (${optNum})`);
                                  const rawCells = optLabel.split(/\s*\|\s*/);
                                  const cells = Array.from({ length: colCount }, (_, ci) => rawCells[ci] || '');
                                  const isSelected = String(answers[currentQuestionIndex] || '') === optNum;

                                  return (
                                    <Box
                                      key={optionIndex}
                                      onClick={() => handleAnswerSelect(currentQuestionIndex, optNum)}
                                      sx={{
                                        display: 'grid',
                                        gridTemplateColumns: gridTemplate,
                                        alignItems: 'center',
                                        gap: 1.5,
                                        px: 1.75,
                                        py: 1.1,
                                        borderRadius: 2.5,
                                        cursor: 'pointer',
                                        transition: 'all 0.15s ease',
                                        border: '1.5px solid',
                                        borderColor: isSelected
                                          ? theme.palette.primary.main
                                          : (darkMode ? '#334155' : '#e2e8f0'),
                                        backgroundColor: isSelected
                                          ? (darkMode ? 'rgba(59,130,246,0.16)' : '#eff6ff')
                                          : 'transparent',
                                        '&:hover': {
                                          borderColor: theme.palette.primary.main,
                                          backgroundColor: darkMode ? '#262626' : '#f8fafc',
                                        },
                                      }}
                                    >
                                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                        <Radio
                                          checked={isSelected}
                                          size="small"
                                          sx={{ p: 0.25 }}
                                          onChange={() => handleAnswerSelect(currentQuestionIndex, optNum)}
                                        />
                                        <Typography component="span" sx={{ fontWeight: 800, color: isSelected ? theme.palette.primary.main : 'inherit' }}>
                                          ({optNum})
                                        </Typography>
                                      </Box>
                                      {cells.map((cell, ci) => (
                                        <Box
                                          key={ci}
                                          sx={{
                                            textAlign: isOrbitalOptions ? 'center' : (ci === 0 ? 'left' : 'center'),
                                            overflowX: 'auto',
                                          }}
                                        >
                                          <RichExamContent
                                            text={cell}
                                            darkMode={darkMode}
                                            variant="body1"
                                            compact
                                            sx={{ fontWeight: isSelected ? 700 : 500 }}
                                          />
                                        </Box>
                                      ))}
                                    </Box>
                                  );
                                })}
                              </Stack>
                            </Box>
                          </Box>
                        );
                      })()
                    ) : (
                      <FormControl component="fieldset" sx={{ width: '100%' }}>
                        <RadioGroup
                          value={answers[currentQuestionIndex] || ''}
                          onChange={(e) => handleAnswerSelect(currentQuestionIndex, e.target.value)}
                        >
                          {currentQuestion.options?.map((option, optionIndex) => {
                            const optNum = String(option.optionNumber || option.option_number || (optionIndex + 1));
                            const optLabel = option.optionText || option.text || `Option (${optNum})`;
                            const isSelected = String(answers[currentQuestionIndex] || '') === optNum;
                            return (
                              <FormControlLabel
                                key={optionIndex}
                                value={optNum}
                                control={<Radio />}
                                label={
                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 0.35, width: '100%' }}>
                                    <Typography component="span" sx={{ fontWeight: 800, minWidth: 30, color: isSelected ? theme.palette.primary.main : 'inherit' }}>
                                      ({optNum})
                                    </Typography>
                                    <RichExamContent
                                      text={optLabel}
                                      darkMode={darkMode}
                                      variant="body1"
                                      compact
                                      sx={{ fontWeight: isSelected ? 700 : 500 }}
                                    />
                                  </Box>
                                }
                                sx={{
                                  mx: 0,
                                  my: 0.75,
                                  px: 1.75,
                                  py: 1,
                                  borderRadius: 2.5,
                                  transition: 'all 0.15s ease',
                                  border: '1.5px solid',
                                  borderColor: isSelected
                                    ? theme.palette.primary.main
                                    : (darkMode ? '#334155' : '#e2e8f0'),
                                  backgroundColor: isSelected
                                    ? (darkMode ? 'rgba(59,130,246,0.14)' : '#eff6ff')
                                    : 'transparent',
                                  '&:hover': {
                                    borderColor: theme.palette.primary.main,
                                    backgroundColor: darkMode ? '#262626' : '#f8fafc'
                                  }
                                }}
                              />
                            );
                          })}
                        </RadioGroup>
                      </FormControl>
                    )}
                  </CardContent>
                </Card>
              );
            })()}

            {/* Navigation */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
              <Button
                variant="outlined"
                onClick={handlePreviousQuestion}
                disabled={currentQuestionIndex === 0}
                sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700 }}
              >
                Previous
              </Button>
              
              <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 680 }}>
                {activeQuestions.map((_, index) => {
                  const isCurrent = index === currentQuestionIndex;
                  const isAnswered = Boolean(answers[index]);
                  return (
                    <IconButton
                      key={index}
                      size="small"
                      onClick={() => setCurrentQuestionIndex(index)}
                      sx={{
                        width: 34,
                        height: 34,
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        border: isCurrent ? `2px solid ${theme.palette.primary.main}` : '1px solid transparent',
                        backgroundColor: isAnswered ? '#22c55e' : (darkMode ? '#334155' : '#e2e8f0'),
                        color: isAnswered ? 'white' : (darkMode ? '#f8fafc' : '#0f172a'),
                        '&:hover': {
                          backgroundColor: isAnswered ? '#16a34a' : (darkMode ? '#475569' : '#cbd5e1')
                        }
                      }}
                    >
                      {index + 1}
                    </IconButton>
                  );
                })}
              </Box>

              {currentQuestionIndex === activeQuestions.length - 1 ? (
                <Button
                  variant="contained"
                  color="success"
                  onClick={handleTestComplete}
                  disabled={submitting}
                  sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700 }}
                >
                  {submitting ? 'Submitting...' : 'Finish Test'}
                </Button>
              ) : (
                <Button
                  variant="contained"
                  onClick={handleNextQuestion}
                  sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700 }}
                >
                  Next
                </Button>
              )}
            </Box>
          </>
        )}
      </Box>
    );
  }

  if (showResults && selectedPaper) {
    const results = calculateResults() || {
      correctAnswers: 0,
      totalQuestions: activeQuestions.length,
      gradedQuestions: 0,
      answeredQuestions: 0,
      score: 0,
      timeTaken: 0,
      answers,
    };
    const safeTotal = results.totalQuestions || 1;
    const incorrectCount = Math.max(0, results.answeredQuestions - results.correctAnswers);
    const unansweredCount = Math.max(0, results.totalQuestions - results.answeredQuestions);

    return (
      <Box sx={{ p: 3 }}>
        <Card sx={{ backgroundColor: darkMode ? '#1a1a1a' : '#ffffff', borderRadius: 3 }}>
          <CardContent>
            <Typography variant="h4" sx={{ mb: 1, fontWeight: 800, color: darkMode ? '#ffffff' : '#2c3e50' }}>
              Test Results — {selectedPaper.title}
            </Typography>
            {results.gradedQuestions < results.totalQuestions && (
              <Alert severity="info" sx={{ mb: 2.5, borderRadius: 2 }}>
                {results.gradedQuestions === 0
                  ? 'Your answers have been recorded! The teacher has not yet published the answer key for this paper, so auto-scoring will apply once answers are saved.'
                  : `${results.gradedQuestions} of ${results.totalQuestions} questions have verified answer keys set by the teacher.`}
              </Alert>
            )}
            
            <Grid container spacing={3}>
              <Grid item xs={12} md={3}>
                <Paper sx={{ p: 2, textAlign: 'center' }}>
                  <Typography variant="h3" color="primary">
                    {analyticsResults?.overall_score ?? results.score}%
                  </Typography>
                  <Typography variant="h6">Overall Score</Typography>
                </Paper>
              </Grid>
              <Grid item xs={12} md={3}>
                <Paper sx={{ p: 2, textAlign: 'center' }}>
                  <Typography variant="h3" color="secondary">
                    {results.correctAnswers}/{results.totalQuestions}
                  </Typography>
                  <Typography variant="h6">Correct Answers</Typography>
                </Paper>
              </Grid>
              <Grid item xs={12} md={3}>
                <Paper sx={{ p: 2, textAlign: 'center' }}>
                  <Typography variant="h3" color="info">
                    {incorrectCount}
                  </Typography>
                  <Typography variant="h6">Incorrect Answers</Typography>
                </Paper>
              </Grid>
              <Grid item xs={12} md={3}>
                <Paper sx={{ p: 2, textAlign: 'center' }}>
                  <Typography variant="h3" color="warning">
                    {unansweredCount}
                  </Typography>
                  <Typography variant="h6">Unanswered</Typography>
                </Paper>
              </Grid>
            </Grid>

            {/* Answer Distribution Chart */}
            <Box sx={{ mt: 3 }}>
              <Typography variant="h6" sx={{ mb: 2, color: darkMode ? '#ffffff' : '#2c3e50' }}>
                Answer Distribution
              </Typography>
              <Paper sx={{ p: 2, backgroundColor: darkMode ? '#2a2a2a' : '#f8f9fa' }}>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={4}>
                    <Box sx={{ textAlign: 'center' }}>
                      <Typography variant="h4" color="success.main">
                        {results.correctAnswers}
                      </Typography>
                      <Typography variant="body2" color="success.main">
                        Correct ({Math.round((results.correctAnswers / safeTotal) * 100)}%)
                      </Typography>
                      <LinearProgress 
                        variant="determinate" 
                        value={(results.correctAnswers / safeTotal) * 100} 
                        color="success"
                        sx={{ mt: 1, height: 8, borderRadius: 4 }}
                      />
                    </Box>
                  </Grid>
                  <Grid item xs={12} md={4}>
                    <Box sx={{ textAlign: 'center' }}>
                      <Typography variant="h4" color="error.main">
                        {incorrectCount}
                      </Typography>
                      <Typography variant="body2" color="error.main">
                        Incorrect ({Math.round((incorrectCount / safeTotal) * 100)}%)
                      </Typography>
                      <LinearProgress 
                        variant="determinate" 
                        value={(incorrectCount / safeTotal) * 100} 
                        color="error"
                        sx={{ mt: 1, height: 8, borderRadius: 4 }}
                      />
                    </Box>
                  </Grid>
                  <Grid item xs={12} md={4}>
                    <Box sx={{ textAlign: 'center' }}>
                      <Typography variant="h4" color="warning.main">
                        {unansweredCount}
                      </Typography>
                      <Typography variant="body2" color="warning.main">
                        Unanswered ({Math.round((unansweredCount / safeTotal) * 100)}%)
                      </Typography>
                      <LinearProgress 
                        variant="determinate" 
                        value={(unansweredCount / safeTotal) * 100} 
                        color="warning"
                        sx={{ mt: 1, height: 8, borderRadius: 4 }}
                      />
                    </Box>
                  </Grid>
                </Grid>
              </Paper>
            </Box>

            {/* Unit-based Performance */}
            {analyticsResults?.unit_results && (
              <Box sx={{ mt: 3 }}>
                <Typography variant="h6" sx={{ mb: 2, color: darkMode ? '#ffffff' : '#2c3e50' }}>
                  Performance by Topic
                </Typography>
                <Grid container spacing={2}>
                  {Object.entries(analyticsResults.unit_results).map(([unit, data]) => (
                    <Grid item xs={12} md={6} key={unit}>
                      <Paper sx={{ p: 2, backgroundColor: darkMode ? '#2a2a2a' : '#f8f9fa' }}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 'bold', mb: 1 }}>
                          {unit}
                        </Typography>
                        <Typography variant="h4" color="primary">
                          {Math.round((data.correct / data.total) * 100)}%
                        </Typography>
                        <Typography variant="body2">
                          {data.correct}/{data.total} correct
                        </Typography>
                        <LinearProgress 
                          variant="determinate" 
                          value={(data.correct / data.total) * 100} 
                          color="primary"
                          sx={{ mt: 1, height: 6, borderRadius: 3 }}
                        />
                      </Paper>
                    </Grid>
                  ))}
                </Grid>
              </Box>
            )}

            {/* Unit Performance Analysis */}
            {analyticsResults?.unit_results && (
              <Box sx={{ mt: 3 }}>
                <Typography variant="h6" sx={{ mb: 2, color: darkMode ? '#ffffff' : '#2c3e50' }}>
                  Unit Performance Analysis
                </Typography>
                <Grid container spacing={2}>
                  {Object.entries(analyticsResults.unit_results).map(([unit, data]) => {
                    const accuracy = Math.round((data.correct / data.total) * 100);
                    const getSeverity = (acc) => {
                      if (acc < 50) return 'error';
                      if (acc < 70) return 'warning';
                      if (acc < 85) return 'info';
                      return 'success';
                    };
                    const getStatus = (acc) => {
                      if (acc < 50) return 'Critical';
                      if (acc < 70) return 'Weak';
                      if (acc < 85) return 'Needs Improvement';
                      return 'Strong';
                    };
                    
                    return (
                      <Grid item xs={12} md={6} key={unit}>
                        <Paper sx={{ p: 2, backgroundColor: darkMode ? '#2a2a2a' : '#f8f9fa' }}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                            <Typography variant="subtitle1" sx={{ fontWeight: 'bold' }}>
                              {unit}
                            </Typography>
                            <Chip
                              label={getStatus(accuracy)}
                              color={getSeverity(accuracy)}
                              size="small"
                            />
                          </Box>
                          <Typography variant="h4" color="primary" sx={{ mb: 1 }}>
                            {accuracy}%
                          </Typography>
                          <Typography variant="body2" sx={{ mb: 1 }}>
                            {data.correct}/{data.total} questions correct
                          </Typography>
                          <LinearProgress 
                            variant="determinate" 
                            value={accuracy} 
                            color={getSeverity(accuracy)}
                            sx={{ height: 6, borderRadius: 3 }}
                          />
                        </Paper>
                      </Grid>
                    );
                  })}
                </Grid>
              </Box>
            )}

            {/* Weak Areas & Recommendations */}
            {analyticsResults?.weak_areas && analyticsResults.weak_areas.length > 0 && (
              <Box sx={{ mt: 3 }}>
                <Typography variant="h6" sx={{ mb: 2, color: darkMode ? '#ffffff' : '#2c3e50' }}>
                  Areas for Improvement
                </Typography>
                {analyticsResults.weak_areas.map((area, index) => {
                  const getSeverity = (priority) => {
                    if (priority === 'Critical') return 'error';
                    if (priority === 'High') return 'warning';
                    return 'info';
                  };
                  
                  return (
                    <Alert key={index} severity={getSeverity(area.priority)} sx={{ mb: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', width: '100%' }}>
                        <Box>
                          <Typography variant="subtitle1" sx={{ fontWeight: 'bold', mb: 1 }}>
                            {area.unit} Unit - {area.status}
                          </Typography>
                          <Typography variant="body2" sx={{ mb: 1 }}>
                            {area.accuracy}% accuracy ({area.correct_answers}/{area.total_questions} questions)
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            Priority: {area.priority}
                    </Typography>
                        </Box>
                        <Chip
                          label={area.priority}
                          color={getSeverity(area.priority)}
                          size="small"
                        />
                      </Box>
                  </Alert>
                  );
                })}
              </Box>
            )}

            {/* Recommendations */}
            {analyticsResults?.recommendations && analyticsResults.recommendations.length > 0 && (
              <Box sx={{ mt: 3 }}>
                <Typography variant="h6" sx={{ mb: 2, color: darkMode ? '#ffffff' : '#2c3e50' }}>
                  Study Recommendations
                </Typography>
                {analyticsResults.recommendations.map((rec, index) => {
                  const getPriorityColor = (priority) => {
                    if (priority === 'Critical') return '#f44336';
                    if (priority === 'High') return '#ff9800';
                    if (priority === 'Medium') return '#2196f3';
                    return '#4caf50';
                  };
                  
                  return (
                  <Paper key={index} sx={{ p: 2, mb: 2, backgroundColor: darkMode ? '#2a2a2a' : '#f8f9fa' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                        <Box>
                          <Typography variant="h6" sx={{ fontWeight: 'bold', color: getPriorityColor(rec.priority) }}>
                            {rec.unit} Unit
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {rec.status} • {rec.accuracy}% accuracy
                    </Typography>
                        </Box>
                        <Chip
                          label={rec.priority}
                          sx={{ 
                            backgroundColor: getPriorityColor(rec.priority), 
                            color: 'white',
                            fontWeight: 'bold'
                          }}
                          size="small"
                        />
                      </Box>
                      <Typography variant="body1" sx={{ mb: 2, fontStyle: 'italic' }}>
                      {rec.message}
                    </Typography>
                      <Typography variant="subtitle2" sx={{ fontWeight: 'bold', mb: 1 }}>
                        Suggested Actions:
                      </Typography>
                    <Box component="ul" sx={{ pl: 2, m: 0 }}>
                      {rec.suggested_actions.map((action, actionIndex) => (
                          <Typography key={actionIndex} component="li" variant="body2" sx={{ mb: 0.5 }}>
                          {action}
                        </Typography>
                      ))}
                    </Box>
                  </Paper>
                  );
                })}
              </Box>
            )}

            {/* Detailed Question Analysis */}
            <Box sx={{ mt: 3 }}>
              <Typography variant="h6" sx={{ mb: 2, color: darkMode ? '#ffffff' : '#2c3e50' }}>
                Question-by-Question Analysis
              </Typography>
              <Grid container spacing={2}>
                {activeQuestions.map((question, index) => {
                  const studentAnswer = answers[index] !== undefined ? String(answers[index]).trim() : '';
                  const rawCorrect = question.correctAnswer ?? question.correct_answer;
                  const correctAnswerStr = rawCorrect !== undefined && rawCorrect !== null ? String(rawCorrect).trim() : '';
                  const hasKey = correctAnswerStr !== '';
                  const answered = studentAnswer !== '';
                  const isCorrect = hasKey && answered && studentAnswer === correctAnswerStr;
                  
                  return (
                    <Grid item xs={12} key={index}>
                      <Paper 
                        sx={{ 
                          p: 2, 
                          backgroundColor: darkMode ? '#2a2a2a' : '#f8f9fa',
                          border: '2px solid',
                          borderColor: !hasKey
                            ? '#94a3b8'
                            : answered
                              ? (isCorrect ? '#4caf50' : '#f44336')
                              : '#ff9800'
                        }}
                      >
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                          <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                            Question {question.questionNumber || question.question_number || index + 1}
                          </Typography>
                          <Chip
                            label={!hasKey ? 'Key Pending' : (answered ? (isCorrect ? 'Correct' : 'Incorrect') : 'Not Answered')}
                            color={!hasKey ? 'default' : (answered ? (isCorrect ? 'success' : 'error') : 'warning')}
                            size="small"
                          />
                        </Box>
                        
                        {question.digitized_mode === 'typed_latex_svg' || question.diagram_image || question.diagram_svg ? (
                          <Box sx={{ position: 'relative', mb: 2, color: darkMode ? '#ffffff' : '#2c3e50' }}>
                            <RichExamContent
                              text={question.questionText || question.question_text}
                              imageUrl={question.diagram_image ? resolvePaperFileUrl(question.diagram_image) : ''}
                              svg={question.diagram_svg}
                              darkMode={darkMode}
                              variant="body1"
                            />
                            {question.diagram_image && <ProtectedVideoWatermark active />}
                          </Box>
                        ) : question.stem_image ? (
                          <Box
                            onContextMenu={(e) => e.preventDefault()}
                            sx={{
                              position: 'relative',
                              mb: 2,
                              p: 1,
                              borderRadius: 2,
                              backgroundColor: '#ffffff',
                              border: '1px solid #e2e8f0',
                              overflow: 'hidden',
                              userSelect: 'none',
                            }}
                          >
                            <UniformCropImg
                              src={resolvePaperFileUrl(question.stem_image)}
                              alt={`Question ${question.questionNumber || question.question_number || index + 1}`}
                              scale={0.52}
                              maxHeight={340}
                              darkMode={false}
                            />
                            <ProtectedVideoWatermark active />
                          </Box>
                        ) : question.question_image ? (
                          <Box
                            onContextMenu={(e) => e.preventDefault()}
                            sx={{
                              position: 'relative',
                              mb: 2,
                              p: 1,
                              borderRadius: 2,
                              backgroundColor: '#ffffff',
                              border: '1px solid #e2e8f0',
                              overflow: 'hidden',
                              userSelect: 'none',
                            }}
                          >
                            <UniformCropImg
                              src={resolvePaperFileUrl(question.question_image)}
                              alt={`Question ${question.questionNumber || question.question_number || index + 1}`}
                              scale={0.52}
                              maxHeight={380}
                              darkMode={false}
                            />
                            <ProtectedVideoWatermark active />
                          </Box>
                        ) : (
                          <Typography
                            variant="body1"
                            sx={{
                              mb: 2,
                              color: darkMode ? '#ffffff' : '#2c3e50',
                              whiteSpace: 'pre-line',
                              fontFamily: "'Noto Sans Sinhala', 'Iskoola Pota', 'Roboto', sans-serif",
                            }}
                          >
                            {question.questionText || question.question_text}
                          </Typography>
                        )}
                        
                        <Box sx={{ mb: 2 }}>
                          <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 'bold' }}>
                            Options:
                          </Typography>
                          {question.options?.map((option, optionIndex) => {
                            const optionNumber = String(option.optionNumber || option.option_number || (optionIndex + 1));
                            const optionText = option.optionText || option.text || `Option (${optionNumber})`;
                            const isStudentAnswer = answered && studentAnswer === optionNumber;
                            const isCorrectAnswer = hasKey && correctAnswerStr === optionNumber;
                            
                            return (
                              <Box
                                key={optionIndex}
                                sx={{
                                  p: 1,
                                  mb: 1,
                                  borderRadius: 1,
                                  backgroundColor: isCorrectAnswer 
                                    ? 'rgba(76, 175, 80, 0.2)' 
                                    : isStudentAnswer && hasKey && !isCorrectAnswer
                                    ? 'rgba(244, 67, 54, 0.2)'
                                    : isStudentAnswer
                                    ? 'rgba(59, 130, 246, 0.16)'
                                    : 'transparent',
                                  border: '1px solid',
                                  borderColor: isCorrectAnswer 
                                    ? '#4caf50' 
                                    : isStudentAnswer && hasKey && !isCorrectAnswer
                                    ? '#f44336'
                                    : isStudentAnswer
                                    ? '#3b82f6'
                                    : 'transparent'
                                }}
                              >
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                                  <Typography variant="body2" component="span" sx={{ fontWeight: 800 }}>
                                    ({optionNumber})
                                  </Typography>
                                  {question.digitized_mode !== 'typed_latex_svg' && option.option_image ? (
                                    <Box
                                      sx={{
                                        px: darkMode ? 1 : 0.25,
                                        py: 0.25,
                                        borderRadius: 1,
                                        backgroundColor: darkMode ? '#ffffff' : 'transparent',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                      }}
                                    >
                                      <UniformCropImg
                                        src={resolvePaperFileUrl(option.option_image)}
                                        alt={`Option ${optionNumber}`}
                                        scale={0.52}
                                        maxHeight={46}
                                        darkMode={false}
                                      />
                                    </Box>
                                  ) : (
                                    <RichExamContent
                                      text={option.option_svg || option.option_image ? '' : optionText}
                                      imageUrl={option.option_image ? resolvePaperFileUrl(option.option_image) : ''}
                                      svg={option.option_svg}
                                      darkMode={darkMode}
                                      variant="body2"
                                      compact
                                    />
                                  )}
                                  {isCorrectAnswer && (
                                    <Chip 
                                      label="Correct Answer" 
                                      size="small" 
                                      color="success" 
                                      sx={{ ml: 1 }}
                                    />
                                  )}
                                  {isStudentAnswer && hasKey && !isCorrectAnswer && (
                                    <Chip 
                                      label="Your Answer" 
                                      size="small" 
                                      color="error" 
                                      sx={{ ml: 1 }}
                                    />
                                  )}
                                  {isStudentAnswer && (!hasKey || isCorrectAnswer) && (
                                    <Chip 
                                      label="Your Answer" 
                                      size="small" 
                                      color={isCorrectAnswer ? 'success' : 'primary'} 
                                      sx={{ ml: 1 }}
                                    />
                                  )}
                                </Box>
                              </Box>
                            );
                          })}
                        </Box>
                        
                        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                          <Chip
                            label={`Your Answer: ${answered ? `(${studentAnswer})` : 'Not answered'}`}
                            color={answered ? (hasKey ? (isCorrect ? 'success' : 'error') : 'primary') : 'default'}
                            variant="outlined"
                          />
                          <Chip
                            label={`Correct Answer: ${hasKey ? `(${correctAnswerStr})` : 'Pending'}`}
                            color={hasKey ? 'success' : 'default'}
                            variant="outlined"
                          />
                          {(question.unitName || question.unit) && (
                            <Chip
                              label={`Unit: ${question.unitName || question.unit}`}
                              color="info"
                              variant="outlined"
                            />
                          )}
                        </Box>
                      </Paper>
                    </Grid>
                  );
                })}
              </Grid>
            </Box>

            <Box sx={{ mt: 3 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Test Summary
              </Typography>
              <Typography>Time Taken: {formatTime(results.timeTaken)}</Typography>
              <Typography>Questions Answered: {results.answeredQuestions}/{results.totalQuestions}</Typography>
              <Typography>Accuracy: {results.answeredQuestions > 0 ? Math.round((results.correctAnswers / results.answeredQuestions) * 100) : 0}%</Typography>
            </Box>

            <Box sx={{ mt: 3, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
              <Button
                variant="contained"
                onClick={handleBackToClass}
              >
                Back to Class MCQ Papers
              </Button>
              <Button
                variant="outlined"
                onClick={() => {
                  setShowResults(false);
                  setAnalyticsResults(null);
                  startTest(selectedPaper);
                }}
              >
                Retake Test
              </Button>
              <Button
                variant="outlined"
                color="info"
                onClick={() => {
                  // Navigate to detailed results page
                  navigate('/student/results');
                }}
              >
                View All Results
              </Button>
            </Box>
          </CardContent>
        </Card>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', height: '50vh', gap: 2 }}>
      <CircularProgress />
      <Button variant="outlined" startIcon={<ArrowBackIcon />} onClick={handleBackToClass} sx={{ textTransform: 'none', fontWeight: 700, borderRadius: 2 }}>
        Back to Class
      </Button>
    </Box>
  );
};

export default MCQSpeedTest;