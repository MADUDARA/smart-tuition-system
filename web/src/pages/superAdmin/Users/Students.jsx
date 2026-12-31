import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    DialogContentText,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Stepper,
    Step,
    StepLabel,
    useTheme,
    Typography,
    Divider,
    Select,
    MenuItem,
    FormControl,
    InputLabel,
    IconButton,
    CircularProgress,
    Avatar,
    Snackbar,
    Alert,
    InputAdornment,
    Tooltip,
    FormHelperText,
    Chip,
    Grid,
    Card,
    CardContent,
    Autocomplete
} from '@mui/material';
import { useTheme as useThemeContext } from '../../../context/ThemeContext';
import useRealtimeSync from '../../../hooks/useRealtimeSync';
import { useLanguage } from '../../../context/LanguageContext';
import { useOrganization } from '../../../context/OrganizationContext';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import QRCode from 'qrcode';
import { validateName, validateGmail, validatePhone } from '../../../utils/validators';
import ThemedDialog from '../../../components/ThemedDialog';
import AdminSearchBar from '../../../components/AdminSearchBar';
import AdminIdCard from '../../../components/AdminIdCard';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import { Visibility, VisibilityOff } from '@mui/icons-material';
import MultipleClassEnrollment from '../../../components/MultipleClassEnrollment';
import ClassIcon from '@mui/icons-material/Class';
import { 
    CloudUpload as CloudUploadIcon,
    Download as DownloadIcon,
    Person as PersonIcon,
    LocationOn as LocationIcon,
    School as StudentHeaderIcon,
    Send as SendIcon,
    Block as BlockIcon,
    LockOpen as UnblockIcon,
    CardGiftcard as FreeCardIcon,
    Payment as PaymentIcon,
    AccountBalanceWallet as CashIcon,
    AccountBalance as BankIcon,
    CreditCard as CardIcon,
    Schedule as PayLaterIcon,
} from '@mui/icons-material';
import ImageUpload from '../../../components/ImageUpload';
import html2canvas from 'html2canvas';
import TablePagination from '@mui/material/TablePagination';
import { SRI_LANKA_TOWN_DISTRICTS, getTownsByDistrict } from '../../../data/sriLankaLocations';
import {
    SRI_LANKA_SCHOOLS_BY_DISTRICT,
    ALL_SRI_LANKA_SCHOOLS,
    resolveSriLankaDistrict,
} from '../../../data/sriLankaSchools';

const COUNTRIES = [
    'Sri Lanka',
    'India',
    'Bangladesh',
    'Nepal',
    'Maldives',
    'Singapore',
    'Malaysia',
    'United Kingdom',
    'Australia',
    'Canada',
    'United States',
];

const API_BASE_URL = 'http://localhost:5000';

const getCurrentBillingMonth = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
};

const createInitialRegPayment = () => ({
    mode: 'pay_later', // 'pay_later' | 'pay_now' | 'free_card'
    payment_method: 'cash',
    amount: '',
    billing_month: getCurrentBillingMonth(),
    reference_number: '',
    notes: '',
    free_card_reason: '',
});

