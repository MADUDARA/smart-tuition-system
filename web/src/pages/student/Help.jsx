import React, { useState } from 'react';
import {
    Box,
    Typography,
    Paper,
    Accordion,
    AccordionSummary,
    AccordionDetails,
    TextField,
    Button,
    Grid,
    Card,
    CardContent,
    IconButton,
    Divider,
    Avatar,
    Chip,
    Fade,
    Zoom,
    Container,
    InputAdornment,
    Stack,
    useTheme
} from '@mui/material';
import {
    ExpandMore as ExpandMoreIcon,
    Search as SearchIcon,
    Email as EmailIcon,
    Phone as PhoneIcon,
    LocationOn as LocationIcon,
    Book as BookIcon,
    VideoLibrary as VideoIcon,
    Help as HelpIcon,
    Support as SupportIcon,
    QuestionAnswer as QuestionAnswerIcon,
    ContactSupport as ContactSupportIcon,
    AutoAwesome as AutoAwesomeIcon,
    Notifications as NotificationsIcon,
    Group as GroupIcon,
    Class as ClassIcon,
    Assignment as AssignmentIcon,
    Quiz as QuizIcon,
    Event as EventIcon,
    Grade as GradeIcon
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import PortalPageHeader, { getUnifiedCardSx } from '../../components/PortalPageHeader';

const Help = () => {
    const { darkMode } = useThemeContext();
    const theme = useTheme();
    const [expanded, setExpanded] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const handleAccordionChange = (panel) => (event, isExpanded) => {
        setExpanded(isExpanded ? panel : false);
    };

    const studentFaqs = [
        {
            question: 'How do I access my classes?',
            answer: 'Go to the Classes section in the sidebar to view all your enrolled classes. You can see class schedules, teacher information, and class details.',
        },
        {
            question: 'How can I download learning materials?',
            answer: 'Visit the Materials section to browse and download study materials. You can filter materials by class, type, or date, and preview them before downloading.',
        },
        {
            question: 'How do I check my attendance?',
            answer: 'Your attendance records are available in the Attendance section. You can view your attendance for different classes and time periods.',
        },
        {
            question: 'How do I take MCQ speed tests?',
            answer: 'Go to the MCQ Speed Test section to access available practice tests. Click "Start Speed Test" on any available test to begin.',
        },
        {
            question: 'How can I view my test results?',
            answer: 'All your test results and scores are available in the Results section. You can view detailed performance analytics and track your progress.',
        },
        {
            question: 'How do I update my profile information?',
            answer: 'Visit the Profile section to view and update your personal information, contact details, and profile picture.',
        },
        {
            question: 'How do I manage my notifications?',
            answer: 'Go to Notifications to view all system messages. Click "Notification Settings" to customize which types of notifications you want to receive.',
        },
        {
            question: 'What should I do if I forgot my password?',
            answer: 'On the login page, click "Forgot Password" and enter your email address. You will receive instructions to reset your password.',
        },
    ];

    const studentDocumentation = [
        {
            title: 'Student Getting Started Guide',
            description: 'Learn how to navigate your student dashboard',
            icon: <BookIcon />,
            color: '#1976d2',
            bgColor: darkMode ? 'rgba(25, 118, 210, 0.15)' : 'rgba(25, 118, 210, 0.08)'
        },
        {
            title: 'Video Tutorials',
            description: 'Watch step-by-step guides for students',
            icon: <VideoIcon />,
            color: '#d32f2f',
            bgColor: darkMode ? 'rgba(211, 47, 47, 0.15)' : 'rgba(211, 47, 47, 0.08)'
        },
        {
            title: 'Student User Manual',
            description: 'Detailed guide for all student features',
            icon: <HelpIcon />,
            color: '#388e3c',
            bgColor: darkMode ? 'rgba(56, 142, 60, 0.15)' : 'rgba(56, 142, 60, 0.08)'
        }
    ];

    const studentFeatures = [
        {
            title: 'Classes',
            description: 'View your enrolled classes and schedules',
            icon: <ClassIcon />,
            color: '#1976d2'
        },
        {
            title: 'Materials',
            description: 'Access and download learning materials',
            icon: <AssignmentIcon />,
            color: '#388e3c'
        },
        {
            title: 'MCQ Tests',
            description: 'Practice with speed tests and quizzes',
            icon: <QuizIcon />,
            color: '#f57c00'
        },
        {
            title: 'Attendance',
            description: 'Track your class attendance record',
            icon: <EventIcon />,
            color: '#7b1fa2'
        },
        {
            title: 'Results',
            description: 'View your test scores and progress',
            icon: <GradeIcon />,
            color: '#d32f2f'
        }
    ];

    const filteredFaqs = studentFaqs.filter(faq =>
        faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
        faq.answer.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <Box sx={{ width: '100%', px: { xs: 2, md: 3 }, pb: 3 }}>
            <Box sx={{ maxWidth: '100%', mx: 'auto' }}>
                <PortalPageHeader
                    icon={HelpIcon}
                    title="Help & Support Center"
                    subtitle="Find answers, explore guides, and get the support you need"
                />

                {/* Quick Search Section */}
                <Paper elevation={0} sx={{
                    p: 3,
                    mb: 3,
                    ...getUnifiedCardSx(darkMode),
                }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                        <SearchIcon sx={{ color: theme.palette.primary.main, mr: 1 }} />
                        <Typography variant="h5" sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                            Quick Search
                        </Typography>
                    </Box>
                    <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a', mb: 3 }}>
                        Find answers instantly
                    </Typography>
                    <TextField
                        fullWidth
                        placeholder="Search for help topics, features, or solutions..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon sx={{ color: darkMode ? '#b0b0b0' : '#666' }} />
                                </InputAdornment>
                            ),
                        }}
                        sx={{
                            '& .MuiOutlinedInput-root': {
                                backgroundColor: darkMode ? '#2a2a2a' : '#f8f9fa',
                                borderRadius: '12px',
                            }
                        }}
                    />
                </Paper>

                {/* Documentation Section */}
                <Box sx={{ mb: 4 }}>
                    <Typography variant="h5" sx={{ mb: 3, color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                        Documentation
                    </Typography>
                    <Grid container spacing={3}>
                        {studentDocumentation.map((doc, index) => (
                            <Grid item xs={12} md={4} key={index}>
                                <Zoom in timeout={300 + index * 100}>
                                    <Card sx={{
                                        backgroundColor: darkMode ? '#1a1a1a' : '#fff',
                                        borderRadius: '16px',
                                        border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                                        transition: 'all 0.3s ease',
                                        height: '100%',
                                        '&:hover': {
                                            transform: 'translateY(-8px)',
                                            boxShadow: darkMode ? '0 12px 40px rgba(0,0,0,0.4)' : '0 12px 40px rgba(0,0,0,0.15)',
                                        }
                                    }}>
                                        <CardContent sx={{ p: 3, textAlign: 'center' }}>
                                            <Avatar sx={{ 
                                                width: 64, 
                                                height: 64, 
                                                margin: '0 auto 16px',
                                                backgroundColor: doc.bgColor,
                                                border: `2px solid ${doc.color}`,
                                            }}>
                                                {React.cloneElement(doc.icon, { 
                                                    sx: { fontSize: 32, color: doc.color } 
                                                })}
                                            </Avatar>
                                            <Typography variant="h6" sx={{ mb: 1, color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                                                {doc.title}
                                            </Typography>
                                            <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                                                {doc.description}
                                            </Typography>
                                        </CardContent>
                                    </Card>
                                </Zoom>
                            </Grid>
                        ))}
                    </Grid>
                </Box>

                {/* Student Features Overview */}
                <Box sx={{ mb: 4 }}>
                    <Typography variant="h5" sx={{ mb: 3, color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                        Student Features
                    </Typography>
                    <Grid container spacing={2}>
                        {studentFeatures.map((feature, index) => (
                            <Grid item xs={12} sm={6} md={4} lg={2.4} key={index}>
                                <Paper sx={{
                                    p: 2,
                                    textAlign: 'center',
                                    backgroundColor: darkMode ? '#1a1a1a' : '#fff',
                                    borderRadius: '12px',
                                    border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                                    transition: 'all 0.3s ease',
                                    '&:hover': {
                                        transform: 'translateY(-4px)',
                                        boxShadow: darkMode ? '0 8px 25px rgba(0,0,0,0.3)' : '0 8px 25px rgba(0,0,0,0.1)',
                                    }
                                }}>
                                    <Avatar sx={{
                                        width: 48,
                                        height: 48,
                                        margin: '0 auto 8px',
                                        backgroundColor: `${feature.color}15`,
                                        border: `2px solid ${feature.color}`,
                                    }}>
                                        {React.cloneElement(feature.icon, { 
                                            sx: { fontSize: 24, color: feature.color } 
                                        })}
                                    </Avatar>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600, color: darkMode ? '#ffffff' : '#2c3e50', mb: 0.5 }}>
                                        {feature.title}
                                    </Typography>
                                    <Typography variant="caption" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                                        {feature.description}
                                    </Typography>
                                </Paper>
                            </Grid>
                        ))}
                    </Grid>
                </Box>

                {/* Frequently Asked Questions */}
                <Box sx={{ mb: 4 }}>
                    <Typography variant="h5" sx={{ mb: 3, color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                        Frequently Asked Questions
                    </Typography>
                    <Paper sx={{ 
                        backgroundColor: darkMode ? '#1a1a1a' : '#fff',
                        borderRadius: '16px',
                        border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                        overflow: 'hidden'
                    }}>
                        {filteredFaqs.map((faq, index) => (
                            <Accordion
                                key={index}
                                expanded={expanded === `panel${index}`}
                                onChange={handleAccordionChange(`panel${index}`)}
                                sx={{
                                    backgroundColor: 'transparent',
                                    border: 'none',
                                    boxShadow: 'none',
                                    '&:not(:last-child)': {
                                        borderBottom: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                                    },
                                    '&.Mui-expanded': {
                                        margin: 0,
                                    },
                                    '&:before': {
                                        display: 'none',
                                    }
                                }}
                            >
                                <AccordionSummary
                                    expandIcon={<ExpandMoreIcon sx={{ color: theme.palette.primary.main }} />}
                                    sx={{
                                        backgroundColor: 'transparent',
                                        '&:hover': {
                                            backgroundColor: darkMode ? '#333' : '#f5f5f5',
                                        }
                                    }}
                                >
                                    <Typography variant="subtitle1" sx={{ fontWeight: 600, color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                        {faq.question}
                                    </Typography>
                                </AccordionSummary>
                                <AccordionDetails sx={{ pt: 0 }}>
                                    <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a', lineHeight: 1.6 }}>
                                        {faq.answer}
                                    </Typography>
                                </AccordionDetails>
                            </Accordion>
                        ))}
                        {filteredFaqs.length === 0 && (
                            <Box sx={{ p: 4, textAlign: 'center' }}>
                                <Typography color="text.secondary">
                                    No FAQs match your search query.
                                </Typography>
                            </Box>
                        )}
                    </Paper>
                </Box>

                {/* Contact Support */}
                <Paper sx={{ 
                    p: 4,
                    backgroundColor: darkMode ? '#1a1a1a' : '#fff',
                    borderRadius: '16px',
                    border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                }}>
                    <Typography variant="h5" sx={{ mb: 3, color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                        Contact Support
                    </Typography>
                    <Grid container spacing={3}>
                        <Grid item xs={12} md={4}>
                            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                                <Avatar sx={{ 
                                    mr: 2, 
                                    backgroundColor: `${theme.palette.primary.main}15`,
                                    border: `2px solid ${theme.palette.primary.main}`,
                                }}>
                                    <EmailIcon sx={{ color: theme.palette.primary.main }} />
                                </Avatar>
                                <Box>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600, color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                        Email Support
                                    </Typography>
                                    <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                                        support@smarttuition.com
                                    </Typography>
                                </Box>
                            </Box>
                        </Grid>
                        <Grid item xs={12} md={4}>
                            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                                <Avatar sx={{ 
                                    mr: 2, 
                                    backgroundColor: `${theme.palette.success.main}15`,
                                    border: `2px solid ${theme.palette.success.main}`,
                                }}>
                                    <PhoneIcon sx={{ color: theme.palette.success.main }} />
                                </Avatar>
                                <Box>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600, color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                        Phone Support
                                    </Typography>
                                    <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                                        +1 (555) 123-4567
                                    </Typography>
                                </Box>
                            </Box>
                        </Grid>
                        <Grid item xs={12} md={4}>
                            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                                <Avatar sx={{ 
                                    mr: 2, 
                                    backgroundColor: `${theme.palette.warning.main}15`,
                                    border: `2px solid ${theme.palette.warning.main}`,
                                }}>
                                    <LocationIcon sx={{ color: theme.palette.warning.main }} />
                                </Avatar>
                                <Box>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600, color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                        Office Location
                                    </Typography>
                                    <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                                        123 Education St, Colombo, Sri Lanka
                                    </Typography>
                                </Box>
                            </Box>
                        </Grid>
                    </Grid>
                </Paper>
            </Box>
        </Box>
    );
};

export default Help; 