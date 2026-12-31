import React, { useState, useEffect, useMemo, useCallback } from 'react';
import useRealtimeSync from '../hooks/useRealtimeSync';
import {
    AppBar,
    Toolbar,
    Typography,
    Button,
    Box,
    Container,
    Grid,
    Card,
    CardContent,
    useTheme,
    useMediaQuery,
    IconButton,
    Drawer,
    List,
    ListItemButton,
    ListItemText,
    ListItemIcon,
    Avatar,
    Chip,
    CircularProgress,
    Tooltip,
    TextField,
    InputAdornment,
    Accordion,
    AccordionSummary,
    AccordionDetails,
    Divider,
    LinearProgress,
    Fab,
    Zoom,
    Stack,
    keyframes,
} from '@mui/material';
import {
    School as SchoolIcon,
    People as PeopleIcon,
    Class as ClassIcon,
    Info as InfoIcon,
    ContactSupport as ContactIcon,
    Menu as MenuIcon,
    Close as CloseIcon,
    Email as EmailIcon,
    Phone as PhoneIcon,
    LocationOn as LocationIcon,
    Schedule as ScheduleIcon,
    CheckCircle as CheckCircleIcon,
    TrendingUp as TrendingUpIcon,
    Security as SecurityIcon,
    SupportAgent as SupportIcon,
    AutoAwesome as AutoAwesomeIcon,
    Search as SearchIcon,
    ArrowForward as ArrowForwardIcon,
    KeyboardArrowUp as ArrowUpIcon,
    ExpandMore as ExpandMoreIcon,
    LightMode as LightModeIcon,
    DarkMode as DarkModeIcon,
    QrCodeScanner as QrCodeIcon,
    Quiz as QuizIcon,
    Payments as PaymentsIcon,
    Login as LoginIcon,
    AdminPanelSettings as AdminIcon,
    WorkspacePremium as QualificationIcon,
    AccessTime as TimeIcon,
    MenuBook as MenuBookIcon,
    Clear as ClearIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useTheme as useThemeContext } from '../context/ThemeContext';
import { useOrganization } from '../context/OrganizationContext';

// Subtle, calm floating motion (no dizzy 360-degree spin)
const gentleFloat = keyframes`
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-8px); }
`;

const FALLBACK_CLASSES = [
    {
        id: 1,
        class_name: 'Advanced Level Mathematics',
        description: 'Comprehensive syllabus coverage across Pure & Applied Mathematics with weekly past-paper walkthroughs.',
        subject: 'Mathematics',
        teacher_name: 'Dr. Sarah Johnson',
        schedule: 'Mon, Wed, Fri • 4:00 PM',
        fee: '15000',
    },
    {
        id: 2,
        class_name: 'Physics Fundamentals & Mechanics',
        description: 'Clear conceptual lessons paired with structured MCQ speed drills and practical problem solving.',
        subject: 'Physics',
        teacher_name: 'Prof. Michael Chen',
        schedule: 'Tue, Thu • 3:30 PM',
        fee: '12000',
    },
    {
        id: 3,
        class_name: 'Chemistry Theory & Lab Prep',
        description: 'Master organic, inorganic, and physical chemistry with concise revision notes and guided experiments.',
        subject: 'Chemistry',
        teacher_name: 'Dr. Robert Wilson',
        schedule: 'Sat • 9:00 AM',
        fee: '14000',
    },
    {
        id: 4,
        class_name: 'Biology Essentials',
        description: 'Structured coverage of life sciences, human physiology, and genetics tailored for top exam results.',
        subject: 'Biology',
        teacher_name: 'Dr. Lisa Brown',
        schedule: 'Tue, Thu • 5:00 PM',
        fee: '13000',
    },
    {
        id: 5,
        class_name: 'English Language & Literature',
        description: 'Build strong essay writing, comprehension, and critical literary analysis skills with personal feedback.',
        subject: 'English',
        teacher_name: 'Ms. Emily Davis',
        schedule: 'Mon, Wed • 5:30 PM',
        fee: '10000',
    },
    {
        id: 6,
        class_name: 'ICT & Programming Foundations',
        description: 'Hands-on training in databases, web development, Python, and structured exam problem solving.',
        subject: 'ICT',
        teacher_name: 'Mr. David Perera',
        schedule: 'Sun • 10:00 AM',
        fee: '11500',
    },
];

const FALLBACK_TEACHERS = [
    {
        id: 'sample-1',
        name: 'Dr. Sarah Johnson',
        subjects: 'Combined Mathematics',
        qualification: 'PhD in Mathematics',
        experience: 14,
        phone: '+94 77 245 8910',
    },
    {
        id: 'sample-2',
        name: 'Prof. Michael Chen',
        subjects: 'Physics',
        qualification: 'MSc in Applied Physics',
        experience: 12,
        phone: '+94 77 318 4421',
    },
    {
        id: 'sample-3',
        name: 'Dr. Robert Wilson',
        subjects: 'Chemistry',
        qualification: 'PhD in Organic Chemistry',
        experience: 11,
        phone: '+94 71 892 3340',
    },
    {
        id: 'sample-4',
        name: 'Dr. Lisa Brown',
        subjects: 'Biology',
        qualification: 'BSc (Hons), MSc Biotechnology',
        experience: 9,
        phone: '+94 76 540 1129',
    },
];

const getFaqItems = (orgName) => [
    {
        question: `How do I enroll in a class on ${orgName}?`,
        answer: 'Click "Student Login" at the top of the page to sign into your student portal. From your dashboard, you can browse active classes, review schedules and fees, and enroll in one or more subjects.',
    },
    {
        question: 'How does physical class QR attendance work?',
        answer: 'Every registered student receives a unique QR pass inside their dashboard. Simply scan it at the classroom entrance for instant, paperless attendance tracking.',
    },
    {
        question: 'Can I practice MCQ papers and check my results online?',
        answer: `Yes. ${orgName} includes timed MCQ speed tests, past question-paper quizzes, downloadable study materials, and real-time performance analytics.`,
    },
    {
        question: 'How do teachers and administrators access their portals?',
        answer: 'Teachers and students sign in through the main Login page, while Super Admins, Sub Admins, and Teacher Admins can also access the dedicated Admin Portal from the top navigation bar.',
    },
];

const formatCurrency = (amount) => {
    if (amount === undefined || amount === null || amount === '') return null;
    const numeric = Number(String(amount).replace(/[^0-9.]/g, ''));
    if (Number.isNaN(numeric)) return `Rs. ${amount}`;
    return `Rs. ${numeric.toLocaleString()}`;
};

const getInitials = (name) => {
    const cleaned = String(name || '')
        .replace(/^(dr|prof|mr|mrs|ms|miss)\.?\s+/i, '')
        .trim();
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'G';
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
};

