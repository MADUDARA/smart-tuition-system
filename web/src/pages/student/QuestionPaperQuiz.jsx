import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Button,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Radio,
  RadioGroup,
  FormControlLabel,
  FormControl,
  FormLabel,
  Paper,
  Chip,
  LinearProgress,
  IconButton,
  Stepper,
  Step,
  StepLabel,
  Divider,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Checkbox
} from '@mui/material';
import {
  Quiz as QuizIcon,
  Timer as TimerIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  NavigateNext as NextIcon,
  NavigateBefore as PrevIcon,
  ExpandMore as ExpandMoreIcon,
  School as SchoolIcon,
  Subject as SubjectIcon,
  CalendarToday as CalendarIcon,
  AccessTime as TimeIcon,
  Grade as GradeIcon,
  Visibility as ViewIcon,
  PlayArrow as StartIcon,
  Stop as StopIcon
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import axios from 'axios';

const QuestionPaperQuiz = () => {
  const { darkMode } = useThemeContext();
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedQuiz, setSelectedQuiz] = useState(null);
  const [quizDialog, setQuizDialog] = useState(false);
  const [resultsDialog, setResultsDialog] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [quizStarted, setQuizStarted] = useState(false);
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [results, setResults] = useState(null);
  const [showReview, setShowReview] = useState(false);

  useEffect(() => {
    fetchQuizzes();
  }, []);

  useEffect(() => {
    let timer;
    if (quizStarted && timeLeft > 0 && !quizCompleted) {
      timer = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            handleSubmitQuiz();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [quizStarted, timeLeft, quizCompleted]);

  const fetchQuizzes = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      
      // Try to get question papers from API, but fall back to mock data if it fails
      let questionPapers = [];
      try {
      const response = await axios.get('http://localhost:5000/api/question-papers/student', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
        questionPapers = response.data;
        console.log('Fetched question papers:', questionPapers);
      } catch (apiError) {
        console.log('API call failed, using mock data:', apiError.message);
        // Continue with mock data
      }
      
      // Use mock data for now since we need to implement the quiz creation flow
      const mockQuizzes = [
        {
          id: 1,
          title: 'Physics Quiz 1',
          description: 'Quiz on Mechanics and Wave Motion',
          class: { class_name: 'Advanced Level Physics' },
          subject: 'Physics',
          question_count: 15,
          time_limit: 1800,
          passing_marks: 50,
          mcq_questions: [
            {
              id: 1,
              question_number: 1,
              question_text: 'What is the SI unit of force?',
              options: [
                { option_number: 'A', text: 'Newton' },
                { option_number: 'B', text: 'Joule' },
                { option_number: 'C', text: 'Watt' },
                { option_number: 'D', text: 'Pascal' }
              ],
              unit: 'Mechanics',
              correct_answer: 'A'
            },
            {
              id: 2,
              question_number: 2,
              question_text: 'A wave has frequency 50 Hz. What is its period?',
              options: [
                { option_number: 'A', text: '0.01s' },
                { option_number: 'B', text: '0.02s' },
                { option_number: 'C', text: '0.02s' },
                { option_number: 'D', text: '0.05s' }
              ],
              unit: 'Wave Motion',
              correct_answer: 'C'
            }
          ]
        },
        {
          id: 2,
          title: 'Mathematics Quiz 1',
          description: 'Quiz on Calculus and Algebra',
          class: { class_name: 'Advanced Level Mathematics' },
          subject: 'Mathematics',
          question_count: 20,
          time_limit: 2400,
          passing_marks: 60,
          mcq_questions: [
            {
              id: 3,
              question_number: 1,
              question_text: 'What is the derivative of x²?',
              options: [
                { option_number: 'A', text: 'x' },
                { option_number: 'B', text: '2x' },
                { option_number: 'C', text: 'x²' },
                { option_number: 'D', text: '2x²' }
              ],
              unit: 'Calculus',
              correct_answer: 'B'
            }
          ]
        }
      ];
      
      setQuizzes(mockQuizzes);
    } catch (error) {
      setError('Failed to fetch quizzes');
      console.error('Error fetching quizzes:', error);
    } finally {
      setLoading(false);
    }
  };

  const startQuiz = (quiz) => {
    setSelectedQuiz(quiz);
    setCurrentQuestionIndex(0);
    setAnswers({});
    setTimeLeft(quiz.time_limit || 3600);
    setQuizStarted(true);
    setQuizCompleted(false);
    setShowReview(false);
    setQuizDialog(true);
  };

  const handleAnswerChange = (questionId, answer) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: answer
    }));
  };

  const handleNextQuestion = () => {
    if (currentQuestionIndex < selectedQuiz.mcq_questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    }
  };

  const handlePrevQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    }
  };

  const handleSubmitQuiz = async () => {
    try {
      // For now, calculate results locally since we're using mock data
      const questions = selectedQuiz.mcq_questions || [];
      let correctAnswers = 0;
      let wrongAnswers = 0;

      questions.forEach(question => {
        const studentAnswer = answers[question.id];
        if (studentAnswer === question.correct_answer) {
          correctAnswers++;
        } else if (studentAnswer) {
          wrongAnswers++;
        }
      });

      const totalQuestions = questions.length;
      const score = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0;
      const timeTaken = (selectedQuiz.time_limit || 3600) - timeLeft;

      const mockResults = {
        correctAnswers,
        wrongAnswers,
        unanswered: totalQuestions - correctAnswers - wrongAnswers,
        score,
        timeTaken,
        totalQuestions
      };

      setResults(mockResults);
      setQuizCompleted(true);
      setQuizStarted(false);
      setResultsDialog(true);
      setQuizDialog(false);
      
    } catch (error) {
      setError('Error submitting quiz');
      console.error('Error submitting quiz:', error);
    }
  };

  const formatTime = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getCurrentQuestion = () => {
    if (!selectedQuiz || !selectedQuiz.mcq_questions) return null;
    return selectedQuiz.mcq_questions[currentQuestionIndex];
  };

  const getProgressPercentage = () => {
    if (!selectedQuiz || !selectedQuiz.mcq_questions) return 0;
    return ((currentQuestionIndex + 1) / selectedQuiz.mcq_questions.length) * 100;
  };

  const getAnsweredCount = () => {
    return Object.keys(answers).length;
  };

  const isQuestionAnswered = (questionId) => {
    return answers.hasOwnProperty(questionId);
  };

  const getQuestionStatus = (questionId) => {
    if (isQuestionAnswered(questionId)) {
      return 'answered';
    }
    return 'unanswered';
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <Typography
        variant="h4"
        sx={{
          color: darkMode ? '#ffffff' : '#2c3e50',
          fontWeight: 'bold',
          mb: 3,
        }}
      >
        Available Quizzes
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Grid container spacing={3}>
        {quizzes.map((quiz) => (
          <Grid item xs={12} md={6} lg={4} key={quiz.id}>
            <Card
              sx={{
                backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                transition: 'all 0.3s ease',
                '&:hover': {
                  transform: 'translateY(-2px)',
                  boxShadow: darkMode ? '0 8px 25px rgba(0,0,0,0.3)' : '0 8px 25px rgba(0,0,0,0.1)',
                },
              }}
            >
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                  <Box>
                    <Typography
                      variant="h6"
                      sx={{
                        color: darkMode ? '#ffffff' : '#2c3e50',
                        fontWeight: 'bold',
                        mb: 1,
                      }}
                    >
                      {quiz.title}
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{
                        color: darkMode ? '#bdc3c7' : '#7f8c8d',
                        mb: 1,
                      }}
                    >
                      {quiz.description}
                    </Typography>
                  </Box>
                  <QuizIcon sx={{ color: darkMode ? '#3498db' : '#3498db' }} />
                </Box>

                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
                  <Chip
                    icon={<SchoolIcon />}
                    label={quiz.class?.class_name || 'Unknown Class'}
                    size="small"
                    color="primary"
                  />
                  <Chip
                    icon={<SubjectIcon />}
                    label={quiz.subject}
                    size="small"
                    color="secondary"
                  />
                  <Chip
                    icon={<TimeIcon />}
                    label={formatTime(quiz.time_limit || 3600)}
                    size="small"
                    color="info"
                  />
                  <Chip
                    icon={<GradeIcon />}
                    label={`${quiz.passing_marks || 50}% Pass`}
                    size="small"
                    color="warning"
                  />
                </Box>

                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography
                    variant="body2"
                    sx={{
                      color: darkMode ? '#bdc3c7' : '#7f8c8d',
                    }}
                  >
                    {quiz.question_count || 0} Questions
                  </Typography>
                  <Button
                    variant="contained"
                    startIcon={<StartIcon />}
                    onClick={() => startQuiz(quiz)}
                    sx={{
                      backgroundColor: darkMode ? '#27ae60' : '#27ae60',
                      '&:hover': {
                        backgroundColor: darkMode ? '#229954' : '#229954',
                      },
                    }}
                  >
                    Start Quiz
                  </Button>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Quiz Dialog */}
      <Dialog open={quizDialog} onClose={() => {}} maxWidth="lg" fullWidth>
        <DialogTitle>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h6">
              {selectedQuiz?.title}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Chip
                icon={<TimerIcon />}
                label={formatTime(timeLeft)}
                color={timeLeft < 300 ? 'error' : 'primary'}
              />
              <IconButton
                onClick={() => {
                  if (window.confirm('Are you sure you want to exit? Your progress will be lost.')) {
                    setQuizDialog(false);
                    setQuizStarted(false);
                    setSelectedQuiz(null);
                  }
                }}
              >
                <StopIcon />
              </IconButton>
            </Box>
          </Box>
        </DialogTitle>
        <DialogContent>
          {selectedQuiz && (
            <Box>
              {/* Progress Bar */}
              <Box sx={{ mb: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Typography variant="body2">
                    Question {currentQuestionIndex + 1} of {selectedQuiz.mcq_questions.length}
                  </Typography>
                  <Typography variant="body2">
                    {getAnsweredCount()} of {selectedQuiz.mcq_questions.length} answered
                  </Typography>
                </Box>
                <LinearProgress 
                  variant="determinate" 
                  value={getProgressPercentage()} 
                  sx={{ height: 8, borderRadius: 4 }}
                />
              </Box>

              {/* Question Navigation */}
              <Box sx={{ mb: 3 }}>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  Question Navigation:
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {selectedQuiz.mcq_questions.map((question, index) => (
                    <Button
                      key={index}
                      variant={currentQuestionIndex === index ? 'contained' : 'outlined'}
                      size="small"
                      onClick={() => setCurrentQuestionIndex(index)}
                      sx={{
                        minWidth: 40,
                        height: 40,
                        backgroundColor: isQuestionAnswered(question.id) ? '#27ae60' : 'transparent',
                        color: isQuestionAnswered(question.id) ? 'white' : 'inherit',
                        '&:hover': {
                          backgroundColor: isQuestionAnswered(question.id) ? '#229954' : 'rgba(0,0,0,0.1)',
                        },
                      }}
                    >
                      {index + 1}
                    </Button>
                  ))}
                </Box>
              </Box>

              {/* Current Question */}
              {getCurrentQuestion() && (
                <Paper sx={{ p: 3, mb: 3 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                    <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                      Question {getCurrentQuestion().question_number}
                    </Typography>
                    <Chip
                      label={getCurrentQuestion().unit}
                      size="small"
                      color="primary"
                    />
                  </Box>

                  <Typography variant="body1" sx={{ mb: 3 }}>
                    {getCurrentQuestion().question_text}
                  </Typography>

                  <FormControl component="fieldset">
                    <FormLabel component="legend">Select your answer:</FormLabel>
                    <RadioGroup
                      value={answers[getCurrentQuestion().id] || ''}
                      onChange={(e) => handleAnswerChange(getCurrentQuestion().id, e.target.value)}
                    >
                      {getCurrentQuestion().options.map((option, index) => (
                        <FormControlLabel
                          key={index}
                          value={option.option_number}
                          control={<Radio />}
                          label={`${option.option_number}) ${option.text}`}
                          sx={{
                            margin: 1,
                            padding: 1,
                            borderRadius: 1,
                            backgroundColor: answers[getCurrentQuestion().id] === option.option_number 
                              ? darkMode ? 'rgba(52, 152, 219, 0.2)' : 'rgba(52, 152, 219, 0.1)'
                              : 'transparent',
                          }}
                        />
                      ))}
                    </RadioGroup>
                  </FormControl>
                </Paper>
              )}

              {/* Navigation Buttons */}
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Button
                  variant="outlined"
                  startIcon={<PrevIcon />}
                  onClick={handlePrevQuestion}
                  disabled={currentQuestionIndex === 0}
                >
                  Previous
                </Button>
                
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button
                    variant="outlined"
                    onClick={() => setShowReview(!showReview)}
                  >
                    {showReview ? 'Hide Review' : 'Show Review'}
                  </Button>
                  
                  {currentQuestionIndex === selectedQuiz.mcq_questions.length - 1 ? (
                    <Button
                      variant="contained"
                      color="success"
                      onClick={handleSubmitQuiz}
                    >
                      Submit Quiz
                    </Button>
                  ) : (
                    <Button
                      variant="contained"
                      endIcon={<NextIcon />}
                      onClick={handleNextQuestion}
                    >
                      Next
                    </Button>
                  )}
                </Box>
              </Box>

              {/* Review Panel */}
              {showReview && (
                <Accordion sx={{ mt: 3 }}>
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Typography variant="h6">Quiz Review</Typography>
                  </AccordionSummary>
                  <AccordionDetails>
                    <Grid container spacing={2}>
                      {selectedQuiz.mcq_questions.map((question, index) => (
                        <Grid item xs={12} sm={6} md={4} key={index}>
                          <Paper 
                            sx={{ 
                              p: 2, 
                              border: isQuestionAnswered(question.id) ? '2px solid #27ae60' : '2px solid #e74c3c',
                              backgroundColor: isQuestionAnswered(question.id) ? 'rgba(39, 174, 96, 0.1)' : 'rgba(231, 76, 60, 0.1)'
                            }}
                          >
                            <Typography variant="subtitle2" sx={{ fontWeight: 'bold', mb: 1 }}>
                              Question {question.question_number}
                            </Typography>
                            <Typography variant="body2" sx={{ mb: 1 }}>
                              {question.question_text.substring(0, 50)}...
                            </Typography>
                            <Chip
                              label={isQuestionAnswered(question.id) ? 'Answered' : 'Unanswered'}
                              size="small"
                              color={isQuestionAnswered(question.id) ? 'success' : 'error'}
                            />
                          </Paper>
                        </Grid>
                      ))}
                    </Grid>
                  </AccordionDetails>
                </Accordion>
              )}
            </Box>
          )}
        </DialogContent>
      </Dialog>

      {/* Results Dialog */}
      <Dialog open={resultsDialog} onClose={() => setResultsDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          <Typography variant="h5" sx={{ textAlign: 'center' }}>
            Quiz Results
          </Typography>
        </DialogTitle>
        <DialogContent>
          {results && (
            <Box sx={{ textAlign: 'center' }}>
              <Box sx={{ mb: 3 }}>
                <Typography variant="h3" sx={{ color: results.score >= (selectedQuiz?.passing_marks || 50) ? '#27ae60' : '#e74c3c', mb: 1 }}>
                  {results.score}%
                </Typography>
                <Typography variant="h6" sx={{ mb: 2 }}>
                  {results.score >= (selectedQuiz?.passing_marks || 50) ? 'PASSED' : 'FAILED'}
                </Typography>
              </Box>

              <Grid container spacing={3} sx={{ mb: 3 }}>
                <Grid item xs={6}>
                  <Paper sx={{ p: 2, textAlign: 'center' }}>
                    <Typography variant="h4" color="success.main">
                      {results.correctAnswers}
                    </Typography>
                    <Typography variant="body2">Correct Answers</Typography>
                  </Paper>
                </Grid>
                <Grid item xs={6}>
                  <Paper sx={{ p: 2, textAlign: 'center' }}>
                    <Typography variant="h4" color="error.main">
                      {results.wrongAnswers}
                    </Typography>
                    <Typography variant="body2">Wrong Answers</Typography>
                  </Paper>
                </Grid>
                <Grid item xs={6}>
                  <Paper sx={{ p: 2, textAlign: 'center' }}>
                    <Typography variant="h4" color="warning.main">
                      {results.unanswered}
                    </Typography>
                    <Typography variant="body2">Unanswered</Typography>
                  </Paper>
                </Grid>
                <Grid item xs={6}>
                  <Paper sx={{ p: 2, textAlign: 'center' }}>
                    <Typography variant="h4" color="info.main">
                      {formatTime(results.timeTaken)}
                    </Typography>
                    <Typography variant="body2">Time Taken</Typography>
                  </Paper>
                </Grid>
              </Grid>

              <Divider sx={{ my: 2 }} />

              <Typography variant="h6" sx={{ mb: 2 }}>
                Performance Summary
              </Typography>
              <Typography variant="body1" sx={{ mb: 1 }}>
                Total Questions: {results.totalQuestions}
              </Typography>
              <Typography variant="body1" sx={{ mb: 1 }}>
                Passing Score: {selectedQuiz?.passing_marks || 50}%
              </Typography>
              <Typography variant="body1" sx={{ mb: 3 }}>
                Your Score: {results.score}%
              </Typography>

              {results.score < (selectedQuiz?.passing_marks || 50) && (
                <Alert severity="warning" sx={{ mb: 2 }}>
                  You need to score at least {(selectedQuiz?.passing_marks || 50)}% to pass this quiz.
                </Alert>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setResultsDialog(false)} variant="contained">
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default QuestionPaperQuiz; 