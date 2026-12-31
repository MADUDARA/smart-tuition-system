import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
    Box,
    Button,
    Container,
    TextField,
    Typography,
    Alert,
    InputAdornment,
    IconButton,
    Divider,
    Avatar,
    Card,
    CardContent,
    Chip,
    Tooltip,
    CircularProgress,
    Grid,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    FormHelperText,
    Stepper,
    Step,
    StepLabel,
    Autocomplete,
} from '@mui/material';
import {
    Person as PersonIcon,
    Email as EmailIcon,
    Lock as LockIcon,
    Phone as PhoneIcon,
    Badge as BadgeIcon,
    School as SchoolIcon,
    Home as HomeIcon,
    FamilyRestroom as ParentIcon,
    Visibility,
    VisibilityOff,
    ArrowBack as ArrowBackIcon,
    ArrowForward as ArrowForwardIcon,
    LightMode as LightModeIcon,
    DarkMode as DarkModeIcon,
    CheckCircle as CheckCircleIcon,
    HowToReg as RegisterIcon,
    UploadFile as UploadFileIcon,
    Login as LoginIcon,
    Class as ClassIcon,
    Add as AddIcon,
    Delete as DeleteIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';
import { useOrganization } from '../context/OrganizationContext';
import { getTownsByDistrict } from '../data/sriLankaLocations';
import {
    SRI_LANKA_SCHOOLS_BY_DISTRICT,
    ALL_SRI_LANKA_SCHOOLS,
    resolveSriLankaDistrict,
} from '../data/sriLankaSchools';

const API_BASE_URL = 'http://localhost:5000';

const SRI_LANKAN_DISTRICTS = [
    'Ampara', 'Anuradhapura', 'Badulla', 'Batticaloa', 'Colombo', 'Galle',
    'Gampaha', 'Hambantota', 'Jaffna', 'Kalutara', 'Kandy', 'Kegalle',
    'Kilinochchi', 'Kurunegala', 'Mannar', 'Matale', 'Matara', 'Monaragala',
    'Mullaitivu', 'Nuwara Eliya', 'Polonnaruwa', 'Puttalam', 'Ratnapura',
    'Trincomalee', 'Vavuniya',
];

const STEPS = ['Personal & Account', 'Academic & Class', 'Parent & Finish'];

const normalizePhoneDigits = (phone) => {
    let digits = String(phone || '').replace(/\D/g, '');
    if (digits.startsWith('94') && digits.length === 11) digits = digits.slice(2);
    else if (digits.startsWith('0') && digits.length === 10) digits = digits.slice(1);
    return digits;
};

const StudentRegister = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { darkMode, toggleDarkMode } = useThemeContext();
    const { settings: orgSettings } = useOrganization();
    const orgName = orgSettings.organizationName || 'Genesis';

    const [activeStep, setActiveStep] = useState(0);
    const [loadingOptions, setLoadingOptions] = useState(true);
    const [classes, setClasses] = useState([]);
    const [availableSubjects, setAvailableSubjects] = useState([]);
    const [availableTeachers, setAvailableTeachers] = useState([]);

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const createEmptyEnrollment = () => ({ subject: '', teacher_name: '', class_id: '' });
    const [classEnrollments, setClassEnrollments] = useState([createEmptyEnrollment()]);
    const [enrollmentRowErrors, setEnrollmentRowErrors] = useState([]);
    const [idCardFile, setIdCardFile] = useState(null);
    const [idCardPreview, setIdCardPreview] = useState('');
    const [registeredResult, setRegisteredResult] = useState(null);

    const currentYear = new Date().getFullYear();
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        confirmPassword: '',
        phone: '',
        nic: '',
        gender: '',
        birthday: '',
        street: '',
        city: '',
        district: '',
        school_name: '',
        al_exam_year: String(currentYear),
        shy_attempt: 'First Shy',
        subjects: '',
        teacher_name: '',
        class_id: '',
        parent_name: '',
        parent_phone: '',
        parent_email: '',
    });

    // Load active classes, subjects, and teachers for public registration
    useEffect(() => {
        let cancelled = false;
        const loadOptions = async () => {
            try {
                setLoadingOptions(true);
                const res = await fetch(`${API_BASE_URL}/api/students/public-registration-options`);
                const data = await res.json().catch(() => ({}));
                if (cancelled) return;

                if (res.ok && data.success) {
                    const loadedClasses = Array.isArray(data.classes) ? data.classes : [];
                    setClasses(loadedClasses);
                    setAvailableSubjects(Array.isArray(data.subjects) ? data.subjects : []);
                    setAvailableTeachers(Array.isArray(data.teachers) ? data.teachers : []);

                    // Pre-select class if user came from a Landing Page class card (?class_id=...)
                    const preClassId = searchParams.get('class_id');
                    if (preClassId) {
                        const matched = loadedClasses.find((c) => String(c.class_id) === String(preClassId));
                        if (matched) {
                            setClassEnrollments([{
                                subject: matched.subject || '',
                                teacher_name: matched.teacher_name || '',
                                class_id: matched.class_id,
                            }]);
                            setFormData((prev) => ({
                                ...prev,
                                subjects: matched.subject || prev.subjects,
                                teacher_name: matched.teacher_name || prev.teacher_name,
                                class_id: matched.class_id,
                                al_exam_year: matched.al_year ? String(matched.al_year) : prev.al_exam_year,
                            }));
                        }
                    }
                }
            } catch (err) {
                console.error('Error loading registration options:', err);
            } finally {
                if (!cancelled) setLoadingOptions(false);
            }
        };
        loadOptions();
        return () => {
            cancelled = true;
        };
    }, [searchParams]);

    const subjectList = useMemo(() => {
        return Array.from(
            new Set([
                ...availableSubjects,
                ...(orgSettings.subjects || []),
                ...(formData.subjects ? [formData.subjects] : []),
            ])
        )
            .filter(Boolean)
            .sort();
    }, [availableSubjects, orgSettings.subjects, formData.subjects]);

    const filteredTeachers = useMemo(() => {
        if (!formData.subjects) return [];
        const subjLower = formData.subjects.trim().toLowerCase();
        return availableTeachers.filter((t) =>
            Array.isArray(t.subjects)
                ? t.subjects.some((s) => String(s).trim().toLowerCase() === subjLower)
                : String(t.subjects || '').toLowerCase().includes(subjLower)
        );
    }, [availableTeachers, formData.subjects]);

    const filteredClasses = useMemo(() => {
        const subjLower = String(formData.subjects || '').trim().toLowerCase();
        const teacherLower = String(formData.teacher_name || '').trim().toLowerCase();

        return classes.filter((cls) => {
            if (subjLower) {
                const clsSubject = String(cls.subject || '').trim().toLowerCase();
                if (clsSubject !== subjLower) return false;
            }
            if (teacherLower) {
                const clsTeacher = String(cls.teacher_name || '').trim().toLowerCase();
                if (clsTeacher && clsTeacher !== teacherLower) return false;
            }
            return true;
        });
    }, [classes, formData.subjects, formData.teacher_name]);

    const cityOptions = useMemo(
        () => getTownsByDistrict(formData.district),
        [formData.district]
    );

    const schoolOptions = useMemo(() => {
        const matchedDistrict = resolveSriLankaDistrict(formData.district);
        if (matchedDistrict && SRI_LANKA_SCHOOLS_BY_DISTRICT[matchedDistrict]) {
            return SRI_LANKA_SCHOOLS_BY_DISTRICT[matchedDistrict];
        }
        return ALL_SRI_LANKA_SCHOOLS.map((s) => s.name);
    }, [formData.district]);

    const autocompletePaperProps = {
        sx: {
            backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
            color: darkMode ? '#F8FAFC' : '#0F172A',
            border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.25)' : '#E2E8F0'}`,
            '& .MuiAutocomplete-option': {
                color: darkMode ? '#F8FAFC' : '#0F172A',
                '&:hover, &.Mui-focused': {
                    backgroundColor: darkMode ? 'rgba(129, 140, 248, 0.18)' : '#EEF2FF',
                },
            },
        },
    };

    const selectedClassObj = useMemo(
        () => classes.find((c) => String(c.class_id) === String(formData.class_id)) || null,
        [classes, formData.class_id]
    );

    const getRowTeachers = (subjName) => {
        const subjLower = String(subjName || '').trim().toLowerCase();
        if (!subjLower) return [];
        const byName = new Map();
        availableTeachers.forEach((t) => {
            if (t?.name && String(t.subjects || '').toLowerCase().includes(subjLower)) {
                byName.set(t.name.toLowerCase(), t);
            }
        });
        classes.forEach((c) => {
            const cSubj = String(c.subject || '').trim().toLowerCase();
            const tName = String(c.teacher_name || '').trim();
            if (tName && cSubj === subjLower && !byName.has(tName.toLowerCase())) {
                byName.set(tName.toLowerCase(), { id: c.teacher_id || tName, name: tName });
            }
        });
        return Array.from(byName.values());
    };

    const getRowClasses = (row) => {
        const subjLower = String(row?.subject || '').trim().toLowerCase();
        const tLower = String(row?.teacher_name || '').trim().toLowerCase();
        return classes.filter((cls) => {
            if (subjLower && String(cls.subject || '').trim().toLowerCase() !== subjLower) return false;
            if (tLower && String(cls.teacher_name || '').trim().toLowerCase() !== tLower) return false;
            return true;
        });
    };

    const syncEnrollmentsToForm = (nextRows) => {
        setClassEnrollments(nextRows);
        const subjs = Array.from(new Set(nextRows.map((r) => String(r.subject || '').trim()).filter(Boolean)));
        const tchs = Array.from(new Set(nextRows.map((r) => String(r.teacher_name || '').trim()).filter(Boolean)));
        const firstCid = nextRows.find((r) => r.class_id)?.class_id || '';
        setFormData((prev) => ({
            ...prev,
            subjects: subjs.join(', '),
            teacher_name: tchs.join(', '),
            class_id: firstCid,
        }));
    };

    const handleEnrollmentChange = (rowIdx, field, value) => {
        setError('');
        const nextRows = classEnrollments.map((row, idx) => {
            if (idx !== rowIdx) return row;
            const updated = { ...row, [field]: value };
            if (field === 'subject') {
                updated.teacher_name = '';
                updated.class_id = '';
            } else if (field === 'teacher_name') {
                updated.class_id = '';
            } else if (field === 'class_id') {
                const picked = classes.find((c) => String(c.class_id) === String(value));
                if (picked) {
                    if (!updated.subject && picked.subject) updated.subject = picked.subject;
                    if (!updated.teacher_name && picked.teacher_name) updated.teacher_name = picked.teacher_name;
                }
            }
            return updated;
        });
        setEnrollmentRowErrors((prev) => prev.map((e, i) => (i === rowIdx ? {} : e)));
        syncEnrollmentsToForm(nextRows);
    };

    const handleAddEnrollment = () => {
        setClassEnrollments((prev) => [...prev, createEmptyEnrollment()]);
        setEnrollmentRowErrors((prev) => [...prev, {}]);
    };

    const handleRemoveEnrollment = (rowIdx) => {
        if (classEnrollments.length <= 1) return;
        const nextRows = classEnrollments.filter((_, i) => i !== rowIdx);
        setEnrollmentRowErrors((prev) => prev.filter((_, i) => i !== rowIdx));
        syncEnrollmentsToForm(nextRows);
    };

    const selectedClassesSummary = useMemo(() => {
        const picked = [];
        const seen = new Set();
        for (const r of classEnrollments) {
            if (r.class_id && !seen.has(String(r.class_id))) {
                seen.add(String(r.class_id));
                const cls = classes.find((c) => String(c.class_id) === String(r.class_id));
                if (cls) picked.push(cls);
            }
        }
        return {
            list: picked,
            totalFees: picked.reduce((sum, c) => sum + (Number(c.class_fees) || 0), 0),
        };
    }, [classEnrollments, classes]);

    const colors = useMemo(
        () => ({
            pageBg: darkMode
                ? 'linear-gradient(135deg, #090E1E 0%, #171A45 55%, #0F2942 100%)'
                : 'linear-gradient(135deg, #1E1B4B 0%, #312E81 50%, #1D4ED8 100%)',
            surface: darkMode ? '#1E293B' : '#FFFFFF',
            inputBg: darkMode ? '#0F172A' : '#F8FAFC',
            border: darkMode ? 'rgba(148, 163, 184, 0.22)' : '#E2E8F0',
            textPrimary: darkMode ? '#F8FAFC' : '#0F172A',
            textSecondary: darkMode ? '#CBD5E1' : '#475569',
            textMuted: darkMode ? '#94A3B8' : '#64748B',
            brand: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
            brandDark: darkMode ? 'var(--org-primary-light, #6366F1)' : 'var(--org-primary-dark, #4338CA)',
            brandSoft: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.16))' : 'var(--org-primary-soft, #EEF2FF)',
            brandGradient: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
            stripeGradient: 'linear-gradient(90deg, var(--org-primary, #4F46E5) 0%, var(--org-secondary, #0D9488) 100%)',
        }),
        [darkMode]
    );

    const inputSx = {
        '& .MuiOutlinedInput-root': {
            borderRadius: 2.5,
            backgroundColor: colors.inputBg,
            color: colors.textPrimary,
            '& fieldset': { borderColor: colors.border },
            '&:hover fieldset': { borderColor: colors.brand },
            '&.Mui-focused fieldset': { borderColor: colors.brand, borderWidth: '2px' },
            '& input[type="date"]::-webkit-calendar-picker-indicator': {
                filter: darkMode ? 'invert(1)' : 'none',
                cursor: 'pointer',
            },
        },
        '& .MuiInputLabel-root': { color: colors.textMuted },
        '& .MuiInputLabel-root.Mui-focused': { color: colors.brand },
        '& .MuiSelect-icon': { color: colors.textMuted },
        '& .MuiAutocomplete-popupIndicator, & .MuiAutocomplete-clearIndicator': { color: colors.textMuted },
        '& .MuiFormHelperText-root': { color: colors.textMuted },
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setError('');
        setFieldErrors((prev) => ({ ...prev, [name]: '' }));

        setFormData((prev) => {
            const next = { ...prev, [name]: value };
            if (name === 'subjects') {
                next.teacher_name = '';
                next.class_id = '';
            } else if (name === 'teacher_name') {
                next.class_id = '';
            }
            return next;
        });
    };

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
            setError('Uploaded file must be 5MB or smaller.');
            return;
        }
        setIdCardFile(file);
        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onloadend = () => setIdCardPreview(reader.result);
            reader.readAsDataURL(file);
        } else {
            setIdCardPreview('');
        }
    };

    const validateStep = (stepIdx) => {
        const errs = {};

        if (stepIdx === 0) {
            if (!formData.name.trim() || formData.name.trim().length < 2) {
                errs.name = 'Full name is required';
            }
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
                errs.email = 'Enter a valid email address';
            }
            if (!formData.password || formData.password.length < 6) {
                errs.password = 'Password must be at least 6 characters';
            }
            if (formData.password !== formData.confirmPassword) {
                errs.confirmPassword = 'Passwords do not match';
            }
            if (normalizePhoneDigits(formData.phone).length < 9) {
                errs.phone = 'Enter a valid Sri Lankan phone number';
            }
            const nicClean = formData.nic.trim().toUpperCase();
            if (!/^(?:\d{9}[VX]|\d{12})$/.test(nicClean)) {
                errs.nic = 'Valid NIC required (e.g. 200612345678 or 981234567V)';
            }
            if (!['Male', 'Female'].includes(formData.gender)) {
                errs.gender = 'Select your gender';
            }
            if (!formData.birthday) {
                errs.birthday = 'Date of birth is required';
            }
            if (!formData.street.trim()) errs.street = 'Street address is required';
            if (!formData.city.trim()) errs.city = 'City is required';
            if (!formData.district) errs.district = 'Select your district';
        }

        if (stepIdx === 1) {
            if (!formData.school_name.trim()) errs.school_name = 'School name is required';
            const yr = Number(formData.al_exam_year);
            if (!yr || yr < 2000 || yr > 2100) errs.al_exam_year = 'Enter a valid A/L exam year';
            if (!formData.shy_attempt) errs.shy_attempt = 'Select shy attempt';

            const seenIds = new Set();
            let hasRowErr = false;
            const rowErrs = classEnrollments.map((row) => {
                const re = {};
                if (!row.subject) {
                    re.subject = 'Select a subject';
                    hasRowErr = true;
                }
                const availableForRow = getRowClasses(row);
                if (availableForRow.length > 0 && !row.class_id) {
                    re.class_id = 'Select a class to enroll in';
                    hasRowErr = true;
                } else if (row.class_id) {
                    if (seenIds.has(String(row.class_id))) {
                        re.class_id = 'Already added above';
                        hasRowErr = true;
                    } else {
                        seenIds.add(String(row.class_id));
                    }
                }
                return re;
            });
            setEnrollmentRowErrors(rowErrs);
            if (hasRowErr) errs.class_enrollments = 'Please complete all selected class entries';
        }

        if (stepIdx === 2) {
            if (!formData.parent_name.trim()) errs.parent_name = 'Parent/Guardian name is required';
            const pPhone = normalizePhoneDigits(formData.parent_phone);
            const sPhone = normalizePhoneDigits(formData.phone);
            if (pPhone.length < 9) {
                errs.parent_phone = 'Enter a valid parent phone number';
            } else if (pPhone === sPhone) {
                errs.parent_phone = 'Parent phone must be different from student phone';
            }
            if (
                formData.parent_email.trim() &&
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.parent_email.trim())
            ) {
                errs.parent_email = 'Enter a valid parent email address';
            }
        }

        setFieldErrors(errs);
        return Object.keys(errs).length === 0;
    };

    const handleNext = () => {
        setError('');
        if (validateStep(activeStep)) {
            setActiveStep((prev) => prev + 1);
        }
    };

    const handleBack = () => {
        setError('');
        setActiveStep((prev) => Math.max(0, prev - 1));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        if (!validateStep(2)) return;

        try {
            setSubmitting(true);
            const payload = new FormData();
            Object.entries(formData).forEach(([key, val]) => {
                if (key === 'confirmPassword') return;
                if (val !== undefined && val !== null) {
                    payload.append(key, String(val).trim());
                }
            });
            const validEnrollments = classEnrollments
                .map((r) => ({
                    subject: String(r.subject || '').trim(),
                    teacher_name: String(r.teacher_name || '').trim(),
                    class_id: String(r.class_id || '').trim(),
                }))
                .filter((r) => r.class_id);
            const validClassIds = Array.from(new Set(validEnrollments.map((r) => r.class_id)));
            payload.append('class_ids', JSON.stringify(validClassIds));
            payload.append('class_enrollments', JSON.stringify(validEnrollments));
            if (idCardFile) {
                payload.append('id_card', idCardFile);
            }

            const res = await fetch(`${API_BASE_URL}/api/students/public-register`, {
                method: 'POST',
                body: payload,
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) {
                throw new Error(data.message || 'Registration failed. Please check your details and try again.');
            }

            setRegisteredResult(data.data || {});
        } catch (err) {
            setError(err.message || 'Registration failed. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Box
            sx={{
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: colors.pageBg,
                position: 'relative',
                overflow: 'hidden',
                py: { xs: 9, md: 6 },
                px: 2,
            }}
        >
            {/* Top Bar Navigation */}
            <Box
                sx={{
                    position: 'fixed',
                    top: 16,
                    left: 16,
                    right: 16,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    zIndex: 10,
                    pointerEvents: 'none',
                }}
            >
                <Button
                    startIcon={<ArrowBackIcon />}
                    onClick={() => navigate('/')}
                    sx={{
                        pointerEvents: 'auto',
                        color: '#FFFFFF',
                        backgroundColor: 'rgba(15, 23, 42, 0.35)',
                        backdropFilter: 'blur(10px)',
                        border: '1px solid rgba(255, 255, 255, 0.18)',
                        borderRadius: 2.5,
                        px: 2,
                        py: 0.9,
                        textTransform: 'none',
                        fontWeight: 600,
                        '&:hover': { backgroundColor: 'rgba(15, 23, 42, 0.55)' },
                    }}
                >
                    Back to Home
                </Button>

                <Tooltip title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}>
                    <IconButton
                        onClick={toggleDarkMode}
                        sx={{
                            pointerEvents: 'auto',
                            color: '#FFFFFF',
                            backgroundColor: 'rgba(15, 23, 42, 0.35)',
                            backdropFilter: 'blur(10px)',
                            border: '1px solid rgba(255, 255, 255, 0.18)',
                            '&:hover': { backgroundColor: 'rgba(15, 23, 42, 0.55)' },
                        }}
                    >
                        {darkMode ? <LightModeIcon fontSize="small" /> : <DarkModeIcon fontSize="small" />}
                    </IconButton>
                </Tooltip>
            </Box>

            <Container maxWidth="md" sx={{ position: 'relative', zIndex: 2 }}>
                <Card
                    elevation={0}
                    sx={{
                        backgroundColor: colors.surface,
                        borderRadius: 4,
                        border: `1px solid ${colors.border}`,
                        boxShadow: darkMode
                            ? '0 24px 60px rgba(0, 0, 0, 0.55)'
                            : '0 24px 60px rgba(15, 23, 42, 0.28)',
                        overflow: 'hidden',
                    }}
                >
                    <Box sx={{ height: 6, background: colors.stripeGradient }} />

                    <CardContent sx={{ p: { xs: 3, sm: 4.5 } }}>
                        {/* Header */}
                        <Box sx={{ textAlign: 'center', mb: 3.5 }}>
                            <Avatar
                                sx={{
                                    width: 58,
                                    height: 58,
                                    mx: 'auto',
                                    mb: 1.5,
                                    borderRadius: 3,
                                    background: colors.brandGradient,
                                    boxShadow: '0 10px 24px rgba(79, 70, 229, 0.35)',
                                }}
                            >
                                <RegisterIcon sx={{ fontSize: 30, color: '#FFFFFF' }} />
                            </Avatar>
                            <Chip
                                label={`${orgName} • Online Student Registration`}
                                size="small"
                                sx={{
                                    mb: 1.25,
                                    fontWeight: 700,
                                    backgroundColor: colors.brandSoft,
                                    color: colors.brand,
                                }}
                            />
                            <Typography
                                variant="h4"
                                sx={{
                                    fontWeight: 800,
                                    color: colors.textPrimary,
                                    fontSize: { xs: '1.5rem', sm: '1.85rem' },
                                }}
                            >
                                {registeredResult ? 'Registration Complete!' : 'Create Your Student Account'}
                            </Typography>
                            <Typography variant="body2" sx={{ color: colors.textMuted, mt: 0.5 }}>
                                {registeredResult
                                    ? 'Your account and class enrollment are active right now.'
                                    : 'Register online in 3 quick steps to access classes, materials, online payments, and your QR pass.'}
                            </Typography>
                        </Box>

                        {registeredResult ? (
                            <Box sx={{ textAlign: 'center', py: 2 }}>
                                <CheckCircleIcon sx={{ fontSize: 64, color: '#16A34A', mb: 1.5 }} />
                                <Typography variant="h6" sx={{ fontWeight: 800, color: colors.textPrimary, mb: 1 }}>
                                    Welcome, {registeredResult.user?.name}!
                                </Typography>

                                <Box
                                    sx={{
                                        display: 'inline-flex',
                                        flexDirection: 'column',
                                        gap: 1,
                                        p: 2.5,
                                        borderRadius: 3,
                                        backgroundColor: colors.inputBg,
                                        border: `1px solid ${colors.border}`,
                                        minWidth: { xs: '100%', sm: 360 },
                                        mb: 3,
                                    }}
                                >
                                    <Typography variant="caption" sx={{ color: colors.textMuted, fontWeight: 700 }}>
                                        YOUR STUDENT ID
                                    </Typography>
                                    <Typography
                                        variant="h5"
                                        sx={{ fontWeight: 900, fontFamily: 'monospace', color: colors.brand }}
                                    >
                                        {registeredResult.user?.id}
                                    </Typography>
                                    <Divider sx={{ my: 0.5, borderColor: colors.border }} />
                                    <Typography variant="body2" sx={{ color: colors.textSecondary }}>
                                        Login Email: <strong>{registeredResult.user?.email}</strong>
                                    </Typography>
                                    {Array.isArray(registeredResult.enrolled_classes) &&
                                        registeredResult.enrolled_classes.length > 0 && (
                                            <Box sx={{ mt: 0.5 }}>
                                                <Typography variant="caption" sx={{ color: colors.textMuted, display: 'block', mb: 0.5 }}>
                                                    ENROLLED CLASS
                                                </Typography>
                                                {registeredResult.enrolled_classes.map((c) => (
                                                    <Chip
                                                        key={c.class_id}
                                                        icon={<ClassIcon sx={{ fontSize: '15px !important' }} />}
                                                        label={`${c.class_name}${c.class_fees ? ` • LKR ${Number(c.class_fees).toLocaleString()}/mo` : ''}`}
                                                        color="success"
                                                        size="small"
                                                        sx={{ fontWeight: 700 }}
                                                    />
                                                ))}
                                            </Box>
                                        )}
                                </Box>

                                <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                                    <Button
                                        variant="contained"
                                        size="large"
                                        startIcon={<LoginIcon />}
                                        onClick={() => navigate('/login')}
                                        sx={{
                                            background: colors.brandGradient,
                                            borderRadius: 2.5,
                                            px: 4,
                                            py: 1.3,
                                            fontWeight: 700,
                                            textTransform: 'none',
                                        }}
                                    >
                                        Sign In to Student Portal
                                    </Button>
                                </Box>
                            </Box>
                        ) : (
                            <>
                                <Stepper activeStep={activeStep} alternativeLabel sx={{ mb: 3.5 }}>
                                    {STEPS.map((label) => (
                                        <Step key={label}>
                                            <StepLabel
                                                sx={{
                                                    '& .MuiStepLabel-label': {
                                                        color: colors.textMuted,
                                                        fontWeight: 600,
                                                    },
                                                    '& .MuiStepLabel-label.Mui-active': {
                                                        color: colors.textPrimary,
                                                        fontWeight: 800,
                                                    },
                                                }}
                                            >
                                                {label}
                                            </StepLabel>
                                        </Step>
                                    ))}
                                </Stepper>

                                {error && (
                                    <Alert severity="error" sx={{ mb: 2.5, borderRadius: 2.5 }}>
                                        {error}
                                    </Alert>
                                )}

                                <Box component="form" onSubmit={handleSubmit}>
                                    {/* STEP 0: Personal & Account Info */}
                                    {activeStep === 0 && (
                                        <Grid container spacing={2}>
                                            <Grid item xs={12} sm={6}>
                                                <TextField
                                                    fullWidth
                                                    required
                                                    label="Full Name"
                                                    name="name"
                                                    value={formData.name}
                                                    onChange={handleChange}
                                                    error={!!fieldErrors.name}
                                                    helperText={fieldErrors.name}
                                                    sx={inputSx}
                                                    InputProps={{
                                                        startAdornment: (
                                                            <InputAdornment position="start">
                                                                <PersonIcon sx={{ color: colors.textMuted, fontSize: 19 }} />
                                                            </InputAdornment>
                                                        ),
                                                    }}
                                                />
                                            </Grid>
                                            <Grid item xs={12} sm={6}>
                                                <TextField
                                                    fullWidth
                                                    required
                                                    label="Email Address"
                                                    name="email"
                                                    type="email"
                                                    value={formData.email}
                                                    onChange={handleChange}
                                                    error={!!fieldErrors.email}
                                                    helperText={fieldErrors.email}
                                                    sx={inputSx}
                                                    InputProps={{
                                                        startAdornment: (
                                                            <InputAdornment position="start">
                                                                <EmailIcon sx={{ color: colors.textMuted, fontSize: 19 }} />
                                                            </InputAdornment>
                                                        ),
                                                    }}
                                                />
                                            </Grid>
                                            <Grid item xs={12} sm={6}>
                                                <TextField
                                                    fullWidth
                                                    required
                                                    label="Password"
                                                    name="password"
                                                    type={showPassword ? 'text' : 'password'}
                                                    value={formData.password}
                                                    onChange={handleChange}
                                                    error={!!fieldErrors.password}
                                                    helperText={fieldErrors.password || 'Minimum 6 characters'}
                                                    sx={inputSx}
                                                    InputProps={{
                                                        startAdornment: (
                                                            <InputAdornment position="start">
                                                                <LockIcon sx={{ color: colors.textMuted, fontSize: 19 }} />
                                                            </InputAdornment>
                                                        ),
                                                        endAdornment: (
                                                            <InputAdornment position="end">
                                                                <IconButton
                                                                    onClick={() => setShowPassword((p) => !p)}
                                                                    edge="end"
                                                                    size="small"
                                                                    sx={{ color: colors.textMuted, '&:hover': { color: colors.textPrimary } }}
                                                                >
                                                                    {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                                                                </IconButton>
                                                            </InputAdornment>
                                                        ),
                                                    }}
                                                />
                                            </Grid>
                                            <Grid item xs={12} sm={6}>
                                                <TextField
                                                    fullWidth
                                                    required
                                                    label="Confirm Password"
                                                    name="confirmPassword"
                                                    type={showConfirmPassword ? 'text' : 'password'}
                                                    value={formData.confirmPassword}
                                                    onChange={handleChange}
                                                    error={!!fieldErrors.confirmPassword}
                                                    helperText={fieldErrors.confirmPassword}
                                                    sx={inputSx}
                                                    InputProps={{
                                                        startAdornment: (
                                                            <InputAdornment position="start">
                                                                <LockIcon sx={{ color: colors.textMuted, fontSize: 19 }} />
                                                            </InputAdornment>
                                                        ),
                                                        endAdornment: (
                                                            <InputAdornment position="end">
                                                                <IconButton
                                                                    onClick={() => setShowConfirmPassword((p) => !p)}
                                                                    edge="end"
                                                                    size="small"
                                                                    sx={{ color: colors.textMuted, '&:hover': { color: colors.textPrimary } }}
                                                                >
                                                                    {showConfirmPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                                                                </IconButton>
                                                            </InputAdornment>
                                                        ),
                                                    }}
                                                />
                                            </Grid>
                                            <Grid item xs={12} sm={6}>
                                                <TextField
                                                    fullWidth
                                                    required
                                                    label="Student Phone Number"
                                                    name="phone"
                                                    placeholder="07XXXXXXXX"
                                                    value={formData.phone}
                                                    onChange={handleChange}
                                                    error={!!fieldErrors.phone}
                                                    helperText={fieldErrors.phone}
                                                    sx={inputSx}
                                                    InputProps={{
                                                        startAdornment: (
                                                            <InputAdornment position="start">
                                                                <PhoneIcon sx={{ color: colors.textMuted, fontSize: 19 }} />
                                                            </InputAdornment>
                                                        ),
                                                    }}
                                                />
                                            </Grid>
                                            <Grid item xs={12} sm={6}>
                                                <TextField
                                                    fullWidth
                                                    required
                                                    label="NIC Number"
                                                    name="nic"
                                                    placeholder="200612345678 or 981234567V"
                                                    value={formData.nic}
                                                    onChange={handleChange}
                                                    error={!!fieldErrors.nic}
                                                    helperText={fieldErrors.nic}
                                                    sx={inputSx}
                                                    InputProps={{
                                                        startAdornment: (
                                                            <InputAdornment position="start">
                                                                <BadgeIcon sx={{ color: colors.textMuted, fontSize: 19 }} />
                                                            </InputAdornment>
                                                        ),
                                                    }}
                                                />
                                            </Grid>
                                            <Grid item xs={12} sm={6}>
                                                <FormControl fullWidth required error={!!fieldErrors.gender} sx={inputSx}>
                                                    <InputLabel>Gender</InputLabel>
                                                    <Select name="gender" value={formData.gender} onChange={handleChange} label="Gender">
                                                        <MenuItem value="Male">Male</MenuItem>
                                                        <MenuItem value="Female">Female</MenuItem>
                                                    </Select>
                                                    {fieldErrors.gender && <FormHelperText>{fieldErrors.gender}</FormHelperText>}
                                                </FormControl>
                                            </Grid>
                                            <Grid item xs={12} sm={6}>
                                                <TextField
                                                    fullWidth
                                                    required
                                                    type="date"
                                                    label="Date of Birth"
                                                    name="birthday"
                                                    value={formData.birthday}
                                                    onChange={handleChange}
                                                    InputLabelProps={{ shrink: true }}
                                                    error={!!fieldErrors.birthday}
                                                    helperText={fieldErrors.birthday}
                                                    sx={inputSx}
                                                />
                                            </Grid>
                                            <Grid item xs={12}>
                                                <TextField
                                                    fullWidth
                                                    required
                                                    label="Street Address"
                                                    name="street"
                                                    value={formData.street}
                                                    onChange={handleChange}
                                                    error={!!fieldErrors.street}
                                                    helperText={fieldErrors.street}
                                                    sx={inputSx}
                                                    InputProps={{
                                                        startAdornment: (
                                                            <InputAdornment position="start">
                                                                <HomeIcon sx={{ color: colors.textMuted, fontSize: 19 }} />
                                                            </InputAdornment>
                                                        ),
                                                    }}
                                                />
                                            </Grid>
                                            <Grid item xs={12} sm={6}>
                                                <Autocomplete
                                                    freeSolo
                                                    disableClearable
                                                    forcePopupIcon={true}
                                                    openOnFocus
                                                    options={cityOptions}
                                                    getOptionLabel={(opt) => (typeof opt === 'string' ? opt : opt.label || opt.town || '')}
                                                    value={formData.city || null}
                                                    inputValue={formData.city}
                                                    onChange={(_, newValue) => {
                                                        setError('');
                                                        setFieldErrors((prev) => ({ ...prev, city: '', ...(newValue && typeof newValue === 'object' && newValue.district ? { district: '' } : {}) }));
                                                        if (newValue && typeof newValue === 'object') {
                                                            setFormData((prev) => ({
                                                                ...prev,
                                                                city: newValue.town || newValue.label || '',
                                                                district: newValue.district || prev.district,
                                                            }));
                                                        } else {
                                                            setFormData((prev) => ({ ...prev, city: String(newValue || '') }));
                                                        }
                                                    }}
                                                    onInputChange={(_, newInputValue, reason) => {
                                                        if (reason === 'input' || reason === 'clear') {
                                                            setFieldErrors((prev) => ({ ...prev, city: '' }));
                                                            setFormData((prev) => ({ ...prev, city: newInputValue || '' }));
                                                        }
                                                    }}
                                                    slotProps={{ paper: autocompletePaperProps }}
                                                    renderInput={(params) => (
                                                        <TextField
                                                            {...params}
                                                            fullWidth
                                                            required
                                                            label="City / Town"
                                                            placeholder="Search or type city..."
                                                            error={!!fieldErrors.city}
                                                            helperText={fieldErrors.city || (formData.district ? `Showing towns in ${formData.district}` : 'Pick a city to auto-fill district')}
                                                            sx={inputSx}
                                                        />
                                                    )}
                                                />
                                            </Grid>
                                            <Grid item xs={12} sm={6}>
                                                <FormControl fullWidth required error={!!fieldErrors.district} sx={inputSx}>
                                                    <InputLabel>District</InputLabel>
                                                    <Select name="district" value={formData.district} onChange={handleChange} label="District">
                                                        {SRI_LANKAN_DISTRICTS.map((d) => (
                                                            <MenuItem key={d} value={d}>
                                                                {d}
                                                            </MenuItem>
                                                        ))}
                                                    </Select>
                                                    {fieldErrors.district && <FormHelperText>{fieldErrors.district}</FormHelperText>}
                                                </FormControl>
                                            </Grid>
                                        </Grid>
                                    )}

                                    {/* STEP 1: Academic & Class Selection */}
                                    {activeStep === 1 && (
                                        <Grid container spacing={2}>
                                            <Grid item xs={12}>
                                                <Autocomplete
                                                    freeSolo
                                                    disableClearable
                                                    forcePopupIcon={true}
                                                    openOnFocus
                                                    options={schoolOptions}
                                                    value={formData.school_name || null}
                                                    inputValue={formData.school_name}
                                                    onChange={(_, newValue) => {
                                                        setError('');
                                                        setFieldErrors((prev) => ({ ...prev, school_name: '' }));
                                                        setFormData((prev) => ({ ...prev, school_name: String(newValue || '') }));
                                                    }}
                                                    onInputChange={(_, newInputValue, reason) => {
                                                        if (reason === 'input' || reason === 'clear') {
                                                            setFieldErrors((prev) => ({ ...prev, school_name: '' }));
                                                            setFormData((prev) => ({ ...prev, school_name: newInputValue || '' }));
                                                        }
                                                    }}
                                                    slotProps={{ paper: autocompletePaperProps }}
                                                    renderInput={(params) => (
                                                        <TextField
                                                            {...params}
                                                            fullWidth
                                                            required
                                                            label="School Name"
                                                            placeholder="Search Sri Lankan school or type custom name..."
                                                            error={!!fieldErrors.school_name}
                                                            helperText={fieldErrors.school_name}
                                                            sx={inputSx}
                                                            InputProps={{
                                                                ...params.InputProps,
                                                                startAdornment: (
                                                                    <>
                                                                        <InputAdornment position="start">
                                                                            <SchoolIcon sx={{ color: colors.textMuted, fontSize: 19 }} />
                                                                        </InputAdornment>
                                                                        {params.InputProps.startAdornment}
                                                                    </>
                                                                ),
                                                            }}
                                                        />
                                                    )}
                                                />
                                            </Grid>
                                            <Grid item xs={12} sm={6}>
                                                <TextField
                                                    fullWidth
                                                    required
                                                    type="number"
                                                    label="A/L Exam Year"
                                                    name="al_exam_year"
                                                    value={formData.al_exam_year}
                                                    onChange={handleChange}
                                                    error={!!fieldErrors.al_exam_year}
                                                    helperText={fieldErrors.al_exam_year}
                                                    sx={inputSx}
                                                />
                                            </Grid>
                                            <Grid item xs={12} sm={6}>
                                                <FormControl fullWidth required error={!!fieldErrors.shy_attempt} sx={inputSx}>
                                                    <InputLabel>Shy Attempt</InputLabel>
                                                    <Select name="shy_attempt" value={formData.shy_attempt} onChange={handleChange} label="Shy Attempt">
                                                        {Array.from(
                                                            new Set([...(orgSettings.shyAttempts || ['First Shy', 'Second Shy', 'Third Shy'])])
                                                        ).map((attempt) => (
                                                            <MenuItem key={attempt} value={attempt}>
                                                                {attempt}
                                                            </MenuItem>
                                                        ))}
                                                    </Select>
                                                    {fieldErrors.shy_attempt && <FormHelperText>{fieldErrors.shy_attempt}</FormHelperText>}
                                                </FormControl>
                                            </Grid>
                                            <Grid item xs={12}>
                                                <Box
                                                    sx={{
                                                        p: 2,
                                                        borderRadius: 2.5,
                                                        border: `1px solid ${colors.border}`,
                                                        backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.5)' : '#F8FAFC',
                                                    }}
                                                >
                                                    <Box
                                                        sx={{
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'space-between',
                                                            flexWrap: 'wrap',
                                                            gap: 1,
                                                            mb: 1,
                                                        }}
                                                    >
                                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                            <ClassIcon sx={{ color: colors.brand, fontSize: 20 }} />
                                                            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: colors.textPrimary }}>
                                                                Subjects, Teachers &amp; Classes
                                                            </Typography>
                                                            <Chip
                                                                size="small"
                                                                label={`${selectedClassesSummary.list.length} selected`}
                                                                color={selectedClassesSummary.list.length > 0 ? 'primary' : 'default'}
                                                                sx={{ fontWeight: 700, height: 22 }}
                                                            />
                                                        </Box>
                                                        <Button
                                                            type="button"
                                                            size="small"
                                                            variant="outlined"
                                                            startIcon={<AddIcon />}
                                                            onClick={handleAddEnrollment}
                                                            sx={{
                                                                borderRadius: 2,
                                                                textTransform: 'none',
                                                                fontWeight: 700,
                                                                borderColor: colors.brand,
                                                                color: colors.brand,
                                                            }}
                                                        >
                                                            Add Another Subject / Class
                                                        </Button>
                                                    </Box>
                                                    <Typography variant="caption" sx={{ color: colors.textMuted, display: 'block', mb: 1.75 }}>
                                                        You can enroll in multiple subjects with different teachers, or multiple classes with the same teacher.
                                                    </Typography>

                                                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
                                                        {classEnrollments.map((row, rowIdx) => {
                                                            const rowTeachers = getRowTeachers(row.subject);
                                                            const rowClasses = getRowClasses(row);
                                                            const rowErr = enrollmentRowErrors[rowIdx] || {};
                                                            const pickedOther = new Set(
                                                                classEnrollments
                                                                    .filter((_, idx) => idx !== rowIdx && _.class_id)
                                                                    .map((r) => String(r.class_id))
                                                            );
                                                            return (
                                                                <Box
                                                                    key={`reg-enr-${rowIdx}`}
                                                                    sx={{
                                                                        p: 1.75,
                                                                        borderRadius: 2,
                                                                        border: `1px solid ${Object.keys(rowErr).length ? '#EF4444' : colors.border}`,
                                                                        backgroundColor: colors.surface,
                                                                    }}
                                                                >
                                                                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.25 }}>
                                                                        <Typography variant="caption" sx={{ fontWeight: 800, color: colors.brand, textTransform: 'uppercase' }}>
                                                                            Class #{rowIdx + 1}
                                                                        </Typography>
                                                                        {classEnrollments.length > 1 && (
                                                                            <IconButton
                                                                                size="small"
                                                                                color="error"
                                                                                onClick={() => handleRemoveEnrollment(rowIdx)}
                                                                            >
                                                                                <DeleteIcon fontSize="small" />
                                                                            </IconButton>
                                                                        )}
                                                                    </Box>
                                                                    <Grid container spacing={1.5}>
                                                                        <Grid item xs={12} sm={6}>
                                                                            <FormControl fullWidth required error={!!rowErr.subject} sx={inputSx}>
                                                                                <InputLabel>Subject</InputLabel>
                                                                                <Select
                                                                                    value={row.subject}
                                                                                    onChange={(e) => handleEnrollmentChange(rowIdx, 'subject', e.target.value)}
                                                                                    label="Subject"
                                                                                >
                                                                                    {subjectList.map((subj) => (
                                                                                        <MenuItem key={subj} value={subj}>
                                                                                            {subj}
                                                                                        </MenuItem>
                                                                                    ))}
                                                                                </Select>
                                                                                {rowErr.subject && <FormHelperText>{rowErr.subject}</FormHelperText>}
                                                                            </FormControl>
                                                                        </Grid>
                                                                        <Grid item xs={12} sm={6}>
                                                                            <FormControl fullWidth sx={inputSx}>
                                                                                <InputLabel>Teacher (Optional Filter)</InputLabel>
                                                                                <Select
                                                                                    value={row.teacher_name}
                                                                                    onChange={(e) => handleEnrollmentChange(rowIdx, 'teacher_name', e.target.value)}
                                                                                    label="Teacher (Optional Filter)"
                                                                                    disabled={!row.subject || rowTeachers.length === 0}
                                                                                >
                                                                                    <MenuItem value="">All Teachers</MenuItem>
                                                                                    {rowTeachers.map((t) => (
                                                                                        <MenuItem key={t.id} value={t.name}>
                                                                                            {t.name}
                                                                                        </MenuItem>
                                                                                    ))}
                                                                                </Select>
                                                                            </FormControl>
                                                                        </Grid>
                                                                        <Grid item xs={12}>
                                                                            <FormControl fullWidth error={!!rowErr.class_id} sx={inputSx}>
                                                                                <InputLabel>Select Class to Enroll</InputLabel>
                                                                                <Select
                                                                                    value={row.class_id}
                                                                                    onChange={(e) => handleEnrollmentChange(rowIdx, 'class_id', e.target.value)}
                                                                                    label="Select Class to Enroll"
                                                                                    disabled={!row.subject || loadingOptions}
                                                                                >
                                                                                    {rowClasses.length > 0 ? (
                                                                                        rowClasses.map((cls) => {
                                                                                            const isDup = pickedOther.has(String(cls.class_id));
                                                                                            return (
                                                                                                <MenuItem key={cls.class_id} value={cls.class_id} disabled={isDup}>
                                                                                                    {cls.class_name}
                                                                                                    {cls.teacher_name ? ` (${cls.teacher_name})` : ''}
                                                                                                    {cls.class_fees ? ` — LKR ${Number(cls.class_fees).toLocaleString()}/mo` : ''}
                                                                                                    {isDup ? ' (Already added)' : ''}
                                                                                                </MenuItem>
                                                                                            );
                                                                                        })
                                                                                    ) : (
                                                                                        <MenuItem disabled>
                                                                                            {loadingOptions
                                                                                                ? 'Loading classes...'
                                                                                                : row.subject
                                                                                                    ? `No active ${row.subject} classes available`
                                                                                                    : 'Select a subject first'}
                                                                                        </MenuItem>
                                                                                    )}
                                                                                </Select>
                                                                                {rowErr.class_id && <FormHelperText>{rowErr.class_id}</FormHelperText>}
                                                                            </FormControl>
                                                                        </Grid>
                                                                    </Grid>
                                                                </Box>
                                                            );
                                                        })}
                                                    </Box>

                                                    {selectedClassesSummary.list.length > 0 && (
                                                        <Box
                                                            sx={{
                                                                mt: 2,
                                                                p: 1.5,
                                                                borderRadius: 2,
                                                                backgroundColor: colors.brandSoft,
                                                                border: `1px solid ${colors.border}`,
                                                            }}
                                                        >
                                                            <Typography variant="caption" sx={{ fontWeight: 800, color: colors.textPrimary, display: 'block', mb: 0.75 }}>
                                                                Selected Classes ({selectedClassesSummary.list.length}) — Total Monthly Fee: LKR {selectedClassesSummary.totalFees.toLocaleString()}
                                                            </Typography>
                                                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                                                                {selectedClassesSummary.list.map((cls) => (
                                                                    <Chip
                                                                        key={cls.class_id}
                                                                        size="small"
                                                                        label={`${cls.class_name} (${cls.teacher_name || 'TBA'})`}
                                                                        sx={{ fontWeight: 600 }}
                                                                    />
                                                                ))}
                                                            </Box>
                                                        </Box>
                                                    )}
                                                </Box>
                                            </Grid>
                                        </Grid>
                                    )}

                                    {/* STEP 2: Parent / Guardian Details & Optional Photo */}
                                    {activeStep === 2 && (
                                        <Grid container spacing={2}>
                                            <Grid item xs={12} sm={6}>
                                                <TextField
                                                    fullWidth
                                                    required
                                                    label="Parent / Guardian Name"
                                                    name="parent_name"
                                                    value={formData.parent_name}
                                                    onChange={handleChange}
                                                    error={!!fieldErrors.parent_name}
                                                    helperText={fieldErrors.parent_name}
                                                    sx={inputSx}
                                                    InputProps={{
                                                        startAdornment: (
                                                            <InputAdornment position="start">
                                                                <ParentIcon sx={{ color: colors.textMuted, fontSize: 19 }} />
                                                            </InputAdornment>
                                                        ),
                                                    }}
                                                />
                                            </Grid>
                                            <Grid item xs={12} sm={6}>
                                                <TextField
                                                    fullWidth
                                                    required
                                                    label="Parent / Guardian Phone"
                                                    name="parent_phone"
                                                    placeholder="07XXXXXXXX"
                                                    value={formData.parent_phone}
                                                    onChange={handleChange}
                                                    error={!!fieldErrors.parent_phone}
                                                    helperText={fieldErrors.parent_phone}
                                                    sx={inputSx}
                                                    InputProps={{
                                                        startAdornment: (
                                                            <InputAdornment position="start">
                                                                <PhoneIcon sx={{ color: colors.textMuted, fontSize: 19 }} />
                                                            </InputAdornment>
                                                        ),
                                                    }}
                                                />
                                            </Grid>
                                            <Grid item xs={12}>
                                                <TextField
                                                    fullWidth
                                                    label="Parent Email (Optional)"
                                                    name="parent_email"
                                                    type="email"
                                                    value={formData.parent_email}
                                                    onChange={handleChange}
                                                    error={!!fieldErrors.parent_email}
                                                    helperText={fieldErrors.parent_email || 'Optional — leave blank if parent does not have an email'}
                                                    sx={inputSx}
                                                />
                                            </Grid>

                                            {/* Optional Student Photo / ID Card Upload */}
                                            <Grid item xs={12}>
                                                <Box
                                                    sx={{
                                                        p: 2,
                                                        borderRadius: 2.5,
                                                        border: `1px dashed ${colors.border}`,
                                                        backgroundColor: colors.inputBg,
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'space-between',
                                                        flexWrap: 'wrap',
                                                        gap: 2,
                                                    }}
                                                >
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                                        {idCardPreview ? (
                                                            <Avatar src={idCardPreview} sx={{ width: 48, height: 48, borderRadius: 2 }} />
                                                        ) : (
                                                            <Avatar sx={{ width: 48, height: 48, borderRadius: 2, bgcolor: colors.brandSoft, color: colors.brand }}>
                                                                <UploadFileIcon />
                                                            </Avatar>
                                                        )}
                                                        <Box>
                                                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: colors.textPrimary }}>
                                                                Student Photo / NIC Copy (Optional)
                                                            </Typography>
                                                            <Typography variant="caption" sx={{ color: colors.textMuted }}>
                                                                {idCardFile ? idCardFile.name : 'PNG, JPG, or PDF up to 5MB'}
                                                            </Typography>
                                                        </Box>
                                                    </Box>
                                                    <Button
                                                        variant="outlined"
                                                        component="label"
                                                        size="small"
                                                        startIcon={<UploadFileIcon />}
                                                        sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700 }}
                                                    >
                                                        {idCardFile ? 'Change File' : 'Upload Photo'}
                                                        <input type="file" hidden accept="image/*,application/pdf" onChange={handleFileChange} />
                                                    </Button>
                                                </Box>
                                            </Grid>
                                        </Grid>
                                    )}

                                    {/* Navigation Buttons */}
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 3.5 }}>
                                        <Button
                                            variant="outlined"
                                            disabled={activeStep === 0 || submitting}
                                            onClick={handleBack}
                                            startIcon={<ArrowBackIcon />}
                                            sx={{
                                                borderRadius: 2.5,
                                                px: 2.5,
                                                py: 1.1,
                                                textTransform: 'none',
                                                fontWeight: 700,
                                                borderColor: darkMode ? 'rgba(148, 163, 184, 0.5)' : colors.border,
                                                color: darkMode ? '#F8FAFC' : colors.textPrimary,
                                                backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.06)' : 'transparent',
                                                '&:hover': {
                                                    borderColor: colors.brand,
                                                    backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(79, 70, 229, 0.06)',
                                                },
                                                '&.Mui-disabled': {
                                                    color: darkMode ? 'rgba(203, 213, 225, 0.55)' : 'rgba(100, 116, 139, 0.6)',
                                                    borderColor: darkMode ? 'rgba(148, 163, 184, 0.3)' : 'rgba(148, 163, 184, 0.45)',
                                                    backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.03)' : 'transparent',
                                                },
                                            }}
                                        >
                                            Back
                                        </Button>

                                        {activeStep < STEPS.length - 1 ? (
                                            <Button
                                                variant="contained"
                                                onClick={handleNext}
                                                endIcon={<ArrowForwardIcon />}
                                                sx={{
                                                    background: colors.brandGradient,
                                                    borderRadius: 2.5,
                                                    px: 3.5,
                                                    py: 1.15,
                                                    textTransform: 'none',
                                                    fontWeight: 700,
                                                }}
                                            >
                                                Next Step
                                            </Button>
                                        ) : (
                                            <Button
                                                type="submit"
                                                variant="contained"
                                                disabled={submitting}
                                                startIcon={
                                                    submitting ? (
                                                        <CircularProgress size={18} sx={{ color: '#FFFFFF' }} />
                                                    ) : (
                                                        <RegisterIcon />
                                                    )
                                                }
                                                sx={{
                                                    background: colors.brandGradient,
                                                    borderRadius: 2.5,
                                                    px: 3.5,
                                                    py: 1.2,
                                                    textTransform: 'none',
                                                    fontWeight: 700,
                                                }}
                                            >
                                                {submitting ? 'Creating Account...' : 'Complete Registration'}
                                            </Button>
                                        )}
                                    </Box>
                                </Box>

                                <Divider sx={{ my: 3, borderColor: colors.border }} />

                                <Box sx={{ textAlign: 'center' }}>
                                    <Typography variant="body2" sx={{ color: colors.textMuted }}>
                                        Already have a student account?{' '}
                                        <Button
                                            variant="text"
                                            size="small"
                                            onClick={() => navigate('/login')}
                                            sx={{
                                                fontWeight: 700,
                                                textTransform: 'none',
                                                color: colors.brand,
                                                p: 0,
                                                minWidth: 'auto',
                                                verticalAlign: 'baseline',
                                            }}
                                        >
                                            Sign In here
                                        </Button>
                                    </Typography>
                                </Box>
                            </>
                        )}
                    </CardContent>
                </Card>
            </Container>
        </Box>
    );
};

export default StudentRegister;
