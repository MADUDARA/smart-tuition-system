import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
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
    Divider,
    Avatar,
    Chip,
    Fade,
    InputAdornment,
    Stack,
    Alert,
    Snackbar,
    List,
    ListItem,
    ListItemIcon,
    ListItemText,
} from '@mui/material';
import {
    ExpandMore as ExpandMoreIcon,
    Search as SearchIcon,
    Email as EmailIcon,
    Phone as PhoneIcon,
    LocationOn as LocationIcon,
    MenuBook as MenuBookIcon,
    Help as HelpIcon,
    Support as SupportIcon,
    CheckCircle as CheckCircleIcon,
    TipsAndUpdates as TipIcon,
    Launch as LaunchIcon,
    Print as PrintIcon,
    UnfoldMore as ExpandAllIcon,
    UnfoldLess as CollapseAllIcon,
    Security as SecurityIcon,
    RocketLaunch as QuickStartIcon,
    Clear as ClearIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../../context/ThemeContext';
import { useLanguage } from '../../../context/LanguageContext';
import { useOrganization } from '../../../context/OrganizationContext';
import { getStoredAuthUser } from '../../../utils/teacherAdminPreferences';
import { getManualConfigForUser } from './helpManualData';

const Help = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { darkMode } = useThemeContext();
    const { t } = useLanguage();
    const { settings: orgSettings } = useOrganization();
    const currentUser = getStoredAuthUser();

    const manualConfig = useMemo(
        () => getManualConfigForUser(currentUser, location.pathname),
        [currentUser?.role, currentUser?.custom_type_key, location.pathname]
    );

    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [expandedManualIds, setExpandedManualIds] = useState(() =>
        manualConfig.sections[0] ? [manualConfig.sections[0].id] : []
    );
    const [expandedFaq, setExpandedFaq] = useState('faq-0');

    // Reset open panel & category filter if user role changes
    useEffect(() => {
        setSelectedCategory('all');
        setExpandedManualIds(manualConfig.sections[0] ? [manualConfig.sections[0].id] : []);
        setExpandedFaq('faq-0');
    }, [manualConfig]);

    // Support contact form state
    const [contactForm, setContactForm] = useState({
        name: currentUser?.name || '',
        email: currentUser?.email || '',
        message: '',
    });
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    const normalizedQuery = searchQuery.trim().toLowerCase();

    const filteredManualSections = useMemo(() => {
        return manualConfig.sections.filter((section) => {
            const matchesCategory = selectedCategory === 'all' || section.category === selectedCategory;
            if (!matchesCategory) return false;
            if (!normalizedQuery) return true;
            const haystack = [
                section.title,
                section.badge,
                section.summary,
                section.tip,
                section.path,
                ...(section.capabilities || []),
                ...(section.steps || []),
            ]
                .join(' ')
                .toLowerCase();
            return haystack.includes(normalizedQuery);
        });
    }, [manualConfig.sections, selectedCategory, normalizedQuery]);

    const filteredFaqs = useMemo(() => {
        if (!normalizedQuery) return manualConfig.faqs;
        return manualConfig.faqs.filter(
            (faq) =>
                faq.question.toLowerCase().includes(normalizedQuery) ||
                faq.answer.toLowerCase().includes(normalizedQuery)
        );
    }, [manualConfig.faqs, normalizedQuery]);

    const toggleManualSection = (id) => {
        setExpandedManualIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const allVisibleExpanded =
        filteredManualSections.length > 0 &&
        filteredManualSections.every((sec) => expandedManualIds.includes(sec.id));

    const handleToggleExpandAll = () => {
        if (allVisibleExpanded) {
            setExpandedManualIds([]);
        } else {
            setExpandedManualIds(filteredManualSections.map((sec) => sec.id));
        }
    };

    const handlePrintManual = () => {
        setExpandedManualIds(manualConfig.sections.map((sec) => sec.id));
        setTimeout(() => {
            window.print();
        }, 250);
    };

    const handleSendSupportMessage = () => {
        if (!contactForm.name.trim() || !contactForm.email.trim() || !contactForm.message.trim()) {
            setSnackbar({
                open: true,
                message: 'Please fill in your name, email, and message before sending.',
                severity: 'warning',
            });
            return;
        }
        setSnackbar({
            open: true,
            message: `Support inquiry recorded. You can also reach us directly at ${orgSettings.supportEmail || 'support@genesistuition.edu'}.`,
            severity: 'success',
        });
        setContactForm((prev) => ({ ...prev, message: '' }));
    };

    const surfaceCardSx = {
        backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
        border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
        borderRadius: '16px',
        boxShadow: darkMode
            ? '0 8px 24px rgba(0, 0, 0, 0.28)'
            : '0 4px 20px rgba(15, 23, 42, 0.05)',
    };

    const inputSx = {
        '& .MuiOutlinedInput-root': {
            borderRadius: '10px',
            backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
            color: darkMode ? '#F8FAFC' : '#0F172A',
            '& input::placeholder, & textarea::placeholder': {
                color: darkMode ? '#64748B' : '#94A3B8',
                opacity: 1,
            },
            '& fieldset': {
                borderColor: darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0',
            },
            '&:hover fieldset': {
                borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
            },
            '&.Mui-focused fieldset': {
                borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                borderWidth: '2px',
            },
        },
        '& .MuiInputLabel-root': {
            color: darkMode ? '#94A3B8' : '#64748B',
        },
    };

    const orgName = orgSettings.organizationName || 'Genesis';
    const quickStartCols = manualConfig.quickStart.length === 5 ? 2.4 : manualConfig.quickStart.length === 4 ? 3 : 4;

    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                width: '100%',
                minHeight: '100%',
                backgroundColor: darkMode ? '#0B1120' : '#F8FAFC',
                px: { xs: 2, md: 3 },
                pb: 4,
            }}
        >
            <Fade in timeout={400}>
                <Box>
                    {/* Header Card */}
                    <Box
                        sx={{
                            ...surfaceCardSx,
                            display: 'flex',
                            flexDirection: { xs: 'column', md: 'row' },
                            justifyContent: 'space-between',
                            alignItems: { xs: 'stretch', md: 'center' },
                            gap: 2,
                            mb: 3,
                            p: { xs: 2.5, sm: 3 },
                        }}
                    >
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                            <Avatar
                                sx={{
                                    background:
                                        'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                    width: { xs: 48, sm: 54 },
                                    height: { xs: 48, sm: 54 },
                                    borderRadius: '14px',
                                    boxShadow: '0 8px 20px var(--org-primary-border, rgba(79, 70, 229, 0.3))',
                                }}
                            >
                                <MenuBookIcon sx={{ color: '#FFFFFF', fontSize: { xs: 24, sm: 28 } }} />
                            </Avatar>
                            <Box>
                                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                                    <Typography
                                        variant="h4"
                                        sx={{
                                            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                            color: darkMode ? '#F8FAFC' : '#0F172A',
                                            fontWeight: 800,
                                            fontSize: { xs: '1.35rem', sm: '1.7rem', md: '1.9rem' },
                                        }}
                                    >
                                        {manualConfig.title}
                                    </Typography>
                                    <Chip
                                        icon={<SecurityIcon sx={{ fontSize: 15, color: '#FFFFFF !important' }} />}
                                        label={`${manualConfig.roleLabel} • ${manualConfig.sections.length} Modules`}
                                        size="small"
                                        sx={{
                                            backgroundColor: 'var(--org-primary, #4F46E5)',
                                            color: '#FFFFFF',
                                            fontWeight: 700,
                                            fontSize: '0.72rem',
                                        }}
                                    />
                                </Stack>
                                <Typography
                                    variant="body2"
                                    sx={{
                                        color: darkMode ? '#94A3B8' : '#64748B',
                                        fontSize: { xs: '0.875rem', sm: '0.95rem' },
                                        mt: 0.5,
                                    }}
                                >
                                    {manualConfig.subtitle} for {orgName} Smart Tuition System
                                </Typography>
                            </Box>
                        </Box>

                        <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap>
                            <Button
                                variant="outlined"
                                size="small"
                                startIcon={allVisibleExpanded ? <CollapseAllIcon /> : <ExpandAllIcon />}
                                onClick={handleToggleExpandAll}
                                sx={{
                                    borderRadius: '10px',
                                    textTransform: 'none',
                                    fontWeight: 600,
                                    borderColor: darkMode ? 'rgba(148, 163, 184, 0.3)' : '#CBD5E1',
                                    color: darkMode ? '#E2E8F0' : '#334155',
                                }}
                            >
                                {allVisibleExpanded ? 'Collapse All' : 'Expand All'}
                            </Button>
                            <Button
                                variant="contained"
                                size="small"
                                startIcon={<PrintIcon />}
                                onClick={handlePrintManual}
                                sx={{
                                    borderRadius: '10px',
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    backgroundColor: 'var(--org-primary, #4F46E5)',
                                    '&:hover': {
                                        backgroundColor: 'var(--org-primary-dark, #4338CA)',
                                    },
                                }}
                            >
                                Print / Save PDF Manual
                            </Button>
                        </Stack>
                    </Box>

                    {/* Quick Start Setup Roadmap */}
                    {manualConfig.quickStart.length > 0 && (
                        <Card elevation={0} sx={{ ...surfaceCardSx, mb: 3 }}>
                            <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 2 }}>
                                    <QuickStartIcon
                                        sx={{
                                            color: darkMode
                                                ? 'var(--org-primary-light, #818CF8)'
                                                : 'var(--org-primary, #4F46E5)',
                                        }}
                                    />
                                    <Typography
                                        variant="h6"
                                        sx={{
                                            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                            fontWeight: 700,
                                            color: darkMode ? '#F8FAFC' : '#0F172A',
                                        }}
                                    >
                                        {manualConfig.quickStartTitle}
                                    </Typography>
                                </Box>
                                <Grid container spacing={2}>
                                    {manualConfig.quickStart.map((item) => (
                                        <Grid item xs={12} sm={6} md={quickStartCols} key={item.step}>
                                            <Box
                                                onClick={() => item.path && navigate(item.path)}
                                                sx={{
                                                    height: '100%',
                                                    p: 2,
                                                    borderRadius: '12px',
                                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                                    border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                                                    cursor: item.path ? 'pointer' : 'default',
                                                    transition: 'all 0.2s ease',
                                                    '&:hover': item.path
                                                        ? {
                                                              borderColor: 'var(--org-primary, #4F46E5)',
                                                              transform: 'translateY(-2px)',
                                                          }
                                                        : {},
                                                }}
                                            >
                                                <Chip
                                                    label={`Step ${item.step}`}
                                                    size="small"
                                                    sx={{
                                                        mb: 1,
                                                        height: 22,
                                                        fontSize: '0.7rem',
                                                        fontWeight: 800,
                                                        backgroundColor: darkMode
                                                            ? 'rgba(99, 102, 241, 0.2)'
                                                            : 'var(--org-primary-soft, #EEF2FF)',
                                                        color: darkMode
                                                            ? 'var(--org-primary-light, #A5B4FC)'
                                                            : 'var(--org-primary, #4F46E5)',
                                                    }}
                                                />
                                                <Typography
                                                    variant="subtitle2"
                                                    sx={{
                                                        fontWeight: 700,
                                                        color: darkMode ? '#F8FAFC' : '#0F172A',
                                                        mb: 0.5,
                                                    }}
                                                >
                                                    {item.title}
                                                </Typography>
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        color: darkMode ? '#94A3B8' : '#64748B',
                                                        display: 'block',
                                                        lineHeight: 1.45,
                                                    }}
                                                >
                                                    {item.description}
                                                </Typography>
                                            </Box>
                                        </Grid>
                                    ))}
                                </Grid>
                            </CardContent>
                        </Card>
                    )}

                    {/* Search & Category Filter Card */}
                    <Card elevation={0} sx={{ ...surfaceCardSx, mb: 3 }}>
                        <CardContent sx={{ p: 2.5 }}>
                            <Box
                                sx={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                    gap: 1,
                                    mb: 1.75,
                                }}
                            >
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                                    <SearchIcon
                                        sx={{
                                            color: darkMode
                                                ? 'var(--org-primary-light, #818CF8)'
                                                : 'var(--org-primary, #4F46E5)',
                                            fontSize: 22,
                                        }}
                                    />
                                    <Typography
                                        variant="subtitle1"
                                        sx={{
                                            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                            color: darkMode ? '#F8FAFC' : '#0F172A',
                                            fontWeight: 700,
                                        }}
                                    >
                                        Search {manualConfig.roleLabel} Manual & FAQs
                                    </Typography>
                                </Box>
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
                                    Showing {filteredManualSections.length} of {manualConfig.sections.length} modules •{' '}
                                    {filteredFaqs.length} FAQs
                                </Typography>
                            </Box>

                            <TextField
                                fullWidth
                                size="small"
                                placeholder={manualConfig.searchPlaceholder}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                InputProps={{
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <SearchIcon sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontSize: 20 }} />
                                        </InputAdornment>
                                    ),
                                    endAdornment: searchQuery ? (
                                        <InputAdornment position="end">
                                            <Button
                                                size="small"
                                                onClick={() => setSearchQuery('')}
                                                startIcon={<ClearIcon fontSize="small" />}
                                                sx={{ textTransform: 'none', minWidth: 'auto', color: darkMode ? '#94A3B8' : '#64748B' }}
                                            >
                                                Clear
                                            </Button>
                                        </InputAdornment>
                                    ) : null,
                                }}
                                sx={{ ...inputSx, mb: manualConfig.categories.length > 1 ? 2 : 0 }}
                            />

                            {manualConfig.categories.length > 1 && (
                                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                    {manualConfig.categories.map((cat) => {
                                        const active = selectedCategory === cat.key;
                                        return (
                                            <Chip
                                                key={cat.key}
                                                label={cat.label}
                                                clickable
                                                onClick={() => setSelectedCategory(cat.key)}
                                                sx={{
                                                    fontWeight: 600,
                                                    borderRadius: '10px',
                                                    backgroundColor: active
                                                        ? 'var(--org-primary, #4F46E5)'
                                                        : darkMode
                                                          ? '#0F172A'
                                                          : '#F1F5F9',
                                                    color: active ? '#FFFFFF' : darkMode ? '#CBD5E1' : '#334155',
                                                    border: active
                                                        ? '1px solid var(--org-primary, #4F46E5)'
                                                        : `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0'}`,
                                                    '&:hover': {
                                                        backgroundColor: active
                                                            ? 'var(--org-primary-dark, #4338CA)'
                                                            : darkMode
                                                              ? '#1E293B'
                                                              : '#E2E8F0',
                                                    },
                                                }}
                                            />
                                        );
                                    })}
                                </Stack>
                            )}
                        </CardContent>
                    </Card>

                    {/* Role-Specific Complete User Manual */}
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                        <Typography
                            variant="h5"
                            sx={{
                                fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                fontWeight: 800,
                                color: darkMode ? '#F8FAFC' : '#0F172A',
                            }}
                        >
                            {manualConfig.manualHeading}
                        </Typography>
                    </Box>

                    {filteredManualSections.length === 0 ? (
                        <Alert severity="info" sx={{ mb: 4, borderRadius: '12px' }}>
                            No manual sections matched &ldquo;{searchQuery}&rdquo;. Try clearing the search or choosing{' '}
                            <strong>All Modules</strong>.
                        </Alert>
                    ) : (
                        <Stack spacing={2} sx={{ mb: 4 }}>
                            {filteredManualSections.map((section) => {
                                const isExpanded = expandedManualIds.includes(section.id);
                                return (
                                    <Accordion
                                        key={section.id}
                                        expanded={isExpanded}
                                        onChange={() => toggleManualSection(section.id)}
                                        elevation={0}
                                        sx={{
                                            ...surfaceCardSx,
                                            overflow: 'hidden',
                                            '&:before': { display: 'none' },
                                            borderColor: isExpanded
                                                ? darkMode
                                                    ? 'var(--org-primary-light, #818CF8)'
                                                    : 'var(--org-primary, #4F46E5)'
                                                : darkMode
                                                  ? 'rgba(148, 163, 184, 0.16)'
                                                  : '#E2E8F0',
                                        }}
                                    >
                                        <AccordionSummary
                                            expandIcon={<ExpandMoreIcon sx={{ color: darkMode ? '#F8FAFC' : '#0F172A' }} />}
                                            sx={{ px: { xs: 2, sm: 3 }, py: 1 }}
                                        >
                                            <Box
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    width: '100%',
                                                    pr: 1.5,
                                                    gap: 2,
                                                    flexWrap: 'wrap',
                                                }}
                                            >
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                                    <Avatar
                                                        sx={{
                                                            width: 42,
                                                            height: 42,
                                                            borderRadius: '12px',
                                                            backgroundColor: darkMode
                                                                ? 'rgba(99, 102, 241, 0.18)'
                                                                : 'var(--org-primary-soft, #EEF2FF)',
                                                            color: darkMode
                                                                ? 'var(--org-primary-light, #A5B4FC)'
                                                                : 'var(--org-primary, #4F46E5)',
                                                        }}
                                                    >
                                                        {section.icon}
                                                    </Avatar>
                                                    <Box>
                                                        <Typography
                                                            variant="subtitle1"
                                                            sx={{
                                                                fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                                                fontWeight: 700,
                                                                color: darkMode ? '#F8FAFC' : '#0F172A',
                                                            }}
                                                        >
                                                            {section.title}
                                                        </Typography>
                                                        <Typography
                                                            variant="body2"
                                                            sx={{
                                                                color: darkMode ? '#94A3B8' : '#64748B',
                                                                fontSize: '0.84rem',
                                                            }}
                                                        >
                                                            {section.summary}
                                                        </Typography>
                                                    </Box>
                                                </Box>
                                                <Chip
                                                    label={section.badge}
                                                    size="small"
                                                    sx={{
                                                        fontWeight: 700,
                                                        fontSize: '0.72rem',
                                                        backgroundColor: darkMode ? '#0F172A' : '#F1F5F9',
                                                        color: darkMode ? '#CBD5E1' : '#475569',
                                                        border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0'}`,
                                                    }}
                                                />
                                            </Box>
                                        </AccordionSummary>

                                        <AccordionDetails
                                            sx={{
                                                px: { xs: 2, sm: 3 },
                                                pb: 3,
                                                pt: 1,
                                                borderTop: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.12)' : '#F1F5F9'}`,
                                            }}
                                        >
                                            <Grid container spacing={3} sx={{ mt: 0.25 }}>
                                                {/* Key Features */}
                                                <Grid item xs={12} md={6}>
                                                    <Typography
                                                        variant="subtitle2"
                                                        sx={{
                                                            fontWeight: 800,
                                                            textTransform: 'uppercase',
                                                            letterSpacing: '0.04em',
                                                            fontSize: '0.75rem',
                                                            color: darkMode
                                                                ? 'var(--org-primary-light, #A5B4FC)'
                                                                : 'var(--org-primary, #4F46E5)',
                                                            mb: 1,
                                                        }}
                                                    >
                                                        Key Capabilities
                                                    </Typography>
                                                    <List dense disablePadding>
                                                        {section.capabilities.map((cap, idx) => (
                                                            <ListItem key={idx} alignItems="flex-start" sx={{ px: 0, py: 0.5 }}>
                                                                <ListItemIcon sx={{ minWidth: 28, mt: 0.35 }}>
                                                                    <CheckCircleIcon sx={{ fontSize: 17, color: '#10B981' }} />
                                                                </ListItemIcon>
                                                                <ListItemText
                                                                    primary={cap}
                                                                    primaryTypographyProps={{
                                                                        variant: 'body2',
                                                                        sx: {
                                                                            color: darkMode ? '#E2E8F0' : '#334155',
                                                                            lineHeight: 1.55,
                                                                        },
                                                                    }}
                                                                />
                                                            </ListItem>
                                                        ))}
                                                    </List>
                                                </Grid>

                                                {/* Step-by-Step Guide */}
                                                <Grid item xs={12} md={6}>
                                                    <Typography
                                                        variant="subtitle2"
                                                        sx={{
                                                            fontWeight: 800,
                                                            textTransform: 'uppercase',
                                                            letterSpacing: '0.04em',
                                                            fontSize: '0.75rem',
                                                            color: darkMode
                                                                ? 'var(--org-primary-light, #A5B4FC)'
                                                                : 'var(--org-primary, #4F46E5)',
                                                            mb: 1,
                                                        }}
                                                    >
                                                        Step-by-Step Instructions
                                                    </Typography>
                                                    <Stack spacing={1.25}>
                                                        {section.steps.map((stepText, idx) => (
                                                            <Box
                                                                key={idx}
                                                                sx={{
                                                                    display: 'flex',
                                                                    alignItems: 'flex-start',
                                                                    gap: 1.25,
                                                                    p: 1.25,
                                                                    borderRadius: '10px',
                                                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                                                    border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.12)' : '#E2E8F0'}`,
                                                                }}
                                                            >
                                                                <Avatar
                                                                    sx={{
                                                                        width: 24,
                                                                        height: 24,
                                                                        fontSize: '0.75rem',
                                                                        fontWeight: 800,
                                                                        backgroundColor: 'var(--org-primary, #4F46E5)',
                                                                        color: '#FFFFFF',
                                                                        flexShrink: 0,
                                                                    }}
                                                                >
                                                                    {idx + 1}
                                                                </Avatar>
                                                                <Typography
                                                                    variant="body2"
                                                                    sx={{
                                                                        color: darkMode ? '#E2E8F0' : '#334155',
                                                                        lineHeight: 1.55,
                                                                    }}
                                                                >
                                                                    {stepText}
                                                                </Typography>
                                                            </Box>
                                                        ))}
                                                    </Stack>
                                                </Grid>
                                            </Grid>

                                            {/* Pro Tip + Quick Navigation */}
                                            <Box
                                                sx={{
                                                    mt: 2.5,
                                                    p: 1.75,
                                                    borderRadius: '12px',
                                                    backgroundColor: darkMode
                                                        ? 'rgba(14, 165, 233, 0.1)'
                                                        : '#F0F9FF',
                                                    border: `1px solid ${darkMode ? 'rgba(56, 189, 248, 0.25)' : '#BAE6FD'}`,
                                                    display: 'flex',
                                                    flexDirection: { xs: 'column', sm: 'row' },
                                                    justifyContent: 'space-between',
                                                    alignItems: { xs: 'flex-start', sm: 'center' },
                                                    gap: 1.5,
                                                }}
                                            >
                                                <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25 }}>
                                                    <TipIcon sx={{ color: '#0284C7', fontSize: 20, mt: 0.15, flexShrink: 0 }} />
                                                    <Typography
                                                        variant="body2"
                                                        sx={{
                                                            color: darkMode ? '#BAE6FD' : '#0C4A6E',
                                                            lineHeight: 1.5,
                                                        }}
                                                    >
                                                        <strong>Tip:</strong> {section.tip}
                                                    </Typography>
                                                </Box>
                                                {section.path && (
                                                    <Button
                                                        variant="contained"
                                                        size="small"
                                                        endIcon={<LaunchIcon sx={{ fontSize: 16 }} />}
                                                        onClick={() => navigate(section.path)}
                                                        sx={{
                                                            flexShrink: 0,
                                                            borderRadius: '9px',
                                                            textTransform: 'none',
                                                            fontWeight: 700,
                                                            backgroundColor: 'var(--org-primary, #4F46E5)',
                                                            '&:hover': {
                                                                backgroundColor: 'var(--org-primary-dark, #4338CA)',
                                                            },
                                                        }}
                                                    >
                                                        Open Page
                                                    </Button>
                                                )}
                                            </Box>
                                        </AccordionDetails>
                                    </Accordion>
                                );
                            })}
                        </Stack>
                    )}

                    {/* FAQs Section */}
                    <Typography
                        variant="h5"
                        sx={{
                            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                            fontWeight: 800,
                            color: darkMode ? '#F8FAFC' : '#0F172A',
                            mb: 2,
                        }}
                    >
                        {t('help.faqTitle')}
                    </Typography>
                    <Paper
                        elevation={0}
                        sx={{
                            ...surfaceCardSx,
                            mb: 4,
                            overflow: 'hidden',
                        }}
                    >
                        {filteredFaqs.length === 0 ? (
                            <Box sx={{ p: 3 }}>
                                <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                    No FAQs matched your search.
                                </Typography>
                            </Box>
                        ) : (
                            filteredFaqs.map((faq, index) => {
                                const panelKey = `faq-${index}`;
                                return (
                                    <Accordion
                                        key={panelKey}
                                        expanded={expandedFaq === panelKey}
                                        onChange={(_, isExp) => setExpandedFaq(isExp ? panelKey : false)}
                                        elevation={0}
                                        sx={{
                                            backgroundColor: 'transparent',
                                            borderBottom:
                                                index < filteredFaqs.length - 1
                                                    ? `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.14)' : '#F1F5F9'}`
                                                    : 'none',
                                            '&:before': { display: 'none' },
                                        }}
                                    >
                                        <AccordionSummary
                                            expandIcon={<ExpandMoreIcon sx={{ color: darkMode ? '#F8FAFC' : '#0F172A' }} />}
                                        >
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                                                <HelpIcon
                                                    sx={{
                                                        fontSize: 19,
                                                        color: darkMode
                                                            ? 'var(--org-primary-light, #818CF8)'
                                                            : 'var(--org-primary, #4F46E5)',
                                                    }}
                                                />
                                                <Typography
                                                    sx={{
                                                        fontWeight: 600,
                                                        color: darkMode ? '#F8FAFC' : '#0F172A',
                                                    }}
                                                >
                                                    {faq.question}
                                                </Typography>
                                            </Box>
                                        </AccordionSummary>
                                        <AccordionDetails sx={{ pt: 0, pb: 2.25, pl: 5.5 }}>
                                            <Typography
                                                variant="body2"
                                                sx={{
                                                    color: darkMode ? '#CBD5E1' : '#475569',
                                                    lineHeight: 1.65,
                                                }}
                                            >
                                                {faq.answer}
                                            </Typography>
                                        </AccordionDetails>
                                    </Accordion>
                                );
                            })
                        )}
                    </Paper>

                    {/* Contact Support Section */}
                    <Typography
                        variant="h5"
                        sx={{
                            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                            fontWeight: 800,
                            color: darkMode ? '#F8FAFC' : '#0F172A',
                            mb: 2,
                        }}
                    >
                        {t('help.contactSupport')}
                    </Typography>
                    <Paper elevation={0} sx={{ ...surfaceCardSx, p: { xs: 2.5, sm: 3 } }}>
                        <Grid container spacing={3}>
                            <Grid item xs={12} md={4}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                    <Avatar
                                        sx={{
                                            width: 40,
                                            height: 40,
                                            backgroundColor: darkMode ? 'rgba(99, 102, 241, 0.16)' : '#EEF2FF',
                                            color: 'var(--org-primary, #4F46E5)',
                                        }}
                                    >
                                        <EmailIcon fontSize="small" />
                                    </Avatar>
                                    <Box>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                            Support Email
                                        </Typography>
                                        <Typography
                                            variant="body2"
                                            sx={{ fontWeight: 600, color: darkMode ? '#F8FAFC' : '#0F172A' }}
                                        >
                                            {orgSettings.supportEmail || 'support@genesistuition.edu'}
                                        </Typography>
                                    </Box>
                                </Box>
                            </Grid>
                            <Grid item xs={12} md={4}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                    <Avatar
                                        sx={{
                                            width: 40,
                                            height: 40,
                                            backgroundColor: darkMode ? 'rgba(99, 102, 241, 0.16)' : '#EEF2FF',
                                            color: 'var(--org-primary, #4F46E5)',
                                        }}
                                    >
                                        <PhoneIcon fontSize="small" />
                                    </Avatar>
                                    <Box>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                            Support Phone
                                        </Typography>
                                        <Typography
                                            variant="body2"
                                            sx={{ fontWeight: 600, color: darkMode ? '#F8FAFC' : '#0F172A' }}
                                        >
                                            {orgSettings.supportPhone || '+94 11 234 5678'}
                                        </Typography>
                                    </Box>
                                </Box>
                            </Grid>
                            <Grid item xs={12} md={4}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                    <Avatar
                                        sx={{
                                            width: 40,
                                            height: 40,
                                            backgroundColor: darkMode ? 'rgba(99, 102, 241, 0.16)' : '#EEF2FF',
                                            color: 'var(--org-primary, #4F46E5)',
                                        }}
                                    >
                                        <LocationIcon fontSize="small" />
                                    </Avatar>
                                    <Box>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                            Institute Address
                                        </Typography>
                                        <Typography
                                            variant="body2"
                                            sx={{ fontWeight: 600, color: darkMode ? '#F8FAFC' : '#0F172A' }}
                                        >
                                            {orgSettings.organizationAddress || '123 Education St, Colombo, Sri Lanka'}
                                        </Typography>
                                    </Box>
                                </Box>
                            </Grid>
                        </Grid>

                        <Divider sx={{ my: 3, borderColor: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0' }} />

                        <Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                                <SupportIcon sx={{ color: 'var(--org-primary, #4F46E5)', fontSize: 21 }} />
                                <Typography
                                    variant="h6"
                                    sx={{
                                        fontWeight: 700,
                                        color: darkMode ? '#F8FAFC' : '#0F172A',
                                    }}
                                >
                                    Send us a message
                                </Typography>
                            </Box>
                            <Grid container spacing={2}>
                                <Grid item xs={12} md={6}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label={t('common.name')}
                                        value={contactForm.name}
                                        onChange={(e) => setContactForm((prev) => ({ ...prev, name: e.target.value }))}
                                        sx={inputSx}
                                    />
                                </Grid>
                                <Grid item xs={12} md={6}>
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label={t('common.email')}
                                        value={contactForm.email}
                                        onChange={(e) => setContactForm((prev) => ({ ...prev, email: e.target.value }))}
                                        sx={inputSx}
                                    />
                                </Grid>
                                <Grid item xs={12}>
                                    <TextField
                                        fullWidth
                                        label="Message"
                                        multiline
                                        rows={4}
                                        value={contactForm.message}
                                        onChange={(e) => setContactForm((prev) => ({ ...prev, message: e.target.value }))}
                                        placeholder="Describe the issue or feature question..."
                                        sx={inputSx}
                                    />
                                </Grid>
                                <Grid item xs={12}>
                                    <Button
                                        variant="contained"
                                        onClick={handleSendSupportMessage}
                                        sx={{
                                            borderRadius: '10px',
                                            textTransform: 'none',
                                            fontWeight: 700,
                                            px: 3,
                                            backgroundColor: 'var(--org-primary, #4F46E5)',
                                            '&:hover': {
                                                backgroundColor: 'var(--org-primary-dark, #4338CA)',
                                            },
                                        }}
                                    >
                                        Send Message
                                    </Button>
                                </Grid>
                            </Grid>
                        </Box>
                    </Paper>
                </Box>
            </Fade>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={5000}
                onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <Alert
                    onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                    severity={snackbar.severity}
                    sx={{ borderRadius: '10px' }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
};

export default Help;