const Students = () => {
    const theme = useTheme();
    const { darkMode } = useThemeContext();
    const { t } = useLanguage();
    const { settings: orgSettings } = useOrganization();
    
    // Get current user role from localStorage
    const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
    const isSubAdmin = currentUser.role === 'subAdmin';
    const isSuperAdmin = currentUser.role === 'superAdmin';
    
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [openDialog, setOpenDialog] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [subjectFilter, setSubjectFilter] = useState('all');
    const [shyFilter, setShyFilter] = useState('all');
    const [yearFilter, setYearFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [freeCardFilter, setFreeCardFilter] = useState('all');
    const [activeFreeCards, setActiveFreeCards] = useState([]);
    const [regPayment, setRegPayment] = useState(createInitialRegPayment);
    const [regPaymentError, setRegPaymentError] = useState('');
    const [blockDialog, setBlockDialog] = useState({ open: false, student: null, loading: false });
    const [selectedStudent, setSelectedStudent] = useState(null);
    const [activeStep, setActiveStep] = useState(0);
    const [showPassword, setShowPassword] = useState(false);
    const [showAllDistrictSchools, setShowAllDistrictSchools] = useState(false);
    const [teachers, setTeachers] = useState([]);
    const [filteredTeachers, setFilteredTeachers] = useState([]);
    const [classes, setClasses] = useState([]);
    const [snackbar, setSnackbar] = useState({
        open: false,
        message: '',
        severity: 'success'
    });
    const [enrollmentDialogOpen, setEnrollmentDialogOpen] = useState(false);
    const [selectedStudentForEnrollment, setSelectedStudentForEnrollment] = useState(null);
    
    // Delete confirmation dialog state
    const [deleteConfirmDialog, setDeleteConfirmDialog] = useState({
        open: false,
        studentId: null,
        studentName: '',
        studentEmail: '',
        impact: null,
        loading: false
    });

    // ID Card functionality state
    const [idCardPreview, setIdCardPreview] = useState(null);
    const [sendingIdEmail, setSendingIdEmail] = useState(false);
    const idCardRef = useRef(null);

    // Calculate default birthday (first day of year, 16 years ago)
    const getDefaultBirthday = () => {
        const date = new Date();
        date.setFullYear(date.getFullYear() - 16);
        date.setMonth(0); // January
        date.setDate(1); // First day
        return date;
    };

    // Calculate max date (first day of year, 16 years ago)
    const getMaxDate = () => {
        const date = new Date();
        date.setFullYear(date.getFullYear() - 16);
        date.setMonth(0); // January
        date.setDate(1); // First day
        return date.toISOString().split('T')[0];
    };

    // Calculate min date (first day of year, 30 years ago)
    const getMinDate = () => {
        const date = new Date();
        date.setFullYear(date.getFullYear() - 30);
        date.setMonth(0); // January
        date.setDate(1); // First day
        return date.toISOString().split('T')[0];
    };

    const [formData, setFormData] = useState({
        id: '',
        name: '',
        email: '',
        phone: '',
        countryCode: '+94',
        street: '',
        city: '',
        district: '',
        country: 'Sri Lanka',
        birthday: getDefaultBirthday(),
        nic: '',
        gender: '',
        idCard: null,
        password: 'password123',
        student_type: 'physical',
        shy_attempt: 'First Shy',
        school_name: '',
        al_exam_year: new Date().getFullYear(),
        subjects: '',
        teacher_name: '',
        class_id: '',
        parentName: '',
        parentPhone: '',
        parentEmail: ''
    });
    const createEmptyEnrollmentRow = () => ({ subject: '', teacher_name: '', class_id: '' });
    const [classEnrollments, setClassEnrollments] = useState([createEmptyEnrollmentRow()]);
    const [enrollmentRowErrors, setEnrollmentRowErrors] = useState([]);
    const [imagePreview, setImagePreview] = useState(null);
    const [qrCodeUrl, setQrCodeUrl] = useState('');

    // Add error states for all form fields
    const [errors, setErrors] = useState({
        name: '',
        email: '',
        phone: '',
        password: '',
        birthday: '',
        nic: '',
        gender: '',
        shy_attempt: '',
        school_name: '',
        al_exam_year: '',
        subjects: '',
        teacher_name: '',
        class_id: '',
        street: '',
        city: '',
        district: '',
        country: '',
        parentName: '',
        parentPhone: '',
        parentEmail: ''
    });

    // Enhanced validation functions
    const validatePassword = (password) => {
        if (!password) return 'Password is required';
        if (password.length < 6) return 'Password must be at least 6 characters long';
        if (password.length > 50) return 'Password must be less than 50 characters';
        return '';
    };

    const validateNic = (nic) => {
        const clean = String(nic || '').trim().toUpperCase();
        if (!clean) return 'NIC number is required';
        if (!/^(?:\d{9}[VX]|\d{12})$/.test(clean)) {
            return 'Enter a valid Sri Lankan NIC (9 digits + V/X, or 12 digits)';
        }
        return '';
    };

    const detectGenderFromSriLankaNic = (nic) => {
        const clean = String(nic || '').trim().toUpperCase();
        let dayDigits = null;
        if (/^\d{9}[VX]$/.test(clean)) {
            dayDigits = parseInt(clean.slice(2, 5), 10);
        } else if (/^\d{12}$/.test(clean)) {
            dayDigits = parseInt(clean.slice(4, 7), 10);
        }
        if (!dayDigits || Number.isNaN(dayDigits)) return '';
        if (dayDigits >= 501 && dayDigits <= 866) return 'Female';
        if (dayDigits >= 1 && dayDigits <= 366) return 'Male';
        return '';
    };

    const validateBirthday = (birthday) => {
        if (!birthday) return 'Birthday is required';
        const today = new Date();
        const birthDate = new Date(birthday);
        const age = today.getFullYear() - birthDate.getFullYear();
        if (age < 10) return 'Student must be at least 10 years old';
        if (age > 30) return 'Student age seems too high';
        return '';
    };

    const validateSchoolName = (schoolName) => {
        if (!schoolName) return 'School name is required';
        if (schoolName.length < 2) return 'School name must be at least 2 characters';
        if (schoolName.length > 100) return 'School name must be less than 100 characters';
        return '';
    };

    const validateALExamYear = (year) => {
        if (!year) return 'A/L Exam Year is required';
        const currentYear = new Date().getFullYear();
        if (year < 2000 || year > currentYear + 5) {
            return `A/L Exam Year must be between 2000 and ${currentYear + 5}`;
        }
        return '';
    };

    const validateAddress = (address, fieldName) => {
        if (!address) return `${fieldName} is required`;
        if (address.length < 2) return `${fieldName} must be at least 2 characters`;
        if (address.length > 100) return `${fieldName} must be less than 100 characters`;
        return '';
    };

    const validateParentName = (parentName) => {
        if (!parentName) return 'Parent name is required';
        if (!validateName(parentName)) return 'Parent name can only contain letters, spaces, and dots';
        if (parentName.length < 2) return 'Parent name must be at least 2 characters';
        if (parentName.length > 50) return 'Parent name must be less than 50 characters';
        return '';
    };

    const normalizeSriLankaPhone = (phone) => {
        if (!phone) return '';
        let digits = String(phone).replace(/\D/g, '');
        if (digits.startsWith('94') && digits.length === 11) {
            digits = digits.slice(2);
        } else if (digits.startsWith('0') && digits.length === 10) {
            digits = digits.slice(1);
        }
        return digits;
    };

    // Real-time validation function
    const validateField = (fieldName, value, currentForm = formData) => {
        switch (fieldName) {
            case 'name':
                if (!value) return 'Name is required';
                if (!validateName(value)) return 'Name can only contain letters, spaces, and dots';
                if (value.length < 2) return 'Name must be at least 2 characters';
                if (value.length > 50) return 'Name must be less than 50 characters';
                return '';
            
            case 'email':
                if (!value) return 'Email is required';
                if (!validateGmail(value)) return 'Please enter a valid Gmail address';
                return '';
            
            case 'phone':
                if (!value) return 'Phone number is required';
                if (!validatePhone(value)) return 'Please enter a valid Sri Lankan phone number';
                return '';
            
            case 'password':
                if (selectedStudent && (!value || !String(value).trim())) return '';
                return validatePassword(value);
            
            case 'birthday':
                return validateBirthday(value);

            case 'nic':
                return validateNic(value);

            case 'gender':
                if (!value || !['Male', 'Female'].includes(value)) return 'Please select Male or Female';
                return '';
            
            case 'shy_attempt':
                if (!value) return 'Shy Attempt is required';
                return '';
            
            case 'school_name':
                return validateSchoolName(value);
            
            case 'al_exam_year':
                return validateALExamYear(value);
            
            case 'subjects':
                if (!value) return 'Subject is required';
                return '';
            
            case 'teacher_name':
                if (!value) return 'Teacher is required';
                return '';
            
            case 'class_id':
                if (!value) return 'Class is required';
                return '';
            
            case 'street':
                return validateAddress(value, 'Street address');
            
            case 'city':
                return validateAddress(value, 'City');
            
            case 'district':
                return validateAddress(value, 'District');
            
            case 'country':
                return validateAddress(value, 'Country');
            
            case 'parentName':
                return validateParentName(value);
            
            case 'parentPhone': {
                if (!value) return 'Parent phone is required';
                if (!validatePhone(value)) return 'Please enter a valid Sri Lankan phone number for parent';
                const normalizedParent = normalizeSriLankaPhone(value);
                const normalizedStudent = normalizeSriLankaPhone(currentForm.phone);
                if (normalizedParent && normalizedStudent && normalizedParent === normalizedStudent) {
                    return 'Parent phone number cannot be the same as the student phone number';
                }
                return '';
            }
            
            case 'parentEmail':
                if (!value || !String(value).trim()) return '';
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim())) {
                    return 'Please enter a valid email address for parent';
                }
                return '';
            
            default:
                return '';
        }
    };

    const qrData = useMemo(() => ({
        id: formData.id || '',
        name: formData.name || '',
        nic: formData.nic || '',
        gender: formData.gender || '',
        email: formData.email || '',
        phone: formData.phone ? `${formData.countryCode}${formData.phone}` : '',
        address: [
            formData.street,
            formData.district,
            formData.country
        ].filter(Boolean).join(', '),
        grade: formData.shy_attempt || '',
        parentName: formData.parentName || '',
        parentPhone: formData.parentPhone || '',
        parentEmail: formData.parentEmail || ''
    }), [formData]);

    const generateQRCode = async (data) => {
        try {
            const qrString = JSON.stringify(data);
            const url = await QRCode.toDataURL(qrString, {
                width: 240,
                margin: 1,
                color: {
                    dark: '#0F172A',
                    light: '#FFFFFF'
                }
            });
            setQrCodeUrl(url);
        } catch (err) {
            console.error('Error generating QR code:', err);
            setQrCodeUrl('');
        }
    };

    useEffect(() => {
        if (openDialog && activeStep === 1 && formData.id && formData.name) {
            generateQRCode(qrData);
        }
    }, [openDialog, activeStep, formData.id, formData.name, qrData]);

    const fetchClasses = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) {
                console.error('No authentication token found');
                setSnackbar({
                    open: true,
                    message: 'Authentication error. Please log in again.',
                    severity: 'error'
                });
                return;
            }

            console.log('Fetching classes with token:', token.substring(0, 10) + '...');

            const response = await fetch('http://localhost:5000/api/classes', {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            console.log('Classes API Response Status:', response.status);

            if (!response.ok) {
                const errorData = await response.json().catch(() => null);
                console.error('Classes API Error:', {
                    status: response.status,
                    statusText: response.statusText,
                    errorData
                });
                throw new Error(errorData?.message || `Failed to fetch classes: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();
            console.log('Successfully fetched classes:', data);

            if (!Array.isArray(data)) {
                console.error('Classes data is not an array:', data);
                throw new Error('Invalid classes data format received from server');
            }

            setClasses(data);
        } catch (error) {
            console.error('Error in fetchClasses:', error);
            setSnackbar({
                open: true,
                message: error.message || 'Failed to fetch classes. Please try again.',
                severity: 'error'
            });
        }
    };

    useEffect(() => {
        fetchStudents();
        fetchClasses();
        fetchActiveFreeCards();
    }, []);

    useRealtimeSync(
        ['students', 'enrollments', 'classes', 'free_cards', 'payments', 'teachers', 'users'],
        () => {
            fetchStudents();
            fetchClasses();
            fetchActiveFreeCards();
        }
    );

    const fetchActiveFreeCards = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) return;
            const res = await fetch(`${API_BASE_URL}/api/free-cards?status=active`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (res.ok) {
                const json = await res.json();
                setActiveFreeCards(Array.isArray(json?.data) ? json.data : []);
            }
        } catch (err) {
            console.error('Error fetching active free cards:', err);
        }
    };

    const fetchStudents = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) {
                console.error('No authentication token found');
                setSnackbar({
                    open: true,
                    message: 'Authentication error. Please log in again.',
                    severity: 'error'
                });
                return;
            }

            console.log('Fetching students with token:', token.substring(0, 10) + '...');

            const response = await fetch('http://localhost:5000/api/students', {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            console.log('Students API Response Status:', response.status);

            if (!response.ok) {
                const errorData = await response.json().catch(() => null);
                console.error('Students API Error:', {
                    status: response.status,
                    statusText: response.statusText,
                    errorData
                });
                throw new Error(errorData?.message || `Failed to fetch students: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();
            console.log('Raw response data:', data);

            // Handle empty array case
            if (!data || data.length === 0) {
                console.log('No students found in response');
                setStudents([]);
                setSnackbar({
                    open: true,
                    message: 'No students found',
                    severity: 'info'
                });
                return;
            }

            // Validate data structure
            if (!Array.isArray(data)) {
                console.error('Invalid data format received:', data);
                throw new Error('Invalid data format received from server');
            }

            // Validate each student object
            const validStudents = data.filter(student => {
                const isValid = student &&
                    typeof student === 'object' &&
                    'id' in student &&
                    'name' in student;

                if (!isValid) {
                    console.warn('Invalid student object found:', student);
                }
                return isValid;
            });

            console.log('Valid students found:', validStudents.length);
            setStudents(validStudents);
        } catch (error) {
            console.error('Error fetching students:', error);
            setSnackbar({
                open: true,
                message: error.message || 'Failed to fetch students. Please try again.',
                severity: 'error'
            });
        } finally {
            setLoading(false);
        }
    };

    const fetchTeachers = async () => {
        try {
            const token = localStorage.getItem('token');
            const response = await fetch('http://localhost:5000/api/teachers', {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error('Failed to fetch teachers');
            }

            const data = await response.json();
            console.log('Fetched teachers:', data); // Debug log
            setTeachers(data);

            // If there's a subject selected, filter teachers for that subject
            if (formData.subjects) {
                const subjLower = formData.subjects.toLowerCase();
                const filtered = data.filter(teacher =>
                    String(teacher.subjects || '').toLowerCase().includes(subjLower)
                );
                setFilteredTeachers(filtered);
            }
        } catch (error) {
            console.error('Error fetching teachers:', error);
            setSnackbar({
                open: true,
                message: 'Failed to fetch teachers. Please try again.',
                severity: 'error'
            });
        }
    };

    useEffect(() => {
        if (formData.subjects) {
            const subjLower = formData.subjects.toLowerCase();
            const filtered = teachers.filter(teacher =>
                String(teacher.subjects || '').toLowerCase().includes(subjLower)
            );
            setFilteredTeachers(filtered);
        } else {
            setFilteredTeachers([]);
        }
    }, [formData.subjects, teachers]);

    const filteredClasses = useMemo(() => {
        const list = Array.isArray(classes) ? classes : [];
        const subjLower = String(formData.subjects || '').trim().toLowerCase();
        const teacherLower = String(formData.teacher_name || '').trim().toLowerCase();

        return list.filter((cls) => {
            if (subjLower) {
                const clsSubject = String(cls.subject || '').trim().toLowerCase();
                const matchesSubject = clsSubject
                    ? clsSubject === subjLower
                    : String(cls.class_name || '').toLowerCase().includes(subjLower);
                if (!matchesSubject) return false;
            }

            if (teacherLower) {
                const clsTeacher = String(cls.teacher_name || cls.teacher?.name || '').trim().toLowerCase();
                if (clsTeacher && clsTeacher !== teacherLower) return false;
            }

            return true;
        });
    }, [classes, formData.subjects, formData.teacher_name]);

    // Multi-class enrollment helpers (supports multiple subjects, different teachers, or same teacher different classes)
    const getTeachersForSubject = (subjectName) => {
        const subjLower = String(subjectName || '').trim().toLowerCase();
        if (!subjLower) return [];
        const byName = new Map();
        teachers.forEach((t) => {
            if (t?.name && String(t.subjects || '').toLowerCase().includes(subjLower)) {
                byName.set(String(t.name).trim().toLowerCase(), {
                    id: t.id || t.name,
                    name: t.name,
                    qualification: t.qualification || '',
                });
            }
        });
        classes.forEach((c) => {
            const cSubj = String(c.subject || '').trim().toLowerCase();
            const tName = String(c.teacher_name || c.teacher?.name || '').trim();
            if (tName && cSubj === subjLower && !byName.has(tName.toLowerCase())) {
                byName.set(tName.toLowerCase(), { id: c.teacher_id || tName, name: tName, qualification: '' });
            }
        });
        return Array.from(byName.values());
    };

    const getClassesForEnrollmentRow = (row) => {
        const subjLower = String(row?.subject || '').trim().toLowerCase();
        const teacherLower = String(row?.teacher_name || '').trim().toLowerCase();
        return classes.filter((cls) => {
            if (subjLower) {
                const clsSubj = String(cls.subject || '').trim().toLowerCase();
                const clsName = String(cls.class_name || '').trim().toLowerCase();
                if (clsSubj ? clsSubj !== subjLower : !clsName.includes(subjLower)) return false;
            }
            if (teacherLower) {
                const clsTeacher = String(cls.teacher_name || cls.teacher?.name || '').trim().toLowerCase();
                if (clsTeacher !== teacherLower) return false;
            }
            return true;
        });
    };

    const syncEnrollmentRowsToForm = (nextRows) => {
        setClassEnrollments(nextRows);
        const subjectsArr = Array.from(new Set(nextRows.map((r) => String(r.subject || '').trim()).filter(Boolean)));
        const teachersArr = Array.from(new Set(nextRows.map((r) => String(r.teacher_name || '').trim()).filter(Boolean)));
        const primaryClassId = nextRows.find((r) => r.class_id)?.class_id || '';
        setFormData((prev) => ({
            ...prev,
            subjects: subjectsArr.join(', '),
            teacher_name: teachersArr.join(', '),
            class_id: primaryClassId,
        }));
        setErrors((prev) => ({
            ...prev,
            subjects: subjectsArr.length > 0 ? '' : prev.subjects,
            teacher_name: teachersArr.length > 0 ? '' : prev.teacher_name,
            class_id: primaryClassId ? '' : prev.class_id,
        }));
    };

    const handleEnrollmentRowChange = (rowIdx, field, value) => {
        const nextRows = classEnrollments.map((row, idx) => {
            if (idx !== rowIdx) return row;
            const updated = { ...row, [field]: value };

            if (field === 'subject') {
                const subjLower = String(value || '').trim().toLowerCase();
                const validTeachers = getTeachersForSubject(value);
                if (
                    updated.teacher_name &&
                    !validTeachers.some((t) => t.name.toLowerCase() === String(updated.teacher_name).trim().toLowerCase())
                ) {
                    updated.teacher_name = '';
                }
                const currentCls = classes.find((c) => String(c.class_id) === String(updated.class_id));
                const classOk =
                    currentCls &&
                    (!subjLower || String(currentCls.subject || '').trim().toLowerCase() === subjLower) &&
                    (!updated.teacher_name ||
                        String(currentCls.teacher_name || currentCls.teacher?.name || '').trim().toLowerCase() ===
                            String(updated.teacher_name).trim().toLowerCase());
                if (!classOk) updated.class_id = '';
            } else if (field === 'teacher_name') {
                const teacherLower = String(value || '').trim().toLowerCase();
                const currentCls = classes.find((c) => String(c.class_id) === String(updated.class_id));
                if (
                    currentCls &&
                    teacherLower &&
                    String(currentCls.teacher_name || currentCls.teacher?.name || '').trim().toLowerCase() !== teacherLower
                ) {
                    updated.class_id = '';
                }
            } else if (field === 'class_id') {
                const pickedCls = classes.find((c) => String(c.class_id) === String(value));
                if (pickedCls) {
                    if (!updated.subject && pickedCls.subject) updated.subject = pickedCls.subject;
                    if (!updated.teacher_name && (pickedCls.teacher_name || pickedCls.teacher?.name)) {
                        updated.teacher_name = pickedCls.teacher_name || pickedCls.teacher?.name;
                    }
                }
            }
            return updated;
        });

        setEnrollmentRowErrors((prev) => prev.map((err, idx) => (idx === rowIdx ? {} : err)));
        syncEnrollmentRowsToForm(nextRows);
    };

    const handleAddEnrollmentRow = () => {
        setClassEnrollments((prev) => [...prev, createEmptyEnrollmentRow()]);
        setEnrollmentRowErrors((prev) => [...prev, {}]);
    };

    const handleRemoveEnrollmentRow = (rowIdx) => {
        if (classEnrollments.length <= 1) return;
        const nextRows = classEnrollments.filter((_, idx) => idx !== rowIdx);
        setEnrollmentRowErrors((prev) => prev.filter((_, idx) => idx !== rowIdx));
        syncEnrollmentRowsToForm(nextRows);
    };

    const selectedEnrollmentSummary = useMemo(() => {
        const picked = [];
        const seen = new Set();
        for (const row of classEnrollments) {
            if (row.class_id && !seen.has(String(row.class_id))) {
                seen.add(String(row.class_id));
                const cls = classes.find((c) => String(c.class_id) === String(row.class_id));
                if (cls) picked.push(cls);
            }
        }
        const totalFees = picked.reduce((sum, c) => sum + (parseFloat(c.class_fees) || 0), 0);
        return { count: picked.length, classes: picked, totalFees };
    }, [classEnrollments, classes]);

    const generateNextId = () => {
        if (students.length === 0) {
            return 'STU_001';
        }

        const lastId = students
            .map(student => String(student.id))
            .filter(id => id && typeof id === 'string' && id.startsWith('STU_'))
            .sort()
            .pop();

        if (!lastId) {
            return 'STU_001';
        }

        const lastNumber = parseInt(lastId.split('_').pop());
        const nextNumber = lastNumber + 1;
        return `STU_${nextNumber.toString().padStart(3, '0')}`;
    };

    const handleOpenDialog = (student = null) => {
        console.log('Opening dialog for student:', student);

        // Fetch teachers & classes when opening the dialog
        fetchTeachers();
        if (!classes || classes.length === 0) {
            fetchClasses();
        }

        // Clear all validation errors
        setErrors({
            name: '',
            email: '',
            phone: '',
            password: '',
            birthday: '',
            shy_attempt: '',
            school_name: '',
            al_exam_year: '',
            subjects: '',
            teacher_name: '',
            class_id: '',
            street: '',
            city: '',
            district: '',
            country: '',
            parentName: '',
            parentPhone: '',
            parentEmail: ''
        });

        if (student) {
            console.log('Editing existing student:', student);
            setSelectedStudent(student);

            // Fallback address parsing if backend ever returned only combined address
            let resolvedStreet = student.street || '';
            let resolvedCity = student.city || '';
            let resolvedDistrict = student.district || '';
            let resolvedCountry = student.country || 'Sri Lanka';
            if (!resolvedStreet && !resolvedCity && !resolvedDistrict && student.address) {
                const parts = student.address.split(',').map((p) => p.trim()).filter(Boolean);
                if (parts.length >= 4) {
                    resolvedCountry = parts[parts.length - 1];
                    resolvedDistrict = parts[parts.length - 2];
                    resolvedCity = parts[parts.length - 3];
                    resolvedStreet = parts.slice(0, parts.length - 3).join(', ');
                } else if (parts.length === 3) {
                    resolvedStreet = parts[0];
                    resolvedCity = parts[1];
                    resolvedDistrict = parts[2];
                } else if (parts.length === 2) {
                    resolvedStreet = parts[0];
                    resolvedCity = parts[1];
                } else if (parts.length === 1) {
                    resolvedStreet = parts[0];
                }
            }

            // Resolve all enrolled classes (supports multiple subjects, teachers & classes per student)
            let initialRows = [];
            if (Array.isArray(student.enrolled_classes) && student.enrolled_classes.length > 0) {
                initialRows = student.enrolled_classes.map((ec) => ({
                    subject: ec.subject || '',
                    teacher_name: ec.teacher_name || '',
                    class_id: ec.class_id || '',
                }));
            }

            let resolvedClassId = student.class_id || '';
            let resolvedTeacherName = student.teacher_name || '';
            const matchedClass = classes.find((c) =>
                (resolvedClassId && c.class_id === resolvedClassId) ||
                (student.class_name && (c.class_name === student.class_name || c.class_id === student.class_name)) ||
                (student.subjects &&
                    String(c.subject || '').toLowerCase() === String(student.subjects).toLowerCase() &&
                    (!resolvedTeacherName || c.teacher_name === resolvedTeacherName))
            );
            if (!resolvedClassId && matchedClass) {
                resolvedClassId = matchedClass.class_id;
            }
            if (!resolvedTeacherName && matchedClass?.teacher_name) {
                resolvedTeacherName = matchedClass.teacher_name;
            }

            if (initialRows.length === 0) {
                const fallbackSubject = matchedClass?.subject || String(student.subjects || '').split(',')[0].trim();
                const fallbackTeacher = matchedClass?.teacher_name || String(resolvedTeacherName || '').split(',')[0].trim();
                initialRows = [{
                    subject: fallbackSubject || '',
                    teacher_name: fallbackTeacher || '',
                    class_id: resolvedClassId || '',
                }];
            }

            setClassEnrollments(initialRows);
            setEnrollmentRowErrors([]);

            setFormData({
                id: student.id,
                name: student.name || '',
                email: student.email || '',
                phone: student.phone || '',
                countryCode: student.countryCode || '+94',
                street: resolvedStreet,
                city: resolvedCity,
                district: resolvedDistrict,
                country: resolvedCountry,
                birthday: student.birthday ? formatDate(student.birthday) : getDefaultBirthday(),
                nic: student.nic || '',
                gender: student.gender || '',
                idCard: null,
                password: '',
                student_type: student.student_type === 'online' ? 'online' : 'physical',
                shy_attempt: student.shy_attempt || 'First Shy',
                school_name: student.school_name || '',
                al_exam_year: student.al_exam_year || new Date().getFullYear(),
                subjects: Array.from(new Set(initialRows.map((r) => r.subject).filter(Boolean))).join(', ') || student.subjects || '',
                teacher_name: Array.from(new Set(initialRows.map((r) => r.teacher_name).filter(Boolean))).join(', ') || resolvedTeacherName,
                parentName: student.parentName || '',
                parentPhone: student.parentPhone || '',
                parentEmail: student.parentEmail || '',
                class_id: initialRows[0]?.class_id || resolvedClassId,
            });
            const rawImgPath = student.profile_picture || student.id_card_path;
            const resolvedImgUrl = rawImgPath
                ? (/^https?:\/\//i.test(rawImgPath)
                    ? rawImgPath
                    : `http://localhost:5000/${String(rawImgPath).replace(/\\/g, '/').replace(/^.*?(uploads\/)/i, '$1').replace(/^\/+/, '')}`)
                : null;
            setImagePreview(resolvedImgUrl);
        } else {
            console.log('Adding new student');
            setSelectedStudent(null);
            const newId = generateNextId();
            console.log('Generated new ID:', newId);
            setFormData({
                id: newId,
                name: '',
                email: '',
                phone: '',
                countryCode: '+94',
                street: '',
                city: '',
                district: '',
                country: 'Sri Lanka',
                birthday: getDefaultBirthday(),
                nic: '',
                gender: '',
                idCard: null,
                password: 'password123',
                student_type: 'physical',
                shy_attempt: 'First Shy',
                school_name: '',
                al_exam_year: new Date().getFullYear(),
                subjects: '',
                teacher_name: '',
                parentName: '',
                parentPhone: '',
                parentEmail: '',
                class_id: '',
            });
            setClassEnrollments([createEmptyEnrollmentRow()]);
            setEnrollmentRowErrors([]);
            setImagePreview(null);
        }
        setShowAllDistrictSchools(false);
        setRegPayment(createInitialRegPayment());
        setRegPaymentError('');
        setOpenDialog(true);
        setActiveStep(0);
    };

    const handleCloseDialog = () => {
        setOpenDialog(false);
        setSelectedStudent(null);
        setShowAllDistrictSchools(false);
        setRegPayment(createInitialRegPayment());
        setRegPaymentError('');
        setFormData({
            id: '',
            name: '',
            email: '',
            phone: '',
            countryCode: '+94',
            street: '',
            city: '',
            district: '',
            country: 'Sri Lanka',
            birthday: getDefaultBirthday(),
            nic: '',
            gender: '',
            idCard: null,
            password: 'password123',
            shy_attempt: 'First Shy',
            school_name: '',
            al_exam_year: new Date().getFullYear(),
            subjects: '',
            teacher_name: '',
            parentName: '',
            parentPhone: '',
            parentEmail: '',
            class_id: '',
        });
        setClassEnrollments([createEmptyEnrollmentRow()]);
        setEnrollmentRowErrors([]);
        setImagePreview(null);
        // Clear all validation errors
        setErrors({
            name: '',
            email: '',
            phone: '',
            password: '',
            birthday: '',
            shy_attempt: '',
            school_name: '',
            al_exam_year: '',
            subjects: '',
            teacher_name: '',
            class_id: '',
            street: '',
            city: '',
            district: '',
            country: '',
            parentName: '',
            parentPhone: '',
            parentEmail: ''
        });
        setQrCodeUrl('');
    };

    const handleNext = () => {
        if (activeStep === 0) {
            if (validateForm()) {
                setActiveStep(1);
                generateQRCode(qrData);
            }
        }
    };

    const handleBack = () => {
        setActiveStep(0);
        setQrCodeUrl('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        console.log('=== Starting student form submission ===');

        // Validate form first
        if (!validateForm()) {
            console.log('Form validation failed');
            return;
        }

        try {
            const token = localStorage.getItem('token');
            if (!token) {
                console.error('No authentication token found');
                setSnackbar({
                    open: true,
                    message: 'Authentication error. Please log in again.',
                    severity: 'error',
                });
                return;
            }

            const formDataToSend = new FormData();
            formDataToSend.append('name', formData.name);
            formDataToSend.append('email', formData.email);
            if (!selectedStudent || (formData.password && formData.password.trim())) {
                formDataToSend.append('password', formData.password);
            }
            formDataToSend.append('phone', formData.phone);
            formDataToSend.append('countryCode', formData.countryCode);
            formDataToSend.append('street', formData.street);
            formDataToSend.append('city', formData.city);
            formDataToSend.append('district', formData.district);
            formDataToSend.append('country', formData.country);
            formDataToSend.append('birthday', formData.birthday);
            formDataToSend.append('nic', String(formData.nic || '').trim().toUpperCase());
            formDataToSend.append('gender', formData.gender || '');
            formDataToSend.append('shy_attempt', formData.shy_attempt);
            formDataToSend.append('school_name', formData.school_name);
            formDataToSend.append('al_exam_year', formData.al_exam_year);
            const validEnrollments = classEnrollments
                .map((r) => ({
                    subject: String(r.subject || '').trim(),
                    teacher_name: String(r.teacher_name || '').trim(),
                    class_id: String(r.class_id || '').trim(),
                }))
                .filter((r) => r.class_id);
            const validClassIds = Array.from(new Set(validEnrollments.map((r) => r.class_id)));
            const combinedSubjects = Array.from(new Set(validEnrollments.map((r) => r.subject).filter(Boolean))).join(', ') || formData.subjects;
            const combinedTeachers = Array.from(new Set(validEnrollments.map((r) => r.teacher_name).filter(Boolean))).join(', ') || formData.teacher_name || '';

            formDataToSend.append('subjects', combinedSubjects);
            formDataToSend.append('teacher_name', combinedTeachers);
            formDataToSend.append('parent_name', formData.parentName);
            formDataToSend.append('parent_phone', formData.parentPhone);
            formDataToSend.append('parent_email', formData.parentEmail || '');
            formDataToSend.append('class_id', validClassIds[0] || formData.class_id || '');
            formDataToSend.append('class_ids', JSON.stringify(validClassIds));
            formDataToSend.append('class_enrollments', JSON.stringify(validEnrollments));
            formDataToSend.append('student_type', formData.student_type === 'online' ? 'online' : 'physical');

            // Add file if selected
            const uploadFile = formData.idCard || formData.id_card;
            if (uploadFile) {
                formDataToSend.append('id_card', uploadFile);
            }

            const isEditing = Boolean(selectedStudent?.id);
            const endpoint = isEditing
                ? `${API_BASE_URL}/api/students/${selectedStudent.id}`
                : `${API_BASE_URL}/api/students/register`;
            const method = isEditing ? 'PUT' : 'POST';

            console.log(`Sending ${method} request to:`, endpoint);
            const response = await fetch(endpoint, {
                method,
                headers: {
                    'Authorization': `Bearer ${token}`
                },
                body: formDataToSend
            });

            // Check if the response is JSON
            const contentType = response.headers.get('content-type');
            if (!contentType || !contentType.includes('application/json')) {
                console.error('Server response:', await response.text());
                throw new Error('Server returned non-JSON response. Please check if the server is running.');
            }

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || (isEditing ? 'Failed to update student' : 'Failed to register student'));
            }

            let finalMessage = isEditing ? 'Student updated successfully' : 'Student registered successfully';
            let finalSeverity = 'success';

            if (!isEditing && validClassIds.length > 0 && regPayment.mode !== 'pay_later') {
                const newStudentId = data?.data?.user?.id || formData.id;
                if (regPayment.mode === 'pay_now') {
                    let paidCount = 0;
                    const failures = [];
                    for (const cid of validClassIds) {
                        const clsObj = classes.find((c) => String(c.class_id) === String(cid));
                        const amt = validClassIds.length === 1
                            ? parseFloat(regPayment.amount)
                            : (parseFloat(clsObj?.class_fees) || (parseFloat(regPayment.amount) / validClassIds.length));
                        try {
                            const payRes = await fetch(`${API_BASE_URL}/api/student-payments/process`, {
                                method: 'POST',
                                headers: {
                                    'Authorization': `Bearer ${token}`,
                                    'Content-Type': 'application/json',
                                },
                                body: JSON.stringify({
                                    student_id: newStudentId,
                                    class_id: cid,
                                    amount: amt,
                                    payment_method: regPayment.payment_method,
                                    billing_month: regPayment.billing_month,
                                    reference_number: regPayment.reference_number.trim(),
                                    description: regPayment.notes.trim(),
                                    currency: 'LKR',
                                }),
                            });
                            const payJson = await payRes.json().catch(() => ({}));
                            if (payRes.ok && payJson.success) {
                                paidCount++;
                            } else {
                                failures.push(payJson.message || clsObj?.class_name || cid);
                            }
                        } catch {
                            failures.push(clsObj?.class_name || cid);
                        }
                    }
                    if (paidCount === validClassIds.length) {
                        finalMessage = validClassIds.length > 1
                            ? `Student registered in ${validClassIds.length} classes and all payments recorded!`
                            : 'Student registered and payment recorded!';
                    } else {
                        finalSeverity = 'warning';
                        finalMessage = `Student registered (${paidCount}/${validClassIds.length} payments recorded). ${failures.length ? `Pending: ${failures.join(', ')}` : ''}`;
                    }
                } else if (regPayment.mode === 'free_card') {
                    let grantedCount = 0;
                    for (const cid of validClassIds) {
                        try {
                            const fcRes = await fetch(`${API_BASE_URL}/api/free-cards`, {
                                method: 'POST',
                                headers: {
                                    'Authorization': `Bearer ${token}`,
                                    'Content-Type': 'application/json',
                                },
                                body: JSON.stringify({
                                    student_id: newStudentId,
                                    class_id: cid,
                                    reason: regPayment.free_card_reason.trim(),
                                }),
                            });
                            const fcJson = await fcRes.json().catch(() => ({}));
                            if (fcRes.ok && fcJson.success) grantedCount++;
                        } catch {}
                    }
                    if (grantedCount > 0) fetchActiveFreeCards();
                    if (grantedCount === validClassIds.length) {
                        finalMessage = validClassIds.length > 1
                            ? `Student registered and Free Cards assigned for all ${validClassIds.length} classes!`
                            : 'Student registered and Free Card assigned!';
                    } else {
                        finalSeverity = 'warning';
                        finalMessage = `Student registered (${grantedCount}/${validClassIds.length} Free Cards assigned).`;
                    }
                }
            }

            setSnackbar({
                open: true,
                message: finalMessage,
                severity: finalSeverity,
            });

            // Refresh the students list
            fetchStudents();
            handleCloseDialog();
        } catch (error) {
            console.error('Error registering student:', error);
            setSnackbar({
                open: true,
                message: error.message || 'Error registering student. Please check if the server is running.',
                severity: 'error',
            });
        }
    };

    const handleDelete = async (studentId) => {
        try {
            setDeleteConfirmDialog(prev => ({ ...prev, loading: true }));
            
            const token = localStorage.getItem('token');
            const response = await fetch(`${API_BASE_URL}/api/students/${studentId}/deletion-impact`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error('Failed to get deletion impact information');
            }

            const data = await response.json();
            
            setDeleteConfirmDialog({
                open: true,
                studentId: studentId,
                studentName: data.studentName,
                studentEmail: data.studentEmail,
                impact: data.impact,
                loading: false
            });
        } catch (error) {
            console.error('Error getting deletion impact:', error);
            setSnackbar({
                open: true,
                message: 'Error getting deletion information. Please try again.',
                severity: 'error'
            });
            setDeleteConfirmDialog(prev => ({ ...prev, loading: false }));
        }
    };

    const confirmDelete = async () => {
        try {
            setDeleteConfirmDialog(prev => ({ ...prev, loading: true }));
            
            const token = localStorage.getItem('token');
            const response = await fetch(`${API_BASE_URL}/api/students/${deleteConfirmDialog.studentId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Failed to delete student');
            }

            const result = await response.json();
            
            await fetchStudents();
            
            setSnackbar({
                open: true,
                message: `Student deleted successfully! ${result.details ? `Removed ${result.details.totalRecords} associated records.` : ''}`,
                severity: 'success'
            });
            
            setDeleteConfirmDialog({
                open: false,
                studentId: null,
                studentName: '',
                studentEmail: '',
                impact: null,
                loading: false
            });
        } catch (error) {
            console.error('Error deleting student:', error);
            setSnackbar({
                open: true,
                message: error.message || 'Failed to delete student. Please try again.',
                severity: 'error'
            });
            setDeleteConfirmDialog(prev => ({ ...prev, loading: false }));
        }
    };

    const cancelDelete = () => {
        setDeleteConfirmDialog({
            open: false,
            studentId: null,
            studentName: '',
            studentEmail: '',
            impact: null,
            loading: false
        });
    };

    const isStudentBlocked = (student) => {
        const s = String(student?.status || 'active').toLowerCase();
        return s === 'blocked' || s === 'inactive';
    };

    const handleOpenBlockDialog = (student) => {
        setBlockDialog({ open: true, student, loading: false });
    };

    const handleCloseBlockDialog = () => {
        if (blockDialog.loading) return;
        setBlockDialog({ open: false, student: null, loading: false });
    };

    const confirmToggleBlock = async () => {
        const target = blockDialog.student;
        if (!target) return;
        const currentlyBlocked = isStudentBlocked(target);
        const nextStatus = currentlyBlocked ? 'active' : 'blocked';

        setBlockDialog((prev) => ({ ...prev, loading: true }));
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`${API_BASE_URL}/api/students/${target.id}/status`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ status: nextStatus }),
            });
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.message || 'Failed to update student status');
            }

            setStudents((prev) =>
                prev.map((st) => (st.id === target.id ? { ...st, status: result.student?.status || nextStatus } : st))
            );
            const affected = Number(result.affectedEnrollments || 0);
            const enrollmentNote = affected > 0
                ? (nextStatus === 'active'
                    ? ` (${affected} class enrollment${affected > 1 ? 's' : ''} restored)`
                    : ` (${affected} active class enrollment${affected > 1 ? 's' : ''} suspended)`)
                : '';
            setSnackbar({
                open: true,
                message: nextStatus === 'active'
                    ? `${target.name} has been unblocked.${enrollmentNote}`
                    : `${target.name} has been blocked across the entire system.${enrollmentNote}`,
                severity: 'success',
            });
            setBlockDialog({ open: false, student: null, loading: false });
        } catch (error) {
            console.error('Error toggling student block status:', error);
            setSnackbar({
                open: true,
                message: error.message || 'Failed to update student status',
                severity: 'error',
            });
            setBlockDialog((prev) => ({ ...prev, loading: false }));
        }
    };

    const studentSubjectOptions = useMemo(() => {
        const set = new Set(orgSettings.subjects || []);
        students.forEach((s) => s.subjects && set.add(s.subjects));
        return Array.from(set).sort();
    }, [orgSettings.subjects, students]);

    const studentYearOptions = useMemo(() => {
        const set = new Set((orgSettings.alYears || []).map(String));
        students.forEach((s) => s.al_exam_year && set.add(String(s.al_exam_year)));
        return Array.from(set).sort();
    }, [orgSettings.alYears, students]);

    const freeCardsByStudentId = useMemo(() => {
        const map = new Map();
        activeFreeCards.forEach((card) => {
            if (card.status !== 'active') return;
            const list = map.get(card.student_id) || [];
            list.push(card);
            map.set(card.student_id, list);
        });
        return map;
    }, [activeFreeCards]);

    const filteredStudents = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return students.filter((student) => {
            const studentFreeCards = freeCardsByStudentId.get(student.id) || [];
            if (subjectFilter !== 'all' && String(student.subjects || '').toLowerCase() !== subjectFilter.toLowerCase()) {
                return false;
            }
            if (shyFilter !== 'all' && String(student.shy_attempt || '').toLowerCase() !== shyFilter.toLowerCase()) {
                return false;
            }
            if (yearFilter !== 'all' && String(student.al_exam_year || '') !== yearFilter) {
                return false;
            }
            if (statusFilter !== 'all') {
                const blocked = isStudentBlocked(student);
                if (statusFilter === 'blocked' && !blocked) return false;
                if (statusFilter === 'active' && blocked) return false;
            }
            if (freeCardFilter === 'free' && studentFreeCards.length === 0) {
                return false;
            }
            if (freeCardFilter === 'regular' && studentFreeCards.length > 0) {
                return false;
            }
            if (!q) return true;
            return (
                String(student.id || '').toLowerCase().includes(q) ||
                String(student.name || '').toLowerCase().includes(q) ||
                String(student.email || '').toLowerCase().includes(q) ||
                String(student.phone || '').toLowerCase().includes(q) ||
                String(student.parentName || '').toLowerCase().includes(q) ||
                String(student.school_name || '').toLowerCase().includes(q) ||
                (studentFreeCards.length > 0 && 'free card'.includes(q)) ||
                studentFreeCards.some((c) =>
                    String(c.class?.class_name || c.class?.subject || '')
                        .toLowerCase()
                        .includes(q)
                )
            );
        });
    }, [students, searchQuery, subjectFilter, shyFilter, yearFilter, statusFilter, freeCardFilter, freeCardsByStudentId]);

    // Pagination state
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);

    // Only show students for the current page
    const paginatedStudents = filteredStudents.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

    // Pagination handlers
    const handleChangePage = (event, newPage) => {
        setPage(newPage);
    };
    const handleChangeRowsPerPage = (event) => {
        setRowsPerPage(parseInt(event.target.value, 10));
        setPage(0);
    };

    // Determine if all students fit on one page or current page is not full
    const allFitOnPage = filteredStudents.length <= rowsPerPage || paginatedStudents.length < rowsPerPage;

    const steps = ['Basic Information', 'ID Card'];

    const validateForm = () => {
        const newErrors = {};
        let isValid = true;

        // Validate all fields (Subject/Teacher/Class validated per enrollment row below)
        const fieldsToValidate = [
            'name', 'email', 'phone', 'password', 'birthday', 'nic', 'gender', 'shy_attempt',
            'school_name', 'al_exam_year',
            'street', 'city', 'district', 'country', 'parentName', 'parentPhone', 'parentEmail'
        ];

        fieldsToValidate.forEach(field => {
            const error = validateField(field, formData[field]);
            newErrors[field] = error;
            if (error) {
                isValid = false;
            }
        });

        // Validate multi-class enrollment rows
        const seenClassIds = new Set();
        const rowErrs = classEnrollments.map((row) => {
            const rErr = {};
            if (!String(row.subject || '').trim()) {
                rErr.subject = 'Select a subject';
                isValid = false;
            }
            if (!String(row.teacher_name || '').trim()) {
                rErr.teacher_name = 'Select a teacher';
                isValid = false;
            }
            if (!String(row.class_id || '').trim()) {
                rErr.class_id = 'Select a class';
                isValid = false;
            } else if (seenClassIds.has(String(row.class_id))) {
                rErr.class_id = 'This class is already added above';
                isValid = false;
            } else {
                seenClassIds.add(String(row.class_id));
            }
            return rErr;
        });
        setEnrollmentRowErrors(rowErrs);
        if (seenClassIds.size === 0) {
            newErrors.class_id = 'Please select at least one class';
            isValid = false;
        }

        setErrors(newErrors);

        // Validate optional registration payment when adding a new student
        let paymentErr = '';
        if (!selectedStudent && regPayment.mode === 'pay_now') {
            const amt = parseFloat(regPayment.amount);
            if (!regPayment.amount || Number.isNaN(amt) || amt <= 0) {
                paymentErr = 'Enter a valid payment amount greater than 0';
                isValid = false;
            }
        } else if (!selectedStudent && regPayment.mode === 'free_card' && seenClassIds.size > 0) {
            const hasInactive = Array.from(seenClassIds).some((cid) => {
                const cls = classes.find((c) => String(c.class_id) === String(cid));
                return cls && String(cls.status || 'active').toLowerCase() !== 'active';
            });
            if (hasInactive) {
                paymentErr = 'Cannot assign a Free Card for an inactive class';
                isValid = false;
            }
        }
        setRegPaymentError(paymentErr);

        if (!isValid) {
            setSnackbar({
                open: true,
                message: 'Please fill in all required fields correctly',
                severity: 'error'
            });
        }

        return isValid;
    };

    const textFieldStyles = {
        '& .MuiOutlinedInput-root': {
            color: darkMode ? '#ffffff' : '#2c3e50',
            '& fieldset': {
                borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : 'rgba(0, 0, 0, 0.23)',
            },
            '&:hover fieldset': {
                borderColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)',
            },
            '&.Mui-focused fieldset': {
                borderColor: 'var(--org-primary, #4F46E5)',
            },
            '&.Mui-disabled fieldset': {
                borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : 'rgba(0, 0, 0, 0.23)',
            },
            '& .MuiInputAdornment-root .MuiSvgIcon-root': {
                color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.54)',
            },
            '& input[type="date"]::-webkit-calendar-picker-indicator': {
                filter: darkMode ? 'invert(1)' : 'none',
            },
            '& input[type="date"]::-webkit-inner-spin-button': {
                filter: darkMode ? 'invert(1)' : 'none',
            },
        },
        '& .MuiInputLabel-root': {
            color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
        },
        '& .MuiFormHelperText-root': {
            color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
        },
        '& .MuiSelect-icon': {
            color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.54)',
        },
        '& .MuiInputBase-input.Mui-disabled': {
            WebkitTextFillColor: darkMode ? '#ffffff' : '#2c3e50',
        },
    };

    const formatDate = (date) => {
        if (!date) return '';
        const d = new Date(date);
        return d.toISOString().split('T')[0];
    };

    // Enhanced form change handler with real-time validation
    const handleFormChange = (event) => {
        const { name, value, type, files } = event.target;

        if (type === 'file' && files && files[0]) {
            const file = files[0];
            setFormData(prev => ({
                ...prev,
                idCard: file,
                id_card: file
            }));

            // Create preview URL
            const reader = new FileReader();
            reader.onloadend = () => {
                setImagePreview(reader.result);
            };
            reader.readAsDataURL(file);
        } else {
            const nextForm = {
                ...formData,
                [name]: value
            };

            // Reset dependent selections when Subject or Teacher changes
            if (name === 'subjects') {
                const subjLower = String(value || '').trim().toLowerCase();
                const teacherStillValid =
                    nextForm.teacher_name &&
                    teachers.some(
                        (t) =>
                            t.name === nextForm.teacher_name &&
                            String(t.subjects || '').toLowerCase().includes(subjLower)
                    );
                if (!teacherStillValid) {
                    nextForm.teacher_name = '';
                }

                const currentCls = classes.find((c) => String(c.class_id) === String(nextForm.class_id));
                const classStillValid =
                    currentCls &&
                    (!subjLower ||
                        (String(currentCls.subject || '').trim().toLowerCase()
                            ? String(currentCls.subject || '').trim().toLowerCase() === subjLower
                            : String(currentCls.class_name || '').toLowerCase().includes(subjLower))) &&
                    (!nextForm.teacher_name ||
                        String(currentCls.teacher_name || currentCls.teacher?.name || '').trim().toLowerCase() ===
                            String(nextForm.teacher_name).trim().toLowerCase());
                if (!classStillValid) {
                    nextForm.class_id = '';
                }
            } else if (name === 'teacher_name') {
                const teacherLower = String(value || '').trim().toLowerCase();
                const currentCls = classes.find((c) => String(c.class_id) === String(nextForm.class_id));
                const classStillValid =
                    currentCls &&
                    (!teacherLower ||
                        String(currentCls.teacher_name || currentCls.teacher?.name || '').trim().toLowerCase() ===
                            teacherLower);
                if (!classStillValid) {
                    nextForm.class_id = '';
                }
            }

            setFormData(nextForm);

            // Auto-fill registration payment amount when selecting a class
            if (name === 'class_id' && !selectedStudent) {
                const matchedClass = classes.find((c) => String(c.class_id) === String(value));
                if (matchedClass && matchedClass.class_fees) {
                    setRegPayment((prev) => ({
                        ...prev,
                        amount: String(matchedClass.class_fees),
                    }));
                }
                setRegPaymentError('');
            } else if ((name === 'subjects' || name === 'teacher_name') && !nextForm.class_id && !selectedStudent) {
                setRegPayment((prev) => ({ ...prev, amount: '' }));
            }

            // Real-time validation (including cross-field check between student phone & parent phone)
            const error = validateField(name, value, nextForm);
            setErrors(prev => {
                const updatedErrors = {
                    ...prev,
                    [name]: error
                };
                if (name === 'phone' && nextForm.parentPhone) {
                    updatedErrors.parentPhone = validateField('parentPhone', nextForm.parentPhone, nextForm);
                }
                return updatedErrors;
            });
        }
    };

    const handleTogglePasswordVisibility = () => {
        setShowPassword(!showPassword);
    };

    // ID Card handling functions
    const handleIdCardChange = (event) => {
        const file = event.target.files[0];
        if (file) {
            setFormData(prev => ({ ...prev, idCard: file }));
            const reader = new FileReader();
            reader.onloadend = () => setIdCardPreview(reader.result);
            reader.readAsDataURL(file);
        }
    };

    const handleRemoveIdCard = () => {
        setFormData(prev => ({ ...prev, idCard: null }));
        setIdCardPreview(null);
    };

    const handleSaveIdCard = async () => {
        console.log('handleSaveIdCard called');
        console.log('idCardRef:', idCardRef);
        console.log('idCardRef.current:', idCardRef.current);
        
        if (!idCardRef.current) {
            console.error('ID Card ref is null');
            setSnackbar({
                open: true,
                message: '❌ ID Card element not found. Please try again.',
                severity: 'error'
            });
            return;
        }
        
        try {
            setSnackbar({
                open: true,
                message: '🎨 Generating ID card image...',
                severity: 'info'
            });
            
            // Add a small delay to show the loading message
            await new Promise(resolve => setTimeout(resolve, 500));
            
            console.log('Generating canvas from element:', idCardRef.current);
            const canvas = await html2canvas(idCardRef.current, {
                backgroundColor: '#ffffff',
                scale: 2, // Higher quality
                useCORS: true,
                allowTaint: false
            });
            
            const dataUrl = canvas.toDataURL('image/png', 0.95);
            setIdCardPreview(dataUrl);
            
            setSnackbar({
                open: true,
                message: '✅ ID Card generated successfully! Ready to download.',
                severity: 'success'
            });
        } catch (error) {
            console.error('Error generating ID card:', error);
            setSnackbar({
                open: true,
                message: 'Failed to generate ID card image. Please try again.',
                severity: 'error'
            });
        }
    };

    const handleSendIdCardEmail = async () => {
        if (!formData.email) {
            setSnackbar({
                open: true,
                message: 'Please enter a valid student email address first.',
                severity: 'warning'
            });
            return;
        }

        setSendingIdEmail(true);
        try {
            let imageDataUrl = idCardPreview;
            if (!imageDataUrl && idCardRef.current) {
                const canvas = await html2canvas(idCardRef.current, {
                    backgroundColor: '#ffffff',
                    scale: 2,
                    useCORS: true,
                    allowTaint: false
                });
                imageDataUrl = canvas.toDataURL('image/png', 0.95);
                setIdCardPreview(imageDataUrl);
            }

            if (!imageDataUrl) {
                throw new Error('Could not generate ID card preview.');
            }

            const token = localStorage.getItem('token');
            const response = await fetch(`${API_BASE_URL}/api/users/send-id-card`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    email: formData.email,
                    name: formData.name || 'Student',
                    id: formData.id || 'STU_XXX',
                    role: 'Registered Student',
                    idCardImage: imageDataUrl,
                }),
            });

            const result = await response.json();
            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Failed to send ID card email.');
            }

            setSnackbar({
                open: true,
                message: `ID card sent to ${formData.email}`,
                severity: 'success'
            });
        } catch (error) {
            console.error('Error sending student ID card email:', error);
            setSnackbar({
                open: true,
                message: error.message || 'Failed to send ID card email.',
                severity: 'error'
            });
        } finally {
            setSendingIdEmail(false);
        }
    };

    const selectedDistrictKey = useMemo(
        () => resolveSriLankaDistrict(formData.district),
        [formData.district]
    );

    const cityTownOptions = useMemo(
        () => getTownsByDistrict(selectedDistrictKey),
        [selectedDistrictKey]
    );

    const schoolOptions = useMemo(() => {
        if (selectedDistrictKey && !showAllDistrictSchools) {
            return (SRI_LANKA_SCHOOLS_BY_DISTRICT[selectedDistrictKey] || []).map((name) => ({
                name,
                district: selectedDistrictKey,
            }));
        }
        return ALL_SRI_LANKA_SCHOOLS;
    }, [selectedDistrictKey, showAllDistrictSchools]);

    const autocompletePaperSx = {
        backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
        color: darkMode ? '#F8FAFC' : '#0F172A',
        border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.24)' : '#E2E8F0'}`,
        borderRadius: 2,
        boxShadow: darkMode
            ? '0 12px 32px rgba(0, 0, 0, 0.5)'
            : '0 10px 28px rgba(15, 23, 42, 0.12)',
        '& .MuiAutocomplete-groupLabel': {
            backgroundColor: darkMode ? '#0F172A' : '#F1F5F9',
            color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
            fontWeight: 700,
            fontSize: '0.78rem',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            lineHeight: '32px',
        },
        '& .MuiAutocomplete-option': {
            fontSize: '0.9rem',
            '&:hover, &.Mui-focused': {
                backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.18))' : 'var(--org-primary-soft, #EEF2FF)',
            },
            '&[aria-selected="true"]': {
                backgroundColor: darkMode ? 'var(--org-primary-border, rgba(79, 70, 229, 0.3))' : '#E0E7FF',
                fontWeight: 600,
            },
        },
    };

    const selectMenuProps = {
        PaperProps: {
            sx: {
                bgcolor: darkMode ? '#1E293B' : '#FFFFFF',
                color: darkMode ? '#F8FAFC' : '#0F172A',
                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.24)' : '#E2E8F0'}`,
                '& .MuiMenuItem-root': {
                    color: darkMode ? '#F8FAFC' : '#0F172A',
                    '&:hover': {
                        bgcolor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.16))' : 'var(--org-primary-soft, #EEF2FF)',
                    },
                    '&.Mui-selected': {
                        bgcolor: darkMode ? 'var(--org-primary-border, rgba(79, 70, 229, 0.28))' : '#E0E7FF',
                        '&:hover': {
                            bgcolor: darkMode ? 'var(--org-primary-border, rgba(79, 70, 229, 0.36))' : 'var(--org-primary-border, #C7D2FE)',
                        },
                    },
                },
            },
        },
    };

    const updateFieldValue = (name, value) => {
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
        const error = validateField(name, value);
        setErrors((prev) => ({
            ...prev,
            [name]: error,
        }));
    };

    const renderStepContent = (step) => {
        switch (step) {
            case 0:
                return (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        {/* 1. Student Personal & Account Details Section */}
                        <Box>
                            <Typography
                                variant="h6"
                                sx={{
                                    mb: 3,
                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                    fontWeight: 700,
                                    borderBottom: `2px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                                    pb: 1
                                }}
                            >
                                Student Details
                            </Typography>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                                <ImageUpload
                                    imagePreview={imagePreview}
                                    onImageChange={handleFormChange}
                                    onRemoveImage={() => {
                                        setFormData((prev) => ({ ...prev, idCard: null, id_card: null }));
                                        setImagePreview(null);
                                    }}
                                    size={120}
                                    variant="card"
                                    label="Upload Profile Photo"
                                    id="student-profile-upload"
                                />
                                <TextField
                                    label="Student ID"
                                    value={formData.id}
                                    disabled
                                    fullWidth
                                    sx={textFieldStyles}
                                />
                                <TextField
                                    label="Full Name"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleFormChange}
                                    error={!!errors.name}
                                    helperText={errors.name}
                                    fullWidth
                                    sx={textFieldStyles}
                                />
                                <TextField
                                    label="Date of Birth"
                                    name="birthday"
                                    type="date"
                                    value={formatDate(formData.birthday)}
                                    onChange={handleFormChange}
                                    error={!!errors.birthday}
                                    helperText={errors.birthday}
                                    fullWidth
                                    InputLabelProps={{
                                        shrink: true,
                                    }}
                                    inputProps={{
                                        max: getMaxDate(),
                                        min: getMinDate()
                                    }}
                                    sx={textFieldStyles}
                                />
                                <Grid container spacing={2}>
                                    <Grid item xs={12} sm={7}>
                                        <TextField
                                            label="NIC Number *"
                                            name="nic"
                                            placeholder="e.g., 200612345678 or 981234567V"
                                            value={formData.nic}
                                            onChange={(e) => {
                                                const nextNic = e.target.value.toUpperCase();
                                                updateFieldValue('nic', nextNic);
                                                const detectedGender = detectGenderFromSriLankaNic(nextNic);
                                                if (detectedGender && !formData.gender) {
                                                    updateFieldValue('gender', detectedGender);
                                                }
                                            }}
                                            error={!!errors.nic}
                                            helperText={errors.nic || 'Sri Lankan NIC (12 digits or 9 digits + V/X)'}
                                            fullWidth
                                            sx={textFieldStyles}
                                        />
                                    </Grid>
                                    <Grid item xs={12} sm={5}>
                                        <FormControl fullWidth error={!!errors.gender} sx={textFieldStyles}>
                                            <InputLabel id="student-gender-label">Gender *</InputLabel>
                                            <Select
                                                labelId="student-gender-label"
                                                name="gender"
                                                label="Gender *"
                                                value={formData.gender}
                                                onChange={(e) => updateFieldValue('gender', e.target.value)}
                                                MenuProps={selectMenuProps}
                                            >
                                                <MenuItem value="Male">Male</MenuItem>
                                                <MenuItem value="Female">Female</MenuItem>
                                            </Select>
                                            {errors.gender && (
                                                <Typography variant="caption" color="error" sx={{ ml: 1.75, mt: 0.5 }}>
                                                    {errors.gender}
                                                </Typography>
                                            )}
                                        </FormControl>
                                    </Grid>
                                </Grid>
                                <TextField
                                    label="Email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleFormChange}
                                    error={!!errors.email}
                                    helperText={errors.email}
                                    fullWidth
                                    sx={textFieldStyles}
                                />
                                <TextField
                                    label={selectedStudent ? 'Password (Saved — Enter New to Change)' : 'Password'}
                                    placeholder={selectedStudent ? '•••••••• (saved — leave blank to keep current)' : ''}
                                    name="password"
                                    type={showPassword ? 'text' : 'password'}
                                    value={formData.password}
                                    onChange={handleFormChange}
                                    error={!!errors.password}
                                    helperText={
                                        errors.password ||
                                        (selectedStudent
                                            ? 'Existing password is encrypted for security. Leave blank to keep it, or type a new one to change it.'
                                            : '')
                                    }
                                    InputLabelProps={selectedStudent ? { shrink: true } : undefined}
                                    fullWidth
                                    sx={textFieldStyles}
                                    InputProps={{
                                        endAdornment: (
                                            <InputAdornment position="end">
                                                <IconButton
                                                    onClick={handleTogglePasswordVisibility}
                                                    edge="end"
                                                >
                                                    {showPassword ? <VisibilityOff /> : <Visibility />}
                                                </IconButton>
                                            </InputAdornment>
                                        ),
                                    }}
                                />
                                <TextField
                                    label="Phone Number"
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleFormChange}
                                    error={!!errors.phone}
                                    helperText={errors.phone}
                                    fullWidth
                                    sx={textFieldStyles}
                                />
                            </Box>
                        </Box>

                        <Divider
                            sx={{
                                borderColor: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0',
                                my: 1,
                            }}
                        />

                        {/* 2. Address Details Section (placed before Academic Details to filter towns & schools by district) */}
                        <Box>
                            <Typography
                                variant="h6"
                                sx={{
                                    mb: 0.75,
                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                    fontWeight: 700,
                                    borderBottom: `2px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                                    pb: 1
                                }}
                            >
                                Address Details
                            </Typography>
                            <Typography
                                variant="caption"
                                sx={{
                                    display: 'block',
                                    mb: 2.5,
                                    color: darkMode ? '#94A3B8' : '#64748B',
                                }}
                            >
                                Select your district first to filter main towns and Sri Lankan schools below.
                            </Typography>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                                <Autocomplete
                                    freeSolo
                                    forcePopupIcon
                                    openOnFocus
                                    options={SRI_LANKA_TOWN_DISTRICTS}
                                    groupBy={(option) => (typeof option === 'string' ? 'Other' : option.district)}
                                    getOptionLabel={(option) => (typeof option === 'string' ? option : option.label)}
                                    isOptionEqualToValue={(option, value) =>
                                        (typeof option === 'string' ? option : option.label) ===
                                        (typeof value === 'string' ? value : value?.label)
                                    }
                                    value={
                                        SRI_LANKA_TOWN_DISTRICTS.find((opt) => opt.label === formData.district) ||
                                        formData.district ||
                                        ''
                                    }
                                    onChange={(event, newValue) => {
                                        if (typeof newValue === 'string') {
                                            updateFieldValue('district', newValue);
                                        } else if (newValue) {
                                            updateFieldValue('district', newValue.label);
                                            if (newValue.town) {
                                                updateFieldValue('city', newValue.town);
                                            }
                                        } else {
                                            updateFieldValue('district', '');
                                        }
                                        setShowAllDistrictSchools(false);
                                    }}
                                    onInputChange={(event, inputValue, reason) => {
                                        if (reason === 'input' || reason === 'clear') {
                                            updateFieldValue('district', inputValue || '');
                                            setShowAllDistrictSchools(false);
                                        }
                                    }}
                                    componentsProps={{ paper: { sx: autocompletePaperSx } }}
                                    renderInput={(params) => (
                                        <TextField
                                            {...params}
                                            label="Town & District (Sri Lanka)"
                                            placeholder="Search by town or district (e.g., Anuradhapura, Kekirawa, Maharagama)..."
                                            error={!!errors.district}
                                            helperText={errors.district}
                                            fullWidth
                                            sx={textFieldStyles}
                                        />
                                    )}
                                    sx={{
                                        '& .MuiAutocomplete-popupIndicator, & .MuiAutocomplete-clearIndicator': {
                                            color: darkMode ? '#94A3B8' : '#475569',
                                        },
                                    }}
                                />
                                <Autocomplete
                                    freeSolo
                                    forcePopupIcon
                                    openOnFocus
                                    options={cityTownOptions}
                                    groupBy={selectedDistrictKey ? undefined : (option) => (typeof option === 'string' ? 'Other' : option.district)}
                                    getOptionLabel={(option) => (typeof option === 'string' ? option : option.town)}
                                    isOptionEqualToValue={(option, value) =>
                                        (typeof option === 'string' ? option : option.town) ===
                                        (typeof value === 'string' ? value : value?.town)
                                    }
                                    value={
                                        cityTownOptions.find((opt) => opt.town.toLowerCase() === (formData.city || '').toLowerCase()) ||
                                        formData.city ||
                                        ''
                                    }
                                    onChange={(event, newValue) => {
                                        if (typeof newValue === 'string') {
                                            updateFieldValue('city', newValue);
                                        } else if (newValue) {
                                            updateFieldValue('city', newValue.town);
                                            if (!formData.district && newValue.district) {
                                                updateFieldValue('district', newValue.district);
                                            }
                                        } else {
                                            updateFieldValue('city', '');
                                        }
                                    }}
                                    onInputChange={(event, inputValue, reason) => {
                                        if (reason === 'input' || reason === 'clear') {
                                            updateFieldValue('city', inputValue || '');
                                        }
                                    }}
                                    componentsProps={{ paper: { sx: autocompletePaperSx } }}
                                    renderInput={(params) => (
                                        <TextField
                                            {...params}
                                            label="City / Main Town"
                                            placeholder={
                                                selectedDistrictKey
                                                    ? `Search towns in ${selectedDistrictKey} or type any town...`
                                                    : 'Search Sri Lankan towns or type your city...'
                                            }
                                            error={!!errors.city}
                                            helperText={errors.city}
                                            fullWidth
                                            sx={textFieldStyles}
                                        />
                                    )}
                                    sx={{
                                        '& .MuiAutocomplete-popupIndicator, & .MuiAutocomplete-clearIndicator': {
                                            color: darkMode ? '#94A3B8' : '#475569',
                                        },
                                    }}
                                />
                                <TextField
                                    label="Street Address"
                                    name="street"
                                    value={formData.street}
                                    onChange={handleFormChange}
                                    error={!!errors.street}
                                    helperText={errors.street}
                                    fullWidth
                                    sx={textFieldStyles}
                                />
                                <Autocomplete
                                    freeSolo
                                    forcePopupIcon
                                    openOnFocus
                                    options={COUNTRIES}
                                    value={formData.country || ''}
                                    onChange={(event, newValue) => updateFieldValue('country', newValue || '')}
                                    onInputChange={(event, inputValue, reason) => {
                                        if (reason === 'input' || reason === 'clear') {
                                            updateFieldValue('country', inputValue || '');
                                        }
                                    }}
                                    componentsProps={{ paper: { sx: autocompletePaperSx } }}
                                    renderInput={(params) => (
                                        <TextField
                                            {...params}
                                            label="Country"
                                            error={!!errors.country}
                                            helperText={errors.country}
                                            fullWidth
                                            sx={textFieldStyles}
                                        />
                                    )}
                                    sx={{
                                        '& .MuiAutocomplete-popupIndicator, & .MuiAutocomplete-clearIndicator': {
                                            color: darkMode ? '#94A3B8' : '#475569',
                                        },
                                    }}
                                />
                            </Box>
                        </Box>

                        <Divider
                            sx={{
                                borderColor: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0',
                                my: 1,
                            }}
                        />

                        {/* 3. Academic & Class Enrollment Details Section */}
                        <Box>
                            <Box
                                sx={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 1,
                                    mb: 3,
                                    borderBottom: `2px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                                    pb: 1,
                                }}
                            >
                                <Typography
                                    variant="h6"
                                    sx={{
                                        color: darkMode ? '#F8FAFC' : '#0F172A',
                                        fontWeight: 700,
                                    }}
                                >
                                    Academic & Class Details
                                </Typography>
                                {selectedDistrictKey && (
                                    <Box sx={{ display: 'flex', gap: 1 }}>
                                        <Chip
                                            size="small"
                                            label={`${selectedDistrictKey} Schools (${(SRI_LANKA_SCHOOLS_BY_DISTRICT[selectedDistrictKey] || []).length})`}
                                            onClick={() => setShowAllDistrictSchools(false)}
                                            sx={{
                                                fontWeight: 600,
                                                fontSize: '0.75rem',
                                                bgcolor: !showAllDistrictSchools
                                                    ? 'var(--org-primary, #4F46E5)'
                                                    : darkMode ? 'rgba(148, 163, 184, 0.14)' : '#F1F5F9',
                                                color: !showAllDistrictSchools
                                                    ? '#FFFFFF'
                                                    : darkMode ? '#CBD5E1' : '#475569',
                                                '&:hover': {
                                                    bgcolor: !showAllDistrictSchools
                                                        ? 'var(--org-primary-dark, #4338CA)'
                                                        : darkMode ? 'rgba(148, 163, 184, 0.24)' : '#E2E8F0',
                                                },
                                            }}
                                        />
                                        <Chip
                                            size="small"
                                            label="All 25 Districts"
                                            onClick={() => setShowAllDistrictSchools(true)}
                                            sx={{
                                                fontWeight: 600,
                                                fontSize: '0.75rem',
                                                bgcolor: showAllDistrictSchools
                                                    ? 'var(--org-primary, #4F46E5)'
                                                    : darkMode ? 'rgba(148, 163, 184, 0.14)' : '#F1F5F9',
                                                color: showAllDistrictSchools
                                                    ? '#FFFFFF'
                                                    : darkMode ? '#CBD5E1' : '#475569',
                                                '&:hover': {
                                                    bgcolor: showAllDistrictSchools
                                                        ? 'var(--org-primary-dark, #4338CA)'
                                                        : darkMode ? 'rgba(148, 163, 184, 0.24)' : '#E2E8F0',
                                                },
                                            }}
                                        />
                                    </Box>
                                )}
                            </Box>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                                <Autocomplete
                                    freeSolo
                                    forcePopupIcon
                                    openOnFocus
                                    options={schoolOptions}
                                    groupBy={
                                        selectedDistrictKey && !showAllDistrictSchools
                                            ? undefined
                                            : (option) => (typeof option === 'string' ? 'Other' : option.district)
                                    }
                                    getOptionLabel={(option) => (typeof option === 'string' ? option : option.name)}
                                    isOptionEqualToValue={(option, value) =>
                                        (typeof option === 'string' ? option : option.name) ===
                                        (typeof value === 'string' ? value : value?.name)
                                    }
                                    value={
                                        schoolOptions.find((opt) => opt.name === formData.school_name) ||
                                        formData.school_name ||
                                        ''
                                    }
                                    onChange={(event, newValue) => {
                                        const resolved =
                                            typeof newValue === 'string'
                                                ? newValue
                                                : newValue?.name || '';
                                        updateFieldValue('school_name', resolved);
                                    }}
                                    onInputChange={(event, inputValue, reason) => {
                                        if (reason === 'input' || reason === 'clear') {
                                            updateFieldValue('school_name', inputValue || '');
                                        }
                                    }}
                                    componentsProps={{ paper: { sx: autocompletePaperSx } }}
                                    renderInput={(params) => (
                                        <TextField
                                            {...params}
                                            label="School Name"
                                            placeholder={
                                                selectedDistrictKey && !showAllDistrictSchools
                                                    ? `Search ${selectedDistrictKey} schools or type any school name...`
                                                    : 'Search Sri Lankan schools by name or type any school name...'
                                            }
                                            error={!!errors.school_name}
                                            helperText={
                                                errors.school_name ||
                                                (selectedDistrictKey && !showAllDistrictSchools
                                                    ? `Filtered by ${selectedDistrictKey} District — you can also type any school name directly.`
                                                    : 'Select from Sri Lankan schools grouped by district, or type any school name directly.')
                                            }
                                            fullWidth
                                            sx={textFieldStyles}
                                        />
                                    )}
                                    sx={{
                                        '& .MuiAutocomplete-popupIndicator, & .MuiAutocomplete-clearIndicator': {
                                            color: darkMode ? '#94A3B8' : '#475569',
                                        },
                                    }}
                                />
                                <TextField
                                    label="A/L Exam Year"
                                    name="al_exam_year"
                                    type="number"
                                    value={formData.al_exam_year}
                                    onChange={handleFormChange}
                                    error={!!errors.al_exam_year}
                                    helperText={errors.al_exam_year}
                                    fullWidth
                                    inputProps={{ min: 2000, max: new Date().getFullYear() + 5 }}
                                    sx={textFieldStyles}
                                />
                                <FormControl fullWidth sx={textFieldStyles}>
                                    <InputLabel>Student Mode</InputLabel>
                                    <Select
                                        name="student_type"
                                        value={formData.student_type || 'physical'}
                                        onChange={handleFormChange}
                                        label="Student Mode"
                                        MenuProps={selectMenuProps}
                                    >
                                        <MenuItem value="physical">Physical Student (Materials View-Only)</MenuItem>
                                        <MenuItem value="online">Online Student (Can Buy Materials)</MenuItem>
                                    </Select>
                                </FormControl>
                                <FormControl fullWidth error={!!errors.shy_attempt} sx={textFieldStyles}>
                                    <InputLabel>Shy Attempt</InputLabel>
                                    <Select
                                        name="shy_attempt"
                                        value={formData.shy_attempt}
                                        onChange={handleFormChange}
                                        label="Shy Attempt"
                                        MenuProps={selectMenuProps}
                                    >
                                        {Array.from(
                                            new Set([...(orgSettings.shyAttempts || []), ...(formData.shy_attempt ? [formData.shy_attempt] : [])])
                                        ).map((attempt) => (
                                            <MenuItem key={attempt} value={attempt}>
                                                {attempt}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                    {errors.shy_attempt && (
                                        <FormHelperText>{errors.shy_attempt}</FormHelperText>
                                    )}
                                </FormControl>
                                {/* Multi-Subject / Multi-Teacher / Multi-Class Enrollments */}
                                <Box
                                    sx={{
                                        p: 2,
                                        borderRadius: '14px',
                                        border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.22)' : '#CBD5E1'}`,
                                        backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#F8FAFC',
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
                                            <ClassIcon sx={{ color: 'var(--org-primary, #4F46E5)', fontSize: 20 }} />
                                            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                                Subjects, Teachers &amp; Classes
                                            </Typography>
                                            <Chip
                                                size="small"
                                                label={`${selectedEnrollmentSummary.count} selected`}
                                                color={selectedEnrollmentSummary.count > 0 ? 'primary' : 'default'}
                                                sx={{ fontWeight: 700, height: 22 }}
                                            />
                                        </Box>
                                        <Button
                                            type="button"
                                            size="small"
                                            variant="outlined"
                                            startIcon={<AddIcon />}
                                            onClick={handleAddEnrollmentRow}
                                            sx={{
                                                borderRadius: '10px',
                                                textTransform: 'none',
                                                fontWeight: 700,
                                                borderColor: 'var(--org-primary, #4F46E5)',
                                                color: 'var(--org-primary, #4F46E5)',
                                            }}
                                        >
                                            Add Another Subject / Class
                                        </Button>
                                    </Box>
                                    <Typography
                                        variant="caption"
                                        sx={{ display: 'block', mb: 2, color: darkMode ? '#94A3B8' : '#64748B' }}
                                    >
                                        A student can join multiple subjects with different teachers, or multiple classes (e.g. Theory &amp; Revision) with the same teacher.
                                    </Typography>

                                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                        {classEnrollments.map((row, rowIdx) => {
                                            const rowTeachers = getTeachersForSubject(row.subject);
                                            const rowClasses = getClassesForEnrollmentRow(row);
                                            const rowErr = enrollmentRowErrors[rowIdx] || {};
                                            const pickedInOtherRows = new Set(
                                                classEnrollments
                                                    .filter((_, idx) => idx !== rowIdx && _.class_id)
                                                    .map((r) => String(r.class_id))
                                            );
                                            const allSubjectOptions = Array.from(
                                                new Set([
                                                    ...(orgSettings.subjects || []),
                                                    ...classes.map((c) => c.subject).filter(Boolean),
                                                    ...(row.subject ? [row.subject] : []),
                                                ])
                                            );

                                            return (
                                                <Box
                                                    key={`enrollment-row-${rowIdx}`}
                                                    sx={{
                                                        p: 2,
                                                        borderRadius: '12px',
                                                        border: `1px solid ${
                                                            Object.keys(rowErr).length > 0
                                                                ? '#EF4444'
                                                                : (darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0')
                                                        }`,
                                                        backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
                                                    }}
                                                >
                                                    <Box
                                                        sx={{
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'space-between',
                                                            mb: 1.5,
                                                        }}
                                                    >
                                                        <Typography
                                                            variant="caption"
                                                            sx={{
                                                                fontWeight: 700,
                                                                textTransform: 'uppercase',
                                                                letterSpacing: '0.04em',
                                                                color: 'var(--org-primary, #4F46E5)',
                                                            }}
                                                        >
                                                            Class Enrollment #{rowIdx + 1}
                                                        </Typography>
                                                        {classEnrollments.length > 1 && (
                                                            <Tooltip title="Remove this class">
                                                                <IconButton
                                                                    size="small"
                                                                    color="error"
                                                                    onClick={() => handleRemoveEnrollmentRow(rowIdx)}
                                                                >
                                                                    <DeleteIcon fontSize="small" />
                                                                </IconButton>
                                                            </Tooltip>
                                                        )}
                                                    </Box>

                                                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                                        <FormControl fullWidth error={!!rowErr.subject} sx={textFieldStyles}>
                                                            <InputLabel>Subject</InputLabel>
                                                            <Select
                                                                value={row.subject || ''}
                                                                onChange={(e) => handleEnrollmentRowChange(rowIdx, 'subject', e.target.value)}
                                                                label="Subject"
                                                                MenuProps={selectMenuProps}
                                                            >
                                                                {allSubjectOptions.map((subject) => (
                                                                    <MenuItem key={subject} value={subject}>
                                                                        {subject}
                                                                    </MenuItem>
                                                                ))}
                                                            </Select>
                                                            {rowErr.subject && <FormHelperText>{rowErr.subject}</FormHelperText>}
                                                        </FormControl>

                                                        <FormControl fullWidth error={!!rowErr.teacher_name} sx={textFieldStyles}>
                                                            <InputLabel>Teacher</InputLabel>
                                                            <Select
                                                                value={row.teacher_name || ''}
                                                                onChange={(e) => handleEnrollmentRowChange(rowIdx, 'teacher_name', e.target.value)}
                                                                label="Teacher"
                                                                disabled={!row.subject}
                                                                MenuProps={selectMenuProps}
                                                            >
                                                                {row.teacher_name &&
                                                                    !rowTeachers.some(
                                                                        (t) => t.name.toLowerCase() === String(row.teacher_name).trim().toLowerCase()
                                                                    ) && (
                                                                        <MenuItem value={row.teacher_name}>
                                                                            {row.teacher_name}
                                                                        </MenuItem>
                                                                    )}
                                                                {rowTeachers.length > 0 ? (
                                                                    rowTeachers.map((teacher) => (
                                                                        <MenuItem key={teacher.id} value={teacher.name}>
                                                                            {teacher.name}
                                                                            {teacher.qualification ? ` - ${teacher.qualification}` : ''}
                                                                        </MenuItem>
                                                                    ))
                                                                ) : (
                                                                    <MenuItem disabled>
                                                                        {row.subject ? `No teachers found for ${row.subject}` : 'Select a subject first'}
                                                                    </MenuItem>
                                                                )}
                                                            </Select>
                                                            {rowErr.teacher_name && <FormHelperText>{rowErr.teacher_name}</FormHelperText>}
                                                        </FormControl>

                                                        <FormControl fullWidth error={!!rowErr.class_id} sx={textFieldStyles}>
                                                            <InputLabel>Class</InputLabel>
                                                            <Select
                                                                value={row.class_id || ''}
                                                                onChange={(e) => handleEnrollmentRowChange(rowIdx, 'class_id', e.target.value)}
                                                                label="Class"
                                                                disabled={!row.subject}
                                                                MenuProps={selectMenuProps}
                                                            >
                                                                {rowClasses.length > 0 ? (
                                                                    rowClasses.map((cls) => {
                                                                        const alreadyPicked = pickedInOtherRows.has(String(cls.class_id));
                                                                        return (
                                                                            <MenuItem
                                                                                key={cls.class_id}
                                                                                value={cls.class_id}
                                                                                disabled={alreadyPicked}
                                                                            >
                                                                                {cls.class_name || `${cls.subject} - ${cls.al_year}`}
                                                                                {cls.class_fees ? ` — LKR ${Number(cls.class_fees).toLocaleString()}` : ''}
                                                                                {alreadyPicked ? ' (Already added)' : ''}
                                                                            </MenuItem>
                                                                        );
                                                                    })
                                                                ) : (
                                                                    <MenuItem disabled>
                                                                        {row.subject
                                                                            ? `No ${row.subject} classes available${row.teacher_name ? ` for ${row.teacher_name}` : ''}`
                                                                            : 'Select a subject first'}
                                                                    </MenuItem>
                                                                )}
                                                            </Select>
                                                            {rowErr.class_id && <FormHelperText>{rowErr.class_id}</FormHelperText>}
                                                        </FormControl>
                                                    </Box>
                                                </Box>
                                            );
                                        })}
                                    </Box>

                                    {selectedEnrollmentSummary.count > 0 && (
                                        <Box
                                            sx={{
                                                mt: 2,
                                                pt: 1.5,
                                                borderTop: `1px dashed ${darkMode ? 'rgba(148, 163, 184, 0.25)' : '#CBD5E1'}`,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                flexWrap: 'wrap',
                                                gap: 1,
                                            }}
                                        >
                                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                                                {selectedEnrollmentSummary.classes.map((cls) => (
                                                    <Chip
                                                        key={cls.class_id}
                                                        size="small"
                                                        label={`${cls.class_name || cls.subject} (${cls.teacher_name || 'Teacher'})`}
                                                        sx={{
                                                            fontWeight: 600,
                                                            bgcolor: darkMode ? 'rgba(56, 189, 248, 0.16)' : '#EEF2FF',
                                                            color: darkMode ? '#BAE6FD' : '#3730A3',
                                                        }}
                                                    />
                                                ))}
                                            </Box>
                                            <Typography variant="caption" sx={{ fontWeight: 700, color: darkMode ? '#34D399' : '#059669' }}>
                                                Total Monthly Fees: LKR {selectedEnrollmentSummary.totalFees.toLocaleString()}
                                            </Typography>
                                        </Box>
                                    )}
                                </Box>
                            </Box>
                        </Box>

                        <Divider
                            sx={{
                                borderColor: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0',
                                my: 1,
                            }}
                        />

                        {/* 4. Parent / Guardian Details Section */}
                        <Box>
                            <Typography
                                variant="h6"
                                sx={{
                                    mb: 3,
                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                    fontWeight: 700,
                                    borderBottom: `2px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                                    pb: 1
                                }}
                            >
                                Parent / Guardian Details
                            </Typography>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                                <TextField
                                    label="Parent / Guardian Name"
                                    name="parentName"
                                    value={formData.parentName}
                                    onChange={handleFormChange}
                                    error={!!errors.parentName}
                                    helperText={errors.parentName}
                                    fullWidth
                                    sx={textFieldStyles}
                                />
                                <TextField
                                    label="Parent Phone"
                                    name="parentPhone"
                                    value={formData.parentPhone}
                                    onChange={handleFormChange}
                                    error={!!errors.parentPhone}
                                    helperText={errors.parentPhone}
                                    fullWidth
                                    sx={textFieldStyles}
                                />
                                <TextField
                                    label="Parent Email (Optional)"
                                    name="parentEmail"
                                    value={formData.parentEmail}
                                    onChange={handleFormChange}
                                    error={!!errors.parentEmail}
                                    helperText={errors.parentEmail || 'Optional — leave blank if parent does not have an email'}
                                    fullWidth
                                    sx={textFieldStyles}
                                />
                            </Box>
                        </Box>

                        {!selectedStudent && (
                            <>
                                <Divider
                                    sx={{
                                        borderColor: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0',
                                        my: 1,
                                    }}
                                />

                                {/* 5. Registration Payment (Optional) */}
                                <Box>
                                    <Typography
                                        variant="h6"
                                        sx={{
                                            mb: 1,
                                            color: darkMode ? '#F8FAFC' : '#0F172A',
                                            fontWeight: 700,
                                            borderBottom: `2px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                                            pb: 1,
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 1,
                                        }}
                                    >
                                        <PaymentIcon sx={{ color: 'var(--org-primary, #4F46E5)', fontSize: 22 }} />
                                        Payment / Free Card (Optional)
                                    </Typography>
                                    <Typography
                                        variant="caption"
                                        sx={{ display: 'block', mb: 2, color: darkMode ? '#94A3B8' : '#64748B' }}
                                    >
                                        Mark the student&apos;s first class fee payment or assign a Free Card right away.
                                    </Typography>

                                    <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap', mb: 2.25 }}>
                                        {[
                                            { value: 'pay_later', label: 'Pay Later', icon: <PayLaterIcon fontSize="small" /> },
                                            { value: 'pay_now', label: 'Mark Paid Now', icon: <PaymentIcon fontSize="small" /> },
                                            { value: 'free_card', label: 'Give Free Card', icon: <FreeCardIcon fontSize="small" /> },
                                        ].map((opt) => {
                                            const active = regPayment.mode === opt.value;
                                            return (
                                                <Button
                                                    key={opt.value}
                                                    type="button"
                                                    variant={active ? 'contained' : 'outlined'}
                                                    startIcon={opt.icon}
                                                    onClick={() => {
                                                        const defaultAmt = selectedEnrollmentSummary.totalFees > 0
                                                            ? String(selectedEnrollmentSummary.totalFees)
                                                            : '';
                                                        setRegPayment((prev) => ({
                                                            ...prev,
                                                            mode: opt.value,
                                                            amount:
                                                                opt.value === 'pay_now' && (!prev.amount || Number(prev.amount) <= 0) && defaultAmt
                                                                    ? defaultAmt
                                                                    : prev.amount,
                                                        }));
                                                        setRegPaymentError('');
                                                    }}
                                                    sx={{
                                                        flex: '1 1 140px',
                                                        borderRadius: '10px',
                                                        textTransform: 'none',
                                                        fontWeight: 700,
                                                        py: 1,
                                                        ...(active && {
                                                            background:
                                                                opt.value === 'free_card'
                                                                    ? '#059669'
                                                                    : 'var(--org-primary, #4F46E5)',
                                                        }),
                                                    }}
                                                >
                                                    {opt.label}
                                                </Button>
                                            );
                                        })}
                                    </Box>

                                    {regPaymentError && (
                                        <Alert severity="error" sx={{ mb: 2, borderRadius: '10px' }}>
                                            {regPaymentError}
                                        </Alert>
                                    )}

                                    {regPayment.mode === 'pay_now' && (
                                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                                {[
                                                    { value: 'cash', label: 'Cash', icon: <CashIcon fontSize="small" /> },
                                                    { value: 'bank_transfer', label: 'Bank Transfer', icon: <BankIcon fontSize="small" /> },
                                                    { value: 'card', label: 'Card', icon: <CardIcon fontSize="small" /> },
                                                ].map((m) => (
                                                    <Button
                                                        key={m.value}
                                                        type="button"
                                                        size="small"
                                                        variant={regPayment.payment_method === m.value ? 'contained' : 'outlined'}
                                                        startIcon={m.icon}
                                                        onClick={() =>
                                                            setRegPayment((prev) => ({ ...prev, payment_method: m.value }))
                                                        }
                                                        sx={{
                                                            flex: '1 1 110px',
                                                            borderRadius: '10px',
                                                            textTransform: 'none',
                                                            fontWeight: 600,
                                                        }}
                                                    >
                                                        {m.label}
                                                    </Button>
                                                ))}
                                            </Box>
                                            <Grid container spacing={2}>
                                                <Grid item xs={12} sm={6}>
                                                    <TextField
                                                        label="Amount *"
                                                        type="number"
                                                        fullWidth
                                                        value={regPayment.amount}
                                                        onChange={(e) => {
                                                            setRegPayment((prev) => ({ ...prev, amount: e.target.value }));
                                                            setRegPaymentError('');
                                                        }}
                                                        InputProps={{
                                                            startAdornment: (
                                                                <InputAdornment position="start">LKR</InputAdornment>
                                                            ),
                                                        }}
                                                        sx={textFieldStyles}
                                                    />
                                                </Grid>
                                                <Grid item xs={12} sm={6}>
                                                    <TextField
                                                        label="Billing Month"
                                                        type="month"
                                                        fullWidth
                                                        value={regPayment.billing_month}
                                                        onChange={(e) =>
                                                            setRegPayment((prev) => ({
                                                                ...prev,
                                                                billing_month: e.target.value,
                                                            }))
                                                        }
                                                        InputLabelProps={{ shrink: true }}
                                                        sx={textFieldStyles}
                                                    />
                                                </Grid>
                                            </Grid>
                                            <TextField
                                                label="Reference / Slip No. (Optional)"
                                                fullWidth
                                                value={regPayment.reference_number}
                                                onChange={(e) =>
                                                    setRegPayment((prev) => ({
                                                        ...prev,
                                                        reference_number: e.target.value,
                                                    }))
                                                }
                                                sx={textFieldStyles}
                                            />
                                            <TextField
                                                label="Payment Notes (Optional)"
                                                fullWidth
                                                multiline
                                                minRows={2}
                                                value={regPayment.notes}
                                                onChange={(e) =>
                                                    setRegPayment((prev) => ({ ...prev, notes: e.target.value }))
                                                }
                                                sx={textFieldStyles}
                                            />
                                        </Box>
                                    )}

                                    {regPayment.mode === 'free_card' && (
                                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                            <Alert severity="info" icon={<FreeCardIcon fontSize="inherit" />} sx={{ borderRadius: '10px' }}>
                                                This student will receive a <strong>Free Card</strong> for the selected
                                                class until removed or the class becomes inactive.
                                            </Alert>
                                            <TextField
                                                label="Free Card Reason (Optional)"
                                                fullWidth
                                                multiline
                                                minRows={2}
                                                value={regPayment.free_card_reason}
                                                onChange={(e) =>
                                                    setRegPayment((prev) => ({
                                                        ...prev,
                                                        free_card_reason: e.target.value,
                                                    }))
                                                }
                                                sx={textFieldStyles}
                                            />
                                        </Box>
                                    )}
                                </Box>
                            </>
                        )}
                    </Box>
                );
            case 1:
                return (
                    <Box sx={{ 
                        mt: 2, 
                        mb: 2, 
                        display: 'flex', 
                        flexDirection: 'column', 
                        alignItems: 'center',
                        gap: 3
                    }}>
                        {!selectedStudent && regPayment.mode !== 'pay_later' && (
                            <Alert
                                severity={regPayment.mode === 'free_card' ? 'info' : 'success'}
                                icon={regPayment.mode === 'free_card' ? <FreeCardIcon /> : <PaymentIcon />}
                                sx={{ width: '100%', maxWidth: 420, borderRadius: '12px' }}
                            >
                                {regPayment.mode === 'pay_now'
                                    ? `Payment of LKR ${Number(regPayment.amount || 0).toLocaleString('en-LK', {
                                          minimumFractionDigits: 2,
                                          maximumFractionDigits: 2,
                                      })} (${regPayment.payment_method.replace('_', ' ')}) for ${regPayment.billing_month} will be recorded when you submit.`
                                    : 'A Free Card for the selected class will be assigned when you submit.'}
                            </Alert>
                        )}
                        {/* Clean ID Card Preview */}
                        <Box
                            sx={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: 2
                            }}
                        >
                            {/* ID Card Preview */}
                            <Box
                                ref={idCardRef}
                                id="student-id-card-preview"
                                sx={{
                                    display: 'inline-flex',
                                    borderRadius: '18px',
                                    transition: 'transform 0.25s ease',
                                    '&:hover': {
                                        transform: 'translateY(-3px)',
                                    }
                                }}
                            >
                                <AdminIdCard
                                    formData={{
                                        id: formData.id || 'STU_XXX',
                                        name: formData.name || 'Student Name',
                                        email: formData.email || 'student@email.com',
                                    }}
                                    role="student"
                                    imagePreview={imagePreview}
                                    qrCodeUrl={qrCodeUrl}
                                />
                            </Box>
                            
                            {/* ID Card Info */}
                            <Typography
                                variant="caption"
                                sx={{
                                    textAlign: 'center',
                                    color: darkMode ? '#94A3B8 !important' : '#64748B !important',
                                    fontSize: '0.82rem',
                                }}
                            >
                                Standard Student ID Card Preview (CR80 Portrait)
                            </Typography>
                        </Box>

                        {/* Enhanced Action Buttons */}
                        <Box sx={{ 
                            display: 'flex', 
                            flexWrap: 'wrap',
                            gap: 1.5,
                            justifyContent: 'center'
                        }}>
                            <Button
                                variant="contained"
                                onClick={handleSaveIdCard}
                                sx={{
                                    background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                    color: '#FFFFFF',
                                    borderRadius: '10px',
                                    px: 2.5,
                                    py: 1,
                                    fontWeight: 700,
                                    textTransform: 'none',
                                    '&:hover': { background: 'var(--org-primary-dark, #4338CA)' },
                                }}
                            >
                                Save ID Card
                            </Button>
                            
                            <Button
                                variant="outlined"
                                disabled={!idCardPreview}
                                startIcon={<DownloadIcon fontSize="small" />}
                                onClick={() => {
                                    if (!idCardPreview) return;
                                    const link = document.createElement('a');
                                    link.href = idCardPreview;
                                    link.download = `${formData.id || 'student_id_card'}.png`;
                                    link.click();
                                }}
                                sx={{
                                    borderColor: darkMode ? 'var(--org-primary-border, rgba(129, 140, 248, 0.5))' : 'var(--org-primary-border, #C7D2FE)',
                                    color: darkMode ? '#A5B4FC' : 'var(--org-primary, #4F46E5)',
                                    borderRadius: '10px',
                                    px: 2.5,
                                    py: 1,
                                    fontWeight: 600,
                                    textTransform: 'none',
                                    '&:hover': {
                                        borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                        backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.14))' : 'var(--org-primary-soft, #EEF2FF)',
                                    },
                                    '&.Mui-disabled': {
                                        borderColor: darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0',
                                        color: darkMode ? '#64748B' : '#94A3B8',
                                    },
                                }}
                            >
                                Download PNG
                            </Button>

                            <Button
                                variant="contained"
                                disabled={sendingIdEmail || !formData.email}
                                startIcon={
                                    sendingIdEmail
                                        ? <CircularProgress size={16} color="inherit" />
                                        : <SendIcon fontSize="small" />
                                }
                                onClick={handleSendIdCardEmail}
                                sx={{
                                    background: 'linear-gradient(135deg, var(--org-secondary, #0D9488) 0%, var(--org-secondary-dark, #0F766E) 100%)',
                                    color: '#FFFFFF',
                                    borderRadius: '10px',
                                    px: 2.5,
                                    py: 1,
                                    fontWeight: 700,
                                    textTransform: 'none',
                                    '&:hover': { background: 'var(--org-secondary-dark, #0F766E)' },
                                    '&.Mui-disabled': {
                                        background: darkMode ? 'rgba(148, 163, 184, 0.18)' : '#E2E8F0',
                                        color: darkMode ? '#64748B' : '#94A3B8',
                                    },
                                }}
                            >
                                {sendingIdEmail ? 'Sending...' : 'Send ID to Email'}
                            </Button>
                        </Box>
                    </Box>
                );
            default:
                return null;
        }
    };

    const handleCloseSnackbar = () => {
        setSnackbar(prev => ({ ...prev, open: false }));
    };

    const handleOpenEnrollmentDialog = (student) => {
        if (student && isStudentBlocked(student)) {
            setSnackbar({
                open: true,
                message: `${student.name} is blocked and cannot be enrolled into any class. Unblock the student first.`,
                severity: 'warning',
            });
            return;
        }
        setSelectedStudentForEnrollment(student);
        setEnrollmentDialogOpen(true);
    };

    const handleCloseEnrollmentDialog = () => {
        setEnrollmentDialogOpen(false);
        setSelectedStudentForEnrollment(null);
    };

    const handleEnrollmentSuccess = () => {
        fetchStudents(); // Refresh the students list
        setSnackbar({
            open: true,
            message: 'Student enrollment updated successfully',
            severity: 'success'
        });
    };

    return (
        <Box sx={{
            display: 'flex',
            flexDirection: 'column',
            width: '100%',
            minHeight: '100%',
            backgroundColor: darkMode ? '#0B1120' : '#F8FAFC',
            px: { xs: 2, md: 3 },
            pb: 3,
        }}>
            {/* Enhanced Responsive Header */}
            <Box sx={{
                display: 'flex', 
                flexDirection: { xs: 'column', sm: 'row' },
                justifyContent: 'space-between', 
                alignItems: { xs: 'stretch', sm: 'center' }, 
                mb: 3,
                p: { xs: 2.5, sm: 3 },
                backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                borderRadius: '16px',
                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                boxShadow: darkMode 
                    ? '0 8px 24px rgba(0, 0, 0, 0.28)'
                    : '0 4px 20px rgba(15, 23, 42, 0.05)',
            }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: { xs: 2, sm: 0 } }}>
                    <Avatar
                        sx={{
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                            width: { xs: 48, sm: 54 },
                            height: { xs: 48, sm: 54 },
                            borderRadius: '14px',
                            boxShadow: '0 8px 20px var(--org-primary-border, rgba(79, 70, 229, 0.3))',
                        }}
                    >
                        <StudentHeaderIcon sx={{ color: '#FFFFFF', fontSize: { xs: 24, sm: 28 } }} />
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
                            {t('students.title')}
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                color: darkMode ? '#94A3B8' : '#64748B',
                                fontSize: { xs: '0.875rem', sm: '0.95rem' },
                            }}
                        >
                            {t('students.subtitle')}
                        </Typography>
                    </Box>
                </Box>
                <Box sx={{ display: 'flex', gap: 1.5, flexDirection: { xs: 'column', sm: 'row' } }}>
                    <Button
                        variant="outlined"
                        startIcon={<ClassIcon />}
                        onClick={() => handleOpenEnrollmentDialog(null)}
                        sx={{
                            borderRadius: '12px',
                            px: 2.5,
                            py: 1.2,
                            fontWeight: 600,
                            textTransform: 'none',
                            fontSize: '0.92rem',
                            borderColor: darkMode ? 'var(--org-primary-border, rgba(129, 140, 248, 0.5))' : 'var(--org-primary-border, #C7D2FE)',
                            color: darkMode ? '#A5B4FC' : 'var(--org-primary, #4F46E5)',
                            '&:hover': {
                                borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.14))' : 'var(--org-primary-soft, #EEF2FF)',
                            },
                        }}
                    >
                        {t('students.bulkEnroll')}
                    </Button>
                    <Button
                        variant="contained"
                        startIcon={<AddIcon />}
                        onClick={() => handleOpenDialog()}
                        sx={{
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                            color: '#FFFFFF',
                            borderRadius: '12px',
                            px: 3,
                            py: 1.25,
                            fontWeight: 700,
                            textTransform: 'none',
                            fontSize: '0.95rem',
                            boxShadow: '0 6px 18px var(--org-primary-border, rgba(79, 70, 229, 0.35))',
                            '&:hover': {
                                background: 'var(--org-primary-dark, #4338CA)',
                                transform: 'translateY(-1px)',
                                boxShadow: '0 8px 22px var(--org-primary-border, rgba(79, 70, 229, 0.45))',
                            },
                            transition: 'all 0.2s ease',
                        }}
                    >
                        {t('students.addButton')}
                    </Button>
                </Box>
            </Box>

            {/* Enhanced Responsive Search Section */}
            <Paper
                elevation={0}
                sx={{
                    p: 2.5,
                    mb: 3,
                    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                    borderRadius: '16px',
                    border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                    boxShadow: darkMode 
                        ? '0 4px 16px rgba(0, 0, 0, 0.22)'
                        : '0 4px 16px rgba(15, 23, 42, 0.04)',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.75 }}>
                    <SearchIcon sx={{ color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)', fontSize: 22 }} />
                    <Typography
                        variant="subtitle1"
                        sx={{
                            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                            color: darkMode ? '#F8FAFC' : '#0F172A',
                            fontWeight: 700,
                        }}
                    >
                        {t('students.searchTitle')}
                    </Typography>
                </Box>
                <Grid container spacing={2} alignItems="center">
                    <Grid item xs={12} md={3}>
                        <TextField
                            fullWidth
                            size="small"
                            variant="outlined"
                            placeholder={t('students.searchPlaceholder')}
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value);
                                setPage(0);
                            }}
                            InputProps={{
                                startAdornment: <SearchIcon sx={{ mr: 1, color: darkMode ? '#94A3B8' : '#64748B', fontSize: 20 }} />,
                                endAdornment: searchQuery ? (
                                    <IconButton
                                        size="small"
                                        onClick={() => {
                                            setSearchQuery('');
                                            setPage(0);
                                        }}
                                        sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}
                                    >
                                        <ClearIcon fontSize="small" />
                                    </IconButton>
                                ) : null,
                                sx: {
                                    borderRadius: '12px',
                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                },
                            }}
                            sx={{
                                '& .MuiOutlinedInput-root': {
                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                    '& input::placeholder': {
                                        color: darkMode ? '#64748B' : '#94A3B8',
                                        opacity: 1,
                                    },
                                    '& fieldset': {
                                        borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#E2E8F0',
                                    },
                                    '&:hover fieldset': {
                                        borderColor: 'var(--org-primary, #4F46E5)',
                                    },
                                    '&.Mui-focused fieldset': {
                                        borderColor: 'var(--org-primary, #4F46E5)',
                                        borderWidth: '2px',
                                    },
                                },
                            }}
                        />
                    </Grid>
                    <Grid item xs={12} sm={6} md={2}>
                        <FormControl fullWidth size="small">
                            <InputLabel sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>Subject</InputLabel>
                            <Select
                                label="Subject"
                                value={subjectFilter}
                                onChange={(e) => {
                                    setSubjectFilter(e.target.value);
                                    setPage(0);
                                }}
                                sx={{
                                    borderRadius: '12px',
                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                    '& .MuiOutlinedInput-notchedOutline': {
                                        borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#E2E8F0',
                                    },
                                }}
                            >
                                <MenuItem value="all">All Subjects</MenuItem>
                                {studentSubjectOptions.map((subj) => (
                                    <MenuItem key={subj} value={subj}>{subj}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>
                    <Grid item xs={6} sm={6} md={2}>
                        <FormControl fullWidth size="small">
                            <InputLabel sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>Shy Attempt</InputLabel>
                            <Select
                                label="Shy Attempt"
                                value={shyFilter}
                                onChange={(e) => {
                                    setShyFilter(e.target.value);
                                    setPage(0);
                                }}
                                sx={{
                                    borderRadius: '12px',
                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                    '& .MuiOutlinedInput-notchedOutline': {
                                        borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#E2E8F0',
                                    },
                                }}
                            >
                                <MenuItem value="all">All Attempts</MenuItem>
                                {(orgSettings.shyAttempts || ['First Shy', 'Second Shy', 'Third Shy']).map((attempt) => (
                                    <MenuItem key={attempt} value={attempt}>{attempt}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>
                    <Grid item xs={6} sm={6} md={1.5}>
                        <FormControl fullWidth size="small">
                            <InputLabel sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>A/L Year</InputLabel>
                            <Select
                                label="A/L Year"
                                value={yearFilter}
                                onChange={(e) => {
                                    setYearFilter(e.target.value);
                                    setPage(0);
                                }}
                                sx={{
                                    borderRadius: '12px',
                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                    '& .MuiOutlinedInput-notchedOutline': {
                                        borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#E2E8F0',
                                    },
                                }}
                            >
                                <MenuItem value="all">All Years</MenuItem>
                                {studentYearOptions.map((yr) => (
                                    <MenuItem key={yr} value={yr}>{yr}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>
                    <Grid item xs={6} sm={6} md={1.5}>
                        <FormControl fullWidth size="small">
                            <InputLabel sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>Status</InputLabel>
                            <Select
                                label="Status"
                                value={statusFilter}
                                onChange={(e) => {
                                    setStatusFilter(e.target.value);
                                    setPage(0);
                                }}
                                sx={{
                                    borderRadius: '12px',
                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                    '& .MuiOutlinedInput-notchedOutline': {
                                        borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#E2E8F0',
                                    },
                                }}
                            >
                                <MenuItem value="all">All Statuses</MenuItem>
                                <MenuItem value="active">Active</MenuItem>
                                <MenuItem value="blocked">Blocked</MenuItem>
                            </Select>
                        </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={6} md={2}>
                        <FormControl fullWidth size="small">
                            <InputLabel sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>Free Card</InputLabel>
                            <Select
                                label="Free Card"
                                value={freeCardFilter}
                                onChange={(e) => {
                                    setFreeCardFilter(e.target.value);
                                    setPage(0);
                                }}
                                sx={{
                                    borderRadius: '12px',
                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                    '& .MuiOutlinedInput-notchedOutline': {
                                        borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#E2E8F0',
                                    },
                                }}
                            >
                                <MenuItem value="all">All Students</MenuItem>
                                <MenuItem value="free">Free Card Only</MenuItem>
                                <MenuItem value="regular">No Free Card</MenuItem>
                            </Select>
                        </FormControl>
                    </Grid>
                </Grid>
            </Paper>

            {/* Enhanced Responsive Table */}
            <TableContainer
                component={Paper}
                elevation={0}
                sx={{
                    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                    borderRadius: '16px',
                    border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                    boxShadow: darkMode 
                        ? '0 8px 24px rgba(0, 0, 0, 0.28)'
                        : '0 4px 20px rgba(15, 23, 42, 0.05)',
                    overflow: 'hidden',
                    overflowX: 'auto',
                }}
            >
                <Table stickyHeader size="medium">
                    <TableHead>
                        <TableRow>
                            {[
                                { key: 'Student ID', label: t('students.studentId') },
                                { key: 'Full Name', label: t('common.fullName') },
                                { key: 'Email', label: t('common.email') },
                                { key: 'Phone', label: t('common.phone') },
                                ...(!isSubAdmin
                                    ? [
                                          { key: 'Birthday', label: 'Birthday' },
                                          { key: 'Shy Attempt', label: t('students.shyAttempt') },
                                          { key: 'Parent Name', label: t('students.parentName') },
                                      ]
                                    : []),
                                { key: 'Free Card', label: 'Free Card' },
                                { key: 'Status', label: t('common.status') },
                                { key: 'Actions', label: t('common.actions') },
                            ].map((header) => (
                                <TableCell
                                    key={header.key}
                                    align={header.key === 'Actions' ? 'center' : 'left'}
                                    sx={{
                                        color: darkMode ? '#CBD5E1' : '#334155',
                                        fontWeight: 700,
                                        fontSize: '0.85rem',
                                        textTransform: 'uppercase',
                                        letterSpacing: '0.04em',
                                        backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                        borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0'}`,
                                        py: 1.75,
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {header.label}
                                </TableCell>
                            ))}
                        </TableRow>
                    </TableHead>
                            <TableBody>
                                {loading ? (
                                    <TableRow>
                                <TableCell 
                                    colSpan={isSubAdmin ? 7 : 10} 
                                    align="center" 
                                    sx={{ 
                                        py: { xs: 3, sm: 4, md: 5 },
                                        fontSize: { xs: '0.9rem', sm: '1rem', md: '1.1rem' },
                                        color: darkMode ? '#b0b0b0' : '#546e7a',
                                    }}
                                >
                                    Loading...
                                </TableCell>
                                    </TableRow>
                                ) : paginatedStudents.length === 0 ? (
                                    <TableRow>
                                <TableCell 
                                    colSpan={isSubAdmin ? 7 : 10} 
                                    align="center" 
                                    sx={{ 
                                        py: { xs: 3, sm: 4, md: 5 },
                                        fontSize: { xs: '0.9rem', sm: '1rem', md: '1.1rem' },
                                        color: darkMode ? '#b0b0b0' : '#546e7a',
                                    }}
                                >
                                    No students found
                                </TableCell>
                                    </TableRow>
                                ) : (
                                    paginatedStudents.map((student, index) => (
                                <TableRow 
                                    key={`${student.id}-${index}`}
                                    sx={{
                                        '&:nth-of-type(even)': {
                                            backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.35)' : '#F8FAFC',
                                        },
                                        '&:hover': {
                                            backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.1))' : 'var(--org-primary-soft, #EEF2FF)',
                                        },
                                        transition: 'background-color 0.2s ease',
                                    }}
                                >
                                    <TableCell sx={{ 
                                        color: darkMode ? '#F8FAFC' : '#1E293B',
                                        fontWeight: 400,
                                        fontSize: '0.875rem',
                                        py: 1.75,
                                        px: { xs: 1, sm: 1.5, md: 2 },
                                    }}>
                                        {String(student.id || '')}
                                    </TableCell>
                                    <TableCell sx={{ 
                                        color: darkMode ? '#F8FAFC' : '#1E293B',
                                        fontWeight: 400,
                                        fontSize: '0.875rem',
                                        py: 1.75,
                                        px: { xs: 1, sm: 1.5, md: 2 },
                                    }}>
                                        {String(student.name || '')}
                                    </TableCell>
                                    <TableCell sx={{ 
                                        color: darkMode ? '#F8FAFC' : '#1E293B',
                                        fontWeight: 400,
                                        fontSize: '0.875rem',
                                        py: 1.75,
                                        px: { xs: 1, sm: 1.5, md: 2 },
                                        whiteSpace: 'nowrap',
                                    }}>
                                        {String(student.email || '')}
                                    </TableCell>
                                    <TableCell sx={{ 
                                        color: darkMode ? '#F8FAFC' : '#1E293B',
                                        fontWeight: 400,
                                        fontSize: '0.875rem',
                                        py: 1.75,
                                        px: { xs: 1, sm: 1.5, md: 2 },
                                        whiteSpace: 'nowrap',
                                    }}>
                                                {String(student.phone ? `${String(student.countryCode || '')} ${String(student.phone)}`.trim() : '-')}
                                            </TableCell>
                                    {!isSubAdmin && (
                                        <>
                                            <TableCell sx={{ 
                                                color: darkMode ? '#F8FAFC' : '#1E293B',
                                                fontWeight: 400,
                                                fontSize: '0.875rem',
                                                py: 1.75,
                                                px: { xs: 1, sm: 1.5, md: 2 },
                                            }}>
                                                {String(student.birthday ? new Date(student.birthday).toLocaleDateString() : '-')}
                                            </TableCell>
                                            <TableCell sx={{ 
                                                color: darkMode ? '#F8FAFC' : '#1E293B',
                                                fontWeight: 400,
                                                fontSize: '0.875rem',
                                                py: 1.75,
                                                px: { xs: 1, sm: 1.5, md: 2 },
                                            }}>
                                                {String(student.shy_attempt || '')}
                                            </TableCell>
                                            <TableCell sx={{ 
                                                color: darkMode ? '#F8FAFC' : '#1E293B',
                                                fontWeight: 400,
                                                fontSize: '0.875rem',
                                                py: 1.75,
                                                px: { xs: 1, sm: 1.5, md: 2 },
                                            }}>
                                                {String(student.parentName || '')}
                                            </TableCell>
                                        </>
                                    )}
                                    <TableCell sx={{ py: 1.75, px: { xs: 1, sm: 1.5, md: 2 } }}>
                                        {(() => {
                                            const cards = freeCardsByStudentId.get(student.id) || [];
                                            if (cards.length === 0) {
                                                return (
                                                    <Typography
                                                        variant="body2"
                                                        sx={{ color: darkMode ? '#64748B' : '#94A3B8' }}
                                                    >
                                                        -
                                                    </Typography>
                                                );
                                            }
                                            const classLabels = cards.map(
                                                (c) =>
                                                    `${c.class?.class_name || c.class?.subject || c.class_id}${
                                                        c.class?.teacher_name ? ` (${c.class.teacher_name})` : ''
                                                    }`
                                            );
                                            return (
                                                <Tooltip title={classLabels.join(' • ')}>
                                                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, alignItems: 'flex-start' }}>
                                                        <Chip
                                                            icon={<FreeCardIcon sx={{ fontSize: 15 }} />}
                                                            label={
                                                                cards.length > 1
                                                                    ? `Free Card (${cards.length})`
                                                                    : 'Free Card'
                                                            }
                                                            size="small"
                                                            color="info"
                                                            sx={{
                                                                fontWeight: 700,
                                                                fontSize: '0.75rem',
                                                                borderRadius: '8px',
                                                            }}
                                                        />
                                                        <Typography
                                                            variant="caption"
                                                            sx={{
                                                                color: darkMode ? '#94A3B8' : '#475569',
                                                                maxWidth: 180,
                                                                whiteSpace: 'nowrap',
                                                                overflow: 'hidden',
                                                                textOverflow: 'ellipsis',
                                                            }}
                                                        >
                                                            {cards
                                                                .map((c) => c.class?.class_name || c.class?.subject || c.class_id)
                                                                .join(', ')}
                                                        </Typography>
                                                    </Box>
                                                </Tooltip>
                                            );
                                        })()}
                                    </TableCell>
                                    <TableCell sx={{ py: 1.75, px: { xs: 1, sm: 1.5, md: 2 } }}>
                                        <Chip
                                            label={isStudentBlocked(student) ? 'Blocked' : 'Active'}
                                            size="small"
                                            color={isStudentBlocked(student) ? 'error' : 'success'}
                                            sx={{ fontWeight: 600, fontSize: '0.75rem', borderRadius: '8px' }}
                                        />
                                    </TableCell>
                                    <TableCell align="center" sx={{ py: 1.75, borderColor: darkMode ? 'rgba(148, 163, 184, 0.12)' : '#E2E8F0' }}>
                                        <Box sx={{ 
                                            display: 'flex', 
                                            gap: 1, 
                                            justifyContent: 'center',
                                            flexWrap: 'wrap',
                                        }}>
                                                    <Tooltip
                                                        title={
                                                            isStudentBlocked(student)
                                                                ? 'Blocked student cannot be enrolled into any class — unblock first'
                                                                : 'Manage Classes'
                                                        }
                                                    >
                                                        <span>
                                                            <IconButton 
                                                                onClick={() => handleOpenEnrollmentDialog(student)} 
                                                                disabled={isStudentBlocked(student)}
                                                                sx={{ 
                                                                    color: isStudentBlocked(student) ? '#94A3B8' : '#059669',
                                                                    backgroundColor: isStudentBlocked(student)
                                                                        ? (darkMode ? 'rgba(148, 163, 184, 0.1)' : '#F1F5F9')
                                                                        : (darkMode ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5'),
                                                                    borderRadius: '8px',
                                                                    '&:hover': {
                                                                        backgroundColor: darkMode ? 'rgba(16, 185, 129, 0.24)' : '#D1FAE5',
                                                                    },
                                                                }}
                                                                size="small"
                                                            >
                                                                <ClassIcon fontSize="small" />
                                                            </IconButton>
                                                        </span>
                                                    </Tooltip>
                                                    <Tooltip title={isStudentBlocked(student) ? 'Unblock Student' : 'Block Student'}>
                                                        <IconButton
                                                            onClick={() => handleOpenBlockDialog(student)}
                                                            sx={{
                                                                color: isStudentBlocked(student) ? '#059669' : '#D97706',
                                                                backgroundColor: isStudentBlocked(student)
                                                                    ? (darkMode ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5')
                                                                    : (darkMode ? 'rgba(217, 119, 6, 0.16)' : '#FEF3C7'),
                                                                borderRadius: '8px',
                                                                '&:hover': {
                                                                    backgroundColor: isStudentBlocked(student)
                                                                        ? (darkMode ? 'rgba(16, 185, 129, 0.24)' : '#D1FAE5')
                                                                        : (darkMode ? 'rgba(217, 119, 6, 0.26)' : '#FDE68A'),
                                                                },
                                                            }}
                                                            size="small"
                                                        >
                                                            {isStudentBlocked(student)
                                                                ? <UnblockIcon fontSize="small" />
                                                                : <BlockIcon fontSize="small" />}
                                                        </IconButton>
                                                    </Tooltip>
                                                    <Tooltip title="Edit Student">
                                                        <IconButton 
                                                            onClick={() => handleOpenDialog(student)} 
                                                            sx={{ 
                                                                color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                                                backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.14))' : 'var(--org-primary-soft, #EEF2FF)',
                                                                borderRadius: '8px',
                                                                '&:hover': {
                                                                    backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.24))' : 'var(--org-primary-border, #E0E7FF)',
                                                                },
                                                            }}
                                                            size="small"
                                                        >
                                                            <EditIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                    <Tooltip title="Delete Student">
                                                        <IconButton 
                                                            onClick={() => handleDelete(student.id)} 
                                                            sx={{ 
                                                                color: '#EF4444',
                                                                backgroundColor: darkMode ? 'rgba(239, 68, 68, 0.14)' : '#FEF2F2',
                                                                borderRadius: '8px',
                                                                '&:hover': {
                                                                    backgroundColor: darkMode ? 'rgba(239, 68, 68, 0.24)' : '#FEE2E2',
                                                                },
                                                            }}
                                                            size="small"
                                                        >
                                                            <DeleteIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                </Box>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    <TablePagination
                        component="div"
                        count={filteredStudents.length}
                        page={page}
                        onPageChange={handleChangePage}
                        rowsPerPage={rowsPerPage}
                        onRowsPerPageChange={handleChangeRowsPerPage}
                        rowsPerPageOptions={[5, 10, 25, 50]}
                        sx={{
                            backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                            color: darkMode ? '#CBD5E1' : '#334155',
                            borderTop: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                            '& .MuiTablePagination-toolbar': {
                                px: 2.5,
                                minHeight: 56,
                                alignItems: 'center',
                            },
                            '& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows': {
                                color: darkMode ? '#94A3B8' : '#475569',
                                margin: 0,
                            },
                            '& .MuiTablePagination-select': {
                                color: darkMode ? '#F8FAFC' : '#0F172A',
                                display: 'flex',
                                alignItems: 'center',
                                lineHeight: 1.5,
                                py: 0.5,
                            },
                            '& .MuiTablePagination-selectIcon': {
                                color: darkMode ? '#94A3B8' : '#475569',
                            },
                            '& .MuiIconButton-root': {
                                color: darkMode ? '#CBD5E1' : '#334155',
                                '&:hover': {
                                    backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.14))' : 'var(--org-primary-soft, #EEF2FF)',
                                },
                            },
                        }}
                    />
                    </TableContainer>

            <Dialog
                        open={openDialog}
                        onClose={handleCloseDialog}
                        maxWidth="md"
                        fullWidth
                PaperProps={{
                    sx: {
                        backgroundColor: darkMode ? '#1E293B' : '#ffffff',
                        color: darkMode ? '#ffffff' : '#2c3e50',
                        borderRadius: { xs: 0, sm: 3 },
                        boxShadow: darkMode 
                            ? '0 24px 48px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.3)' 
                            : '0 24px 48px rgba(0, 0, 0, 0.15), 0 8px 24px rgba(0, 0, 0, 0.1)',
                        margin: { xs: 0, sm: 2 },
                        maxHeight: { xs: '100vh', sm: '90vh' },
                        height: { xs: '100vh', sm: 'auto' },
                        overflow: 'hidden',
                        border: darkMode ? '1px solid rgba(255, 255, 255, 0.12)' : '1px solid rgba(0, 0, 0, 0.06)',
                        position: 'relative',
                        '&::before': {
                            content: '""',
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            right: 0,
                            height: 4,
                            background: 'linear-gradient(90deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 50%, var(--org-primary, #4F46E5) 100%)',
                            borderRadius: { xs: 0, sm: '12px 12px 0 0' },
                        }
                    }
                }}
            >
                <DialogTitle sx={{
                    color: darkMode ? '#ffffff' : '#2c3e50',
                    borderBottom: `1px solid ${darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'}`,
                    backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)',
                    py: 3,
                    px: { xs: 2, sm: 3 },
                    fontSize: { xs: '1.25rem', sm: '1.5rem' },
                    fontWeight: 600,
                    letterSpacing: '-0.02em',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2,
                    position: 'relative',
                    zIndex: 1,
                    '&::before': {
                        content: '""',
                        position: 'absolute',
                        left: 0,
                        top: 0,
                        bottom: 0,
                        width: 4,
                        background: 'linear-gradient(180deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                    }
                }}>
                    <AddIcon sx={{ 
                        fontSize: { xs: '1.5rem', sm: '2rem' }, 
                        color: 'var(--org-primary, #4F46E5)',
                        backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(79, 70, 229, 0.1))' : 'var(--org-primary-soft, rgba(79, 70, 229, 0.08))',
                        borderRadius: '50%',
                        p: 0.5
                    }} />
                    {selectedStudent ? 'Edit Student' : 'Add New Student'}
                </DialogTitle>
                <DialogContent sx={{
                    color: darkMode ? '#ffffff' : '#2c3e50',
                    px: { xs: 2, sm: 3 },
                    py: { xs: 2, sm: 3 },
                    backgroundColor: darkMode ? '#1E293B' : '#ffffff',
                    minHeight: '400px',
                    overflowY: 'auto',
                    '&::-webkit-scrollbar': {
                        width: 8,
                    },
                    '&::-webkit-scrollbar-track': {
                        background: darkMode ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)',
                        borderRadius: 4,
                    },
                    '&::-webkit-scrollbar-thumb': {
                        background: darkMode ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.2)',
                        borderRadius: 4,
                        '&:hover': {
                            background: darkMode ? 'rgba(255, 255, 255, 0.3)' : 'rgba(0, 0, 0, 0.3)',
                        }
                    },
                    '& .MuiTypography-root': {
                        color: darkMode ? '#ffffff' : '#2c3e50',
                    }
                }}>
                    <Stepper 
                        activeStep={activeStep} 
                                        sx={{
                            mb: 4, 
                            mt: 2,
                            backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)',
                            borderRadius: 2,
                            p: 3,
                            border: `1px solid ${darkMode ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)'}`,
                            '& .MuiStepConnector-root': {
                                top: 22,
                                left: 'calc(-50% + 16px)',
                                right: 'calc(50% + 16px)',
                            },
                            '& .MuiStepConnector-line': {
                                borderColor: darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)',
                                borderTopWidth: 2,
                                borderRadius: 1,
                            },
                            '& .MuiStepConnector-root.Mui-active .MuiStepConnector-line': {
                                borderColor: 'var(--org-primary-light, #6366F1)',
                                borderTopWidth: 3,
                            },
                            '& .MuiStepConnector-root.Mui-completed .MuiStepConnector-line': {
                                borderColor: 'var(--org-primary, #4F46E5)',
                                borderTopWidth: 3,
                            },
                        }}
                    >
                        {steps.map((label, index) => (
                            <Step key={label}>
                                <StepLabel
                                    sx={{
                                        '& .MuiStepLabel-label': {
                                            color: darkMode ? 'rgba(255, 255, 255, 0.6)' : 'rgba(0, 0, 0, 0.6)',
                                            fontSize: '0.875rem',
                                            fontWeight: 500,
                                            mt: 1,
                                        },
                                        '& .MuiStepLabel-label.Mui-active': {
                                            color: darkMode ? '#ffffff' : 'var(--org-primary, #4F46E5)',
                                            fontWeight: 600,
                                        },
                                        '& .MuiStepLabel-label.Mui-completed': {
                                            color: darkMode ? 'rgba(255, 255, 255, 0.8)' : 'var(--org-primary, #4F46E5)',
                                            fontWeight: 600,
                                        },
                                        '& .MuiStepIcon-root': {
                                            fontSize: '2rem',
                                            color: darkMode ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.2)',
                                            borderRadius: '50%',
                                            border: `2px solid ${darkMode ? 'rgba(255, 255, 255, 0.2)' : 'rgba(0, 0, 0, 0.2)'}`,
                                            backgroundColor: darkMode ? '#1E293B' : '#ffffff',
                                            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
                                        },
                                        '& .MuiStepIcon-root.Mui-active': {
                                            color: '#ffffff',
                                            backgroundColor: 'var(--org-primary, #4F46E5)',
                                            borderColor: 'var(--org-primary, #4F46E5)',
                                            boxShadow: '0 4px 12px var(--org-primary-border, rgba(79, 70, 229, 0.3))',
                                            transform: 'scale(1.1)',
                                            transition: 'all 0.3s ease',
                                        },
                                        '& .MuiStepIcon-root.Mui-completed': {
                                            color: '#ffffff',
                                            backgroundColor: '#4caf50',
                                            borderColor: '#4caf50',
                                            boxShadow: '0 4px 12px rgba(76, 175, 80, 0.3)',
                                        },
                                        '& .MuiStepIcon-text': {
                                            fontWeight: 600,
                                            fontSize: '0.875rem',
                                        },
                                    }}
                                >
                                    {label}
                                </StepLabel>
                            </Step>
                        ))}
                    </Stepper>
                    {renderStepContent(activeStep)}
                </DialogContent>
                <DialogActions sx={{
                    borderTop: `1px solid ${darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'}`,
                    backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)',
                    px: 3,
                    py: 2,
                }}>
                    <Button onClick={handleCloseDialog}>
                        Cancel
                    </Button>
                    {activeStep > 0 && (
                        <Button onClick={handleBack}>
                            Back
                        </Button>
                    )}
                    {activeStep < steps.length - 1 ? (
                        <Button
                            onClick={handleNext}
                            variant="contained"
                                    >
                                        Next
                                    </Button>
                                ) : (
                                    <Button
                                        onClick={handleSubmit}
                                        variant="contained"
                        >
                            {selectedStudent ? 'Update' : 'Add Student'}
                                    </Button>
                                )}
                </DialogActions>
            </Dialog>

                    <Snackbar
                        open={snackbar.open}
                        autoHideDuration={6000}
                        onClose={handleCloseSnackbar}
                        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
                        sx={{
                            zIndex: 10010,
                            top: { xs: '72px !important', md: '82px !important' },
                            maxWidth: { xs: 'calc(100vw - 32px)', sm: 460 },
                        }}
                    >
                        <Alert
                            onClose={handleCloseSnackbar}
                            severity={snackbar.severity}
                            variant="filled"
                            sx={{
                                width: '100%',
                                borderRadius: '12px',
                                fontWeight: 500,
                                boxShadow: '0 12px 32px rgba(15, 23, 42, 0.35)',
                                '& .MuiAlert-message': {
                                    whiteSpace: 'normal',
                                    wordBreak: 'break-word',
                                },
                            }}
                        >
                            {snackbar.message}
                        </Alert>
                    </Snackbar>

                    {/* Multiple Class Enrollment Dialog */}
                    <MultipleClassEnrollment
                        open={enrollmentDialogOpen}
                        onClose={handleCloseEnrollmentDialog}
                        studentId={selectedStudentForEnrollment?.id}
                        studentName={selectedStudentForEnrollment?.name}
                        onSuccess={handleEnrollmentSuccess}
                    />

                    {/* Delete Confirmation Dialog */}
                    <Dialog
                        open={deleteConfirmDialog.open}
                        onClose={cancelDelete}
                        maxWidth="sm"
                        fullWidth
                        PaperProps={{
                            sx: {
                                backgroundColor: darkMode ? '#1E293B' : '#ffffff',
                                color: darkMode ? '#ffffff' : '#2c3e50',
                                borderRadius: '16px',
                                border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                                boxShadow: darkMode 
                                    ? '0 8px 32px rgba(0,0,0,0.3)'
                                    : '0 8px 32px rgba(0,0,0,0.1)',
                            }
                        }}
                    >
                        <DialogTitle sx={{
                            borderBottom: `1px solid ${darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'}`,
                            backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)',
                            py: 3,
                            px: { xs: 2, sm: 3 },
                            fontSize: { xs: '1.25rem', sm: '1.5rem' },
                            fontWeight: 600,
                            letterSpacing: '-0.02em',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 2,
                            position: 'relative',
                            zIndex: 1,
                            '&::before': {
                                content: '""',
                                position: 'absolute',
                                left: 0,
                                top: 0,
                                bottom: 0,
                                width: 4,
                                background: 'linear-gradient(180deg, #d32f2f 0%, #f44336 100%)',
                            }
                        }}>
                            <DeleteIcon sx={{ 
                                fontSize: { xs: '1.5rem', sm: '2rem' }, 
                                color: '#d32f2f',
                                backgroundColor: darkMode ? 'rgba(211, 47, 47, 0.1)' : 'rgba(211, 47, 47, 0.08)',
                                borderRadius: '50%',
                                p: 0.5
                            }} />
                            Delete Student
                        </DialogTitle>
                        <DialogContent sx={{
                            p: { xs: 2, sm: 3, md: 4 },
                            color: darkMode ? '#ffffff' : '#2c3e50',
                        }}>
                            <DialogContentText sx={{
                                color: darkMode ? '#b0b0b0' : '#546e7a',
                                fontSize: { xs: '0.9rem', sm: '1rem', md: '1.1rem' },
                                mb: 2,
                            }}>
                                Are you sure you want to delete <strong>"{deleteConfirmDialog.studentName}"</strong>?
                            </DialogContentText>
                            
                            {deleteConfirmDialog.impact && (
                                <Box sx={{
                                    backgroundColor: darkMode ? 'rgba(211, 47, 47, 0.1)' : 'rgba(211, 47, 47, 0.05)',
                                    border: `1px solid ${darkMode ? 'rgba(211, 47, 47, 0.2)' : 'rgba(211, 47, 47, 0.1)'}`,
                                    borderRadius: '12px',
                                    p: 2,
                                    mb: 2,
                                }}>
                                    <Typography variant="subtitle2" sx={{ 
                                        color: '#d32f2f', 
                                        fontWeight: 600, 
                                        mb: 1 
                                    }}>
                                        This action will affect the system in the following ways:
                                    </Typography>
                                    <Box component="ul" sx={{ 
                                        m: 0, 
                                        pl: 2,
                                        color: darkMode ? '#b0b0b0' : '#546e7a',
                                        fontSize: { xs: '0.85rem', sm: '0.9rem', md: '1rem' },
                                        lineHeight: 1.6,
                                    }}>
                                        <li>Permanently remove the student from the system</li>
                                        <li>Delete {deleteConfirmDialog.impact.enrollments} class enrollment(s)</li>
                                        <li>Remove {deleteConfirmDialog.impact.attendanceRecords} attendance record(s)</li>
                                        <li>Delete {deleteConfirmDialog.impact.payments} payment record(s)</li>
                                        <li>Remove {deleteConfirmDialog.impact.notifications} notification(s)</li>
                                        <li>Delete student ID card and profile picture</li>
                                        <li>Remove all student data and personal information</li>
                                        <li>Cancel any pending payments or enrollments</li>
                                    </Box>
                                    <Typography variant="body2" sx={{ 
                                        color: '#d32f2f', 
                                        fontWeight: 600, 
                                        mt: 1,
                                        fontStyle: 'italic',
                                        fontSize: { xs: '0.8rem', sm: '0.85rem', md: '0.9rem' },
                                    }}>
                                        ⚠️ This action cannot be undone and will permanently delete {deleteConfirmDialog.impact.totalRecords} associated records.
                                    </Typography>
                                </Box>
                            )}
                        </DialogContent>
                        <DialogActions sx={{
                            borderTop: `1px solid ${darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'}`,
                            backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)',
                            px: 3,
                            py: 2,
                        }}>
                            <Button
                                onClick={cancelDelete}
                                variant="outlined"
                                disabled={deleteConfirmDialog.loading}
                                sx={{
                                    borderRadius: { xs: '8px', sm: '10px', md: '12px' },
                                    px: { xs: 2, sm: 2.5, md: 3 },
                                    py: { xs: 1, sm: 1.2, md: 1.5 },
                                    fontWeight: 600,
                                    textTransform: 'none',
                                    fontSize: { xs: '0.85rem', sm: '0.9rem', md: '1rem' },
                                    minHeight: { xs: '36px', sm: '40px', md: '44px' },
                                }}
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={confirmDelete}
                                variant="contained"
                                color="error"
                                disabled={deleteConfirmDialog.loading}
                                sx={{
                                    borderRadius: { xs: '8px', sm: '10px', md: '12px' },
                                    px: { xs: 2, sm: 2.5, md: 3 },
                                    py: { xs: 1, sm: 1.2, md: 1.5 },
                                    fontWeight: 600,
                                    textTransform: 'none',
                                    fontSize: { xs: '0.85rem', sm: '0.9rem', md: '1rem' },
                                    minHeight: { xs: '36px', sm: '40px', md: '44px' },
                                    boxShadow: darkMode 
                                        ? '0 4px 16px rgba(211, 47, 47, 0.3)'
                                        : '0 4px 16px rgba(211, 47, 47, 0.2)',
                                    '&:hover': {
                                        backgroundColor: '#c62828',
                                        transform: 'translateY(-2px)',
                                        boxShadow: darkMode 
                                            ? '0 6px 20px rgba(211, 47, 47, 0.4)'
                                            : '0 6px 20px rgba(211, 47, 47, 0.3)',
                                    },
                                    transition: 'all 0.3s ease',
                                }}
                            >
                                {deleteConfirmDialog.loading ? (
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <CircularProgress size={16} color="inherit" />
                                        Deleting...
                                    </Box>
                                ) : (
                                    'Delete Student'
                                )}
                            </Button>
                        </DialogActions>
                    </Dialog>

                    {/* Block / Unblock Student Confirmation Dialog */}
                    <Dialog
                        open={blockDialog.open}
                        onClose={handleCloseBlockDialog}
                        maxWidth="xs"
                        fullWidth
                        PaperProps={{
                            sx: {
                                borderRadius: '16px',
                                backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                                color: 'var(--org-card-text, #0F172A)',
                                border: '1px solid var(--org-card-border, #E2E8F0)',
                            }
                        }}
                    >
                        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, fontWeight: 700 }}>
                            {isStudentBlocked(blockDialog.student) ? (
                                <UnblockIcon sx={{ color: '#059669' }} />
                            ) : (
                                <BlockIcon sx={{ color: '#D97706' }} />
                            )}
                            {isStudentBlocked(blockDialog.student) ? 'Unblock Student' : 'Block Student'}
                        </DialogTitle>
                        <DialogContent>
                            <Typography variant="body2" sx={{ color: darkMode ? '#CBD5E1' : '#475569', lineHeight: 1.6 }}>
                                {isStudentBlocked(blockDialog.student)
                                    ? `Are you sure you want to unblock "${blockDialog.student?.name}"? They will regain access to log in and their previously suspended class enrollments will be restored.`
                                    : `Are you sure you want to block "${blockDialog.student?.name}"? They will be immediately signed out, all of their active class enrollments across the system will be suspended, and they will not be able to log in, be enrolled into any class, or attend sessions until unblocked.`}
                            </Typography>
                        </DialogContent>
                        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
                            <Button
                                color="inherit"
                                onClick={handleCloseBlockDialog}
                                disabled={blockDialog.loading}
                                sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}
                            >
                                Cancel
                            </Button>
                            <Button
                                variant="contained"
                                onClick={confirmToggleBlock}
                                disabled={blockDialog.loading}
                                color={isStudentBlocked(blockDialog.student) ? 'success' : 'warning'}
                                startIcon={
                                    blockDialog.loading
                                        ? <CircularProgress size={16} color="inherit" />
                                        : isStudentBlocked(blockDialog.student)
                                            ? <UnblockIcon fontSize="small" />
                                            : <BlockIcon fontSize="small" />
                                }
                                sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                            >
                                {blockDialog.loading
                                    ? 'Updating...'
                                    : isStudentBlocked(blockDialog.student)
                                        ? 'Unblock Student'
                                        : 'Block Student'}
                            </Button>
                        </DialogActions>
                    </Dialog>
        </Box>
    );
};

export default Students; 