const LandingPage = () => {
    const theme = useTheme();
    const { darkMode, toggleDarkMode } = useThemeContext();
    const { settings: orgSettings } = useOrganization();
    const orgName = orgSettings.organizationName || 'Genesis';
    const orgTagline = orgSettings.organizationTagline || 'Smart Tuition System';
    const navigate = useNavigate();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));

    const [mobileOpen, setMobileOpen] = useState(false);
    const [teachers, setTeachers] = useState([]);
    const [classes, setClasses] = useState([]);
    const [publicStats, setPublicStats] = useState({
        loaded: false,
        activeStudents: null,
        expertTeachers: null,
        activeClasses: null,
        totalExamAttempts: 0,
        examPassRate: null,
    });
    const [teachersLoading, setTeachersLoading] = useState(true);
    const [classesLoading, setClassesLoading] = useState(true);
    const [isScrolled, setIsScrolled] = useState(false);
    const [activeSection, setActiveSection] = useState('hero');
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedSubject, setSelectedSubject] = useState('All');
    const [showAllClasses, setShowAllClasses] = useState(false);
    const [showAllTeachers, setShowAllTeachers] = useState(false);

    // Cohesive, high-contrast WCAG AA+ color tokens for both light & dark modes
    const colors = useMemo(
        () => ({
            bgPrimary: darkMode ? '#0B1120' : '#F8FAFC',
            bgSecondary: darkMode ? '#111827' : '#FFFFFF',
            bgMuted: darkMode ? '#141D30' : '#F1F5F9',
            bgTint: darkMode ? 'var(--org-primary-soft, rgba(99, 102, 241, 0.08))' : 'var(--org-primary-soft, #EEF2FF)',
            surface: darkMode ? '#1E293B' : '#FFFFFF',
            surfaceHover: darkMode ? '#243247' : '#FFFFFF',
            border: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0',
            borderStrong: darkMode ? 'var(--org-primary-border, rgba(129, 140, 248, 0.4))' : 'var(--org-primary-border, #C7D2FE)',
            textPrimary: darkMode ? '#F8FAFC' : '#0F172A',
            textSecondary: darkMode ? '#CBD5E1' : '#475569',
            textMuted: darkMode ? '#94A3B8' : '#64748B',
            brand: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
            brandDark: darkMode ? 'var(--org-primary-light, #6366F1)' : 'var(--org-primary-dark, #4338CA)',
            brandSoft: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.16))' : 'var(--org-primary-soft, #EEF2FF)',
            brandGradient: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
            teal: darkMode ? '#2DD4BF' : 'var(--org-secondary, #0D9488)',
            tealSoft: darkMode ? 'rgba(45, 212, 191, 0.15)' : '#CCFBF1',
            amber: '#F59E0B',
            heroBg: darkMode
                ? 'linear-gradient(135deg, #090E1E 0%, #171A45 55%, #0F2942 100%)'
                : 'linear-gradient(135deg, #1E1B4B 0%, #312E81 50%, #1D4ED8 100%)',
            navBgScrolled: darkMode
                ? 'rgba(11, 17, 32, 0.92)'
                : 'rgba(255, 255, 255, 0.94)',
            shadowCard: darkMode
                ? '0 8px 24px rgba(0, 0, 0, 0.32)'
                : '0 4px 20px rgba(15, 23, 42, 0.06)',
            shadowCardHover: darkMode
                ? '0 16px 36px rgba(0, 0, 0, 0.45)'
                : '0 16px 36px var(--org-primary-soft, rgba(79, 70, 229, 0.12))',
        }),
        [darkMode]
    );

    const headingFont = "'Plus Jakarta Sans', 'Inter', sans-serif";

    const navigationItems = [
        { text: 'How It Works', icon: <MenuBookIcon fontSize="small" />, id: 'how-it-works' },
        { text: 'Features', icon: <InfoIcon fontSize="small" />, id: 'about' },
        { text: 'Classes', icon: <ClassIcon fontSize="small" />, id: 'classes' },
        { text: 'Teachers', icon: <PeopleIcon fontSize="small" />, id: 'teachers' },
        { text: 'Contact & FAQ', icon: <ContactIcon fontSize="small" />, id: 'contact' },
    ];

    const howItWorksSteps = [
        {
            step: '01',
            title: 'Explore & Choose Classes',
            description: 'Browse subjects, compare class schedules and fees upfront, and find the right teachers for your academic goals.',
            icon: <SearchIcon sx={{ fontSize: 28 }} />,
            accent: 'var(--org-primary, #4F46E5)',
            accentBg: darkMode ? 'var(--org-primary-soft, rgba(99, 102, 241, 0.18))' : 'var(--org-primary-soft, #EEF2FF)',
        },
        {
            step: '02',
            title: 'Attend & Practice Smartly',
            description: 'Check in with QR attendance, download lecture notes, and sharpen exam readiness with timed MCQ speed tests.',
            icon: <QrCodeIcon sx={{ fontSize: 28 }} />,
            accent: 'var(--org-secondary, #0D9488)',
            accentBg: darkMode ? 'rgba(20, 184, 166, 0.18)' : '#CCFBF1',
        },
        {
            step: '03',
            title: 'Track Results & Growth',
            description: 'View quiz scores, attendance history, and tuition payment receipts anytime from one clear student dashboard.',
            icon: <TrendingUpIcon sx={{ fontSize: 28 }} />,
            accent: '#D97706',
            accentBg: darkMode ? 'rgba(245, 158, 11, 0.18)' : '#FEF3C7',
        },
    ];

    const features = [
        {
            title: 'Interactive MCQ & Quizzes',
            description: 'Practice past question papers and timed MCQ speed tests with instant scoring and clear explanations.',
            icon: <QuizIcon sx={{ fontSize: 28 }} />,
            color: 'var(--org-primary, #4F46E5)',
            bg: darkMode ? 'var(--org-primary-soft, rgba(99, 102, 241, 0.16))' : 'var(--org-primary-soft, #EEF2FF)',
        },
        {
            title: 'Qualified Expert Teachers',
            description: 'Learn from experienced educators dedicated to clear explanations, exam strategy, and student mentoring.',
            icon: <PeopleIcon sx={{ fontSize: 28 }} />,
            color: 'var(--org-secondary, #0D9488)',
            bg: darkMode ? 'rgba(20, 184, 166, 0.16)' : '#CCFBF1',
        },
        {
            title: 'Fast QR Attendance',
            description: 'Skip manual roll calls with quick QR scanning for physical classes and automatic attendance records.',
            icon: <QrCodeIcon sx={{ fontSize: 28 }} />,
            color: '#0284C7',
            bg: darkMode ? 'rgba(14, 165, 233, 0.16)' : '#E0F2FE',
        },
        {
            title: 'Clear Progress Analytics',
            description: 'Monitor grades, quiz streaks, and class participation with easy-to-read summaries for students and parents.',
            icon: <TrendingUpIcon sx={{ fontSize: 28 }} />,
            color: '#7C3AED',
            bg: darkMode ? 'rgba(139, 92, 246, 0.16)' : '#F3E8FF',
        },
        {
            title: 'Transparent Fee Payments',
            description: 'Pay monthly class fees securely online or upload bank slips with instant approval status tracking.',
            icon: <PaymentsIcon sx={{ fontSize: 28 }} />,
            color: '#D97706',
            bg: darkMode ? 'rgba(245, 158, 11, 0.16)' : '#FEF3C7',
        },
        {
            title: 'Secure & Always Accessible',
            description: 'Access study PDFs, notices, and class updates safely from desktop or mobile whenever you need them.',
            icon: <SecurityIcon sx={{ fontSize: 28 }} />,
            color: '#059669',
            bg: darkMode ? 'rgba(16, 185, 129, 0.16)' : '#D1FAE5',
        },
    ];

    // Window scroll listener for sticky navbar state & active section highlight
    useEffect(() => {
        const onScroll = () => {
            const scrollY = window.scrollY;
            setIsScrolled(scrollY > 40);

            const sectionIds = ['hero', 'how-it-works', 'about', 'classes', 'teachers', 'contact'];
            for (let i = sectionIds.length - 1; i >= 0; i--) {
                const el = document.getElementById(sectionIds[i]);
                if (el) {
                    const rect = el.getBoundingClientRect();
                    if (rect.top <= 140) {
                        setActiveSection(sectionIds[i]);
                        break;
                    }
                }
            }
        };

        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    const fetchPublicStats = useCallback(async () => {
        try {
            const response = await fetch('http://localhost:5000/api/stats/public');
            if (!response.ok) return;
            const data = await response.json();
            if (data?.success) {
                setPublicStats({
                    loaded: true,
                    activeStudents: Number(data.activeStudents ?? 0),
                    expertTeachers: Number(data.expertTeachers ?? 0),
                    activeClasses: Number(data.activeClasses ?? 0),
                    totalExamAttempts: Number(data.totalExamAttempts ?? 0),
                    examPassRate:
                        data.examPassRate !== null && data.examPassRate !== undefined
                            ? Number(data.examPassRate)
                            : null,
                });
            }
        } catch (error) {
            console.warn('Could not load public landing stats:', error.message);
        }
    }, []);

    useEffect(() => {
        fetchTeachers();
        fetchClasses();
        fetchPublicStats();
    }, [fetchPublicStats]);

    useRealtimeSync(['students', 'teachers', 'classes', 'results', 'stats'], fetchPublicStats);

    const fetchTeachers = async () => {
        try {
            const response = await fetch('http://localhost:5000/api/teachers');
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json();
            if (Array.isArray(data) && data.length > 0) {
                setTeachers(data);
            } else {
                setTeachers(FALLBACK_TEACHERS);
            }
        } catch (error) {
            console.error('Error fetching teachers:', error);
            setTeachers(FALLBACK_TEACHERS);
        } finally {
            setTeachersLoading(false);
        }
    };

    const fetchClasses = async () => {
        try {
            const response = await fetch('http://localhost:5000/api/classes/public');
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json();
            if (Array.isArray(data) && data.length > 0) {
                setClasses(data);
            } else {
                setClasses(FALLBACK_CLASSES);
            }
        } catch (error) {
            console.error('Error fetching classes:', error);
            setClasses(FALLBACK_CLASSES);
        } finally {
            setClassesLoading(false);
        }
    };

    // Derive unique subject filter chips from loaded classes
    const subjectOptions = useMemo(() => {
        const set = new Set();
        classes.forEach((cls) => {
            if (cls.subject) set.add(String(cls.subject).trim());
        });
        return ['All', ...Array.from(set)];
    }, [classes]);

    const filteredClasses = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        return classes.filter((cls) => {
            const matchesSubject =
                selectedSubject === 'All' ||
                String(cls.subject || '').trim().toLowerCase() === selectedSubject.toLowerCase();
            if (!matchesSubject) return false;
            if (!query) return true;
            const haystack = [
                cls.class_name,
                cls.name,
                cls.subject,
                cls.teacher_name,
                cls.description,
                cls.schedule,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return haystack.includes(query);
        });
    }, [classes, searchQuery, selectedSubject]);

    const visibleClasses = showAllClasses ? filteredClasses : filteredClasses.slice(0, 6);
    const visibleTeachers = showAllTeachers ? teachers : teachers.slice(0, 8);

    const scrollToSection = (sectionId) => {
        const element = document.getElementById(sectionId);
        if (element) {
            const yOffset = -80;
            const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset;
            window.scrollTo({ top: y, behavior: 'smooth' });
        }
        if (isMobile) {
            setMobileOpen(false);
        }
    };

    const scrollToTop = () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (isMobile) setMobileOpen(false);
    };

    const handleDrawerToggle = () => setMobileOpen((prev) => !prev);
    const handleLogin = () => navigate('/login');
    const handleRegister = (classId = '') =>
        navigate(classId ? `/register?class_id=${encodeURIComponent(classId)}` : '/register');
    const handleAdminLogin = () => navigate('/admin/login');

    const drawerContent = (
        <Box
            sx={{
                width: 280,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: colors.bgSecondary,
                color: colors.textPrimary,
            }}
        >
            <Box
                sx={{
                    p: 2.5,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderBottom: `1px solid ${colors.border}`,
                }}
            >
                <Box
                    onClick={scrollToTop}
                    sx={{ display: 'flex', alignItems: 'center', gap: 1.5, cursor: 'pointer' }}
                >
                    <Avatar
                        src={orgSettings.organizationLogo || undefined}
                        sx={{
                            width: 40,
                            height: 40,
                            background: colors.brandGradient,
                            boxShadow: '0 4px 12px var(--org-primary-border, rgba(79, 70, 229, 0.3))',
                        }}
                    >
                        {!orgSettings.organizationLogo && <SchoolIcon sx={{ fontSize: 22, color: '#fff' }} />}
                    </Avatar>
                    <Box>
                        <Typography
                            variant="h6"
                            sx={{
                                fontFamily: headingFont,
                                fontWeight: 800,
                                color: colors.textPrimary,
                                lineHeight: 1.1,
                            }}
                        >
                            {orgName}
                        </Typography>
                        <Typography variant="caption" sx={{ color: colors.textMuted }}>
                            {orgTagline}
                        </Typography>
                    </Box>
                </Box>
                <IconButton
                    aria-label="Close menu"
                    onClick={handleDrawerToggle}
                    sx={{ color: colors.textSecondary }}
                >
                    <CloseIcon />
                </IconButton>
            </Box>

            <List sx={{ px: 1.5, py: 2, flexGrow: 1 }}>
                {navigationItems.map((item) => {
                    const isActive = activeSection === item.id;
                    return (
                        <ListItemButton
                            key={item.id}
                            onClick={() => scrollToSection(item.id)}
                            sx={{
                                borderRadius: 2,
                                mb: 0.5,
                                backgroundColor: isActive ? colors.brandSoft : 'transparent',
                                '&:hover': {
                                    backgroundColor: colors.brandSoft,
                                },
                            }}
                        >
                            <ListItemIcon
                                sx={{
                                    color: isActive ? colors.brand : colors.textMuted,
                                    minWidth: 38,
                                }}
                            >
                                {item.icon}
                            </ListItemIcon>
                            <ListItemText
                                primary={item.text}
                                primaryTypographyProps={{
                                    fontWeight: isActive ? 700 : 500,
                                    fontSize: '0.95rem',
                                    color: isActive ? colors.brand : colors.textPrimary,
                                }}
                            />
                        </ListItemButton>
                    );
                })}
            </List>

            <Divider sx={{ borderColor: colors.border }} />

            <Box sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Button
                    fullWidth
                    variant="outlined"
                    onClick={toggleDarkMode}
                    startIcon={darkMode ? <LightModeIcon /> : <DarkModeIcon />}
                    sx={{
                        borderColor: colors.border,
                        color: colors.textPrimary,
                        borderRadius: 2.5,
                        py: 1,
                        fontWeight: 600,
                        textTransform: 'none',
                        '&:hover': {
                            borderColor: colors.brand,
                            backgroundColor: colors.brandSoft,
                        },
                    }}
                >
                    {darkMode ? 'Light Mode' : 'Dark Mode'}
                </Button>

                <Button
                    fullWidth
                    variant="contained"
                    onClick={handleLogin}
                    startIcon={<LoginIcon />}
                    sx={{
                        background: colors.brandGradient,
                        color: '#ffffff',
                        borderRadius: 2.5,
                        py: 1.25,
                        fontWeight: 700,
                        textTransform: 'none',
                        boxShadow: '0 4px 14px var(--org-primary-border, rgba(79, 70, 229, 0.35))',
                    }}
                >
                    Student & Teacher Login
                </Button>

                <Button
                    fullWidth
                    variant="text"
                    onClick={handleAdminLogin}
                    startIcon={<AdminIcon />}
                    sx={{
                        color: colors.textSecondary,
                        borderRadius: 2.5,
                        py: 1,
                        fontWeight: 600,
                        textTransform: 'none',
                        '&:hover': {
                            color: colors.brand,
                            backgroundColor: colors.brandSoft,
                        },
                    }}
                >
                    Admin Portal
                </Button>
            </Box>
        </Box>
    );

    return (
        <Box
            sx={{
                minHeight: '100vh',
                backgroundColor: colors.bgPrimary,
                color: colors.textPrimary,
                transition: 'background-color 0.25s ease, color 0.25s ease',
            }}
        >
            {/* Top Navigation Bar */}
            <AppBar
                position="fixed"
                elevation={0}
                sx={{
                    position: 'fixed !important',
                    top: 0,
                    left: 0,
                    right: 0,
                    zIndex: '1300 !important',
                    borderRadius: 0,
                    backgroundColor: darkMode
                        ? 'rgba(15, 23, 42, 0.96)'
                        : 'rgba(255, 255, 255, 0.98)',
                    backdropFilter: 'blur(14px)',
                    borderBottom: `1px solid ${
                        darkMode ? 'rgba(148, 163, 184, 0.22)' : '#E2E8F0'
                    }`,
                    boxShadow: isScrolled
                        ? darkMode
                            ? '0 8px 28px rgba(0, 0, 0, 0.5)'
                            : '0 6px 24px rgba(15, 23, 42, 0.09)'
                        : darkMode
                            ? '0 2px 12px rgba(0, 0, 0, 0.35)'
                            : '0 2px 10px rgba(15, 23, 42, 0.05)',
                    transition: 'box-shadow 0.25s ease, background-color 0.25s ease',
                }}
            >
                <Container maxWidth="xl">
                    <Toolbar
                        disableGutters
                        sx={{
                            minHeight: { xs: 68, md: 74 },
                            justifyContent: 'space-between',
                        }}
                    >
                        {/* Brand */}
                        <Box
                            onClick={scrollToTop}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') scrollToTop();
                            }}
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1.5,
                                cursor: 'pointer',
                                borderRadius: 2,
                                pr: 1,
                            }}
                        >
                            <Avatar
                                src={orgSettings.organizationLogo || undefined}
                                sx={{
                                    width: 42,
                                    height: 42,
                                    background: colors.brandGradient,
                                    boxShadow: '0 4px 12px var(--org-primary-border, rgba(79, 70, 229, 0.3))',
                                }}
                            >
                                {!orgSettings.organizationLogo && <SchoolIcon sx={{ fontSize: 22, color: '#ffffff' }} />}
                            </Avatar>
                            <Box>
                                <Typography
                                    variant="h6"
                                    sx={{
                                        fontFamily: headingFont,
                                        fontWeight: 800,
                                        letterSpacing: '-0.02em',
                                        color: colors.textPrimary,
                                        lineHeight: 1.1,
                                    }}
                                >
                                    {orgName}
                                </Typography>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: colors.textMuted,
                                        fontWeight: 500,
                                        display: 'block',
                                        lineHeight: 1.2,
                                    }}
                                >
                                    {orgTagline}
                                </Typography>
                            </Box>
                        </Box>

                        {/* Desktop Nav Links */}
                        {!isMobile && (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                {navigationItems.map((item) => {
                                    const isActive = activeSection === item.id;
                                    return (
                                        <Button
                                            key={item.id}
                                            onClick={() => scrollToSection(item.id)}
                                            sx={{
                                                color: isActive
                                                    ? colors.brand
                                                    : darkMode
                                                        ? '#E2E8F0'
                                                        : '#334155',
                                                backgroundColor: isActive
                                                    ? colors.brandSoft
                                                    : 'transparent',
                                                fontWeight: isActive ? 700 : 600,
                                                fontSize: '0.925rem',
                                                px: 2,
                                                py: 1,
                                                borderRadius: 2.5,
                                                textTransform: 'none',
                                                '&:hover': {
                                                    color: colors.brand,
                                                    backgroundColor: colors.brandSoft,
                                                },
                                            }}
                                        >
                                            {item.text}
                                        </Button>
                                    );
                                })}
                            </Box>
                        )}

                        {/* Right Controls */}
                        {isMobile ? (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <IconButton
                                    aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                                    onClick={toggleDarkMode}
                                    sx={{
                                        color: colors.textPrimary,
                                        backgroundColor: colors.bgMuted,
                                    }}
                                >
                                    {darkMode ? <LightModeIcon fontSize="small" /> : <DarkModeIcon fontSize="small" />}
                                </IconButton>
                                <IconButton
                                    aria-label="Open navigation menu"
                                    onClick={handleDrawerToggle}
                                    sx={{ color: colors.textPrimary }}
                                >
                                    <MenuIcon />
                                </IconButton>
                            </Box>
                        ) : (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                                <Tooltip title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}>
                                    <IconButton
                                        aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                                        onClick={toggleDarkMode}
                                        sx={{
                                            color: colors.textSecondary,
                                            backgroundColor: colors.bgMuted,
                                            border: `1px solid ${colors.border}`,
                                            '&:hover': {
                                                backgroundColor: colors.brandSoft,
                                                color: colors.brand,
                                                borderColor: colors.borderStrong,
                                            },
                                        }}
                                    >
                                        {darkMode ? <LightModeIcon fontSize="small" /> : <DarkModeIcon fontSize="small" />}
                                    </IconButton>
                                </Tooltip>

                                <Tooltip title="Admin Portal Login">
                                    <Button
                                        variant="outlined"
                                        onClick={handleAdminLogin}
                                        startIcon={<AdminIcon fontSize="small" />}
                                        sx={{
                                            color: darkMode ? '#E2E8F0' : '#334155',
                                            borderColor: colors.border,
                                            fontWeight: 600,
                                            px: 2,
                                            py: 0.9,
                                            borderRadius: 2.5,
                                            textTransform: 'none',
                                            '&:hover': {
                                                color: colors.brand,
                                                borderColor: colors.brand,
                                                backgroundColor: colors.brandSoft,
                                            },
                                        }}
                                    >
                                        Admin
                                    </Button>
                                </Tooltip>

                                <Button
                                    variant="contained"
                                    onClick={handleLogin}
                                    startIcon={<LoginIcon fontSize="small" />}
                                    sx={{
                                        background: colors.brandGradient,
                                        color: '#FFFFFF',
                                        borderRadius: 2.5,
                                        px: 2.75,
                                        py: 1,
                                        fontWeight: 700,
                                        textTransform: 'none',
                                        boxShadow: '0 4px 14px var(--org-primary-border, rgba(79, 70, 229, 0.35))',
                                        '&:hover': {
                                            background: colors.brandDark,
                                            transform: 'translateY(-1px)',
                                            boxShadow: '0 6px 18px var(--org-primary-border, rgba(79, 70, 229, 0.45))',
                                        },
                                        transition: 'all 0.2s ease',
                                    }}
                                >
                                    Student Login
                                </Button>
                            </Box>
                        )}
                    </Toolbar>
                </Container>
            </AppBar>

            {/* Mobile Drawer */}
            <Drawer
                variant="temporary"
                anchor="right"
                open={mobileOpen}
                onClose={handleDrawerToggle}
                ModalProps={{ keepMounted: true }}
                sx={{
                    display: { xs: 'block', md: 'none' },
                    '& .MuiDrawer-paper': {
                        boxSizing: 'border-box',
                        width: 280,
                        borderRadius: 0,
                        backgroundColor: colors.bgSecondary,
                    },
                }}
            >
                {drawerContent}
            </Drawer>

            {/* Hero Section */}
            <Box
                id="hero"
                sx={{
                    position: 'relative',
                    background: colors.heroBg,
                    color: '#FFFFFF',
                    pt: { xs: 14, md: 16 },
                    pb: { xs: 9, md: 12 },
                    overflow: 'hidden',
                }}
            >
                {/* Soft Ambient Glows */}
                <Box
                    aria-hidden="true"
                    sx={{
                        position: 'absolute',
                        inset: 0,
                        backgroundImage:
                            'radial-gradient(circle at 18% 25%, var(--org-primary-border, rgba(99, 102, 241, 0.35)) 0%, transparent 45%), radial-gradient(circle at 85% 75%, rgba(20, 184, 166, 0.25) 0%, transparent 45%)',
                        pointerEvents: 'none',
                    }}
                />

                <Container maxWidth="xl" sx={{ position: 'relative', zIndex: 2 }}>
                    <Grid container spacing={{ xs: 5, md: 6 }} alignItems="center">
                        {/* Left Column: Value Proposition + CTAs */}
                        <Grid item xs={12} md={7}>
                            <Chip
                                icon={<AutoAwesomeIcon sx={{ color: '#FDE68A !important', fontSize: 18 }} />}
                                label="All-in-One Smart Tuition Platform"
                                sx={{
                                    mb: 3,
                                    px: 1,
                                    height: 36,
                                    backgroundColor: 'rgba(255, 255, 255, 0.12)',
                                    border: '1px solid rgba(255, 255, 255, 0.22)',
                                    color: '#FFFFFF',
                                    fontWeight: 600,
                                    fontSize: '0.85rem',
                                }}
                            />

                            <Typography
                                variant="h1"
                                sx={{
                                    fontFamily: headingFont,
                                    fontWeight: 800,
                                    fontSize: { xs: '2.35rem', sm: '3.15rem', md: '3.75rem' },
                                    lineHeight: 1.12,
                                    letterSpacing: '-0.025em',
                                    color: '#FFFFFF',
                                    mb: 2.5,
                                }}
                            >
                                Smart Tuition, Built for{' '}
                                <Box
                                    component="span"
                                    sx={{
                                        background: 'linear-gradient(90deg, #FDE68A 0%, #5EEAD4 100%)',
                                        backgroundClip: 'text',
                                        WebkitBackgroundClip: 'text',
                                        WebkitTextFillColor: 'transparent',
                                    }}
                                >
                                    Student Success
                                </Box>
                            </Typography>

                            <Typography
                                variant="h6"
                                sx={{
                                    color: 'rgba(241, 245, 249, 0.88)',
                                    fontWeight: 400,
                                    fontSize: { xs: '1.02rem', md: '1.18rem' },
                                    lineHeight: 1.65,
                                    maxWidth: 580,
                                    mb: 4,
                                }}
                            >
                                Find top tuition classes, mark attendance in seconds with QR codes,
                                practice timed MCQ quizzes, and track exam progress — all in one clear,
                                student-friendly workspace.
                            </Typography>

                            {/* Primary & Secondary Actions */}
                            <Stack
                                direction={{ xs: 'column', sm: 'row' }}
                                spacing={2}
                                sx={{ mb: 5 }}
                            >
                                <Button
                                    variant="contained"
                                    size="large"
                                    onClick={() => handleRegister()}
                                    endIcon={<ArrowForwardIcon />}
                                    sx={{
                                        backgroundColor: '#FFFFFF',
                                        color: '#1E1B4B',
                                        px: 4,
                                        py: 1.6,
                                        borderRadius: 3,
                                        fontWeight: 700,
                                        fontSize: '1rem',
                                        textTransform: 'none',
                                        boxShadow: '0 10px 28px rgba(0, 0, 0, 0.22)',
                                        '&:hover': {
                                            backgroundColor: '#EEF2FF',
                                            color: '#0F172A',
                                            boxShadow: '0 14px 32px rgba(0, 0, 0, 0.28)',
                                            transform: 'translateY(-2px)',
                                        },
                                        transition: 'all 0.2s ease',
                                    }}
                                >
                                    Register Online (Students)
                                </Button>

                                <Button
                                    variant="outlined"
                                    size="large"
                                    onClick={handleLogin}
                                    sx={{
                                        color: '#FFFFFF',
                                        borderColor: 'rgba(255, 255, 255, 0.45)',
                                        backgroundColor: 'rgba(255, 255, 255, 0.12)',
                                        px: 3.5,
                                        py: 1.6,
                                        borderRadius: 3,
                                        fontWeight: 600,
                                        fontSize: '1rem',
                                        textTransform: 'none',
                                        '&:hover': {
                                            borderColor: '#FFFFFF',
                                            backgroundColor: 'rgba(255, 255, 255, 0.2)',
                                            transform: 'translateY(-2px)',
                                        },
                                        transition: 'all 0.2s ease',
                                    }}
                                >
                                    Student Login
                                </Button>

                                <Button
                                    variant="outlined"
                                    size="large"
                                    onClick={() => scrollToSection('classes')}
                                    startIcon={<ClassIcon />}
                                    sx={{
                                        color: '#FFFFFF',
                                        borderColor: 'rgba(255, 255, 255, 0.4)',
                                        backgroundColor: 'rgba(255, 255, 255, 0.08)',
                                        px: 3.5,
                                        py: 1.6,
                                        borderRadius: 3,
                                        fontWeight: 600,
                                        fontSize: '1rem',
                                        textTransform: 'none',
                                        '&:hover': {
                                            borderColor: '#FFFFFF',
                                            backgroundColor: 'rgba(255, 255, 255, 0.16)',
                                            transform: 'translateY(-2px)',
                                        },
                                        transition: 'all 0.2s ease',
                                    }}
                                >
                                    Browse Classes
                                </Button>
                            </Stack>

                            {/* High-Contrast Live Stats Row */}
                            <Grid container spacing={2} sx={{ maxWidth: 560 }}>
                                {[
                                    {
                                        value: publicStats.loaded
                                            ? publicStats.activeStudents.toLocaleString()
                                            : '—',
                                        label: 'Active Students',
                                        color: '#FDE68A',
                                    },
                                    {
                                        value: publicStats.loaded
                                            ? publicStats.expertTeachers.toLocaleString()
                                            : teachersLoading
                                                ? '—'
                                                : teachers.length.toLocaleString(),
                                        label: 'Expert Teachers',
                                        color: '#5EEAD4',
                                    },
                                    publicStats.loaded && publicStats.totalExamAttempts > 0 && publicStats.examPassRate !== null
                                        ? {
                                              value: `${publicStats.examPassRate}%`,
                                              label: 'Exam Pass Rate',
                                              color: '#BFDBFE',
                                          }
                                        : {
                                              value: publicStats.loaded
                                                  ? publicStats.activeClasses.toLocaleString()
                                                  : classesLoading
                                                      ? '—'
                                                      : classes.length.toLocaleString(),
                                              label: 'Active Classes',
                                              color: '#BFDBFE',
                                          },
                                ].map((stat) => (
                                    <Grid item xs={4} key={stat.label}>
                                        <Box
                                            sx={{
                                                p: { xs: 1.5, sm: 2 },
                                                borderRadius: 3,
                                                backgroundColor: 'rgba(255, 255, 255, 0.08)',
                                                border: '1px solid rgba(255, 255, 255, 0.14)',
                                                backdropFilter: 'blur(8px)',
                                            }}
                                        >
                                            <Typography
                                                sx={{
                                                    fontFamily: headingFont,
                                                    fontWeight: 800,
                                                    fontSize: { xs: '1.25rem', sm: '1.65rem' },
                                                    color: stat.color,
                                                    lineHeight: 1.15,
                                                }}
                                            >
                                                {stat.value}
                                            </Typography>
                                            <Typography
                                                variant="caption"
                                                sx={{
                                                    color: 'rgba(241, 245, 249, 0.85)',
                                                    fontWeight: 500,
                                                    fontSize: { xs: '0.72rem', sm: '0.8rem' },
                                                }}
                                            >
                                                {stat.label}
                                            </Typography>
                                        </Box>
                                    </Grid>
                                ))}
                            </Grid>
                        </Grid>

                        {/* Right Column: Clear Interactive Student Hub Preview Card */}
                        <Grid item xs={12} md={5}>
                            <Box
                                sx={{
                                    animation: `${gentleFloat} 6s ease-in-out infinite`,
                                    maxWidth: 460,
                                    mx: 'auto',
                                }}
                            >
                                <Card
                                    sx={{
                                        backgroundColor: darkMode
                                            ? 'rgba(15, 23, 42, 0.88)'
                                            : 'rgba(255, 255, 255, 0.96)',
                                        color: darkMode ? '#F8FAFC' : '#0F172A',
                                        borderRadius: 4,
                                        border: '1px solid rgba(255, 255, 255, 0.25)',
                                        boxShadow: '0 24px 60px rgba(0, 0, 0, 0.32)',
                                        overflow: 'hidden',
                                    }}
                                >
                                    {/* Mini Card Header */}
                                    <Box
                                        sx={{
                                            px: 3,
                                            py: 2,
                                            background: 'linear-gradient(90deg, var(--org-primary, #4F46E5) 0%, var(--org-secondary, #0D9488) 100%)',
                                            color: '#FFFFFF',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                        }}
                                    >
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                                            <SchoolIcon fontSize="small" />
                                            <Typography sx={{ fontWeight: 700, fontSize: '0.95rem' }}>
                                                {orgName} Student Hub
                                            </Typography>
                                        </Box>
                                        <Chip
                                            label="Live Portal"
                                            size="small"
                                            sx={{
                                                backgroundColor: 'rgba(255,255,255,0.2)',
                                                color: '#FFFFFF',
                                                fontWeight: 600,
                                                fontSize: '0.72rem',
                                                height: 24,
                                            }}
                                        />
                                    </Box>

                                    <CardContent sx={{ p: 3 }}>
                                        {/* Progress Snapshot */}
                                        <Box
                                            sx={{
                                                p: 2,
                                                mb: 2.5,
                                                borderRadius: 3,
                                                backgroundColor: darkMode ? '#1E293B' : '#F8FAFC',
                                                border: `1px solid ${darkMode ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}`,
                                            }}
                                        >
                                            <Box
                                                sx={{
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center',
                                                    mb: 1,
                                                }}
                                            >
                                                <Typography
                                                    variant="body2"
                                                    sx={{
                                                        fontWeight: 700,
                                                        color: darkMode ? '#F8FAFC' : '#0F172A',
                                                    }}
                                                >
                                                    Monthly Learning Progress
                                                </Typography>
                                                <Typography
                                                    variant="body2"
                                                    sx={{ fontWeight: 800, color: 'var(--org-secondary, #0D9488)' }}
                                                >
                                                    92%
                                                </Typography>
                                            </Box>
                                            <LinearProgress
                                                variant="determinate"
                                                value={92}
                                                sx={{
                                                    height: 8,
                                                    borderRadius: 4,
                                                    backgroundColor: darkMode ? '#334155' : '#E2E8F0',
                                                    '& .MuiLinearProgress-bar': {
                                                        borderRadius: 4,
                                                        background: 'linear-gradient(90deg, var(--org-primary, #4F46E5), #14B8A6)',
                                                    },
                                                }}
                                            />
                                        </Box>

                                        {/* Quick Capability List */}
                                        <Stack spacing={1.5}>
                                            {[
                                                {
                                                    icon: <QrCodeIcon sx={{ color: 'var(--org-primary, #4F46E5)', fontSize: 20 }} />,
                                                    bg: darkMode ? 'var(--org-primary-soft, rgba(99, 102, 241, 0.18))' : 'var(--org-primary-soft, #EEF2FF)',
                                                    title: 'Instant QR Class Check-In',
                                                    sub: 'Scan & confirm attendance in 2 seconds',
                                                },
                                                {
                                                    icon: <QuizIcon sx={{ color: 'var(--org-secondary, #0D9488)', fontSize: 20 }} />,
                                                    bg: darkMode ? 'rgba(20, 184, 166, 0.18)' : '#CCFBF1',
                                                    title: 'Timed MCQ Speed Tests',
                                                    sub: 'Past paper drills with instant rankings',
                                                },
                                                {
                                                    icon: <PaymentsIcon sx={{ color: '#D97706', fontSize: 20 }} />,
                                                    bg: darkMode ? 'rgba(245, 158, 11, 0.18)' : '#FEF3C7',
                                                    title: 'Easy Online Fee Tracking',
                                                    sub: 'Clear payment receipts & approval updates',
                                                },
                                            ].map((row) => (
                                                <Box
                                                    key={row.title}
                                                    sx={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        gap: 1.75,
                                                        p: 1.25,
                                                        borderRadius: 2.5,
                                                        backgroundColor: darkMode
                                                            ? 'rgba(30, 41, 59, 0.7)'
                                                            : '#F8FAFC',
                                                    }}
                                                >
                                                    <Avatar
                                                        sx={{
                                                            width: 40,
                                                            height: 40,
                                                            backgroundColor: row.bg,
                                                            borderRadius: 2,
                                                        }}
                                                    >
                                                        {row.icon}
                                                    </Avatar>
                                                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                                                        <Typography
                                                            variant="body2"
                                                            sx={{
                                                                fontWeight: 700,
                                                                color: darkMode ? '#F8FAFC' : '#0F172A',
                                                            }}
                                                        >
                                                            {row.title}
                                                        </Typography>
                                                        <Typography
                                                            variant="caption"
                                                            sx={{
                                                                color: darkMode ? '#94A3B8' : '#64748B',
                                                                display: 'block',
                                                            }}
                                                        >
                                                            {row.sub}
                                                        </Typography>
                                                    </Box>
                                                    <CheckCircleIcon sx={{ color: '#10B981', fontSize: 20 }} />
                                                </Box>
                                            ))}
                                        </Stack>
                                    </CardContent>
                                </Card>
                            </Box>
                        </Grid>
                    </Grid>
                </Container>
            </Box>

            {/* How It Works Section */}
            <Box
                id="how-it-works"
                sx={{
                    py: { xs: 7, md: 9 },
                    backgroundColor: colors.bgSecondary,
                    borderBottom: `1px solid ${colors.border}`,
                }}
            >
                <Container maxWidth="xl">
                    <Box sx={{ textAlign: 'center', maxWidth: 680, mx: 'auto', mb: 6 }}>
                        <Chip
                            label="Simple 3-Step Journey"
                            size="small"
                            sx={{
                                mb: 2,
                                backgroundColor: colors.tealSoft,
                                color: colors.teal,
                                fontWeight: 700,
                                px: 1,
                            }}
                        />
                        <Typography
                            variant="h3"
                            sx={{
                                fontFamily: headingFont,
                                fontWeight: 800,
                                fontSize: { xs: '1.85rem', md: '2.5rem' },
                                color: colors.textPrimary,
                                mb: 1.5,
                            }}
                        >
                            How {orgName} Works
                        </Typography>
                        <Typography sx={{ color: colors.textSecondary, fontSize: '1.05rem', lineHeight: 1.65 }}>
                            Everything is organized so students and parents can get started in minutes without confusion.
                        </Typography>
                    </Box>

                    <Grid container spacing={3.5}>
                        {howItWorksSteps.map((item) => (
                            <Grid item xs={12} md={4} key={item.step}>
                                <Card
                                    elevation={0}
                                    sx={{
                                        height: '100%',
                                        backgroundColor: colors.surface,
                                        border: `1px solid ${colors.border}`,
                                        borderRadius: 4,
                                        boxShadow: colors.shadowCard,
                                        transition: 'transform 0.25s ease, box-shadow 0.25s ease',
                                        '&:hover': {
                                            transform: 'translateY(-4px)',
                                            boxShadow: colors.shadowCardHover,
                                        },
                                    }}
                                >
                                    <CardContent sx={{ p: 3.5 }}>
                                        <Box
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                mb: 2.5,
                                            }}
                                        >
                                            <Avatar
                                                sx={{
                                                    width: 54,
                                                    height: 54,
                                                    borderRadius: 3,
                                                    backgroundColor: item.accentBg,
                                                    color: item.accent,
                                                }}
                                            >
                                                {item.icon}
                                            </Avatar>
                                            <Typography
                                                sx={{
                                                    fontFamily: headingFont,
                                                    fontWeight: 800,
                                                    fontSize: '2rem',
                                                    color: darkMode
                                                        ? 'rgba(148, 163, 184, 0.22)'
                                                        : 'rgba(15, 23, 42, 0.08)',
                                                }}
                                            >
                                                {item.step}
                                            </Typography>
                                        </Box>
                                        <Typography
                                            variant="h6"
                                            sx={{
                                                fontFamily: headingFont,
                                                fontWeight: 700,
                                                color: colors.textPrimary,
                                                mb: 1,
                                            }}
                                        >
                                            {item.title}
                                        </Typography>
                                        <Typography
                                            variant="body2"
                                            sx={{ color: colors.textSecondary, lineHeight: 1.7, fontSize: '0.95rem' }}
                                        >
                                            {item.description}
                                        </Typography>
                                    </CardContent>
                                </Card>
                            </Grid>
                        ))}
                    </Grid>
                </Container>
            </Box>

            {/* Features Section */}
            <Box
                id="about"
                sx={{
                    py: { xs: 8, md: 10 },
                    backgroundColor: colors.bgPrimary,
                }}
            >
                <Container maxWidth="xl">
                    <Box sx={{ textAlign: 'center', maxWidth: 680, mx: 'auto', mb: 6 }}>
                        <Chip
                            label={`Why Choose ${orgName}`}
                            size="small"
                            sx={{
                                mb: 2,
                                backgroundColor: colors.brandSoft,
                                color: colors.brand,
                                fontWeight: 700,
                                px: 1,
                            }}
                        />
                        <Typography
                            variant="h3"
                            sx={{
                                fontFamily: headingFont,
                                fontWeight: 800,
                                fontSize: { xs: '1.85rem', md: '2.5rem' },
                                color: colors.textPrimary,
                                mb: 1.5,
                            }}
                        >
                            Designed for Effortless Learning
                        </Typography>
                        <Typography sx={{ color: colors.textSecondary, fontSize: '1.05rem', lineHeight: 1.65 }}>
                            Practical tools crafted for students, teachers, and tuition administrators to focus on what matters most: results.
                        </Typography>
                    </Box>

                    <Grid container spacing={3}>
                        {features.map((feature) => (
                            <Grid item xs={12} sm={6} md={4} key={feature.title}>
                                <Card
                                    elevation={0}
                                    sx={{
                                        height: '100%',
                                        backgroundColor: colors.surface,
                                        border: `1px solid ${colors.border}`,
                                        borderRadius: 4,
                                        boxShadow: colors.shadowCard,
                                        transition: 'all 0.25s ease',
                                        '&:hover': {
                                            transform: 'translateY(-5px)',
                                            boxShadow: colors.shadowCardHover,
                                            borderColor: colors.borderStrong,
                                        },
                                    }}
                                >
                                    <CardContent sx={{ p: 3.5 }}>
                                        <Avatar
                                            sx={{
                                                width: 56,
                                                height: 56,
                                                borderRadius: 3,
                                                backgroundColor: feature.bg,
                                                color: feature.color,
                                                mb: 2.5,
                                            }}
                                        >
                                            {feature.icon}
                                        </Avatar>
                                        <Typography
                                            variant="h6"
                                            sx={{
                                                fontFamily: headingFont,
                                                fontWeight: 700,
                                                color: colors.textPrimary,
                                                mb: 1,
                                            }}
                                        >
                                            {feature.title}
                                        </Typography>
                                        <Typography
                                            variant="body2"
                                            sx={{
                                                color: colors.textSecondary,
                                                lineHeight: 1.7,
                                                fontSize: '0.95rem',
                                            }}
                                        >
                                            {feature.description}
                                        </Typography>
                                    </CardContent>
                                </Card>
                            </Grid>
                        ))}
                    </Grid>
                </Container>
            </Box>

            {/* Interactive Searchable & Filterable Classes Section */}
            <Box
                id="classes"
                sx={{
                    py: { xs: 8, md: 10 },
                    backgroundColor: colors.bgSecondary,
                    borderTop: `1px solid ${colors.border}`,
                    borderBottom: `1px solid ${colors.border}`,
                }}
            >
                <Container maxWidth="xl">
                    <Box sx={{ textAlign: 'center', maxWidth: 720, mx: 'auto', mb: 5 }}>
                        <Chip
                            icon={<ClassIcon sx={{ fontSize: 16 }} />}
                            label="Available Tuition Classes"
                            size="small"
                            sx={{
                                mb: 2,
                                backgroundColor: colors.brandSoft,
                                color: colors.brand,
                                fontWeight: 700,
                                px: 1,
                                '& .MuiChip-icon': { color: colors.brand },
                            }}
                        />
                        <Typography
                            variant="h3"
                            sx={{
                                fontFamily: headingFont,
                                fontWeight: 800,
                                fontSize: { xs: '1.85rem', md: '2.5rem' },
                                color: colors.textPrimary,
                                mb: 1.5,
                            }}
                        >
                            Explore Our Classes
                        </Typography>
                        <Typography sx={{ color: colors.textSecondary, fontSize: '1.05rem', lineHeight: 1.65 }}>
                            Search by subject, teacher, or class name — all schedules and monthly fees are visible upfront with zero guesswork.
                        </Typography>
                    </Box>

                    {/* Search & Subject Filter Bar */}
                    <Box
                        sx={{
                            mb: 2.5,
                            p: { xs: 2, sm: 2.5 },
                            borderRadius: 3.5,
                            backgroundColor: colors.bgPrimary,
                            border: `1px solid ${colors.border}`,
                        }}
                    >
                        <Grid container spacing={2} alignItems="center">
                            <Grid item xs={12} md={5}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    placeholder="Search classes, subjects, or teachers..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    InputProps={{
                                        startAdornment: (
                                            <InputAdornment position="start">
                                                <SearchIcon sx={{ color: colors.textMuted }} />
                                            </InputAdornment>
                                        ),
                                        endAdornment: searchQuery ? (
                                            <InputAdornment position="end">
                                                <IconButton
                                                    size="small"
                                                    aria-label="Clear search"
                                                    onClick={() => setSearchQuery('')}
                                                    sx={{ color: colors.textMuted }}
                                                >
                                                    <ClearIcon fontSize="small" />
                                                </IconButton>
                                            </InputAdornment>
                                        ) : null,
                                        sx: {
                                            borderRadius: 2.5,
                                            backgroundColor: colors.surface,
                                            color: colors.textPrimary,
                                            '& input::placeholder': {
                                                color: colors.textMuted,
                                                opacity: 1,
                                            },
                                            '& fieldset': { borderColor: colors.border },
                                            '&:hover fieldset': { borderColor: colors.brand },
                                            '&.Mui-focused fieldset': { borderColor: colors.brand },
                                        },
                                    }}
                                />
                            </Grid>
                            <Grid item xs={12} md={7}>
                                <Box
                                    sx={{
                                        display: 'flex',
                                        gap: 1,
                                        flexWrap: 'wrap',
                                        justifyContent: { xs: 'flex-start', md: 'flex-end' },
                                    }}
                                >
                                    {subjectOptions.map((subject) => {
                                        const isSelected = selectedSubject === subject;
                                        return (
                                            <Chip
                                                key={subject}
                                                label={subject}
                                                clickable
                                                onClick={() => setSelectedSubject(subject)}
                                                sx={{
                                                    fontWeight: 600,
                                                    borderRadius: 2,
                                                    backgroundColor: isSelected
                                                        ? colors.brand
                                                        : colors.surface,
                                                    color: isSelected
                                                        ? '#FFFFFF'
                                                        : colors.textSecondary,
                                                    border: `1px solid ${
                                                        isSelected ? colors.brand : colors.border
                                                    }`,
                                                    '&:hover': {
                                                        backgroundColor: isSelected
                                                            ? colors.brandDark
                                                            : colors.brandSoft,
                                                        color: isSelected ? '#FFFFFF' : colors.brand,
                                                    },
                                                }}
                                            />
                                        );
                                    })}
                                </Box>
                            </Grid>
                        </Grid>
                    </Box>

                    {/* Class Result Count */}
                    {!classesLoading && classes.length > 0 && (
                        <Box
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                flexWrap: 'wrap',
                                gap: 1,
                                mb: 3,
                                px: 0.5,
                            }}
                        >
                            <Typography variant="body2" sx={{ color: colors.textMuted, fontWeight: 500 }}>
                                Showing <strong style={{ color: colors.textPrimary }}>{visibleClasses.length}</strong> of{' '}
                                <strong style={{ color: colors.textPrimary }}>{filteredClasses.length}</strong>{' '}
                                {filteredClasses.length === 1 ? 'class' : 'classes'}
                                {selectedSubject !== 'All' ? ` in ${selectedSubject}` : ''}
                                {searchQuery.trim() ? ` matching "${searchQuery.trim()}"` : ''}
                            </Typography>
                            {(searchQuery.trim() || selectedSubject !== 'All') && (
                                <Button
                                    size="small"
                                    onClick={() => {
                                        setSearchQuery('');
                                        setSelectedSubject('All');
                                    }}
                                    sx={{
                                        color: colors.brand,
                                        fontWeight: 600,
                                        textTransform: 'none',
                                    }}
                                >
                                    Clear filters
                                </Button>
                            )}
                        </Box>
                    )}

                    {/* Class Grid */}
                    {classesLoading ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
                            <CircularProgress sx={{ color: colors.brand }} />
                        </Box>
                    ) : visibleClasses.length > 0 ? (
                        <>
                            <Grid container spacing={3}>
                                {visibleClasses.map((cls, index) => {
                                    const classTitle = cls.class_name || cls.name || 'Tuition Class';
                                    const formattedFee = formatCurrency(cls.fee || cls.price);
                                    return (
                                        <Grid item xs={12} sm={6} lg={4} key={cls.id || cls.class_id || index}>
                                            <Card
                                                elevation={0}
                                                sx={{
                                                    height: '100%',
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    backgroundColor: colors.surface,
                                                    border: `1px solid ${colors.border}`,
                                                    borderRadius: 4,
                                                    boxShadow: colors.shadowCard,
                                                    overflow: 'hidden',
                                                    transition: 'all 0.25s ease',
                                                    '&:hover': {
                                                        transform: 'translateY(-5px)',
                                                        boxShadow: colors.shadowCardHover,
                                                        borderColor: colors.borderStrong,
                                                    },
                                                }}
                                            >
                                                {/* Subtle top accent stripe */}
                                                <Box
                                                    sx={{
                                                        height: 5,
                                                        background: colors.brandGradient,
                                                    }}
                                                />
                                                <CardContent
                                                    sx={{
                                                        p: 3,
                                                        display: 'flex',
                                                        flexDirection: 'column',
                                                        flexGrow: 1,
                                                    }}
                                                >
                                                    <Box
                                                        sx={{
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'space-between',
                                                            gap: 1,
                                                            mb: 2,
                                                        }}
                                                    >
                                                        <Chip
                                                            label={cls.subject || 'General'}
                                                            size="small"
                                                            sx={{
                                                                backgroundColor: colors.brandSoft,
                                                                color: colors.brand,
                                                                fontWeight: 700,
                                                                fontSize: '0.75rem',
                                                            }}
                                                        />
                                                        {formattedFee && (
                                                            <Typography
                                                                sx={{
                                                                    fontFamily: headingFont,
                                                                    fontWeight: 800,
                                                                    fontSize: '1.05rem',
                                                                    color: colors.teal,
                                                                }}
                                                            >
                                                                {formattedFee}
                                                                <Box
                                                                    component="span"
                                                                    sx={{
                                                                        fontSize: '0.75rem',
                                                                        fontWeight: 500,
                                                                        color: colors.textMuted,
                                                                    }}
                                                                >
                                                                    /mo
                                                                </Box>
                                                            </Typography>
                                                        )}
                                                    </Box>

                                                    <Typography
                                                        variant="h6"
                                                        sx={{
                                                            fontFamily: headingFont,
                                                            fontWeight: 700,
                                                            color: colors.textPrimary,
                                                            mb: 1,
                                                            lineHeight: 1.3,
                                                        }}
                                                    >
                                                        {classTitle}
                                                    </Typography>

                                                    <Typography
                                                        variant="body2"
                                                        sx={{
                                                            color: colors.textSecondary,
                                                            lineHeight: 1.65,
                                                            mb: 2.5,
                                                            flexGrow: 1,
                                                        }}
                                                    >
                                                        {cls.description ||
                                                            'Comprehensive curriculum with structured lessons, study materials, and regular assessments.'}
                                                    </Typography>

                                                    <Divider sx={{ borderColor: colors.border, mb: 2 }} />

                                                    {/* Clear Metadata Rows (always visible on mobile & desktop!) */}
                                                    <Stack spacing={1} sx={{ mb: 2.5 }}>
                                                        {cls.teacher_name && (
                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                <PeopleIcon sx={{ fontSize: 18, color: colors.textMuted }} />
                                                                <Typography
                                                                    variant="body2"
                                                                    sx={{ color: colors.textPrimary, fontWeight: 500 }}
                                                                >
                                                                    {cls.teacher_name}
                                                                </Typography>
                                                            </Box>
                                                        )}
                                                        {cls.schedule && (
                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                <ScheduleIcon sx={{ fontSize: 18, color: colors.textMuted }} />
                                                                <Typography
                                                                    variant="body2"
                                                                    sx={{ color: colors.textSecondary }}
                                                                >
                                                                    {cls.schedule}
                                                                </Typography>
                                                            </Box>
                                                        )}
                                                    </Stack>

                                                    <Button
                                                        fullWidth
                                                        variant="outlined"
                                                        onClick={() => handleRegister(cls.class_id || cls.id || '')}
                                                        endIcon={<ArrowForwardIcon fontSize="small" />}
                                                        sx={{
                                                            borderColor: colors.borderStrong,
                                                            color: colors.brand,
                                                            borderRadius: 2.5,
                                                            py: 1,
                                                            fontWeight: 700,
                                                            textTransform: 'none',
                                                            '&:hover': {
                                                                background: colors.brandGradient,
                                                                color: '#FFFFFF',
                                                                borderColor: 'transparent',
                                                            },
                                                        }}
                                                    >
                                                        Register & Enroll Online
                                                    </Button>
                                                </CardContent>
                                            </Card>
                                        </Grid>
                                    );
                                })}
                            </Grid>

                            {filteredClasses.length > 6 && (
                                <Box sx={{ textAlign: 'center', mt: 4 }}>
                                    <Button
                                        variant="outlined"
                                        onClick={() => setShowAllClasses((prev) => !prev)}
                                        sx={{
                                            borderColor: colors.borderStrong,
                                            color: colors.brand,
                                            px: 4,
                                            py: 1.2,
                                            borderRadius: 3,
                                            fontWeight: 700,
                                            textTransform: 'none',
                                        }}
                                    >
                                        {showAllClasses
                                            ? 'Show Fewer Classes'
                                            : `View All ${filteredClasses.length} Classes`}
                                    </Button>
                                </Box>
                            )}
                        </>
                    ) : (
                        <Box
                            sx={{
                                textAlign: 'center',
                                py: 6,
                                px: 3,
                                borderRadius: 4,
                                backgroundColor: colors.bgPrimary,
                                border: `1px dashed ${colors.border}`,
                            }}
                        >
                            <ClassIcon sx={{ fontSize: 52, color: colors.textMuted, mb: 1.5 }} />
                            <Typography variant="h6" sx={{ color: colors.textPrimary, fontWeight: 700, mb: 0.75 }}>
                                No matching classes found
                            </Typography>
                            <Typography variant="body2" sx={{ color: colors.textSecondary, mb: 2.5 }}>
                                Try clearing your search term or selecting a different subject filter.
                            </Typography>
                            <Button
                                variant="contained"
                                onClick={() => {
                                    setSearchQuery('');
                                    setSelectedSubject('All');
                                }}
                                sx={{
                                    background: colors.brandGradient,
                                    textTransform: 'none',
                                    fontWeight: 600,
                                    borderRadius: 2.5,
                                }}
                            >
                                Reset Filters
                            </Button>
                        </Box>
                    )}
                </Container>
            </Box>

            {/* Teachers / Faculty Section */}
            <Box
                id="teachers"
                sx={{
                    py: { xs: 8, md: 10 },
                    backgroundColor: colors.bgPrimary,
                }}
            >
                <Container maxWidth="xl">
                    <Box sx={{ textAlign: 'center', maxWidth: 700, mx: 'auto', mb: 6 }}>
                        <Chip
                            icon={<PeopleIcon sx={{ fontSize: 16 }} />}
                            label="Our Faculty"
                            size="small"
                            sx={{
                                mb: 2,
                                backgroundColor: colors.tealSoft,
                                color: colors.teal,
                                fontWeight: 700,
                                px: 1,
                                '& .MuiChip-icon': { color: colors.teal },
                            }}
                        />
                        <Typography
                            variant="h3"
                            sx={{
                                fontFamily: headingFont,
                                fontWeight: 800,
                                fontSize: { xs: '1.85rem', md: '2.5rem' },
                                color: colors.textPrimary,
                                mb: 1.5,
                            }}
                        >
                            Meet Our Experienced Educators
                        </Typography>
                        <Typography sx={{ color: colors.textSecondary, fontSize: '1.05rem', lineHeight: 1.65 }}>
                            Dedicated subject specialists who guide students with clarity, patience, and proven exam strategies.
                        </Typography>
                    </Box>

                    {teachersLoading ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                            <CircularProgress sx={{ color: colors.brand }} />
                        </Box>
                    ) : (
                        <>
                            <Grid container spacing={3}>
                                {visibleTeachers.map((teacher, index) => {
                                    const safeName = teacher.name || `${orgName} Educator`;
                                    const initials = getInitials(safeName);
                                    return (
                                        <Grid item xs={12} sm={6} md={3} key={teacher.id || index}>
                                            <Card
                                                elevation={0}
                                                sx={{
                                                    height: '100%',
                                                    backgroundColor: colors.surface,
                                                    border: `1px solid ${colors.border}`,
                                                    borderRadius: 4,
                                                    boxShadow: colors.shadowCard,
                                                    transition: 'all 0.25s ease',
                                                    '&:hover': {
                                                        transform: 'translateY(-4px)',
                                                        boxShadow: colors.shadowCardHover,
                                                        borderColor: colors.borderStrong,
                                                    },
                                                }}
                                            >
                                                <CardContent
                                                    sx={{
                                                        p: 3,
                                                        textAlign: 'center',
                                                        display: 'flex',
                                                        flexDirection: 'column',
                                                        alignItems: 'center',
                                                        height: '100%',
                                                    }}
                                                >
                                                    <Avatar
                                                        src={teacher.profile_picture || undefined}
                                                        alt={safeName}
                                                        sx={{
                                                            width: 76,
                                                            height: 76,
                                                            mb: 2,
                                                            fontSize: '1.45rem',
                                                            fontWeight: 800,
                                                            background: colors.brandGradient,
                                                            color: '#FFFFFF',
                                                            boxShadow: '0 8px 20px var(--org-primary-border, rgba(79, 70, 229, 0.25))',
                                                        }}
                                                    >
                                                        {initials}
                                                    </Avatar>

                                                    <Typography
                                                        variant="h6"
                                                        sx={{
                                                            fontFamily: headingFont,
                                                            fontWeight: 700,
                                                            color: colors.textPrimary,
                                                            mb: 0.75,
                                                            fontSize: '1.05rem',
                                                        }}
                                                    >
                                                        {safeName}
                                                    </Typography>

                                                    {teacher.subjects && (
                                                        <Chip
                                                            label={String(teacher.subjects)}
                                                            size="small"
                                                            sx={{
                                                                mb: 2,
                                                                backgroundColor: colors.brandSoft,
                                                                color: colors.brand,
                                                                fontWeight: 600,
                                                                fontSize: '0.75rem',
                                                                maxWidth: '100%',
                                                            }}
                                                        />
                                                    )}

                                                    <Divider sx={{ width: '100%', borderColor: colors.border, mb: 2 }} />

                                                    <Stack
                                                        spacing={1}
                                                        sx={{
                                                            width: '100%',
                                                            textAlign: 'left',
                                                            flexGrow: 1,
                                                        }}
                                                    >
                                                        {teacher.qualification && (
                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                <QualificationIcon
                                                                    sx={{ fontSize: 17, color: colors.brand, flexShrink: 0 }}
                                                                />
                                                                <Typography
                                                                    variant="caption"
                                                                    sx={{ color: colors.textSecondary, fontSize: '0.82rem' }}
                                                                >
                                                                    {teacher.qualification}
                                                                </Typography>
                                                            </Box>
                                                        )}

                                                        {Number(teacher.experience) > 0 && (
                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                <TimeIcon
                                                                    sx={{ fontSize: 17, color: colors.teal, flexShrink: 0 }}
                                                                />
                                                                <Typography
                                                                    variant="caption"
                                                                    sx={{ color: colors.textSecondary, fontSize: '0.82rem' }}
                                                                >
                                                                    {teacher.experience} years teaching experience
                                                                </Typography>
                                                            </Box>
                                                        )}

                                                        {teacher.phone && (
                                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                                <PhoneIcon
                                                                    sx={{ fontSize: 16, color: colors.textMuted, flexShrink: 0 }}
                                                                />
                                                                <Typography
                                                                    variant="caption"
                                                                    sx={{ color: colors.textMuted, fontSize: '0.82rem' }}
                                                                >
                                                                    {teacher.phone}
                                                                </Typography>
                                                            </Box>
                                                        )}
                                                    </Stack>
                                                </CardContent>
                                            </Card>
                                        </Grid>
                                    );
                                })}
                            </Grid>

                            {teachers.length > 8 && (
                                <Box sx={{ textAlign: 'center', mt: 4 }}>
                                    <Button
                                        variant="outlined"
                                        onClick={() => setShowAllTeachers((prev) => !prev)}
                                        sx={{
                                            borderColor: colors.borderStrong,
                                            color: colors.brand,
                                            px: 4,
                                            py: 1.2,
                                            borderRadius: 3,
                                            fontWeight: 700,
                                            textTransform: 'none',
                                        }}
                                    >
                                        {showAllTeachers
                                            ? 'Show Fewer Teachers'
                                            : `View All ${teachers.length} Teachers`}
                                    </Button>
                                </Box>
                            )}
                        </>
                    )}
                </Container>
            </Box>

            {/* Contact & Frequently Asked Questions Section */}
            <Box
                id="contact"
                sx={{
                    py: { xs: 8, md: 10 },
                    backgroundColor: colors.bgSecondary,
                    borderTop: `1px solid ${colors.border}`,
                }}
            >
                <Container maxWidth="xl">
                    <Grid container spacing={5} alignItems="flex-start">
                        {/* Left: Contact Info */}
                        <Grid item xs={12} md={5}>
                            <Chip
                                icon={<SupportIcon sx={{ fontSize: 16 }} />}
                                label="Help & Support"
                                size="small"
                                sx={{
                                    mb: 2,
                                    backgroundColor: colors.brandSoft,
                                    color: colors.brand,
                                    fontWeight: 700,
                                    px: 1,
                                    '& .MuiChip-icon': { color: colors.brand },
                                }}
                            />
                            <Typography
                                variant="h3"
                                sx={{
                                    fontFamily: headingFont,
                                    fontWeight: 800,
                                    fontSize: { xs: '1.85rem', md: '2.35rem' },
                                    color: colors.textPrimary,
                                    mb: 1.5,
                                }}
                            >
                                Need Help Getting Started?
                            </Typography>
                            <Typography
                                sx={{
                                    color: colors.textSecondary,
                                    lineHeight: 1.7,
                                    mb: 4,
                                    fontSize: '1rem',
                                }}
                            >
                                Have questions about class schedules, enrollment, or fee payments? Reach out to our student support desk anytime.
                            </Typography>

                            <Stack spacing={2}>
                                {[
                                    {
                                        icon: <EmailIcon sx={{ color: colors.brand }} />,
                                        bg: colors.brandSoft,
                                        label: 'Email Support',
                                        value: orgSettings.supportEmail || 'support@genesistuition.edu',
                                        href: `mailto:${orgSettings.supportEmail || 'support@genesistuition.edu'}`,
                                    },
                                    {
                                        icon: <PhoneIcon sx={{ color: colors.teal }} />,
                                        bg: colors.tealSoft,
                                        label: 'Student Helpdesk',
                                        value: orgSettings.supportPhone || '+94 11 234 5678',
                                        href: `tel:${String(orgSettings.supportPhone || '+94112345678').replace(/\s+/g, '')}`,
                                    },
                                    {
                                        icon: <LocationIcon sx={{ color: '#D97706' }} />,
                                        bg: darkMode ? 'rgba(245, 158, 11, 0.16)' : '#FEF3C7',
                                        label: 'Main Institute',
                                        value: orgSettings.organizationAddress || 'Colombo, Sri Lanka • Mon–Sun, 8:00 AM – 7:00 PM',
                                        href: null,
                                    },
                                ].map((contact) => (
                                    <Box
                                        key={contact.label}
                                        component={contact.href ? 'a' : 'div'}
                                        href={contact.href || undefined}
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 2,
                                            p: 2,
                                            borderRadius: 3,
                                            backgroundColor: colors.bgPrimary,
                                            border: `1px solid ${colors.border}`,
                                            textDecoration: 'none',
                                            transition: 'border-color 0.2s ease',
                                            '&:hover': contact.href
                                                ? { borderColor: colors.brand }
                                                : undefined,
                                        }}
                                    >
                                        <Avatar
                                            sx={{
                                                width: 44,
                                                height: 44,
                                                borderRadius: 2.5,
                                                backgroundColor: contact.bg,
                                            }}
                                        >
                                            {contact.icon}
                                        </Avatar>
                                        <Box>
                                            <Typography
                                                variant="caption"
                                                sx={{ color: colors.textMuted, fontWeight: 600, display: 'block' }}
                                            >
                                                {contact.label}
                                            </Typography>
                                            <Typography
                                                variant="body2"
                                                sx={{ color: colors.textPrimary, fontWeight: 600 }}
                                            >
                                                {contact.value}
                                            </Typography>
                                        </Box>
                                    </Box>
                                ))}
                            </Stack>
                        </Grid>

                        {/* Right: Interactive FAQ Accordions */}
                        <Grid item xs={12} md={7}>
                            <Typography
                                variant="h5"
                                sx={{
                                    fontFamily: headingFont,
                                    fontWeight: 700,
                                    color: colors.textPrimary,
                                    mb: 2.5,
                                }}
                            >
                                Frequently Asked Questions
                            </Typography>
                            <Stack spacing={1.5}>
                                {getFaqItems(orgName).map((faq, idx) => (
                                    <Accordion
                                        key={faq.question}
                                        defaultExpanded={idx === 0}
                                        disableGutters
                                        elevation={0}
                                        sx={{
                                            backgroundColor: colors.bgPrimary,
                                            border: `1px solid ${colors.border}`,
                                            borderRadius: '14px !important',
                                            overflow: 'hidden',
                                            '&::before': { display: 'none' },
                                        }}
                                    >
                                        <AccordionSummary
                                            expandIcon={<ExpandMoreIcon sx={{ color: colors.brand }} />}
                                            sx={{ px: 2.5, py: 0.75 }}
                                        >
                                            <Typography
                                                sx={{
                                                    fontWeight: 700,
                                                    color: colors.textPrimary,
                                                    fontSize: '0.98rem',
                                                }}
                                            >
                                                {faq.question}
                                            </Typography>
                                        </AccordionSummary>
                                        <AccordionDetails sx={{ px: 2.5, pt: 0, pb: 2.5 }}>
                                            <Typography
                                                variant="body2"
                                                sx={{
                                                    color: colors.textSecondary,
                                                    lineHeight: 1.7,
                                                    fontSize: '0.94rem',
                                                }}
                                            >
                                                {faq.answer}
                                            </Typography>
                                        </AccordionDetails>
                                    </Accordion>
                                ))}
                            </Stack>
                        </Grid>
                    </Grid>

                    {/* Clean Bottom CTA Banner */}
                    <Box
                        sx={{
                            mt: 8,
                            p: { xs: 4, md: 5 },
                            borderRadius: 5,
                            background: colors.heroBg,
                            color: '#FFFFFF',
                            display: 'flex',
                            flexDirection: { xs: 'column', md: 'row' },
                            alignItems: { xs: 'flex-start', md: 'center' },
                            justifyContent: 'space-between',
                            gap: 3,
                        }}
                    >
                        <Box sx={{ maxWidth: 600 }}>
                            <Typography
                                variant="h4"
                                sx={{
                                    fontFamily: headingFont,
                                    fontWeight: 800,
                                    fontSize: { xs: '1.6rem', md: '2rem' },
                                    mb: 1,
                                }}
                            >
                                Ready to Start Learning with {orgName}?
                            </Typography>
                            <Typography sx={{ color: 'rgba(241, 245, 249, 0.85)', fontSize: '1rem' }}>
                                Sign in to view your classes, study materials, attendance QR pass, and exam results.
                            </Typography>
                        </Box>
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ flexShrink: 0 }}>
                            <Button
                                variant="contained"
                                size="large"
                                onClick={handleLogin}
                                endIcon={<ArrowForwardIcon />}
                                sx={{
                                    backgroundColor: '#FFFFFF',
                                    color: '#1E1B4B',
                                    px: 3.5,
                                    py: 1.4,
                                    borderRadius: 3,
                                    fontWeight: 700,
                                    textTransform: 'none',
                                    '&:hover': {
                                        backgroundColor: '#EEF2FF',
                                        color: '#0F172A',
                                        transform: 'translateY(-2px)',
                                    },
                                }}
                            >
                                Student Login
                            </Button>
                            <Button
                                variant="outlined"
                                size="large"
                                onClick={handleAdminLogin}
                                startIcon={<AdminIcon />}
                                sx={{
                                    color: '#FFFFFF',
                                    borderColor: 'rgba(255, 255, 255, 0.45)',
                                    px: 3,
                                    py: 1.4,
                                    borderRadius: 3,
                                    fontWeight: 600,
                                    textTransform: 'none',
                                    '&:hover': {
                                        borderColor: '#FFFFFF',
                                        backgroundColor: 'rgba(255, 255, 255, 0.12)',
                                    },
                                }}
                            >
                                Admin Portal
                            </Button>
                        </Stack>
                    </Box>
                </Container>
            </Box>

            {/* Footer */}
            <Box
                component="footer"
                sx={{
                    py: 6,
                    backgroundColor: darkMode ? '#060A14' : '#0F172A',
                    color: '#E2E8F0',
                }}
            >
                <Container maxWidth="xl">
                    <Grid container spacing={4} justifyContent="space-between">
                        <Grid item xs={12} md={5}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
                                <Avatar
                                    src={orgSettings.organizationLogo || undefined}
                                    sx={{
                                        width: 42,
                                        height: 42,
                                        background: colors.brandGradient,
                                    }}
                                >
                                    {!orgSettings.organizationLogo && <SchoolIcon sx={{ fontSize: 22, color: '#FFFFFF' }} />}
                                </Avatar>
                                <Box>
                                    <Typography
                                        variant="h6"
                                        sx={{ fontFamily: headingFont, fontWeight: 800, color: '#FFFFFF', lineHeight: 1.1 }}
                                    >
                                        {orgName}
                                    </Typography>
                                    <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                                        {orgTagline}
                                    </Typography>
                                </Box>
                            </Box>
                            <Typography
                                variant="body2"
                                sx={{ color: '#94A3B8', lineHeight: 1.7, maxWidth: 380 }}
                            >
                                Empowering students, teachers, and tuition institutes with clear scheduling, QR attendance, MCQ practice, and transparent progress tracking.
                            </Typography>
                        </Grid>

                        <Grid item xs={6} sm={4} md={3}>
                            <Typography
                                variant="subtitle2"
                                sx={{ color: '#FFFFFF', fontWeight: 700, mb: 1.5, letterSpacing: '0.04em' }}
                            >
                                EXPLORE
                            </Typography>
                            <Stack spacing={1}>
                                {navigationItems.map((item) => (
                                    <Typography
                                        key={item.id}
                                        variant="body2"
                                        onClick={() => scrollToSection(item.id)}
                                        sx={{
                                            color: '#94A3B8',
                                            cursor: 'pointer',
                                            width: 'fit-content',
                                            '&:hover': { color: '#FFFFFF' },
                                        }}
                                    >
                                        {item.text}
                                    </Typography>
                                ))}
                            </Stack>
                        </Grid>

                        <Grid item xs={6} sm={4} md={3}>
                            <Typography
                                variant="subtitle2"
                                sx={{ color: '#FFFFFF', fontWeight: 700, mb: 1.5, letterSpacing: '0.04em' }}
                            >
                                PORTALS
                            </Typography>
                            <Stack spacing={1}>
                                <Typography
                                    variant="body2"
                                    onClick={handleLogin}
                                    sx={{
                                        color: '#94A3B8',
                                        cursor: 'pointer',
                                        width: 'fit-content',
                                        '&:hover': { color: '#FFFFFF' },
                                    }}
                                >
                                    Student & Teacher Login
                                </Typography>
                                <Typography
                                    variant="body2"
                                    onClick={handleAdminLogin}
                                    sx={{
                                        color: '#94A3B8',
                                        cursor: 'pointer',
                                        width: 'fit-content',
                                        '&:hover': { color: '#FFFFFF' },
                                    }}
                                >
                                    Admin Dashboard Login
                                </Typography>
                            </Stack>
                        </Grid>
                    </Grid>

                    <Divider sx={{ my: 4, borderColor: 'rgba(148, 163, 184, 0.16)' }} />

                    <Box
                        sx={{
                            display: 'flex',
                            flexDirection: { xs: 'column', sm: 'row' },
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 1,
                            pr: { sm: 9 },
                        }}
                    >
                        <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                            © {new Date().getFullYear()} {orgName} {orgTagline}. All rights reserved.
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                            Built for clarity, accessibility, and student achievement
                        </Typography>
                    </Box>
                </Container>
            </Box>

            {/* Floating Back-to-Top Button */}
            <Zoom in={isScrolled}>
                <Fab
                    size="medium"
                    aria-label="Scroll back to top"
                    onClick={scrollToTop}
                    sx={{
                        position: 'fixed',
                        bottom: 24,
                        right: 24,
                        zIndex: 1200,
                        background: colors.brandGradient,
                        color: '#FFFFFF',
                        boxShadow: '0 8px 24px var(--org-primary-border, rgba(79, 70, 229, 0.4))',
                        '&:hover': {
                            background: colors.brandDark,
                        },
                    }}
                >
                    <ArrowUpIcon />
                </Fab>
            </Zoom>
        </Box>
    );
};

export default LandingPage;
