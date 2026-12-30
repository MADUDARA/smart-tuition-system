import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
    Box,
    Paper,
    Typography,
    Button,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TablePagination,
    IconButton,
    TextField,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    useTheme,
    Stepper,
    Step,
    StepLabel,
    Avatar,
    Alert,
    Chip,
    DialogContentText,
    Autocomplete,
    CircularProgress,
    Grid,
} from '@mui/material';
import {
    Add as AddIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    Search as SearchIcon,
    Clear as ClearIcon,
    PhotoCamera as PhotoCameraIcon,
    Visibility as VisibilityIcon,
    VisibilityOff as VisibilityOffIcon,
    Download as DownloadIcon,
    AdminPanelSettings as TeacherAdminHeaderIcon,
    Send as SendIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../../context/ThemeContext';
import { useLanguage } from '../../../context/LanguageContext';
import genesisLogo from '../../../assets/logo/genesis-logo.svg';
import QRCode from 'qrcode';
import { useNotification } from '../../../context/NotificationContext';
import ImageUpload from '../../../components/ImageUpload';
import AdminIdCard from '../../../components/AdminIdCard';
import SuperAdminFormDialog from '../../../components/SuperAdminFormDialog';
import html2canvas from 'html2canvas';
import { SRI_LANKA_TOWN_DISTRICTS } from '../../../data/sriLankaLocations';

const countryCodes = [
    { code: '+94', flag: '🇱🇰', country: 'Sri Lanka' },
    { code: '+91', flag: '🇮🇳', country: 'India' },
    { code: '+880', flag: '🇧🇩', country: 'Bangladesh' },
    { code: '+977', flag: '🇳🇵', country: 'Nepal' },
    { code: '+95', flag: '🇲🇲', country: 'Myanmar' },
    { code: '+66', flag: '🇹🇭', country: 'Thailand' },
    { code: '+60', flag: '🇲🇾', country: 'Malaysia' },
    { code: '+65', flag: '🇸🇬', country: 'Singapore' },
    { code: '+62', flag: '🇮🇩', country: 'Indonesia' },
    { code: '+63', flag: '🇵🇭', country: 'Philippines' },
    { code: '+84', flag: '🇻🇳', country: 'Vietnam' },
    { code: '+855', flag: '🇰🇭', country: 'Cambodia' },
    { code: '+856', flag: '🇱🇦', country: 'Laos' },
    { code: '+673', flag: '🇧🇳', country: 'Brunei' },
    { code: '+670', flag: '🇹🇱', country: 'Timor-Leste' },
];

const countries = [
    'Sri Lanka',
    'India',
    'Bangladesh',
    'Nepal',
    'Myanmar',
    'Thailand',
    'Malaysia',
    'Singapore',
    'Indonesia',
    'Philippines',
    'Vietnam',
    'Cambodia',
    'Laos',
    'Brunei',
    'Timor-Leste',
];

const TeacherAdmin = () => {
    const theme = useTheme();
    const { darkMode } = useThemeContext();
    const { t } = useLanguage();
    const currentUser = (() => {
        try {
            return JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}');
        } catch {
            return {};
        }
    })();
    const isTeacherRole = currentUser?.role === 'teacher';
    const [teacherAdmins, setTeacherAdmins] = useState([]);


    const [loading, setLoading] = useState(true);
    const [openDialog, setOpenDialog] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [districtFilter, setDistrictFilter] = useState('all');
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [selectedTeacherAdmin, setSelectedTeacherAdmin] = useState(null);
    const [activeStep, setActiveStep] = useState(0);
    const [showPassword, setShowPassword] = useState(false);
    const [formData, setFormData] = useState({
        id: '',
        name: '',
        email: '',
        phone: '',
        countryCode: '+94',
        street: '',
        district: '',
        country: 'Sri Lanka',
        idCard: null,
        profileImage: null,
        password: 'password123',
    });
    const [idCardPreview, setIdCardPreview] = useState(null);
    const [sendingIdEmail, setSendingIdEmail] = useState(false);
    const [imagePreview, setImagePreview] = useState(null);
    const [imageKey, setImageKey] = useState(0);
    const [emailError, setEmailError] = useState('');
    const [nameError, setNameError] = useState('');
    const [phoneError, setPhoneError] = useState('');
    const { showNotification } = useNotification();
    const idCardRef = useRef(null);
    const [qrCodeUrl, setQrCodeUrl] = useState('');
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [teacherAdminToDelete, setTeacherAdminToDelete] = useState(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    useEffect(() => {
        const token = sessionStorage.getItem('token') || localStorage.getItem('token');
        if (!token) {
            console.error('No authentication token found');
            return;
        }
        fetchTeacherAdmins();
    }, []);

    useEffect(() => {
        console.log('imagePreview changed:', imagePreview);
    }, [imagePreview]);

    useEffect(() => {
        const generateQRCode = async () => {
            const addressComponents = [
                formData.street,
                formData.district,
                formData.country
            ].filter(Boolean);
            const formattedAddress = addressComponents.join(', ');
            const qrData = {
                id: formData.id,
                name: formData.name,
                email: formData.email,
                phone: formData.phone,
                address: formattedAddress,

            };
            try {
                const url = await QRCode.toDataURL(JSON.stringify(qrData), {
                    width: 240,
                    margin: 1,
                    color: {
                        dark: '#0F172A',
                        light: '#FFFFFF'
                    }
                });
                setQrCodeUrl(url);
            } catch (err) {
                setQrCodeUrl('');
            }
        };
        if (formData.id && formData.name) {
            generateQRCode();
        } else {
            setQrCodeUrl('');
        }
    }, [formData.id, formData.name, formData.email, formData.phone, formData.street, formData.district, formData.country]);

    const fetchTeacherAdmins = async () => {
        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            if (!token) {
                console.error('No authentication token found');
                setLoading(false);
                return;
            }

            console.log('Fetching teacher admins...');
            const response = await fetch('http://localhost:5000/api/teacher-admin', {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                if (response.status === 401 || response.status === 403) {
                    console.error('Authentication error');
                    // Handle authentication error (e.g., redirect to login)
                    return;
                }
                const errorData = await response.json();
                console.error('Error response:', errorData);
                throw new Error(errorData.message || 'Failed to fetch teacher admins');
            }

            const data = await response.json();
            console.log('Received teacher admins data:', data);

            if (!Array.isArray(data)) {
                console.error('Received data is not an array:', data);
                throw new Error('Invalid data format received from server');
            }

            setTeacherAdmins(data);
            setLoading(false);
        } catch (error) {
            console.error('Error fetching teacher admins:', error);
            setLoading(false);
            setTeacherAdmins([]); // Set empty array on error
            if (!error.message.includes('token')) {
                showNotification(error.message || 'Failed to fetch teacher admins. Please try again.', 'error');
            }
        }
    };





    const generateNextId = () => {
        if (teacherAdmins.length === 0) {
            return 'Gen_Teacher-admin_001';
        }

        const lastId = teacherAdmins
            .map(admin => String(admin.id))
            .filter(id => id && typeof id === 'string' && id.startsWith('Gen_Teacher-admin_'))
            .sort()
            .pop();

        if (!lastId) {
            return 'Gen_Teacher-admin_001';
        }

        const lastNumber = parseInt(lastId.split('_').pop());
        const nextNumber = lastNumber + 1;
        return `Gen_Teacher-admin_${nextNumber.toString().padStart(3, '0')}`;
    };

    const handleOpenDialog = (teacherAdmin = null) => {
        if (teacherAdmin) {
            setSelectedTeacherAdmin(teacherAdmin);
            
            // Parse address components (handles commas inside street addresses)
            const addressParts = (teacherAdmin.address || '').split(',').map(part => part.trim()).filter(Boolean);
            let street = '';
            let district = '';
            let country = 'Sri Lanka';
            if (addressParts.length >= 3) {
                country = addressParts[addressParts.length - 1];
                district = addressParts[addressParts.length - 2];
                street = addressParts.slice(0, -2).join(', ');
            } else if (addressParts.length === 2) {
                street = addressParts[0];
                district = addressParts[1];
            } else if (addressParts.length === 1) {
                street = addressParts[0];
            }

            setFormData({
                id: teacherAdmin.id,
                name: teacherAdmin.name,
                email: teacherAdmin.email,
                phone: teacherAdmin.phone || '',
                countryCode: teacherAdmin.countryCode || '+94',
                street: street,
                district: district,
                country: country,

                idCard: null,
                profileImage: null,
                password: '' // Don't show password when editing
            });
            const toUploadUrl = (rawPath) => {
                if (!rawPath) return null;
                if (/^https?:\/\//i.test(rawPath)) return rawPath;
                const clean = String(rawPath).replace(/\\/g, '/').replace(/^.*?(uploads\/)/i, '$1').replace(/^\/+/, '');
                return `http://localhost:5000/${clean}`;
            };
            setIdCardPreview(toUploadUrl(teacherAdmin.id_card_path));
            setImagePreview(toUploadUrl(teacherAdmin.profile_picture_path || teacherAdmin.profile_picture));
        } else {
            setSelectedTeacherAdmin(null);
            setFormData({
                id: generateNextId(),
                name: '',
                email: '',
                phone: '',
                countryCode: '+94',
                street: '',
                district: '',
                country: 'Sri Lanka',

                idCard: null,
                profileImage: null,
                password: 'password123'
            });
            setIdCardPreview(null);
            setImagePreview(null);
        }
        setOpenDialog(true);
    };

    const handleCloseDialog = () => {
        setOpenDialog(false);
        setSelectedTeacherAdmin(null);
        setActiveStep(0);
        setImagePreview(null);
        setIdCardPreview(null);
        setFormData({
            id: '',
            name: '',
            email: '',
            phone: '',
            countryCode: '+94',
            street: '',
            district: '',
            country: 'Sri Lanka',

            idCard: null,
            profileImage: null,
            password: 'password123',
        });
    };

    const handleNext = () => {
        if (activeStep === 0 && !validateForm()) {
            return;
        }
        setActiveStep((prevStep) => prevStep + 1);
    };

    const handleBack = () => {
        setActiveStep((prevStep) => prevStep - 1);
    };

    const validateGmail = (email) => {
        const gmailRegex = /^[a-zA-Z0-9._%+-]+@gmail\.com$/;
        return gmailRegex.test(email);
    };

    const validateName = (name) => {
        const nameRegex = /^[a-zA-Z\s.]*$/;
        return nameRegex.test(name);
    };

    const validatePhone = (phone) => {
        // Remove any spaces, dashes, or special characters
        const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
        
        // Sri Lankan phone number patterns:
        // Mobile with leading 0: 07XXXXXXXX (10 digits)
        // Mobile without leading 0 (with +94 selector): 7XXXXXXXX (9 digits)
        // Landline: 0XXXXXXXXX (10 digits) or [1-9]XXXXXXXX (9 digits)
        // International: +94XXXXXXXXX (12 digits starting with +94)
        const mobilePattern = /^07[0-9]{8}$/;
        const localNineDigitPattern = /^[1-9][0-9]{8}$/;
        const landlinePattern = /^0[1-9][0-9]{8}$/;
        const internationalPattern = /^\+94[0-9]{9}$/;
        
        return mobilePattern.test(cleanPhone) || 
               localNineDigitPattern.test(cleanPhone) ||
               landlinePattern.test(cleanPhone) || 
               internationalPattern.test(cleanPhone);
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;

        if (name === 'email') {
            if (!value) {
                setEmailError('Email is required');
            } else if (!validateGmail(value)) {
                setEmailError('Please enter a valid Gmail address');
            } else {
                setEmailError('');
            }
        }

        if (name === 'name') {
            if (!value) {
                setNameError('Name is required');
            } else if (!validateName(value)) {
                setNameError('Name can only contain letters, spaces, and dots');
            } else {
                setNameError('');
            }
        }

        if (name === 'phone') {
            if (!value) {
                setPhoneError('Phone number is required');
            } else if (!validatePhone(value)) {
                setPhoneError('Enter a valid phone number (e.g., 0703899355 or 703899355)');
            } else {
                setPhoneError('');
            }
        }



        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const handleImageChange = (event) => {
        const file = event.target.files[0];
        if (file) {
            setFormData(prev => ({ ...prev, profileImage: file }));
            const reader = new FileReader();
            reader.onloadend = () => setImagePreview(reader.result);
            reader.readAsDataURL(file);
        }
    };

    const handleRemoveImage = () => {
        setFormData(prev => ({ ...prev, profileImage: null }));
        setImagePreview(null);
    };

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
        if (!idCardRef.current) return;
        try {
            // Generate high-resolution image from the ID card DOM
            const canvas = await html2canvas(idCardRef.current, {
                backgroundColor: '#ffffff',
                scale: 2,
                useCORS: true,
                allowTaint: false,
            });
            const dataUrl = canvas.toDataURL('image/png', 0.95);
            const blob = await (await fetch(dataUrl)).blob();
            const file = new File([blob], 'id_card.png', { type: 'image/png' });
            // Save the file in formData for upload
            setFormData(prev => ({ ...prev, idCard: file }));
            setIdCardPreview(dataUrl);
            showNotification('ID Card image generated and ready to upload!', 'success');
        } catch (err) {
            showNotification('Failed to generate ID Card image', 'error');
        }
    };

    const handleSendIdCardEmail = async () => {
        if (!formData.email) {
            showNotification('Please enter a valid email address first.', 'warning');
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
                    allowTaint: false,
                });
                imageDataUrl = canvas.toDataURL('image/png', 0.95);
                const blob = await (await fetch(imageDataUrl)).blob();
                const file = new File([blob], 'id_card.png', { type: 'image/png' });
                setFormData(prev => ({ ...prev, idCard: file }));
                setIdCardPreview(imageDataUrl);
            }

            if (!imageDataUrl) {
                throw new Error('Could not generate ID card preview.');
            }

            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const response = await fetch('http://localhost:5000/api/users/send-id-card', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    email: formData.email,
                    name: formData.name || 'Teacher Administrator',
                    id: formData.id || 'Gen_Teacher-admin_XXX',
                    role: 'Teacher Administrator',
                    idCardImage: imageDataUrl,
                }),
            });

            const result = await response.json();
            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Failed to send ID card email.');
            }

            showNotification(`ID card sent to ${formData.email}`, 'success');
        } catch (error) {
            console.error('Error sending teacher admin ID card email:', error);
            showNotification(error.message || 'Failed to send ID card email.', 'error');
        } finally {
            setSendingIdEmail(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateForm()) {
            return;
        }

        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            if (!token) {
                throw new Error('No authentication token found');
            }

            const data = new FormData();
            data.append('name', formData.name);
            data.append('email', formData.email);
            if (!selectedTeacherAdmin || (formData.password && formData.password.trim())) {
                data.append('password', formData.password);
            }
            data.append('phone', formData.phone);
            
            // Format address components in the correct order
            const addressComponents = [
                formData.street,
                formData.district,
                formData.country
            ].filter(Boolean);
            const formattedAddress = addressComponents.join(', ');
            data.append('address', formattedAddress);
            


            if (formData.profileImage instanceof File) {
                data.append('profile_picture', formData.profileImage);
            }

            if (formData.idCard instanceof File) {
                data.append('id_card', formData.idCard);
            }

            const url = selectedTeacherAdmin
                ? `http://localhost:5000/api/teacher-admin/${selectedTeacherAdmin.id}`
                : 'http://localhost:5000/api/teacher-admin/register';

            const response = await fetch(url, {
                method: selectedTeacherAdmin ? 'PUT' : 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
                body: data
            });

            const result = await response.json();

            if (!response.ok) {
                // Check if the error is about an existing email
                if (result.existingRole) {
                    throw new Error(`Email already registered as ${result.existingRole}`);
                }
                throw new Error(result.message || 'Failed to save teacher admin');
            }

            await fetchTeacherAdmins();
            handleCloseDialog();
            showNotification(
                selectedTeacherAdmin 
                    ? 'Teacher admin updated successfully' 
                    : 'Teacher admin added successfully!',
                'success'
            );
        } catch (error) {
            console.error('Error saving teacher admin:', error);
            showNotification(error.message || 'Failed to save teacher admin. Please try again.', 'error');
        }
    };

    const handleDelete = async (id) => {
        const teacherAdmin = teacherAdmins.find(ta => ta.id === id);
        setTeacherAdminToDelete(teacherAdmin);
        setDeleteDialogOpen(true);
    };

    const confirmDelete = async () => {
        if (!teacherAdminToDelete) return;
        
        setDeleteLoading(true);
        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const response = await fetch(`http://localhost:5000/api/teacher-admin/${teacherAdminToDelete.id}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Failed to delete teacher admin');
            }

            const result = await response.json();
            const details = result.details || {};
            const summaryParts = [];
            if (details.reassignedClasses) summaryParts.push(`${details.reassignedClasses} classes reassigned`);
            if (details.reassignedMaterials) summaryParts.push(`${details.reassignedMaterials} materials reassigned`);
            if (details.notifiedTeachers) summaryParts.push(`${details.notifiedTeachers} teachers notified`);

            setDeleteDialogOpen(false);
            setTeacherAdminToDelete(null);
            await fetchTeacherAdmins();
            showNotification(
                summaryParts.length > 0
                    ? `Teacher admin deleted (${summaryParts.join(', ')})`
                    : 'Teacher admin deleted successfully',
                'success'
            );
        } catch (error) {
            console.error('Error deleting teacher admin:', error);
            showNotification(error.message || 'Failed to delete teacher admin. Please try again.', 'error');
        } finally {
            setDeleteLoading(false);
        }
    };

    const cancelDelete = () => {
        setDeleteDialogOpen(false);
        setTeacherAdminToDelete(null);
        setDeleteLoading(false);
    };

    const teacherAdminDistrictOptions = useMemo(() => {
        const set = new Set();
        teacherAdmins.forEach((ta) => {
            if (!ta.address) return;
            const parts = ta.address.split(',').map((p) => p.trim()).filter(Boolean);
            const dist = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
            if (dist) set.add(dist);
        });
        return Array.from(set).sort();
    }, [teacherAdmins]);

    const filteredTeacherAdmins = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return teacherAdmins.filter((teacherAdmin) => {
            const taStatus = String(teacherAdmin.teacherAdminDetail?.status || teacherAdmin.status || '').toLowerCase();
            if (statusFilter !== 'all' && taStatus !== statusFilter) return false;
            if (districtFilter !== 'all') {
                const addr = String(teacherAdmin.address || '').toLowerCase();
                if (!addr.includes(districtFilter.toLowerCase())) return false;
            }
            if (!q) return true;
            return (
                String(teacherAdmin.id || '').toLowerCase().includes(q) ||
                String(teacherAdmin.name || '').toLowerCase().includes(q) ||
                String(teacherAdmin.email || '').toLowerCase().includes(q) ||
                String(teacherAdmin.phone || '').toLowerCase().includes(q) ||
                String(teacherAdmin.address || '').toLowerCase().includes(q)
            );
        });
    }, [teacherAdmins, searchQuery, statusFilter, districtFilter]);

    const steps = ['Basic Information', 'ID Card'];

    const validateForm = () => {
        let isValid = true;

        if (!formData.name) {
            setNameError('Name is required');
            isValid = false;
        } else if (!validateName(formData.name)) {
            setNameError('Name can only contain letters, spaces, and dots');
            isValid = false;
        }

        if (!formData.email) {
            setEmailError('Email is required');
            isValid = false;
        } else if (!validateGmail(formData.email)) {
            setEmailError('Please enter a valid Gmail address');
            isValid = false;
        }

        if (!formData.phone) {
            setPhoneError('Phone number is required');
            isValid = false;
        } else if (!validatePhone(formData.phone)) {
            setPhoneError('Enter a valid phone number (e.g., 0703899355 or 703899355)');
            isValid = false;
        }

        if (!formData.street) {
            setFormData(prev => ({ ...prev, addressError: 'Street address is required' }));
            isValid = false;
        }

        return isValid;
    };

    const generateQRValue = () => {
        if (!formData) return '';
        const addressComponents = [
            formData.street,
            formData.district,
            formData.country
        ].filter(Boolean);
        const formattedAddress = addressComponents.join(', ');
        
        const qrData = {
            id: formData.id,
            name: formData.name,
            email: formData.email,
            phone: formData.phone,
            address: formattedAddress,

        };
        return JSON.stringify(qrData);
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
                        <TeacherAdminHeaderIcon sx={{ color: '#FFFFFF', fontSize: { xs: 24, sm: 28 } }} />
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
                            {t('teacherAdmin.title')}
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                color: darkMode ? '#94A3B8' : '#64748B',
                                fontSize: { xs: '0.875rem', sm: '0.95rem' },
                            }}
                        >
                            {isTeacherRole
                                ? "Manage your assigned Teacher's Admins — add, edit, or remove assistants for your classes"
                                : t('teacherAdmin.subtitle')}
                        </Typography>
                    </Box>
                </Box>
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
                    {t('teacherAdmin.addButton')}
                </Button>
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
                        {t('teacherAdmin.searchTitle')}
                    </Typography>
                </Box>
                <Grid container spacing={2} alignItems="center">
                    <Grid item xs={12} md={6}>
                        <TextField
                            fullWidth
                            size="small"
                            variant="outlined"
                            placeholder={t('teacherAdmin.searchPlaceholder')}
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
                    <Grid item xs={12} sm={6} md={3}>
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
                                <MenuItem value="pending">Pending</MenuItem>
                                <MenuItem value="rejected">Rejected</MenuItem>
                            </Select>
                        </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={6} md={3}>
                        <FormControl fullWidth size="small">
                            <InputLabel sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>District / Area</InputLabel>
                            <Select
                                label="District / Area"
                                value={districtFilter}
                                onChange={(e) => {
                                    setDistrictFilter(e.target.value);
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
                                <MenuItem value="all">All Districts</MenuItem>
                                {teacherAdminDistrictOptions.map((dist) => (
                                    <MenuItem key={dist} value={dist}>{dist}</MenuItem>
                                ))}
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
                                { key: 'ID', label: t('common.id') },
                                { key: 'Name', label: t('common.name') },
                                { key: 'Email', label: t('common.email') },
                                { key: 'Phone', label: t('common.phone') },
                                { key: 'Address', label: t('common.address') },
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
                                    colSpan={7} 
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
                        ) : filteredTeacherAdmins.length === 0 ? (
                            <TableRow>
                                <TableCell 
                                    colSpan={7} 
                                    align="center" 
                                    sx={{ 
                                        py: { xs: 3, sm: 4, md: 5 },
                                        fontSize: { xs: '0.9rem', sm: '1rem', md: '1.1rem' },
                                        color: darkMode ? '#b0b0b0' : '#546e7a',
                                    }}
                                >
                                    No teacher admins found
                                </TableCell>
                            </TableRow>
                        ) : (
                            filteredTeacherAdmins
                                .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                                .map((teacherAdmin) => (
                                <TableRow 
                                    key={teacherAdmin.id}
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
                                        {String(teacherAdmin.id || '')}
                                    </TableCell>
                                    <TableCell sx={{ 
                                        color: darkMode ? '#F8FAFC' : '#1E293B',
                                        fontWeight: 400,
                                        fontSize: '0.875rem',
                                        py: 1.75,
                                        px: { xs: 1, sm: 1.5, md: 2 },
                                    }}>
                                        {String(teacherAdmin.name || '')}
                                    </TableCell>
                                    <TableCell sx={{ 
                                        color: darkMode ? '#F8FAFC' : '#1E293B',
                                        fontWeight: 400,
                                        fontSize: '0.875rem',
                                        py: 1.75,
                                        px: { xs: 1, sm: 1.5, md: 2 },
                                        whiteSpace: 'nowrap',
                                    }}>
                                        {String(teacherAdmin.email || '')}
                                    </TableCell>
                                    <TableCell sx={{ 
                                        color: darkMode ? '#F8FAFC' : '#1E293B',
                                        fontWeight: 400,
                                        fontSize: '0.875rem',
                                        py: 1.75,
                                        px: { xs: 1, sm: 1.5, md: 2 },
                                        whiteSpace: 'nowrap',
                                    }}>
                                        {String(teacherAdmin.phone ? `${String(teacherAdmin.countryCode || '')} ${String(teacherAdmin.phone)}`.trim() : '-')}
                                    </TableCell>
                                    <TableCell sx={{ 
                                        color: darkMode ? '#F8FAFC' : '#1E293B',
                                        fontWeight: 400,
                                        fontSize: '0.875rem',
                                        py: 1.75,
                                        px: { xs: 1, sm: 1.5, md: 2 },
                                        maxWidth: '200px',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                    }}>
                                        {String(teacherAdmin.address || '-')}
                                    </TableCell>
                                    <TableCell sx={{ 
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                        py: { xs: 1, sm: 1.2, md: 1.5 },
                                        px: { xs: 1, sm: 1.5, md: 2 },
                                    }}>
                                        <Chip
                                            label={
                                                (teacherAdmin.teacherAdminDetail?.status ||
                                                 teacherAdmin.status ||
                                                 'Unknown').charAt(0).toUpperCase() +
                                                (teacherAdmin.teacherAdminDetail?.status ||
                                                 teacherAdmin.status ||
                                                 'Unknown').slice(1)
                                            }
                                            color={
                                                (teacherAdmin.teacherAdminDetail?.status || teacherAdmin.status) === 'active'
                                                    ? 'success'
                                                    : (teacherAdmin.teacherAdminDetail?.status || teacherAdmin.status) === 'pending'
                                                    ? 'warning'
                                                    : (teacherAdmin.teacherAdminDetail?.status || teacherAdmin.status) === 'rejected'
                                                    ? 'error'
                                                    : 'default'
                                            }
                                            size={window.innerWidth < 768 ? "small" : "medium"}
                                            sx={{
                                                fontSize: { xs: '0.7rem', sm: '0.75rem', md: '0.8rem' },
                                                height: { xs: '24px', sm: '28px', md: '32px' },
                                                fontWeight: 600,
                                                ...(!['active', 'pending', 'rejected'].includes(
                                                    teacherAdmin.teacherAdminDetail?.status || teacherAdmin.status
                                                ) && {
                                                    backgroundColor: darkMode ? 'rgba(148, 163, 184, 0.2)' : '#F1F5F9',
                                                    color: darkMode ? '#E2E8F0' : '#334155',
                                                }),
                                            }}
                                        />
                                    </TableCell>
                                    <TableCell align="center" sx={{ py: 1.75, borderColor: darkMode ? 'rgba(148, 163, 184, 0.12)' : '#E2E8F0' }}>
                                        <Box sx={{ 
                                            display: 'flex', 
                                            gap: 1, 
                                            justifyContent: 'center',
                                            flexWrap: 'wrap',
                                        }}>
                                            <IconButton 
                                                onClick={() => handleOpenDialog(teacherAdmin)} 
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
                                            <IconButton 
                                                onClick={() => handleDelete(teacherAdmin.id)} 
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
                                        </Box>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
                <TablePagination
                    component="div"
                    count={filteredTeacherAdmins.length}
                    page={page}
                    onPageChange={(event, newPage) => setPage(newPage)}
                    rowsPerPage={rowsPerPage}
                    onRowsPerPageChange={(event) => {
                        setRowsPerPage(parseInt(event.target.value, 10));
                        setPage(0);
                    }}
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

            <SuperAdminFormDialog
                open={openDialog}
                onClose={handleCloseDialog}
                title={selectedTeacherAdmin ? 'Edit Teacher Admin' : 'Add New Teacher Admin'}
                isEdit={!!selectedTeacherAdmin}
                onSave={handleSubmit}
                onCancel={handleCloseDialog}
                saveText={selectedTeacherAdmin ? 'Update' : 'Add Teacher Admin'}
                loading={loading}
                showStepperActions={true}
                onNext={handleNext}
                onBack={handleBack}
                canGoNext={activeStep < steps.length - 1}
                canGoBack={activeStep > 0}
                nextText="Next"
                backText="Back"
                showNotificationInfo={!selectedTeacherAdmin}
                notificationTitle="Automatic Notification"
                notificationMessage="When you add this teacher admin, a notification will be automatically sent to the Super Admin."
            >
                    <Stepper activeStep={activeStep} sx={{ mb: 3, mt: 2 }}>
                        {steps.map((label) => (
                            <Step key={label}>
                                <StepLabel
                                    sx={{
                                        '& .MuiStepLabel-label': {
                                            color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                        },
                                        '& .MuiStepLabel-label.Mui-active': {
                                            color: darkMode ? '#ffffff' : '#2c3e50',
                                        },
                                        '& .MuiStepLabel-label.Mui-completed': {
                                            color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                        },
                                        '& .MuiStepIcon-root': {
                                            color: darkMode ? 'rgba(255, 255, 255, 0.23)' : '#e0e0e0',
                                        },
                                        '& .MuiStepIcon-root.Mui-active': {
                                            color: 'var(--org-primary, #4F46E5)',
                                        },
                                        '& .MuiStepIcon-root.Mui-completed': {
                                            color: 'var(--org-primary, #4F46E5)',
                                        },
                                    }}
                                >
                                    {label}
                                </StepLabel>
                            </Step>
                        ))}
                    </Stepper>
                    {activeStep === 0 ? (
                        <Box component="form" onSubmit={handleSubmit} sx={{ mt: 2 }}>
                            <ImageUpload
                                imagePreview={imagePreview}
                                onImageChange={handleImageChange}
                                onRemoveImage={handleRemoveImage}
                                size={120}
                                variant="card"
                                label="Upload Profile Photo"
                                id="teacher-admin-dialog-profile-upload"
                            />
                            <TextField
                                fullWidth
                                label="ID"
                                name="id"
                                value={formData.id}
                                InputProps={{
                                    readOnly: true,
                                }}
                                sx={{
                                    mb: 2,
                                    '& .MuiOutlinedInput-root': {
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                        '& fieldset': {
                                            borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : '#e0e0e0',
                                        },
                                        '&:hover fieldset': {
                                            borderColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : '#bdbdbd',
                                        },
                                    },
                                    '& .MuiInputLabel-root': {
                                        color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                    },
                                }}
                            />
                            <TextField
                                fullWidth
                                label="Name"
                                name="name"
                                value={formData.name}
                                onChange={handleInputChange}
                                required
                                error={!!nameError}
                                helperText={nameError}
                                sx={{
                                    mb: 2,
                                    '& .MuiOutlinedInput-root': {
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                        '& fieldset': {
                                            borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : '#e0e0e0',
                                        },
                                        '&:hover fieldset': {
                                            borderColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : '#bdbdbd',
                                        },
                                    },
                                    '& .MuiInputLabel-root': {
                                        color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                    },
                                    '& .MuiFormHelperText-root': {
                                        color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                    },
                                }}
                            />
                            <TextField
                                fullWidth
                                label="Email"
                                name="email"
                                type="email"
                                value={formData.email}
                                onChange={handleInputChange}
                                required
                                error={!!emailError}
                                helperText={emailError}
                                sx={{
                                    mb: 2,
                                    '& .MuiOutlinedInput-root': {
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                        '& fieldset': {
                                            borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : '#e0e0e0',
                                        },
                                        '&:hover fieldset': {
                                            borderColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : '#bdbdbd',
                                        },
                                    },
                                    '& .MuiInputLabel-root': {
                                        color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                    },
                                    '& .MuiFormHelperText-root': {
                                        color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                    },
                                }}
                            />
                            <TextField
                                fullWidth
                                label={selectedTeacherAdmin ? 'Password (Saved — Enter New to Change)' : 'Password'}
                                placeholder={selectedTeacherAdmin ? '•••••••• (saved — leave blank to keep current)' : ''}
                                helperText={
                                    selectedTeacherAdmin
                                        ? 'Your password is saved and encrypted (bcrypt) so it cannot be shown in plain text. Leave blank to keep it, or type a new one to change it.'
                                        : ''
                                }
                                name="password"
                                type={showPassword ? 'text' : 'password'}
                                value={formData.password}
                                onChange={handleInputChange}
                                required={!selectedTeacherAdmin}
                                InputLabelProps={selectedTeacherAdmin ? { shrink: true } : undefined}
                                sx={{
                                    mb: 2,
                                    '& .MuiOutlinedInput-root': {
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                        '& fieldset': {
                                            borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : '#e0e0e0',
                                        },
                                        '&:hover fieldset': {
                                            borderColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : '#bdbdbd',
                                        },
                                    },
                                    '& .MuiInputLabel-root': {
                                        color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                    },
                                }}
                                InputProps={{
                                    endAdornment: (
                                        <IconButton
                                            onClick={() => setShowPassword(!showPassword)}
                                            edge="end"
                                            sx={{ color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50' }}
                                        >
                                            {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                                        </IconButton>
                                    ),
                                }}
                            />
                            <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
                                <FormControl sx={{
                                    minWidth: 120,
                                    '& .MuiOutlinedInput-root': {
                                        color: darkMode ? '#F8FAFC' : '#0F172A',
                                        '& fieldset': {
                                            borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#E2E8F0',
                                        },
                                        '&:hover fieldset': {
                                            borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                        },
                                    },
                                    '& .MuiInputLabel-root': {
                                        color: darkMode ? '#94A3B8' : '#475569',
                                    },
                                    '& .MuiSelect-icon': {
                                        color: darkMode ? '#94A3B8' : '#475569',
                                    },
                                }}>
                                    <InputLabel>Code</InputLabel>
                                    <Select
                                        name="countryCode"
                                        value={formData.countryCode}
                                        onChange={handleInputChange}
                                        label="Code"
                                        MenuProps={{
                                            PaperProps: {
                                                sx: {
                                                    backgroundColor: darkMode ? '#1E293B' : '#ffffff',
                                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                                }
                                            }
                                        }}
                                    >
                                        {countryCodes.map((item) => (
                                            <MenuItem key={item.code} value={item.code}>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                    <span style={{ fontSize: '1.2rem' }}>{item.flag}</span>
                                                    <span>{item.code}</span>
                                                </Box>
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                                <TextField
                                    fullWidth
                                    label="Phone Number"
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleInputChange}
                                    required
                                    error={!!phoneError}
                                    helperText={phoneError}
                                    sx={{
                                        '& .MuiOutlinedInput-root': {
                                            color: darkMode ? '#ffffff' : '#2c3e50',
                                            '& fieldset': {
                                                borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : '#e0e0e0',
                                            },
                                            '&:hover fieldset': {
                                                borderColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : '#bdbdbd',
                                            },
                                        },
                                        '& .MuiInputLabel-root': {
                                            color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                        },
                                        '& .MuiFormHelperText-root': {
                                            color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                        },
                                    }}
                                />
                            </Box>


                            <Typography variant="subtitle1" sx={{
                                mb: 1,
                                color: darkMode ? '#ffffff' : '#2c3e50',
                            }}>
                                Address Information
                            </Typography>
                            <TextField
                                fullWidth
                                label="Street Address"
                                name="street"
                                value={formData.street}
                                onChange={handleInputChange}
                                required
                                error={!!formData.addressError}
                                helperText={formData.addressError}
                                sx={{
                                    mb: 2,
                                    '& .MuiOutlinedInput-root': {
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                        '& fieldset': {
                                            borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : '#e0e0e0',
                                        },
                                        '&:hover fieldset': {
                                            borderColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : '#bdbdbd',
                                        },
                                    },
                                    '& .MuiInputLabel-root': {
                                        color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                    },
                                    '& .MuiFormHelperText-root': {
                                        color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                    },
                                }}
                            />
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
                                    const resolved =
                                        typeof newValue === 'string'
                                            ? newValue
                                            : newValue?.label || '';
                                    setFormData(prev => ({
                                        ...prev,
                                        district: resolved,
                                    }));
                                }}
                                onInputChange={(event, inputValue) => {
                                    setFormData(prev => ({
                                        ...prev,
                                        district: inputValue || '',
                                    }));
                                }}
                                componentsProps={{
                                    paper: {
                                        sx: {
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
                                        },
                                    },
                                }}
                                renderInput={(params) => (
                                    <TextField
                                        {...params}
                                        label="Town & District (Sri Lanka)"
                                        placeholder="Search by town or district (e.g., Anuradhapura, Kekirawa, Maharagama)..."
                                        sx={{ mb: 2 }}
                                        InputProps={{
                                            ...params.InputProps,
                                            sx: {
                                                color: darkMode ? '#F8FAFC' : '#0F172A',
                                                '& .MuiOutlinedInput-notchedOutline': {
                                                    borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#E2E8F0',
                                                },
                                                '&:hover .MuiOutlinedInput-notchedOutline': {
                                                    borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                                },
                                                '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                                                    borderColor: 'var(--org-primary, #4F46E5)',
                                                },
                                            },
                                        }}
                                        InputLabelProps={{
                                            sx: {
                                                color: darkMode ? '#94A3B8' : '#475569',
                                                '&.Mui-focused': {
                                                    color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                                },
                                            },
                                        }}
                                    />
                                )}
                                sx={{
                                    '& .MuiAutocomplete-popupIndicator': {
                                        color: darkMode ? '#94A3B8' : '#475569',
                                    },
                                    '& .MuiAutocomplete-clearIndicator': {
                                        color: darkMode ? '#94A3B8' : '#475569',
                                    },
                                }}
                            />
                            <FormControl
                                fullWidth
                                sx={{
                                    mb: 2,
                                    '& .MuiOutlinedInput-root': {
                                        color: darkMode ? '#F8FAFC' : '#0F172A',
                                        '& fieldset': {
                                            borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#E2E8F0',
                                        },
                                        '&:hover fieldset': {
                                            borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                        },
                                    },
                                    '& .MuiInputLabel-root': {
                                        color: darkMode ? '#94A3B8' : '#475569',
                                    },
                                    '& .MuiSelect-icon': {
                                        color: darkMode ? '#94A3B8' : '#475569',
                                    },
                                }}
                            >
                                <InputLabel>Country</InputLabel>
                                <Select
                                    name="country"
                                    value={formData.country}
                                    onChange={handleInputChange}
                                    label="Country"
                                    MenuProps={{
                                        PaperProps: {
                                            sx: {
                                                backgroundColor: darkMode ? '#1E293B' : '#ffffff',
                                                color: darkMode ? '#F8FAFC' : '#0F172A',
                                            }
                                        }
                                    }}
                                >
                                    {countries.map((country) => (
                                        <MenuItem key={country} value={country}>
                                            {country}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                            

                        </Box>
                    ) : (
                        <Box sx={{ mt: 2, mb: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2.5 }}>
                            <Box
                                ref={idCardRef}
                                id="id-card-preview"
                                sx={{
                                    display: 'inline-flex',
                                    borderRadius: '18px',
                                    transition: 'transform 0.25s ease',
                                    '&:hover': {
                                        transform: 'translateY(-3px)',
                                    },
                                }}
                            >
                                <AdminIdCard
                                    formData={{
                                        name: formData.name || 'Teacher Admin',
                                        id: formData.id || 'Gen_Teacher-admin_XXX',
                                        email: formData.email,
                                    }}
                                    role="teachersAdmin"
                                    imagePreview={imagePreview}
                                    qrCodeUrl={qrCodeUrl}
                                />
                            </Box>
                            <Typography
                                variant="caption"
                                sx={{
                                    textAlign: 'center',
                                    color: darkMode ? '#94A3B8 !important' : '#64748B !important',
                                    fontSize: '0.82rem',
                                }}
                            >
                                Standard Organization ID Card Preview (CR80 Portrait)
                            </Typography>
                            {/* Button row for Save, Download, and Email */}
                            <Box sx={{ display: 'flex', flexWrap: 'wrap', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 1.5 }}>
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
                                        link.download = `${formData.id || 'id_card'}.png`;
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
                    )}
            </SuperAdminFormDialog>

            {/* Delete Confirmation Dialog */}
            <Dialog
                open={deleteDialogOpen}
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
                    Delete Teacher Admin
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
                        Are you sure you want to delete <strong>"{teacherAdminToDelete?.name || 'this teacher admin'}"</strong>?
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
                            This action will:
                        </Typography>
                        <Box component="ul" sx={{ 
                            m: 0, 
                            pl: 2,
                            color: darkMode ? '#b0b0b0' : '#546e7a',
                        }}>
                            <li>Permanently remove the teacher admin from the system</li>
                            <li>Reassign all their classes and materials to Super Admin</li>
                            <li>Send notifications to affected teachers</li>
                            <li>Delete all associated activities</li>
                        </Box>
                        <Typography variant="body2" sx={{ 
                            color: '#d32f2f', 
                            fontWeight: 600, 
                            mt: 1,
                            fontStyle: 'italic'
                        }}>
                            This action cannot be undone.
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
                        disabled={deleteLoading}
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
                        color="error" 
                        variant="contained"
                        disabled={deleteLoading}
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
                        {deleteLoading ? 'Deleting...' : 'Delete Permanently'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default TeacherAdmin; 