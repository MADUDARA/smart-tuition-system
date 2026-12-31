import React, { useState, useEffect } from 'react';
import {
    Box,
    Typography,
    Paper,
    Button,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    Grid,
    IconButton,
    Card,
    Chip,
    MenuItem,
    Select,
    FormControl,
    InputLabel,
    Tooltip,
    Alert,
    Snackbar,
    Autocomplete,
    Avatar,
    Checkbox,
    FormGroup,
    FormControlLabel,
    Divider,
    FormHelperText,
    DialogContentText,
    InputAdornment,
    Switch,
} from '@mui/material';
import {
    Add as AddIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    Visibility as ViewIcon,
    School as SchoolIcon,
    Group as GroupIcon,
    Schedule as ScheduleIcon,
    Image as ImageIcon,
    AccessTime as AccessTimeIcon,
    AttachMoney as AttachMoneyIcon,
    Room as RoomIcon,
    Cancel as CancelIcon,
    Class as ClassHeaderIcon,
    Search as SearchIcon,
    Clear as ClearIcon,
    ArrowBack as ArrowBackIcon,
    ArrowForward as ArrowForwardIcon,
    WhatsApp as WhatsAppIcon,
} from '@mui/icons-material';
import { useTheme } from '@mui/material/styles';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import useRealtimeSync from '../../hooks/useRealtimeSync';
import { useLanguage } from '../../context/LanguageContext';
import { useOrganization } from '../../context/OrganizationContext';
import genesisLogo from '../../assets/logo/genesis-logo.svg';
import SuperAdminFormDialog from '../../components/SuperAdminFormDialog';
import ClassroomAssignmentDialog from '../../components/ClassroomAssignmentDialog';

const API_BASE_URL = 'http://localhost:5000/api';

const Class = () => {
    const theme = useTheme();
    const { darkMode } = useThemeContext();
    const { t } = useLanguage();
    const { settings: orgSettings } = useOrganization();
    const orgSubjects = orgSettings.subjects || [];
    const orgClassTypes = orgSettings.classTypes || [];
    const orgCurrency = orgSettings.currency || 'LKR';
    const [classes, setClasses] = useState([]);
    const [teachers, setTeachers] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [subjectFilter, setSubjectFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [selectedTeacherKey, setSelectedTeacherKey] = useState(null);
    const [selectedClassType, setSelectedClassType] = useState('all');
    const [openDialog, setOpenDialog] = useState(false);
    const [selectedClass, setSelectedClass] = useState(null);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
    const [deleteConfirmDialog, setDeleteConfirmDialog] = useState({ open: false, classId: null, className: '' });
    const [classroomAssignmentDialog, setClassroomAssignmentDialog] = useState({ open: false, classData: null });
    
    // Debug: Log teachers state changes
    useEffect(() => {
        console.log('Teachers state updated:', teachers);
    }, [teachers]);
    
    const [formData, setFormData] = useState({
        classId: '',
        al_year: new Date().getFullYear(),
        subject: '',
        class_type: '',
        teacher_name: '',
        teacher_id: '',
        class_fees: '',
        whatsapp_number: '',
        online_material_access: 'download',
        physical_material_access: 'view',
        schedule: {
            slots: []
        },
        cover_image: '',
        status: 'active',
    });
    
    // Debug: Log schedule changes (moved after formData declaration)
    useEffect(() => {
        console.log('Schedule state updated:', formData.schedule);
    }, [formData.schedule]);

    // Add error states for all form fields
    const [errors, setErrors] = useState({
        classId: '',
        al_year: '',
        subject: '',
        class_type: '',
        teacher_name: '',
        class_fees: '',
        schedule: '',
        cover_image: ''
    });

    const days = [
        'Monday',
        'Tuesday',
        'Wednesday',
        'Thursday',
        'Friday',
        'Saturday',
        'Sunday'
    ];

    // Generate a unique class ID
    const generateClassId = () => {
        const prefix = 'CLS';
        const timestamp = Date.now().toString().slice(-6);
        const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
        return `${prefix}${timestamp}${random}`;
    };

    // Generate A/L Year options from Organization Settings (preserving current selection if edited)
    const alYearOptions = Array.from(
        new Set([
            ...(Array.isArray(orgSettings.alYears) && orgSettings.alYears.length > 0
                ? orgSettings.alYears
                : Array.from({ length: 3 }, (_, i) => new Date().getFullYear() + i)),
            ...(formData.al_year ? [Number(formData.al_year)] : []),
        ])
    ).sort((a, b) => a - b);

    const subjectOptions = Array.from(
        new Set([...orgSubjects, ...(formData.subject ? [formData.subject] : [])])
    );

    const classTypeOptions = Array.from(
        new Set([...orgClassTypes, ...(formData.class_type ? [formData.class_type] : [])])
    );

    // Enhanced validation functions
    const validateClassId = (classId) => {
        if (!classId) return 'Class ID is required';
        if (classId.length < 3) return 'Class ID must be at least 3 characters';
        if (classId.length > 20) return 'Class ID must be less than 20 characters';
        if (!/^[A-Za-z0-9_-]+$/.test(classId)) return 'Class ID can only contain letters, numbers, hyphens, and underscores';
        return '';
    };

    const validateALYear = (year) => {
        if (!year) return 'A/L Year is required';
        const numYear = Number(year);
        if (!Number.isInteger(numYear) || numYear < 2020 || numYear > 2100) {
            return 'Please select a valid A/L Year';
        }
        return '';
    };

    const validateSubject = (subject) => {
        if (!subject) return 'Subject is required';
        if (subjectOptions.length > 0 && !subjectOptions.includes(subject)) {
            return 'Please select a valid subject';
        }
        return '';
    };

    const validateClassType = (classType) => {
        if (!classType) return 'Class type is required';
        if (classTypeOptions.length > 0 && !classTypeOptions.includes(classType)) {
            return 'Please select a valid class type';
        }
        return '';
    };

    const validateTeacher = (teacherName) => {
        if (!teacherName) return 'Teacher is required';
        if (teacherName.length < 2) return 'Teacher name must be at least 2 characters';
        if (teacherName.length > 50) return 'Teacher name must be less than 50 characters';
        return '';
    };

    const validateClassFees = (fees) => {
        if (!fees) return 'Class fees is required';
        const numFees = parseFloat(fees);
        if (isNaN(numFees)) return 'Class fees must be a valid number';
        if (numFees < 0) return 'Class fees cannot be negative';
        if (numFees > 100000) return 'Class fees cannot exceed 100,000';
        return '';
    };

    const validateSchedule = (schedule) => {
        if (!schedule || !schedule.slots || schedule.slots.length === 0) {
            return 'At least one schedule slot is required';
        }

        // Validate each slot
        for (const slot of schedule.slots) {
            if (!slot.day) return 'Day is required for all schedule slots';
            if (!slot.startTime) return 'Start time is required for all schedule slots';
            if (!slot.endTime) return 'End time is required for all schedule slots';
            
            // Validate time format
            const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
            if (!timeRegex.test(slot.startTime) || !timeRegex.test(slot.endTime)) {
                return 'Invalid time format (use HH:MM)';
            }

            // Validate that end time is after start time
            const startTime = new Date(`2000-01-01T${slot.startTime}:00`);
            const endTime = new Date(`2000-01-01T${slot.endTime}:00`);
            if (endTime <= startTime) {
                return 'End time must be after start time';
            }

            // Validate minimum class duration (30 minutes)
            const duration = (endTime - startTime) / (1000 * 60); // in minutes
            if (duration < 30) {
                return 'Class duration must be at least 30 minutes';
            }

            // Validate maximum class duration (12 hours)
            if (duration > 720) {
                return 'Class duration cannot exceed 12 hours';
            }
        }

        return '';
    };

    const validateCoverImage = (coverImage) => {
        // Cover image is optional, but if provided, allow uploaded paths, http(s) URLs, or data URLs
        if (
            coverImage &&
            !coverImage.startsWith('/uploads/') &&
            !coverImage.startsWith('http://') &&
            !coverImage.startsWith('https://') &&
            !coverImage.startsWith('data:')
        ) {
            return 'Invalid cover image format';
        }
        return '';
    };

    // Real-time validation function
    const validateField = (fieldName, value) => {
        switch (fieldName) {
            case 'classId':
                return validateClassId(value);
            case 'al_year':
                return validateALYear(value);
            case 'subject':
                return validateSubject(value);
            case 'class_type':
                return validateClassType(value);
            case 'teacher_name':
                return validateTeacher(value);
            case 'class_fees':
                return validateClassFees(value);
            case 'schedule':
                return validateSchedule(value);
            case 'cover_image':
                return validateCoverImage(value);
            default:
                return '';
        }
    };

    // Fetch teachers from the database
    useEffect(() => {
        const fetchTeachers = async () => {
            try {
                console.log('Fetching teachers from API...');
                const response = await fetch(`${API_BASE_URL}/teachers`);
                if (!response.ok) {
                    throw new Error('Failed to fetch teachers');
                }
                const data = await response.json();
                console.log('Teachers fetched successfully:', data);
                
                // Handle different response formats
                let teachersData = data;
                if (data.value && Array.isArray(data.value)) {
                    teachersData = data.value;
                } else if (Array.isArray(data)) {
                    teachersData = data;
                } else {
                    console.error('Unexpected teachers data format:', data);
                    teachersData = [];
                }
                
                console.log('Processed teachers data:', teachersData);
                setTeachers(teachersData);
            } catch (error) {
                console.error('Error fetching teachers:', error);
                setSnackbar({
                    open: true,
                    message: 'Error fetching teachers',
                    severity: 'error',
                });
            }
        };

        fetchTeachers();
    }, []);

    const reloadClasses = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) return;
            const response = await fetch(`${API_BASE_URL}/classes`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            if (!response.ok) return;
            const data = await response.json();
            if (Array.isArray(data)) setClasses(data);
        } catch (error) {
            console.error('Error reloading classes:', error);
        }
    };

    const reloadTeachers = async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/teachers`);
            if (!response.ok) return;
            const data = await response.json();
            const teachersData = data.value && Array.isArray(data.value)
                ? data.value
                : Array.isArray(data)
                    ? data
                    : [];
            setTeachers(teachersData);
        } catch (error) {
            console.error('Error reloading teachers:', error);
        }
    };

    useRealtimeSync(['classes', 'students', 'enrollments', 'classrooms'], reloadClasses);
    useRealtimeSync(['teachers'], reloadTeachers);

    // Fetch classes from the database
    useEffect(() => {
        const fetchClasses = async () => {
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

                const response = await fetch(`${API_BASE_URL}/classes`, {
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.message || 'Failed to fetch classes');
                }

                const data = await response.json();
                console.log('Classes fetched from API:', data);
                console.log('Sample class structure:', data[0]);
                setClasses(data);
            } catch (error) {
                console.error('Error fetching classes:', error);
                setSnackbar({
                    open: true,
                    message: error.message || 'Error fetching classes',
                    severity: 'error',
                });
            }
        };

        fetchClasses();
    }, []);

    const handleTogglePhysicalLiveClasses = async (cls, nextEnabled) => {
        const previousVal = Boolean(cls.allow_physical_live_classes);
        setClasses((prev) =>
            prev.map((c) =>
                c.class_id === cls.class_id ? { ...c, allow_physical_live_classes: nextEnabled } : c
            )
        );
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(
                `${API_BASE_URL}/classes/${encodeURIComponent(cls.class_id)}/lms/protection-settings`,
                {
                    method: 'PUT',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ allow_physical_live_classes: nextEnabled }),
                }
            );
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Failed to update live class permission');
            setSnackbar({
                open: true,
                message: `Online live classes ${nextEnabled ? 'enabled' : 'disabled'} for physical students in ${cls.class_name || cls.subject}.`,
                severity: 'success',
            });
        } catch (err) {
            setClasses((prev) =>
                prev.map((c) =>
                    c.class_id === cls.class_id ? { ...c, allow_physical_live_classes: previousVal } : c
                )
            );
            setSnackbar({
                open: true,
                message: err.message || 'Failed to update live class setting',
                severity: 'error',
            });
        }
    };

    const handleUpdateMaterialAccessPolicy = async (cls, field, nextMode) => {
        const fallback = field === 'online_material_access' ? 'download' : 'view';
        const previousVal = cls[field] || fallback;
        setClasses((prev) =>
            prev.map((c) =>
                c.class_id === cls.class_id ? { ...c, [field]: nextMode } : c
            )
        );
        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const res = await fetch(
                `${API_BASE_URL}/classes/${encodeURIComponent(cls.class_id)}/lms/protection-settings`,
                {
                    method: 'PUT',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ [field]: nextMode }),
                }
            );
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Failed to update material access setting');
            const studentGroup = field === 'online_material_access' ? 'Online students' : 'Physical students';
            const modeLabel =
                nextMode === 'download'
                    ? 'View & Download'
                    : nextMode === 'view'
                        ? 'View Only'
                        : 'Disabled (No View / Download)';
            setSnackbar({
                open: true,
                message: `${studentGroup} post-purchase access set to "${modeLabel}" for ${cls.class_name || cls.subject}.`,
                severity: 'success',
            });
        } catch (err) {
            setClasses((prev) =>
                prev.map((c) =>
                    c.class_id === cls.class_id ? { ...c, [field]: previousVal } : c
                )
            );
            setSnackbar({
                open: true,
                message: err.message || 'Failed to update material access setting',
                severity: 'error',
            });
        }
    };

    const handleOpenDialog = (classData = null) => {
        if (classData) {
            setSelectedClass(classData);
            setFormData({
                classId: classData.class_id || '',
                al_year: classData.al_year || new Date().getFullYear(),
                subject: classData.subject || '',
                class_type: classData.class_type || '',
                teacher_name: classData.teacher_name || '',
                teacher_id: classData.teacher_id || '',
                class_fees: classData.class_fees || '',
                whatsapp_number: classData.whatsapp_number || '',
                online_material_access: classData.online_material_access || 'download',
                physical_material_access: classData.physical_material_access || 'view',
                schedule: classData.schedule || { slots: [] },
                cover_image: classData.cover_image || '',
                status: classData.status || 'active',
            });
        } else {
            setSelectedClass(null);
            setFormData({
                classId: generateClassId(),
                al_year: new Date().getFullYear(),
                subject: '',
                class_type: '',
                teacher_name: '',
                teacher_id: '',
                class_fees: '',
                whatsapp_number: '',
                online_material_access: 'download',
                physical_material_access: 'view',
                schedule: {
                    slots: []
                },
                cover_image: '',
                status: 'active',
            });
        }
        
        // Clear all validation errors
        setErrors({
            classId: '',
            al_year: '',
            subject: '',
            class_type: '',
            teacher_name: '',
            class_fees: '',
            schedule: '',
            cover_image: ''
        });
        
        setOpenDialog(true);
    };

    const handleCloseDialog = () => {
        setOpenDialog(false);
        setSelectedClass(null);
        setFormData({
            classId: generateClassId(),
            al_year: new Date().getFullYear(),
            subject: '',
            class_type: '',
            teacher_name: '',
            teacher_id: '',
            class_fees: '',
            whatsapp_number: '',
            online_material_access: 'download',
            physical_material_access: 'view',
            schedule: {
                slots: []
            },
            cover_image: '',
            status: 'active',
        });
        // Clear all validation errors
        setErrors({
            classId: '',
            al_year: '',
            subject: '',
            class_type: '',
            teacher_name: '',
            class_fees: '',
            schedule: '',
            cover_image: ''
        });
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        
        // Update form data
            setFormData(prev => ({
                ...prev,
            [name]: value
        }));

        // Real-time validation
        const error = validateField(name, value);
        setErrors(prev => ({
                ...prev,
            [name]: error
            }));
    };

    const handleDayChange = (day, startTime, endTime) => {
        console.log('handleDayChange called:', { day, startTime, endTime });
        
        const updatedSlots = [...formData.schedule.slots];
        const existingSlotIndex = updatedSlots.findIndex(slot => slot.day === day);

            if (existingSlotIndex >= 0) {
            // Update existing slot with new times
            const existingSlot = updatedSlots[existingSlotIndex];
            const updatedSlot = {
                ...existingSlot,
                startTime: startTime !== undefined ? startTime : existingSlot.startTime,
                endTime: endTime !== undefined ? endTime : existingSlot.endTime
            };
            
            // Only remove if both times are empty
            if (!updatedSlot.startTime && !updatedSlot.endTime) {
                updatedSlots.splice(existingSlotIndex, 1);
            } else {
                updatedSlots[existingSlotIndex] = updatedSlot;
            }
        } else {
            // Create new slot if at least one time is provided
            if (startTime || endTime) {
                const newSlot = { 
                    day, 
                    startTime: startTime || '', 
                    endTime: endTime || '' 
                };
                updatedSlots.push(newSlot);
            }
        }

        const updatedSchedule = { ...formData.schedule, slots: updatedSlots };
        console.log('Updated schedule:', updatedSchedule);
        
        setFormData(prev => ({
                ...prev,
            schedule: updatedSchedule
        }));

        // Validate schedule
        const scheduleError = validateSchedule(updatedSchedule);
        setErrors(prev => ({
            ...prev,
            schedule: scheduleError
        }));
    };

    const handleRemoveTimeSlot = (day) => {
        setFormData(prev => ({
            ...prev,
            schedule: {
                ...prev.schedule,
                slots: prev.schedule.slots.filter(slot => slot.day !== day)
            }
        }));
    };

    const formatSchedule = (schedule) => {
        if (!schedule || !schedule.slots || schedule.slots.length === 0) return '';
        return schedule.slots.map(slot =>
            `${slot.day} (${slot.startTime} - ${slot.endTime})`
        ).join(', ');
    };

    const validateForm = () => {
        const newErrors = {};
        let isValid = true;

        // Validate all fields
        const fieldsToValidate = [
            'classId', 'al_year', 'subject', 'class_type', 'teacher_name', 
            'class_fees', 'schedule', 'cover_image'
        ];

        fieldsToValidate.forEach(field => {
            const error = validateField(field, formData[field]);
            newErrors[field] = error;
            if (error) {
                isValid = false;
            }
        });

        setErrors(newErrors);

        if (!isValid) {
            const errorMessages = Object.values(newErrors).filter(error => error);
            setSnackbar({
                open: true,
                message: `Please fix the following errors: ${errorMessages.join(', ')}`,
                severity: 'error'
            });
        }

        return isValid;
    };

    const handleSubmit = async () => {
        try {
            const isValid = validateForm();
            if (!isValid) {
                return;
            }

            const url = selectedClass
                ? `${API_BASE_URL}/classes/${selectedClass.class_id}`
                : `${API_BASE_URL}/classes`;

            const method = selectedClass ? 'PUT' : 'POST';

            // Format the data to match backend expectations
            const formattedData = {
                class_id: formData.classId,
                al_year: parseInt(formData.al_year),
                subject: formData.subject,
                class_type: formData.class_type,
                teacher_id: formData.teacher_id,
                teacher_name: formData.teacher_name,
                class_fees: parseFloat(formData.class_fees) || 0,
                whatsapp_number: (formData.whatsapp_number || '').trim(),
                online_material_access: formData.online_material_access || 'download',
                physical_material_access: formData.physical_material_access || 'view',
                schedule: formData.schedule,
                cover_image: formData.cover_image,
                status: formData.status
            };

            console.log('Sending data to server:', formattedData);

            const response = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify(formattedData)
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Failed to save class');
            }

            const data = await response.json();

            if (selectedClass) {
                setClasses((prev) =>
                    prev.map((cls) =>
                        cls.class_id === selectedClass.class_id ? { ...cls, ...data.class } : cls
                    )
                );
                setSnackbar({
                    open: true,
                    message: 'Class updated successfully',
                    severity: 'success',
                });
            } else {
                setClasses((prev) => [...prev, data.class]);
                setSnackbar({
                    open: true,
                    message: 'Class added successfully',
                    severity: 'success',
                });
            }
            handleCloseDialog();
        } catch (error) {
            console.error('Error saving class:', error);
            setSnackbar({
                open: true,
                message: error.message || 'Error saving class',
                severity: 'error',
            });
        }
    };

    const handleDelete = async (classId, className) => {
        // Open confirmation dialog
        setDeleteConfirmDialog({ open: true, classId, className });
    };

    const confirmDelete = async () => {
        const { classId } = deleteConfirmDialog;
        
        try {
            console.log('Attempting to delete class with ID:', classId);
            console.log('Current classes before deletion:', classes);
            
            const token = localStorage.getItem('token');
            if (!token) {
                throw new Error('No authentication token found');
            }

            const response = await fetch(`${API_BASE_URL}/classes/${classId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Failed to delete class');
            }

            console.log('Class deleted from backend successfully');
            
            setClasses((prev) => {
                console.log('Previous classes state:', prev);
                const filtered = prev.filter((cls) => 
                    cls.id !== classId && cls.class_id !== classId
                );
                console.log('Filtered classes state:', filtered);
                return filtered;
            });
            
            setSnackbar({
                open: true,
                message: 'Class deleted successfully',
                severity: 'success',
            });
        } catch (error) {
            console.error('Error deleting class:', error);
            setSnackbar({
                open: true,
                message: error.message || 'Error deleting class',
                severity: 'error',
            });
        } finally {
            // Close confirmation dialog
            setDeleteConfirmDialog({ open: false, classId: null, className: '' });
        }
    };

    const cancelDelete = () => {
        setDeleteConfirmDialog({ open: false, classId: null, className: '' });
    };

    const handleAssignClassroom = (classData) => {
        setClassroomAssignmentDialog({ open: true, classData });
    };

    const handleCloseClassroomDialog = () => {
        setClassroomAssignmentDialog({ open: false, classData: null });
    };

    const handleClassroomAssigned = (result) => {
        setSnackbar({
            open: true,
            message: 'Classroom assigned successfully! Notifications sent to all recipients.',
            severity: 'success'
        });
        // Refresh classes to show updated classroom info
        reloadClasses();
    };

    const handleReleaseClassroom = async (classData) => {
        try {
            const response = await fetch(`http://localhost:5000/api/classroom-assignments/release/${classData.class_id}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({
                    reason: 'Manually released by admin'
                })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Failed to release classroom');
            }

            const result = await response.json();
            
            setSnackbar({
                open: true,
                message: `Classroom ${classData.classroom} released successfully!`,
                severity: 'success'
            });
            
            reloadClasses(); // Refresh the classes list
        } catch (error) {
            console.error('Error releasing classroom:', error);
            setSnackbar({
                open: true,
                message: error.message || 'Failed to release classroom',
                severity: 'error'
            });
        }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'active':
                return 'success';
            case 'inactive':
                return 'error';
            default:
                return 'default';
        }
    };

    const getTeacherName = (teacherId) => {
        const teacher = teachers.find((t) => t.id === teacherId);
        return teacher ? teacher.name : 'Not Assigned';
    };

    const handleImageUpload = async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            setSnackbar({
                open: true,
                message: 'Please select a valid image file (JPG, PNG, WEBP).',
                severity: 'warning',
            });
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            setSnackbar({
                open: true,
                message: 'Image must be smaller than 10MB.',
                severity: 'warning',
            });
            return;
        }

        const uploadBody = new FormData();
        uploadBody.append('image', file);

        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`${API_BASE_URL}/classes/upload-cover`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
                body: uploadBody,
            });

            const data = await response.json();
            if (!response.ok || !data.imageUrl) {
                throw new Error(data.message || 'Failed to upload image');
            }

            setFormData((prev) => ({
                ...prev,
                cover_image: data.imageUrl,
            }));
            setSnackbar({
                open: true,
                message: 'Cover image uploaded successfully',
                severity: 'success',
            });
        } catch (error) {
            console.error('Error uploading image:', error);
            setSnackbar({
                open: true,
                message: error.message || 'Error uploading image',
                severity: 'error',
            });
        } finally {
            event.target.value = '';
        }
    };

    const commonTextFieldStyles = {
        '& .MuiOutlinedInput-root': {
            color: darkMode ? '#ffffff' : '#2c3e50',
            '& fieldset': {
                borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : 'rgba(0, 0, 0, 0.23)',
            },
            '&:hover fieldset': {
                borderColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)',
            },
            '&.Mui-focused fieldset': {
                borderColor: theme.palette.primary.main,
            },
        },
        '& .MuiInputLabel-root': {
            color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
            '&.Mui-focused': {
                color: theme.palette.primary.main,
            },
        },
    };

    const commonSelectStyles = {
        color: darkMode ? '#ffffff' : '#2c3e50',
        '& .MuiOutlinedInput-notchedOutline': {
            borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : 'rgba(0, 0, 0, 0.23)',
        },
        '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)',
        },
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: theme.palette.primary.main,
        },
        '& .MuiSelect-icon': {
            color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
        },
        '&.Mui-disabled': {
            color: darkMode ? 'rgba(255, 255, 255, 0.38)' : 'rgba(0, 0, 0, 0.38)',
            '& .MuiOutlinedInput-notchedOutline': {
                borderColor: darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)',
            },
            '& .MuiSelect-icon': {
                color: darkMode ? 'rgba(255, 255, 255, 0.38)' : 'rgba(0, 0, 0, 0.38)',
            },
        },
    };

    const commonMenuItemStyles = {
        color: darkMode ? '#ffffff' : '#2c3e50',
        '&:hover': {
            backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)',
        },
        '&.Mui-selected': {
            backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.16)' : 'rgba(0, 0, 0, 0.08)',
            '&:hover': {
                backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.24)' : 'rgba(0, 0, 0, 0.12)',
            },
        },
        '&.Mui-disabled': {
            color: darkMode ? 'rgba(255, 255, 255, 0.38)' : 'rgba(0, 0, 0, 0.38)',
        },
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
                        <ClassHeaderIcon sx={{ color: '#FFFFFF', fontSize: { xs: 24, sm: 28 } }} />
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
                            {selectedTeacherKey
                                ? `${classes.find((c) => String(c.teacher_id || c.teacher_name || 'unassigned') === selectedTeacherKey)?.teacher_name || 'Teacher'}'s Classes`
                                : t('classes.title')}
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                color: darkMode ? '#94A3B8' : '#64748B',
                                fontSize: { xs: '0.875rem', sm: '0.95rem' },
                            }}
                        >
                            {selectedTeacherKey
                                ? 'Manage classes, schedules, fees, and classrooms for this teacher'
                                : 'Select a teacher card first to view and manage their classes'}
                        </Typography>
                    </Box>
                </Box>
                <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
                    {selectedTeacherKey && (
                        <Button
                            variant="outlined"
                            startIcon={<ArrowBackIcon />}
                            onClick={() => {
                                setSelectedTeacherKey(null);
                                setSelectedClassType('all');
                                setSearchQuery('');
                            }}
                            sx={{
                                borderRadius: '12px',
                                px: 2.25,
                                py: 1.15,
                                textTransform: 'none',
                                fontWeight: 700,
                                borderColor: 'var(--org-primary, #4F46E5)',
                                color: 'var(--org-primary, #4F46E5)',
                                whiteSpace: 'nowrap',
                            }}
                        >
                            Back to Teachers
                        </Button>
                    )}
                    <Button
                        variant="contained"
                        startIcon={<AddIcon />}
                        onClick={() => handleOpenDialog()}
                        sx={{
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                            color: '#FFFFFF',
                            alignSelf: { xs: 'stretch', sm: 'center' },
                            borderRadius: '12px',
                            px: 3,
                            py: 1.25,
                            fontSize: '0.95rem',
                            fontWeight: 700,
                            textTransform: 'none',
                            boxShadow: '0 6px 18px var(--org-primary-border, rgba(79, 70, 229, 0.35))',
                            '&:hover': {
                                background: 'var(--org-primary-dark, #4338CA)',
                                transform: 'translateY(-1px)',
                                boxShadow: '0 8px 22px var(--org-primary-border, rgba(79, 70, 229, 0.45))',
                            },
                            transition: 'all 0.2s ease',
                        }}
                    >
                        {t('classes.addButton')}
                    </Button>
                </Box>
            </Box>
            {/* Search & Filter Bar */}
            <Paper
                elevation={0}
                sx={{
                    p: { xs: 2, sm: 2.5 },
                    mb: 3,
                    backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                    borderRadius: '16px',
                    border: '1px solid var(--org-card-border, #E2E8F0)',
                    boxShadow: darkMode
                        ? '0 8px 24px rgba(0, 0, 0, 0.25)'
                        : '0 4px 20px rgba(15, 23, 42, 0.04)',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                    <SearchIcon sx={{ color: 'var(--org-primary, #4F46E5)', fontSize: 20 }} />
                    <Typography
                        variant="subtitle1"
                        sx={{
                            fontWeight: 700,
                            color: darkMode ? '#F8FAFC' : '#0F172A',
                        }}
                    >
                        Search Classes
                    </Typography>
                </Box>
                <Grid container spacing={2} alignItems="center">
                    <Grid item xs={12} md={6}>
                        <TextField
                            fullWidth
                            size="small"
                            placeholder="Search by class ID, subject, teacher, type, or A/L year..."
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
                                        <IconButton size="small" onClick={() => setSearchQuery('')} aria-label="Clear search">
                                            <ClearIcon sx={{ fontSize: 18, color: darkMode ? '#94A3B8' : '#64748B' }} />
                                        </IconButton>
                                    </InputAdornment>
                                ) : null,
                            }}
                            sx={{
                                '& .MuiOutlinedInput-root': {
                                    borderRadius: '12px',
                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                    color: darkMode ? '#F8FAFC' : '#0F172A',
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
                    <Grid item xs={12} sm={6} md={3}>
                        <FormControl fullWidth size="small">
                            <InputLabel sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>Subject</InputLabel>
                            <Select
                                label="Subject"
                                value={subjectFilter}
                                onChange={(e) => setSubjectFilter(e.target.value)}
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
                                {Array.from(new Set([...orgSubjects, ...classes.map((c) => c.subject).filter(Boolean)])).map((subj) => (
                                    <MenuItem key={subj} value={subj}>{subj}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={6} md={3}>
                        <FormControl fullWidth size="small">
                            <InputLabel sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>Status</InputLabel>
                            <Select
                                label="Status"
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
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
                                <MenuItem value="inactive">Inactive</MenuItem>
                            </Select>
                        </FormControl>
                    </Grid>
                </Grid>
            </Paper>

            {/* Card-based Teacher -> Class Display (Super Admin & Sub Admin) */}
            {(() => {
                const resolvePhotoUrl = (raw) => {
                    if (!raw) return '';
                    const clean = String(raw).replace(/\\/g, '/').trim();
                    if (!clean) return '';
                    if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('data:')) {
                        return clean;
                    }
                    return `http://localhost:5000/${clean.replace(/^\/+/, '')}`;
                };

                const normalizedQuery = searchQuery.trim().toLowerCase();
                const baseFilteredClasses = classes.filter((cls) => {
                    if (subjectFilter !== 'all' && cls.subject !== subjectFilter) return false;
                    if (statusFilter !== 'all' && String(cls.status || 'active').toLowerCase() !== statusFilter) return false;
                    return true;
                });

                // STEP 1: Display Teacher Cards first; clicking a teacher opens their classes
                if (!selectedTeacherKey) {
                    const teacherPhotoLookup = new Map(
                        (teachers || []).map((tr) => [
                            String(tr.id || tr.user_id || ''),
                            tr.profile_picture || tr.profile_image_path || null,
                        ])
                    );

                    const groupMap = new Map();
                    baseFilteredClasses.forEach((cls) => {
                        const key = String(cls.teacher_id || cls.teacher_name || 'unassigned');
                        if (!groupMap.has(key)) {
                            const photo =
                                cls.teacher_profile_picture ||
                                teacherPhotoLookup.get(String(cls.teacher_id || '')) ||
                                null;
                            groupMap.set(key, {
                                key,
                                teacherId: cls.teacher_id || '',
                                teacherName: cls.teacher_name || 'Assigned Teacher',
                                teacherProfilePicture: photo,
                                classes: [],
                                subjectsSet: new Set(),
                                classTypesSet: new Set(),
                                alYearsSet: new Set(),
                                activeCount: 0,
                            });
                        }
                        const g = groupMap.get(key);
                        if (!g.teacherProfilePicture && cls.teacher_profile_picture) {
                            g.teacherProfilePicture = cls.teacher_profile_picture;
                        }
                        g.classes.push(cls);
                        if (cls.subject) g.subjectsSet.add(cls.subject);
                        if (cls.class_type) g.classTypesSet.add(cls.class_type);
                        if (cls.al_year) g.alYearsSet.add(cls.al_year);
                        if (String(cls.status || 'active').toLowerCase() === 'active') {
                            g.activeCount += 1;
                        }
                    });

                    const teacherGroups = Array.from(groupMap.values())
                        .map((g) => ({
                            ...g,
                            subjects: Array.from(g.subjectsSet),
                            classTypes: Array.from(g.classTypesSet),
                            alYears: Array.from(g.alYearsSet),
                        }))
                        .filter((g) => {
                            if (!normalizedQuery) return true;
                            const teacherMatch = [g.teacherName, g.teacherId, ...g.subjects, ...g.classTypes]
                                .filter(Boolean)
                                .join(' ')
                                .toLowerCase()
                                .includes(normalizedQuery);
                            if (teacherMatch) return true;
                            return g.classes.some((cls) =>
                                [cls.class_id, cls.classId, cls.class_name, cls.subject, cls.class_type, cls.al_year]
                                    .filter(Boolean)
                                    .join(' ')
                                    .toLowerCase()
                                    .includes(normalizedQuery)
                            );
                        })
                        .sort((a, b) => String(a.teacherName).localeCompare(String(b.teacherName)));

                    return (
                        <Box
                            sx={{
                                display: 'grid',
                                gridTemplateColumns: {
                                    xs: '1fr',
                                    sm: 'repeat(2, 1fr)',
                                    md: 'repeat(3, 1fr)',
                                    lg: 'repeat(4, 1fr)',
                                },
                                gap: { xs: 2, sm: 2.5, md: 3 },
                                mt: 1,
                                pb: 3,
                            }}
                        >
                            {teacherGroups.length === 0 ? (
                                <Box
                                    sx={{
                                        gridColumn: '1 / -1',
                                        textAlign: 'center',
                                        py: { xs: 4, sm: 6, md: 8 },
                                        px: 2,
                                    }}
                                >
                                    <SchoolIcon sx={{ fontSize: { xs: '3rem', sm: '4rem' }, color: darkMode ? '#666' : '#ccc', mb: 2 }} />
                                    <Typography variant="h6" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a', mb: 1 }}>
                                        {classes.length === 0 ? 'No classes found' : 'No teachers or classes match your search'}
                                    </Typography>
                                    {classes.length > 0 && (
                                        <Button
                                            variant="outlined"
                                            size="small"
                                            onClick={() => {
                                                setSearchQuery('');
                                                setSubjectFilter('all');
                                                setStatusFilter('all');
                                            }}
                                            sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}
                                        >
                                            Clear Filters
                                        </Button>
                                    )}
                                </Box>
                            ) : (
                                teacherGroups.map((group) => {
                                    const photoUrl = resolvePhotoUrl(group.teacherProfilePicture);
                                    const initials =
                                        String(group.teacherName || 'T')
                                            .trim()
                                            .split(/\s+/)
                                            .slice(0, 2)
                                            .map((p) => p.charAt(0).toUpperCase())
                                            .join('') || 'T';

                                    return (
                                        <Card
                                            key={group.key}
                                            elevation={0}
                                            onClick={() => {
                                                setSelectedTeacherKey(group.key);
                                                setSelectedClassType('all');
                                                setSearchQuery('');
                                            }}
                                            sx={{
                                                backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                                                borderRadius: '16px',
                                                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                                                boxShadow: darkMode
                                                    ? '0 8px 24px rgba(0, 0, 0, 0.28)'
                                                    : '0 4px 20px rgba(15, 23, 42, 0.05)',
                                                transition: 'all 0.25s ease',
                                                cursor: 'pointer',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                justifyContent: 'space-between',
                                                overflow: 'hidden',
                                                '&:hover': {
                                                    transform: 'translateY(-4px)',
                                                    boxShadow: darkMode
                                                        ? '0 14px 32px rgba(0, 0, 0, 0.4)'
                                                        : '0 12px 28px var(--org-primary-soft, rgba(79, 70, 229, 0.14))',
                                                    borderColor: darkMode
                                                        ? 'var(--org-primary-light, #818CF8)'
                                                        : 'var(--org-primary, #4F46E5)',
                                                },
                                            }}
                                        >
                                            {/* Full-bleed Teacher Photo Header */}
                                            <Box
                                                sx={{
                                                    position: 'relative',
                                                    height: { xs: '150px', sm: '170px', md: '180px' },
                                                    background: photoUrl
                                                        ? '#0F172A'
                                                        : darkMode
                                                            ? 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-dark, #3730A3) 100%)'
                                                            : 'linear-gradient(135deg, var(--org-primary, #0284C7) 0%, var(--org-primary-light, #38BDF8) 100%)',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    overflow: 'hidden',
                                                }}
                                            >
                                                {photoUrl ? (
                                                    <>
                                                        <img
                                                            src={photoUrl}
                                                            alt={group.teacherName}
                                                            style={{
                                                                width: '100%',
                                                                height: '100%',
                                                                objectFit: 'cover',
                                                                objectPosition: 'center 20%',
                                                                display: 'block',
                                                            }}
                                                        />
                                                        <Box
                                                            sx={{
                                                                position: 'absolute',
                                                                inset: 0,
                                                                background:
                                                                    'linear-gradient(180deg, rgba(15, 23, 42, 0.28) 0%, rgba(15, 23, 42, 0) 45%, rgba(15, 23, 42, 0.22) 100%)',
                                                                pointerEvents: 'none',
                                                            }}
                                                        />
                                                    </>
                                                ) : (
                                                    <Avatar
                                                        sx={{
                                                            width: 72,
                                                            height: 72,
                                                            fontSize: '1.6rem',
                                                            fontWeight: 800,
                                                            backgroundColor: 'rgba(255, 255, 255, 0.22)',
                                                            color: '#FFFFFF',
                                                            border: '3px solid rgba(255, 255, 255, 0.75)',
                                                        }}
                                                    >
                                                        {initials}
                                                    </Avatar>
                                                )}
                                                <Chip
                                                    label={`${group.classes.length} ${group.classes.length === 1 ? 'Class' : 'Classes'}`}
                                                    size="small"
                                                    sx={{
                                                        position: 'absolute',
                                                        top: 12,
                                                        right: 12,
                                                        backgroundColor: 'rgba(15, 23, 42, 0.62)',
                                                        backdropFilter: 'blur(6px)',
                                                        color: '#FFFFFF',
                                                        fontWeight: 700,
                                                        fontSize: '0.74rem',
                                                    }}
                                                />
                                            </Box>

                                            <Box sx={{ p: { xs: 2, sm: 2.25 }, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                                <Box>
                                                    {group.teacherId && (
                                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600, display: 'block', mb: 0.4 }}>
                                                            {group.teacherId}
                                                        </Typography>
                                                    )}
                                                    <Typography variant="h6" sx={{ color: darkMode ? '#F8FAFC' : '#0F172A', fontWeight: 800, lineHeight: 1.25, mb: 1.25 }}>
                                                        {group.teacherName}
                                                    </Typography>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 1.25 }}>
                                                        <SchoolIcon sx={{ fontSize: '1rem', color: 'var(--org-primary, #4F46E5)' }} />
                                                        <Typography variant="body2" sx={{ color: darkMode ? '#E2E8F0' : '#334155', fontWeight: 600 }}>
                                                            {group.subjects.length > 0 ? group.subjects.join(', ') : 'Assigned Teacher'}
                                                        </Typography>
                                                    </Box>
                                                    <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mb: 1.5 }}>
                                                        {group.classTypes.map((ct) => (
                                                            <Chip
                                                                key={ct}
                                                                label={ct}
                                                                size="small"
                                                                sx={{
                                                                    backgroundColor: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#F1F5F9',
                                                                    color: darkMode ? '#E2E8F0' : '#334155',
                                                                    fontWeight: 600,
                                                                    fontSize: '0.73rem',
                                                                }}
                                                            />
                                                        ))}
                                                        {group.alYears.map((yr) => (
                                                            <Chip
                                                                key={yr}
                                                                label={`A/L ${yr}`}
                                                                size="small"
                                                                sx={{
                                                                    backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                                                    color: 'var(--org-primary, #4F46E5)',
                                                                    fontWeight: 600,
                                                                    fontSize: '0.73rem',
                                                                }}
                                                            />
                                                        ))}
                                                    </Box>
                                                    <Typography variant="caption" sx={{ color: '#10B981', fontWeight: 700, display: 'block', mb: 2 }}>
                                                        {group.activeCount} Active {group.activeCount === 1 ? 'Class' : 'Classes'}
                                                    </Typography>
                                                </Box>
                                                <Button
                                                    fullWidth
                                                    size="small"
                                                    variant="contained"
                                                    endIcon={<ArrowForwardIcon sx={{ fontSize: 16 }} />}
                                                    sx={{
                                                        py: 0.9,
                                                        borderRadius: '10px',
                                                        textTransform: 'none',
                                                        fontWeight: 700,
                                                        fontSize: '0.82rem',
                                                        background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                                        color: 'var(--org-primary-text, #FFFFFF)',
                                                    }}
                                                >
                                                    View Classes
                                                </Button>
                                            </Box>
                                        </Card>
                                    );
                                })
                            )}
                        </Box>
                    );
                }

                // STEP 2: Teacher selected -> display that teacher's class cards
                const teacherScopedClasses = baseFilteredClasses.filter(
                    (cls) => String(cls.teacher_id || cls.teacher_name || 'unassigned') === selectedTeacherKey
                );
                const availableTypes = [...new Set(teacherScopedClasses.map((c) => c.class_type).filter(Boolean))];

                const filteredClasses = teacherScopedClasses.filter((cls) => {
                    if (selectedClassType !== 'all' && cls.class_type !== selectedClassType) return false;
                    if (!normalizedQuery) return true;
                    const haystack = [
                        cls.class_id,
                        cls.classId,
                        cls.class_name,
                        cls.subject,
                        cls.teacher_name,
                        cls.class_type,
                        cls.al_year,
                        cls.status,
                    ]
                        .filter(Boolean)
                        .join(' ')
                        .toLowerCase();
                    return haystack.includes(normalizedQuery);
                });

                return (
            <Box>
                {availableTypes.length > 1 && (
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2.5 }}>
                        <Chip
                            label={`All Types (${teacherScopedClasses.length})`}
                            onClick={() => setSelectedClassType('all')}
                            color={selectedClassType === 'all' ? 'primary' : 'default'}
                            variant={selectedClassType === 'all' ? 'filled' : 'outlined'}
                            sx={{ fontWeight: 700, borderRadius: '10px' }}
                        />
                        {availableTypes.map((ct) => {
                            const count = teacherScopedClasses.filter((c) => c.class_type === ct).length;
                            return (
                                <Chip
                                    key={ct}
                                    label={`${ct} (${count})`}
                                    onClick={() => setSelectedClassType(ct)}
                                    color={selectedClassType === ct ? 'primary' : 'default'}
                                    variant={selectedClassType === ct ? 'filled' : 'outlined'}
                                    sx={{ fontWeight: 700, borderRadius: '10px' }}
                                />
                            );
                        })}
                    </Box>
                )}
            <Box sx={{ 
                display: 'grid', 
                gridTemplateColumns: { 
                    xs: '1fr', 
                    sm: 'repeat(2, 1fr)', 
                    md: 'repeat(3, 1fr)', 
                    lg: 'repeat(4, 1fr)' 
                },
                gap: { xs: 2, sm: 2.5, md: 3 },
                mt: 1,
                pb: 3,
            }}>
                {filteredClasses.length === 0 ? (
                    <Box sx={{ 
                        gridColumn: '1 / -1',
                        textAlign: 'center',
                        py: { xs: 4, sm: 6, md: 8 },
                        px: 2
                    }}>
                        <SchoolIcon sx={{ 
                            fontSize: { xs: '3rem', sm: '4rem', md: '5rem' },
                            color: darkMode ? '#666' : '#ccc',
                            mb: 2
                        }} />
                        <Typography variant="h6" sx={{ 
                            color: darkMode ? '#b0b0b0' : '#546e7a',
                            mb: 1
                        }}>
                            {classes.length === 0 ? 'No classes found' : 'No classes match your search'}
                        </Typography>
                        <Typography variant="body2" sx={{ 
                            color: darkMode ? '#888' : '#999',
                            mb: classes.length > 0 ? 2 : 0,
                        }}>
                            {classes.length === 0
                                ? 'Create your first class to get started'
                                : 'Try adjusting your search query or filters'}
                        </Typography>
                        {classes.length > 0 && (
                            <Button
                                variant="outlined"
                                size="small"
                                onClick={() => {
                                    setSearchQuery('');
                                    setSubjectFilter('all');
                                    setStatusFilter('all');
                                }}
                                sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}
                            >
                                Clear Filters
                            </Button>
                        )}
                    </Box>
                ) : (
                    filteredClasses.map((cls) => (
                        <Card
                            key={cls.id}
                            sx={{
                                backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                                borderRadius: '16px',
                                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                                boxShadow: darkMode 
                                    ? '0 8px 24px rgba(0, 0, 0, 0.28)' 
                                    : '0 4px 20px rgba(15, 23, 42, 0.05)',
                                transition: 'all 0.25s ease',
                                cursor: 'pointer',
                                '&:hover': {
                                    transform: 'translateY(-4px)',
                                    boxShadow: darkMode 
                                        ? '0 14px 32px rgba(0, 0, 0, 0.4)' 
                                        : '0 12px 28px var(--org-primary-soft, rgba(79, 70, 229, 0.12))',
                                    borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                },
                                overflow: 'hidden',
                            }}
                            onClick={() => handleOpenDialog(cls)}
                        >
                            {/* Card Header with Cover Image */}
                            <Box sx={{
                                position: 'relative',
                                height: { xs: '120px', sm: '140px', md: '160px' },
                                background: cls.cover_image 
                                    ? `linear-gradient(rgba(0,0,0,0.3), rgba(0,0,0,0.3)), url(${cls.cover_image})`
                                    : darkMode 
                                        ? 'linear-gradient(135deg, var(--org-primary, #4F46E5), var(--org-primary-dark, #4338CA))'
                                        : 'linear-gradient(135deg, var(--org-primary, #4F46E5), var(--org-primary-light, #6366F1))',
                                backgroundSize: 'cover',
                                backgroundPosition: 'center',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}>
                                {!cls.cover_image && (
                                    <SchoolIcon sx={{ 
                                        fontSize: { xs: '2rem', sm: '2.5rem', md: '3rem' },
                                        color: '#ffffff'
                                    }} />
                                )}
                                
                                {/* Status Badge */}
                                <Chip
                                    label={String(cls.status || '')}
                                    color={cls.status === 'active' ? 'success' : 'default'}
                                    size="small"
                                    sx={{
                                        position: 'absolute',
                                        top: 12,
                                        right: 12,
                                        backgroundColor: cls.status === 'active' 
                                            ? 'rgba(76, 175, 80, 0.9)' 
                                            : 'rgba(158, 158, 158, 0.9)',
                                        color: '#ffffff',
                                        fontWeight: 600,
                                        fontSize: '0.75rem',
                                    }}
                                />
                            </Box>

                            {/* Card Content */}
                            <Box sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
                                {/* Class ID */}
                                <Typography variant="caption" sx={{ 
                                    color: darkMode ? '#888' : '#666',
                                    fontWeight: 500,
                                    display: 'block',
                                    mb: 0.5
                                }}>
                                    {String(cls.class_id || '')}
                                </Typography>

                                {/* Class Name */}
                                <Typography variant="h6" sx={{ 
                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                    fontWeight: 700,
                                    mb: 1,
                                    lineHeight: 1.2,
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    display: '-webkit-box',
                                    WebkitLineClamp: 2,
                                    WebkitBoxOrient: 'vertical',
                                }}>
                                    {String(cls.class_name || 'N/A')}
                                </Typography>

                                {/* Class Type */}
                                <Chip
                                    label={String(cls.class_type || 'N/A')}
                                    size="small"
                                    sx={{
                                        backgroundColor: darkMode ? '#333' : '#f5f5f5',
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                        fontWeight: 500,
                                        mb: 1.5,
                                        fontSize: '0.75rem',
                                    }}
                                />

                                {/* Class Details */}
                                <Box sx={{ mb: 2 }}>
                                    {/* Teacher */}
                                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                                        <GroupIcon sx={{ 
                                            fontSize: '1rem', 
                                            color: darkMode ? '#888' : '#666',
                                            mr: 1
                                        }} />
                                        <Typography variant="body2" sx={{ 
                                            color: darkMode ? '#ffffff' : '#2c3e50',
                                            fontWeight: 500,
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                        }}>
                                            {String(cls.teacher_name || 'N/A')}
                                        </Typography>
                                    </Box>

                                    {/* Subject */}
                                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                                        <SchoolIcon sx={{ 
                                            fontSize: '1rem', 
                                            color: darkMode ? '#888' : '#666',
                                            mr: 1
                                        }} />
                                        <Typography variant="body2" sx={{ 
                                            color: darkMode ? '#ffffff' : '#2c3e50',
                                            fontWeight: 500,
                                        }}>
                                            {String(cls.subject || 'N/A')}
                                        </Typography>
                                    </Box>

                                    {/* Class Fees */}
                                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                                        <AttachMoneyIcon sx={{ 
                                            fontSize: '1rem', 
                                            color: darkMode ? '#888' : '#666',
                                            mr: 1
                                        }} />
                                        <Typography variant="body2" sx={{ 
                                            color: darkMode ? '#ffffff' : '#2c3e50',
                                            fontWeight: 500,
                                        }}>
                                            LKR {parseFloat(cls.class_fees || 0).toFixed(2)}
                                        </Typography>
                                    </Box>

                                    {/* Payment WhatsApp Number */}
                                    {cls.whatsapp_number && (
                                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                                            <WhatsAppIcon sx={{ fontSize: '1rem', color: '#25D366', mr: 1 }} />
                                            <Typography variant="body2" sx={{ color: darkMode ? '#86EFAC' : '#15803D', fontWeight: 600, fontSize: '0.82rem' }}>
                                                WhatsApp: {cls.whatsapp_number}
                                            </Typography>
                                        </Box>
                                    )}

                                    {/* Schedule */}
                                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                                        <ScheduleIcon sx={{ 
                                            fontSize: '1rem', 
                                            color: darkMode ? '#888' : '#666',
                                            mr: 1
                                        }} />
                                        <Typography variant="body2" sx={{ 
                                            color: darkMode ? '#b0b0b0' : '#666',
                                            fontSize: '0.8rem',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            display: '-webkit-box',
                                            WebkitLineClamp: 2,
                                            WebkitBoxOrient: 'vertical',
                                        }}>
                                            {formatSchedule(cls.schedule) || 'No schedule set'}
                                        </Typography>
                                    </Box>

                                    {/* Classroom */}
                                    {cls.classroom && (
                                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                                            <RoomIcon sx={{ 
                                                fontSize: '1rem', 
                                                color: darkMode ? '#888' : '#666',
                                                mr: 1
                                            }} />
                                            <Typography variant="body2" sx={{ 
                                                color: darkMode ? '#4caf50' : '#4caf50',
                                                fontSize: '0.8rem',
                                                fontWeight: 500,
                                            }}>
                                                {cls.classroom} - {cls.building} ({cls.floor})
                                            </Typography>
                                        </Box>
                                    )}

                                    {/* Physical Students Online Live Class Access Toggle (Super Admin & Sub Admin) */}
                                    <Box
                                        sx={{
                                            mt: 1.25,
                                            px: 1.25,
                                            py: 0.65,
                                            borderRadius: '10px',
                                            backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#F8FAFC',
                                            border: `1px solid ${darkMode ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}`,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: 1,
                                        }}
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <Typography variant="caption" sx={{ fontWeight: 700, color: darkMode ? '#CBD5E1' : '#334155' }}>
                                            Physical Live Access
                                        </Typography>
                                        <Tooltip
                                            title={
                                                cls.allow_physical_live_classes
                                                    ? 'Physical students are allowed to join online live classes'
                                                    : 'Physical students cannot join online live classes (click to enable)'
                                            }
                                        >
                                            <Switch
                                                size="small"
                                                color="success"
                                                checked={Boolean(cls.allow_physical_live_classes)}
                                                onChange={(e) => handleTogglePhysicalLiveClasses(cls, e.target.checked)}
                                            />
                                        </Tooltip>
                                    </Box>

                                    {/* Post-Purchase Material Access Settings (Online vs Physical Students) */}
                                    <Box
                                        sx={{
                                            mt: 1,
                                            p: 1.15,
                                            borderRadius: '10px',
                                            backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#F8FAFC',
                                            border: `1px solid ${darkMode ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}`,
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: 0.75,
                                        }}
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <Typography variant="caption" sx={{ fontWeight: 800, color: darkMode ? '#94A3B8' : '#475569', fontSize: '0.68rem', letterSpacing: '0.03em' }}>
                                            MATERIAL ACCESS AFTER PURCHASE
                                        </Typography>
                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                                            <Typography variant="caption" sx={{ fontWeight: 700, color: darkMode ? '#93C5FD' : '#1D4ED8' }}>
                                                Online
                                            </Typography>
                                            <Select
                                                size="small"
                                                value={cls.online_material_access || 'download'}
                                                onChange={(e) => handleUpdateMaterialAccessPolicy(cls, 'online_material_access', e.target.value)}
                                                sx={{
                                                    minWidth: 132,
                                                    height: 28,
                                                    fontSize: '0.72rem',
                                                    fontWeight: 700,
                                                    borderRadius: '8px',
                                                    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                                }}
                                            >
                                                <MenuItem value="download" sx={{ fontSize: '0.78rem' }}>View &amp; Download</MenuItem>
                                                <MenuItem value="view" sx={{ fontSize: '0.78rem' }}>View Only</MenuItem>
                                                <MenuItem value="none" sx={{ fontSize: '0.78rem', color: 'error.main' }}>Disabled (No View / Download)</MenuItem>
                                            </Select>
                                        </Box>
                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                                            <Typography variant="caption" sx={{ fontWeight: 700, color: darkMode ? '#FCD34D' : '#B45309' }}>
                                                Physical
                                            </Typography>
                                            <Select
                                                size="small"
                                                value={cls.physical_material_access || 'view'}
                                                onChange={(e) => handleUpdateMaterialAccessPolicy(cls, 'physical_material_access', e.target.value)}
                                                sx={{
                                                    minWidth: 132,
                                                    height: 28,
                                                    fontSize: '0.72rem',
                                                    fontWeight: 700,
                                                    borderRadius: '8px',
                                                    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                                }}
                                            >
                                                <MenuItem value="view" sx={{ fontSize: '0.78rem' }}>View Only</MenuItem>
                                                <MenuItem value="download" sx={{ fontSize: '0.78rem' }}>View &amp; Download</MenuItem>
                                                <MenuItem value="none" sx={{ fontSize: '0.78rem', color: 'error.main' }}>Disabled (No View / Download)</MenuItem>
                                            </Select>
                                        </Box>
                                    </Box>
                                </Box>

                                {/* Action Buttons */}
                                <Box sx={{ 
                                    display: 'flex', 
                                    gap: 1,
                                    flexDirection: 'column',
                                    pt: 1,
                                    borderTop: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`
                                }}>
                                    {/* First Row - View, Edit, Delete */}
                                    <Box sx={{ 
                                        display: 'flex', 
                                        gap: 1,
                                        justifyContent: 'space-between'
                                    }}>
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            startIcon={<ViewIcon />}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleOpenDialog(cls);
                                            }}
                                            sx={{
                                                flex: 1,
                                                fontSize: '0.75rem',
                                                py: 0.5,
                                                borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                                color: darkMode ? '#A5B4FC' : 'var(--org-primary, #4F46E5)',
                                                '&:hover': {
                                                    borderColor: darkMode ? '#A5B4FC' : 'var(--org-primary-dark, #4338CA)',
                                                    backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.16))' : 'var(--org-primary-soft, rgba(79, 70, 229, 0.06))',
                                                }
                                            }}
                                        >
                                            View
                                        </Button>
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            startIcon={<EditIcon />}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleOpenDialog(cls);
                                            }}
                                            sx={{
                                                flex: 1,
                                                fontSize: '0.75rem',
                                                py: 0.5,
                                                borderColor: darkMode ? '#4caf50' : '#4caf50',
                                                color: darkMode ? '#4caf50' : '#4caf50',
                                                '&:hover': {
                                                    borderColor: darkMode ? '#388e3c' : '#388e3c',
                                                    backgroundColor: darkMode ? 'rgba(76, 175, 80, 0.1)' : 'rgba(76, 175, 80, 0.04)',
                                                }
                                            }}
                                        >
                                            Edit
                                        </Button>
                                        <IconButton
                                            size="small"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleDelete(cls.class_id || cls.id, cls.class_name || 'N/A');
                                            }}
                                            sx={{
                                                color: '#d32f2f',
                                                '&:hover': {
                                                    backgroundColor: 'rgba(211, 47, 47, 0.1)',
                                                }
                                            }}
                                        >
                                            <DeleteIcon sx={{ fontSize: '1.2rem' }} />
                                        </IconButton>
                                    </Box>

                                    {/* Second Row - Classroom Actions */}
                                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                        <Button
                                            size="small"
                                            variant="contained"
                                            startIcon={<RoomIcon />}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleAssignClassroom(cls);
                                            }}
                                            sx={{
                                                fontSize: '0.75rem',
                                                py: 0.5,
                                                backgroundColor: '#ff9800',
                                                color: '#ffffff',
                                                '&:hover': {
                                                    backgroundColor: '#f57c00',
                                                }
                                            }}
                                        >
                                            {cls.classroom ? 'Change Classroom' : 'Assign Classroom'}
                                        </Button>
                                        
                                        {cls.classroom && (
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                startIcon={<CancelIcon />}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleReleaseClassroom(cls);
                                                }}
                                                sx={{
                                                    fontSize: '0.75rem',
                                                    py: 0.5,
                                                    borderColor: '#f44336',
                                                    color: '#f44336',
                                                    '&:hover': {
                                                        borderColor: '#d32f2f',
                                                        backgroundColor: 'rgba(244, 67, 54, 0.04)',
                                                    }
                                                }}
                                            >
                                                Release Classroom
                                            </Button>
                                        )}
                                    </Box>
                                </Box>
                            </Box>
                        </Card>
                    ))
                )}
            </Box>
            </Box>
                );
            })()}

            <SuperAdminFormDialog
                        open={openDialog}
                        onClose={handleCloseDialog}
                title={selectedClass ? 'Edit Class' : 'Add New Class'}
                isEdit={!!selectedClass}
                onSave={handleSubmit}
                onCancel={handleCloseDialog}
                saveText={selectedClass ? 'Update Class' : 'Add Class'}
                icon={<SchoolIcon />}
            >
                            <Box sx={{
                                display: 'flex',
                                gap: 3,
                                mt: 2,
                            }}>
                                {/* Left Section */}
                                <Box sx={{ flex: 1 }}>
                                    <Box
                                        sx={{
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            gap: 2,
                                            mb: 3,
                                            p: 2,
                                            border: `1px dashed ${darkMode ? 'rgba(148, 163, 184, 0.3)' : '#CBD5E1'}`,
                                            backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                            borderRadius: '12px',
                                        }}
                                    >
                                        {formData.cover_image ? (
                                            <Box
                                                component="img"
                                                src={
                                                    formData.cover_image.startsWith('http')
                                                        ? formData.cover_image
                                                        : `http://localhost:5000${formData.cover_image}`
                                                }
                                                alt="Class Cover"
                                                sx={{
                                                    width: '100%',
                                                    maxHeight: 200,
                                                    objectFit: 'contain',
                                                    borderRadius: '10px',
                                                    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                                                    border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0'}`,
                                                }}
                                            />
                                        ) : (
                                            <Avatar
                                                sx={{
                                                    width: 88,
                                                    height: 88,
                                                    bgcolor: darkMode ? 'var(--org-primary-soft, rgba(99, 102, 241, 0.16))' : 'var(--org-primary-soft, #EEF2FF)',
                                                    color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                                }}
                                            >
                                                <SchoolIcon sx={{ fontSize: 40 }} />
                                            </Avatar>
                                        )}
                                        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', justifyContent: 'center' }}>
                                            <Button
                                                variant="outlined"
                                                component="label"
                                                startIcon={<ImageIcon />}
                                                sx={{
                                                    color: darkMode ? '#A5B4FC' : 'var(--org-primary, #4F46E5)',
                                                    borderColor: darkMode ? 'var(--org-primary-border, rgba(129, 140, 248, 0.45))' : 'var(--org-primary-border, #C7D2FE)',
                                                    borderRadius: '10px',
                                                    textTransform: 'none',
                                                    fontWeight: 600,
                                                    '&:hover': {
                                                        borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                                        backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.12))' : 'var(--org-primary-soft, #EEF2FF)',
                                                    },
                                                }}
                                            >
                                                {formData.cover_image ? 'Change Cover Image' : 'Upload Cover Image'}
                                                <input
                                                    type="file"
                                                    hidden
                                                    accept="image/*"
                                                    onChange={handleImageUpload}
                                                />
                                            </Button>
                                            {formData.cover_image && (
                                                <Button
                                                    variant="text"
                                                    color="error"
                                                    onClick={() => setFormData((prev) => ({ ...prev, cover_image: '' }))}
                                                    sx={{ textTransform: 'none', fontWeight: 600 }}
                                                >
                                                    Remove
                                                </Button>
                                            )}
                                        </Box>
                                    </Box>

                                    <TextField
                                        fullWidth
                                        label="Class ID"
                                        name="classId"
                                        value={formData.classId}
                                        onChange={handleInputChange}
                                        disabled={!!selectedClass}
                                error={!!errors.classId}
                                helperText={errors.classId}
                                        sx={{ ...commonTextFieldStyles, mb: 3 }} // Add margin bottom
                                    />

                            <FormControl fullWidth sx={{ mt: 2 }} error={!!errors.al_year}>
                                        <InputLabel
                                            sx={{
                                                color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
                                                '&.Mui-focused': {
                                                    color: theme.palette.primary.main,
                                                },
                                            }}
                                        >
                                            A/L Year
                                        </InputLabel>
                                        <Select
                                            name="al_year"
                                            value={formData.al_year}
                                            onChange={handleInputChange}
                                            label="A/L Year"
                                            sx={commonSelectStyles}
                                            MenuProps={{
                                                PaperProps: {
                                                    sx: {
                                                        backgroundColor: darkMode ? '#1E293B' : '#ffffff',
                                                        '& .MuiMenuItem-root': {
                                                            color: darkMode ? '#ffffff' : '#2c3e50',
                                                        },
                                                        '& .MuiMenuItem-root:hover': {
                                                            backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)',
                                                        },
                                                        '& .MuiMenuItem-root.Mui-selected': {
                                                            backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.16)' : 'rgba(0, 0, 0, 0.08)',
                                                        },
                                                        '& .MuiMenuItem-root.Mui-selected:hover': {
                                                            backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.24)' : 'rgba(0, 0, 0, 0.12)',
                                                        },
                                                    },
                                                },
                                            }}
                                        >
                                            {alYearOptions.map((year) => (
                                                <MenuItem key={year} value={year} sx={commonMenuItemStyles}>
                                                    {year}
                                                </MenuItem>
                                            ))}
                                        </Select>
                                {errors.al_year && (
                                    <FormHelperText sx={{ color: '#f44336' }}>
                                        {errors.al_year}
                                    </FormHelperText>
                                )}
                                    </FormControl>
                                </Box>

                                <Divider
                                    orientation="vertical"
                                    flexItem
                                    sx={{
                                        borderColor: darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)',
                                        borderWidth: '2px',
                                        backgroundColor: 'transparent',
                                        '&::before, &::after': {
                                            borderColor: darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)',
                                            borderWidth: '2px',
                                            backgroundColor: 'transparent'
                                        }
                                    }}
                                />

                                {/* Right Section */}
                                <Box sx={{ flex: 1 }}>
                                    <FormControl fullWidth sx={{ mb: 2 }}>
                                        <InputLabel
                                        sx={{
                                                color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
                                                '&.Mui-focused': {
                                                    color: theme.palette.primary.main,
                                                },
                                            }}
                                        >
                                            Teacher
                                        </InputLabel>
                                        <Select
                                            value={formData.teacher_id || ''}
                                            onChange={(e) => {
                                                const teacherId = e.target.value;
                                                const selectedTeacher = teachers.find(t => t.id === teacherId);
                                                console.log('Teacher selected:', selectedTeacher);
                                                
                                            setFormData(prev => ({
                                                ...prev,
                                                    teacher_id: teacherId,
                                                    teacher_name: selectedTeacher ? selectedTeacher.name : '',
                                                    subject: selectedTeacher ? selectedTeacher.subjects : ''
                                                }));
                                                
                                                // Validate teacher name
                                                const teacherError = validateTeacher(selectedTeacher ? selectedTeacher.name : '');
                                                setErrors(prev => ({
                                                    ...prev,
                                                    teacher_name: teacherError
                                            }));
                                        }}
                                            label="Teacher"
                                            error={!!errors.teacher_name}
                                        sx={{
                                                ...commonSelectStyles,
                                                '& .MuiSelect-select': {
                                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                                    backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.05)' : 'transparent',
                                            },
                                            }}
                                            MenuProps={{
                                                PaperProps: {
                                                    sx: {
                                                backgroundColor: darkMode ? '#1E293B' : '#ffffff',
                                                        '& .MuiMenuItem-root': {
                                                color: darkMode ? '#ffffff' : '#2c3e50',
                                            },
                                                        '& .MuiMenuItem-root:hover': {
                                                    backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)',
                                                },
                                                },
                                            },
                                        }}
                                        >
                                            <MenuItem value="">
                                                <em>Select a teacher</em>
                                            </MenuItem>
                                            {teachers.map((teacher) => (
                                                <MenuItem key={teacher.id} value={teacher.id}>
                                                    {teacher.name} - {teacher.subjects}
                                                </MenuItem>
                                            ))}
                                        </Select>
                                        {errors.teacher_name && (
                                            <FormHelperText error>{errors.teacher_name}</FormHelperText>
                                        )}
                                    </FormControl>

                            <FormControl fullWidth sx={{ mt: 2 }} error={!!errors.subject}>
                                        <InputLabel
                                            sx={{
                                                color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
                                                '&.Mui-focused': {
                                                    color: theme.palette.primary.main,
                                                },
                                                '&.Mui-disabled': {
                                                    color: darkMode ? 'rgba(255, 255, 255, 0.38)' : 'rgba(0, 0, 0, 0.38)',
                                                },
                                            }}
                                        >
                                            Subject
                                        </InputLabel>
                                        <Select
                                            name="subject"
                                            value={formData.subject}
                                            onChange={handleInputChange}
                                            label="Subject"
                                            disabled={!!formData.teacher_name}
                                            sx={{
                                                ...commonSelectStyles,
                                                '& .MuiSelect-select': {
                                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                                    backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.05)' : 'transparent',
                                                },
                                                '&.Mui-disabled': {
                                                    backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                                                    '& .MuiSelect-select': {
                                                        color: darkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)',
                                                        WebkitTextFillColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)',
                                                    },
                                                },
                                            }}
                                            MenuProps={{
                                                PaperProps: {
                                                    sx: {
                                                        backgroundColor: darkMode ? '#1E293B' : '#ffffff',
                                                        '& .MuiMenuItem-root': {
                                                            color: darkMode ? '#ffffff' : '#2c3e50',
                                                        },
                                                        '& .MuiMenuItem-root:hover': {
                                                            backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)',
                                                        },
                                                        '& .MuiMenuItem-root.Mui-selected': {
                                                            backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.16)' : 'rgba(0, 0, 0, 0.08)',
                                                        },
                                                        '& .MuiMenuItem-root.Mui-selected:hover': {
                                                            backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.24)' : 'rgba(0, 0, 0, 0.12)',
                                                        },
                                                    },
                                                },
                                                anchorOrigin: {
                                                    vertical: 'bottom',
                                                    horizontal: 'left',
                                                },
                                                transformOrigin: {
                                                    vertical: 'top',
                                                    horizontal: 'left',
                                                },
                                            }}
                                        >
                                            {subjectOptions.map((subject) => (
                                                <MenuItem
                                                    key={subject}
                                                    value={subject}
                                                    sx={commonMenuItemStyles}
                                                >
                                                    {subject}
                                                </MenuItem>
                                            ))}
                                        </Select>
                                {errors.subject && (
                                    <FormHelperText sx={{ color: '#f44336' }}>
                                        {errors.subject}
                                    </FormHelperText>
                                )}
                                    </FormControl>

                            <FormControl fullWidth sx={{ mt: 2 }} error={!!errors.class_type}>
                                        <InputLabel
                                            sx={{
                                                color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
                                                '&.Mui-focused': {
                                                    color: theme.palette.primary.main,
                                                },
                                            }}
                                        >
                                            Class Type
                                        </InputLabel>
                                        <Select
                                            name="class_type"
                                            value={formData.class_type}
                                            onChange={handleInputChange}
                                            label="Class Type"
                                            sx={commonSelectStyles}
                                            MenuProps={{
                                                PaperProps: {
                                                    sx: {
                                                        backgroundColor: darkMode ? '#1E293B' : '#ffffff',
                                                        '& .MuiMenuItem-root': {
                                                            color: darkMode ? '#ffffff' : '#2c3e50',
                                                        },
                                                        '& .MuiMenuItem-root:hover': {
                                                            backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)',
                                                        },
                                                        '& .MuiMenuItem-root.Mui-selected': {
                                                            backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.16)' : 'rgba(0, 0, 0, 0.08)',
                                                        },
                                                        '& .MuiMenuItem-root.Mui-selected:hover': {
                                                            backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.24)' : 'rgba(0, 0, 0, 0.12)',
                                                        },
                                                    },
                                                },
                                            }}
                                        >
                                            {classTypeOptions.map((classType) => (
                                                <MenuItem key={classType} value={classType} sx={commonMenuItemStyles}>
                                                    {classType}
                                                </MenuItem>
                                            ))}
                                        </Select>
                                {errors.class_type && (
                                    <FormHelperText sx={{ color: '#f44336' }}>
                                        {errors.class_type}
                                    </FormHelperText>
                                )}
                                    </FormControl>

                                    <TextField
                                        fullWidth
                                        label={`Class Fees (${orgCurrency})`}
                                        name="class_fees"
                                        type="number"
                                        value={formData.class_fees}
                                        onChange={handleInputChange}
                                        error={!!errors.class_fees}
                                        helperText={errors.class_fees}
                                        inputProps={{
                                            min: 0,
                                            step: 0.01,
                                            placeholder: "0.00"
                                        }}
                                        sx={{ 
                                            ...commonTextFieldStyles, 
                                            mt: 2,
                                            '& input[type="number"]::-webkit-inner-spin-button, & input[type="number"]::-webkit-outer-spin-button': {
                                                opacity: 1,
                                            },
                                        }}
                                    />

                                    <TextField
                                        fullWidth
                                        label="WhatsApp Number for Bank Slips (Optional)"
                                        name="whatsapp_number"
                                        value={formData.whatsapp_number || ''}
                                        onChange={handleInputChange}
                                        placeholder="e.g., 0771234567 or +94771234567"
                                        helperText="Students can send bank transfer slips directly to this class WhatsApp number"
                                        InputProps={{
                                            startAdornment: (
                                                <InputAdornment position="start">
                                                    <WhatsAppIcon sx={{ color: '#25D366' }} />
                                                </InputAdornment>
                                            ),
                                        }}
                                        sx={{
                                            ...commonTextFieldStyles,
                                            mt: 2,
                                            '& .MuiOutlinedInput-root fieldset': {
                                                borderColor: 'rgba(37, 211, 102, 0.5)',
                                            },
                                        }}
                                    />

                                    {/* Material Access Policy After Purchase (Online vs Physical Students) */}
                                    <Box
                                        sx={{
                                            mt: 2,
                                            p: 1.75,
                                            borderRadius: '10px',
                                            border: 1,
                                            borderColor: darkMode ? 'rgba(148,163,184,0.22)' : '#CBD5E1',
                                            backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.45)' : '#F8FAFC',
                                        }}
                                    >
                                        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                            Post-Purchase Material Access Settings
                                        </Typography>
                                        <Typography variant="caption" sx={{ display: 'block', mb: 1.5, color: darkMode ? '#94A3B8' : '#64748B' }}>
                                            Choose separately whether Online and Physical students get View Only or View &amp; Download after buying a material.
                                        </Typography>
                                        <Grid container spacing={1.5}>
                                            <Grid item xs={12} sm={6}>
                                                <FormControl fullWidth size="small">
                                                    <InputLabel>Online Students Access</InputLabel>
                                                    <Select
                                                        name="online_material_access"
                                                        value={formData.online_material_access || 'download'}
                                                        label="Online Students Access"
                                                        onChange={handleInputChange}
                                                        sx={commonSelectStyles}
                                                    >
                                                        <MenuItem value="download">View &amp; Download</MenuItem>
                                                        <MenuItem value="view">View Only</MenuItem>
                                                        <MenuItem value="none">Disabled (No View / Download)</MenuItem>
                                                    </Select>
                                                </FormControl>
                                            </Grid>
                                            <Grid item xs={12} sm={6}>
                                                <FormControl fullWidth size="small">
                                                    <InputLabel>Physical Students Access</InputLabel>
                                                    <Select
                                                        name="physical_material_access"
                                                        value={formData.physical_material_access || 'view'}
                                                        label="Physical Students Access"
                                                        onChange={handleInputChange}
                                                        sx={commonSelectStyles}
                                                    >
                                                        <MenuItem value="view">View Only</MenuItem>
                                                        <MenuItem value="download">View &amp; Download</MenuItem>
                                                        <MenuItem value="none">Disabled (No View / Download)</MenuItem>
                                                    </Select>
                                                </FormControl>
                                            </Grid>
                                        </Grid>
                                    </Box>

                                    <Box sx={{
                                        mt: 2,
                                        p: 2,
                                        border: 1,
                                        borderColor: darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)',
                                        borderRadius: 1,
                                        backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                                    }}>
                                        <Typography variant="subtitle1" sx={{
                                            mb: 2,
                                            color: darkMode ? '#ffffff' : '#2c3e50',
                                            fontWeight: 500,
                                        }}>
                                            Schedule
                                        </Typography>
                                {errors.schedule && (
                                    <Typography variant="body2" sx={{ 
                                        color: '#f44336', 
                                        mb: 2, 
                                        fontSize: '0.875rem',
                                        fontStyle: 'italic'
                                    }}>
                                        ⚠️ {errors.schedule}
                                    </Typography>
                                )}
                                        {days.map((day) => {
                                            const daySlot = formData.schedule.slots.find(slot => slot.day === day);
                                            console.log(`Day ${day} slot:`, daySlot);
                                            return (
                                                <Box key={day} sx={{ mb: 2, p: 2, border: 1, borderColor: darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)', borderRadius: 1 }}>
                                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                                                        <Typography sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>{day}</Typography>
                                                        {daySlot && (
                                                            <IconButton
                                                                size="small"
                                                                onClick={() => handleRemoveTimeSlot(day)}
                                                                sx={{ color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)' }}
                                                            >
                                                                <DeleteIcon fontSize="small" />
                                                            </IconButton>
                                                        )}
                                                    </Box>
                                                    <Grid container spacing={1.5}>
                                                        <Grid item xs={12} sm={6}>
                                                            <TextField
                                                                fullWidth
                                                                label="Start Time"
                                                                type="time"
                                                                value={daySlot?.startTime || ''}
                                                                onChange={(e) => {
                                                                    handleDayChange(day, e.target.value, daySlot?.endTime || '');
                                                                }}
                                                                InputLabelProps={{ shrink: true }}
                                                                inputProps={{ step: 300 }}
                                                                sx={{
                                                                    ...commonTextFieldStyles,
                                                                    '& .MuiOutlinedInput-input': {
                                                                        px: 1.25,
                                                                        fontSize: '0.92rem',
                                                                    },
                                                                    '& input[type="time"]::-webkit-calendar-picker-indicator': {
                                                                        filter: darkMode ? 'invert(1)' : 'none',
                                                                        cursor: 'pointer',
                                                                        marginLeft: 0,
                                                                    },
                                                                }}
                                                            />
                                                        </Grid>
                                                        <Grid item xs={12} sm={6}>
                                                            <TextField
                                                                fullWidth
                                                                label="End Time"
                                                                type="time"
                                                                value={daySlot?.endTime || ''}
                                                                onChange={(e) => {
                                                                    handleDayChange(day, daySlot?.startTime || '', e.target.value);
                                                                }}
                                                                InputLabelProps={{ shrink: true }}
                                                                inputProps={{ step: 300 }}
                                                                sx={{
                                                                    ...commonTextFieldStyles,
                                                                    '& .MuiOutlinedInput-input': {
                                                                        px: 1.25,
                                                                        fontSize: '0.92rem',
                                                                    },
                                                                    '& input[type="time"]::-webkit-calendar-picker-indicator': {
                                                                        filter: darkMode ? 'invert(1)' : 'none',
                                                                        cursor: 'pointer',
                                                                        marginLeft: 0,
                                                                    },
                                                                }}
                                                            />
                                                        </Grid>
                                                    </Grid>
                                                </Box>
                                            );
                                        })}
                                    </Box>

                                    <FormControl fullWidth sx={{ mt: 2 }}>
                                        <InputLabel
                                            sx={{
                                                color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
                                                '&.Mui-focused': {
                                                    color: theme.palette.primary.main,
                                                },
                                                '&.Mui-disabled': {
                                                    color: darkMode ? 'rgba(255, 255, 255, 0.38)' : 'rgba(0, 0, 0, 0.38)',
                                                },
                                            }}
                                        >
                                            Status
                                        </InputLabel>
                                        <Select
                                            name="status"
                                            value={formData.status}
                                            onChange={handleInputChange}
                                            label="Status"
                                            sx={commonSelectStyles}
                                            MenuProps={{
                                                PaperProps: {
                                                    sx: {
                                                        backgroundColor: darkMode ? '#1E293B' : '#ffffff',
                                                    }
                                                }
                                            }}
                                        >
                                            <MenuItem value="active" sx={commonMenuItemStyles}>Active</MenuItem>
                                            <MenuItem value="inactive" sx={commonMenuItemStyles}>Inactive</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Box>
                            </Box>
            </SuperAdminFormDialog>

            {/* Enhanced Snackbar */}
                    <Snackbar
                        open={snackbar.open}
                        autoHideDuration={6000}
                        onClose={() => setSnackbar({ ...snackbar, open: false })}
                        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
                        sx={{
                            zIndex: 10010,
                            top: { xs: '72px !important', md: '82px !important' },
                            maxWidth: { xs: 'calc(100vw - 32px)', sm: 460 },
                        }}
                    >
                        <Alert
                            onClose={() => setSnackbar({ ...snackbar, open: false })}
                            severity={snackbar.severity}
                    variant="filled"
                    sx={{
                        width: '100%',
                        borderRadius: { xs: '8px', sm: '10px', md: '12px' },
                        fontSize: { xs: '0.85rem', sm: '0.9rem', md: '1rem' },
                        fontWeight: 500,
                        boxShadow: darkMode 
                            ? '0 4px 20px rgba(0,0,0,0.3)'
                            : '0 4px 20px rgba(0,0,0,0.1)',
                        zIndex: 9999, // Ensure Alert also has high z-index
                    }}
                        >
                            {snackbar.message}
                        </Alert>
                    </Snackbar>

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
                            Delete Class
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
                                Are you sure you want to delete <strong>"{deleteConfirmDialog.className}"</strong>?
                            </DialogContentText>
                            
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
                                    <li>Permanently remove the class from the system</li>
                                    <li>Cancel all student enrollments for this class</li>
                                    <li>Delete all class materials and resources</li>
                                    <li>Remove attendance records for this class</li>
                                    <li>Cancel any pending payments related to this class</li>
                                    <li>Delete all question papers and test results</li>
                                    <li>Remove class schedule and time slots</li>
                                    <li>Send notifications to enrolled students and teachers</li>
                                </Box>
                                <Typography variant="body2" sx={{ 
                                    color: '#d32f2f', 
                                    fontWeight: 600, 
                                    mt: 1,
                                    fontStyle: 'italic',
                                    fontSize: { xs: '0.8rem', sm: '0.85rem', md: '0.9rem' },
                                }}>
                                    ⚠️ This action cannot be undone and will affect all users associated with this class.
                                </Typography>
                            </Box>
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
                                Delete Class
                            </Button>
                        </DialogActions>
                    </Dialog>

                    {/* Classroom Assignment Dialog */}
                    <ClassroomAssignmentDialog
                        open={classroomAssignmentDialog.open}
                        onClose={handleCloseClassroomDialog}
                        classData={classroomAssignmentDialog.classData}
                        onAssign={handleClassroomAssigned}
                    />
        </Box>
    );
};

export default Class; 