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
    Chip,
    useTheme,
    Stepper,
    Step,
    StepLabel,
    Avatar,
    Autocomplete,
    Divider,
    Alert,
    TablePagination,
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
    QrCode as QrCodeIcon,
    Visibility as VisibilityIcon,
    VisibilityOff as VisibilityOffIcon,
    Delete as DeleteImageIcon,
    CloudUpload as CloudUploadIcon,
    Download as DownloadIcon,
    ManageAccounts as SubAdminIcon,
    Send as SendIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../../context/ThemeContext';
import { useLanguage } from '../../../context/LanguageContext';
import QRCode from 'qrcode';
import genesisLogo from '../../../assets/logo/genesis-logo.svg';
import AdminIdCard from '../../../components/AdminIdCard';
import { useNotification } from '../../../context/NotificationContext';
import ImageUpload from '../../../components/ImageUpload';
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

const townDistrictOptions = SRI_LANKA_TOWN_DISTRICTS;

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

const QRCodeDisplay = React.memo(({ data }) => {
    const [qrCodeUrl, setQrCodeUrl] = useState('');

    useEffect(() => {
        if (!data) return;

        const generateQR = async () => {
            try {
                const qrString = JSON.stringify(data);
                const url = await QRCode.toDataURL(qrString, {
                    width: 80,
                    margin: 1,
                    color: {
                        dark: '#000000',
                        light: '#ffffff'
                    }
                });
                setQrCodeUrl(url);
            } catch (error) {
                console.error('Error generating QR code:', error);
            }
        };

        generateQR();
    }, [data]);

    if (!qrCodeUrl) return null;

    return (
        <Box sx={{
            p: 0.5,
            backgroundColor: '#ffffff',
            borderRadius: 1,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center'
        }}>
            <img
                src={qrCodeUrl}
                alt="QR Code"
                style={{
                    width: '80px',
                    height: '80px',
                    objectFit: 'contain'
                }}
            />
        </Box>
    );
});

QRCodeDisplay.displayName = 'QRCodeDisplay';

const SubAdmin = () => {
    const theme = useTheme();
    const { darkMode } = useThemeContext();
    const { t } = useLanguage();
    const [subAdmins, setSubAdmins] = useState([]);
    const [loading, setLoading] = useState(true);
    const [openDialog, setOpenDialog] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [districtFilter, setDistrictFilter] = useState('all');
    const [sortBy, setSortBy] = useState('default');
    const [selectedSubAdmin, setSelectedSubAdmin] = useState(null);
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
        profileImage: null,
        idCard: null,
        password: 'password123',
    });
    const [imagePreview, setImagePreview] = useState(null);
    const [idCardPreview, setIdCardPreview] = useState(null);
    const [sendingIdEmail, setSendingIdEmail] = useState(false);
    const [emailError, setEmailError] = useState('');
    const [nameError, setNameError] = useState('');
    const [phoneError, setPhoneError] = useState('');
    const [qrCodeUrl, setQrCodeUrl] = useState('');
    const { showNotification } = useNotification();
    const idCardRef = useRef(null);
    
    // Pagination state
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [subAdminToDelete, setSubAdminToDelete] = useState(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    const qrData = useMemo(() => ({
        id: formData.id || '',
        name: formData.name || '',
        email: formData.email || '',
        phone: formData.phone ? `${formData.countryCode}${formData.phone}` : '',
        address: [
            formData.street,
            formData.district,
            formData.country
        ].filter(Boolean).join(', ')
    }), [formData]);

    const generateQRCode = async (data) => {
        try {
            const qrString = JSON.stringify(data);
            const url = await QRCode.toDataURL(qrString, {
                width: 180,
                margin: 1,
                color: {
                    dark: '#0F172A',
                    light: '#FFFFFF'
                }
            });
            setQrCodeUrl(url);
        } catch (err) {
            console.error('Error generating QR code:', err);
            setQrCodeUrl(''); // Clear QR code on error
        }
    };

    useEffect(() => {
        fetchSubAdmins();
        // Clear QR code when component mounts or subAdmins change
        setQrCodeUrl('');
    }, []);

    useEffect(() => {
        generateQRCode(qrData);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [qrData]);

    const fetchSubAdmins = async () => {
        try {
            const token = localStorage.getItem('token');
            const response = await fetch('http://localhost:5000/api/sub-admin', {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                const contentType = response.headers.get('content-type');
                if (contentType && contentType.includes('application/json')) {
                    const errorData = await response.json();
                    throw new Error(errorData.message || 'Failed to fetch sub-admins');
                } else {
                    throw new Error('Server error occurred');
                }
            }

            const data = await response.json();
            setSubAdmins(data);
        } catch (error) {
            console.error('Error fetching sub-admins:', error);
            showNotification('Failed to fetch sub-admins. Please try again.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const generateNextId = () => {
        if (subAdmins.length === 0) {
            return 'Gen_Sub-admin_001';
        }

        const lastId = subAdmins
            .map(admin => String(admin.id))
            .filter(id => id && typeof id === 'string' && id.startsWith('Gen_Sub-admin_'))
            .sort()
            .pop();

        if (!lastId) {
            return 'Gen_Sub-admin_001';
        }

        const lastNumber = parseInt(lastId.split('_').pop());
        const nextNumber = lastNumber + 1;
        return `Gen_Sub-admin_${nextNumber.toString().padStart(3, '0')}`;
    };

    const handleOpenDialog = (subAdmin = null) => {
        if (subAdmin) {
            // Parse the address string into components
            let street = '', district = '', country = 'Sri Lanka';
            if (subAdmin.address) {
                const parts = subAdmin.address.split(', ');
                if (parts.length >= 3) {
                    // Last part is always country
                    country = parts[parts.length - 1];
                    // Second last part is district
                    district = parts[parts.length - 2];
                    // Everything before that is street
                    street = parts.slice(0, parts.length - 2).join(', ');
                } else if (parts.length === 2) {
                    country = parts[1];
                    district = parts[0];
                } else if (parts.length === 1) {
                    street = parts[0];
                }
            }

            const toUploadUrl = (rawPath) => {
                if (!rawPath) return null;
                if (/^https?:\/\//i.test(rawPath)) return rawPath;
                const clean = String(rawPath).replace(/\\/g, '/').replace(/^.*?(uploads\/)/i, '$1').replace(/^\/+/, '');
                return `http://localhost:5000/${clean}`;
            };

            setSelectedSubAdmin(subAdmin);
            setFormData({
                id: subAdmin.id,
                name: subAdmin.name,
                email: subAdmin.email,
                phone: subAdmin.phone,
                countryCode: subAdmin.countryCode || '+94',
                street: street,
                district: district,
                country: country,
                profileImage: null,
                idCard: null,
                password: '',
            });
            setImagePreview(toUploadUrl(subAdmin.profile_picture_path || subAdmin.profile_picture));
            setIdCardPreview(toUploadUrl(subAdmin.id_card_path));
            // Generate QR code for existing sub-admin data
            generateQRCode({
                id: subAdmin.id,
                name: subAdmin.name,
                email: subAdmin.email,
                phone: subAdmin.phone ? `${subAdmin.countryCode}${subAdmin.phone}` : '',
                address: subAdmin.address || '',
            });
        } else {
            setSelectedSubAdmin(null);
            const newId = generateNextId();
            setFormData({
                id: newId,
                name: '',
                email: '',
                phone: '',
                countryCode: '+94',
                street: '',
                district: '',
                country: 'Sri Lanka',
                profileImage: null,
                idCard: null,
                password: 'password123',
            });
            setImagePreview(null);
            setIdCardPreview(null);
            generateQRCode({
                id: newId,
                name: '',
                email: '',
                phone: '',
                address: '',
            });
        }
        setOpenDialog(true);
    };

    const handleNext = () => {
        if (activeStep === 0) {
            const isValid = validateForm();
            if (!isValid) {
            return; // Don't proceed if validation fails
            }
        }
        setActiveStep((prevStep) => prevStep + 1);
    };

    const handleBack = () => {
        setActiveStep((prevStep) => prevStep - 1);
    };

    const handleCloseDialog = () => {
        setOpenDialog(false);
        setSelectedSubAdmin(null);
        setActiveStep(0);
        setFormData({
            id: '',
            name: '',
            email: '',
            phone: '',
            countryCode: '+94',
            street: '',
            district: '',
            country: 'Sri Lanka',
            profileImage: null,
            idCard: null,
            password: 'password123',
        });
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
        // Mobile: 07XXXXXXXX (10 digits starting with 07)
        // Landline: 0XXXXXXXXX (10 digits starting with 0)
        // International: +94XXXXXXXXX (12 digits starting with +94)
        
        const mobilePattern = /^07[0-9]{8}$/; // Mobile numbers starting with 07
        const landlinePattern = /^0[1-9][0-9]{8}$/; // Landline numbers starting with 0
        const internationalPattern = /^\+94[0-9]{9}$/; // International format
        
        return mobilePattern.test(cleanPhone) || 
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
                setPhoneError('Please enter a valid Sri Lankan phone number (e.g., 0771234567, 0112345678, or +94771234567)');
            } else {
                setPhoneError('');
            }
        }

        // Clear street error when user starts typing
        if (name === 'street') {
            setFormData(prev => ({
                ...prev,
                [name]: value,
                streetError: !value ? 'Street address is required' : ''
            }));
            return;
        }

        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const handleImageChange = (event) => {
        const file = event.target.files[0];
        if (file) {
            setFormData(prev => ({
                ...prev,
                profileImage: file
            }));
            const reader = new FileReader();
            reader.onloadend = () => {
                setImagePreview(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleIdCardChange = (event) => {
        const file = event.target.files[0];
        console.log('ID card file selected:', file);
        if (file) {
                    setFormData(prev => {
            console.log('Updating formData with ID card:', file);
            return {
                ...prev,
                idCard: file
            };
        });
            const reader = new FileReader();
            reader.onloadend = () => {
                setIdCardPreview(reader.result);
                console.log('ID card preview set');
            };
            reader.readAsDataURL(file);
        }
    };

    const handleRemoveImage = () => {
        setFormData(prev => ({
            ...prev,
            profileImage: null
        }));
        setImagePreview(null);
    };

    const handleRemoveIdCard = () => {
        setFormData(prev => ({
            ...prev,
            idCard: null
        }));
        setIdCardPreview(null);
    };

    const handleSubmit = async (e) => {
        // Prevent default only if it's a form submit event
        if (e && e.preventDefault) {
            e.preventDefault();
        }

        console.log('=== Form Submission Started ===');
        console.log('Current step:', activeStep);
        console.log('Form data:', formData);
        console.log('Errors:', { emailError, nameError, phoneError });

        if (emailError || nameError || phoneError) {
            console.log('Form submission blocked due to validation errors');
            return; // Don't submit if there are any errors
        }

        try {
            const token = localStorage.getItem('token');
            const formDataToSend = new FormData();

            // Add all form fields to FormData
            formDataToSend.append('name', formData.name);
            formDataToSend.append('email', formData.email);
            if (!selectedSubAdmin || (formData.password && formData.password.trim())) {
                formDataToSend.append('password', formData.password);
            }
            formDataToSend.append('phone', formData.phone);

            // Format address components in the correct order
            const addressComponents = [
                formData.street,
                formData.district,
                formData.country
            ].filter(Boolean);
            const formattedAddress = addressComponents.join(', ');
            formDataToSend.append('address', formattedAddress);

            // Add profile picture if a new File was selected
            if (formData.profileImage instanceof File) {
                formDataToSend.append('profile_picture', formData.profileImage);
            }

            // Add ID card if a new File was selected
            if (formData.idCard instanceof File) {
                console.log('Adding ID card to FormData:', formData.idCard);
                formDataToSend.append('id_card', formData.idCard);
            } else {
                console.log('No new ID card file selected in formData');
            }

            const url = selectedSubAdmin
                ? `http://localhost:5000/api/sub-admin/${selectedSubAdmin.id}`
                : 'http://localhost:5000/api/sub-admin/register';

            console.log('Sending request to:', url);
            console.log('FormData contents:');
            for (let [key, value] of formDataToSend.entries()) {
                console.log(`${key}:`, value instanceof File ? `${value.name} (${value.size} bytes)` : value);
            }

            const response = await fetch(url, {
                method: selectedSubAdmin ? 'PUT' : 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
                body: formDataToSend
            });

            console.log('Response status:', response.status);
            console.log('Response headers:', response.headers);

            let data;
            try {
                data = await response.json();
                console.log('Response data:', data);
            } catch (jsonError) {
                console.error('Failed to parse JSON response:', jsonError);
                const text = await response.text();
                console.error('Raw response text:', text);
                throw new Error('Invalid response from server');
            }

            if (!response.ok) {
                console.error('Backend error response:', data);
                // Check if the error is about an existing email
                if (data.existingRole) {
                    throw new Error(`Email already registered as ${data.existingRole}`);
                }
                throw new Error(data.message || data.error || 'Failed to save sub-admin');
            }

            await fetchSubAdmins();
            handleCloseDialog();
            showNotification(
                selectedSubAdmin ? 'Sub-admin updated successfully' : 'Sub-admin added successfully',
                'success'
            );
        } catch (error) {
            console.error('Error saving sub-admin:', error);
            showNotification(error.message || 'Failed to save sub-admin. Please try again.', 'error');
        }
    };

    const handleDelete = (subAdmin) => {
        setSubAdminToDelete(subAdmin);
        setDeleteDialogOpen(true);
    };

    const confirmDelete = async () => {
        if (!subAdminToDelete) return;
        setDeleteLoading(true);
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`http://localhost:5000/api/sub-admin/${subAdminToDelete.id}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Failed to delete sub-admin');
            }

            setDeleteDialogOpen(false);
            setSubAdminToDelete(null);
            await fetchSubAdmins();
            showNotification('Sub-admin deleted successfully', 'success');
        } catch (error) {
            console.error('Error deleting sub-admin:', error);
            showNotification(error.message || 'Failed to delete sub-admin. Please try again.', 'error');
        } finally {
            setDeleteLoading(false);
        }
    };

    const subAdminDistrictOptions = useMemo(() => {
        const set = new Set();
        subAdmins.forEach((sa) => {
            if (!sa.address) return;
            const parts = sa.address.split(',').map((p) => p.trim()).filter(Boolean);
            const dist = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
            if (dist) set.add(dist);
        });
        return Array.from(set).sort();
    }, [subAdmins]);

    const filteredSubAdmins = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const list = subAdmins.filter((subAdmin) => {
            if (districtFilter !== 'all') {
                const addr = String(subAdmin.address || '').toLowerCase();
                if (!addr.includes(districtFilter.toLowerCase())) return false;
            }
            if (!q) return true;
            return (
                String(subAdmin.id || '').toLowerCase().includes(q) ||
                String(subAdmin.name || '').toLowerCase().includes(q) ||
                String(subAdmin.email || '').toLowerCase().includes(q) ||
                String(subAdmin.phone || '').toLowerCase().includes(q) ||
                String(subAdmin.address || '').toLowerCase().includes(q)
            );
        });
        if (sortBy === 'name-asc') return [...list].sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
        if (sortBy === 'name-desc') return [...list].sort((a, b) => String(b.name || '').localeCompare(String(a.name || '')));
        return list;
    }, [subAdmins, searchQuery, districtFilter, sortBy]);

    // Pagination functions
    const handleChangePage = (event, newPage) => {
        setPage(newPage);
    };

    const handleChangeRowsPerPage = (event) => {
        setRowsPerPage(parseInt(event.target.value, 10));
        setPage(0);
    };

    // Get paginated data
    const paginatedSubAdmins = filteredSubAdmins.slice(
        page * rowsPerPage,
        page * rowsPerPage + rowsPerPage
    );

    const steps = ['Basic Information', 'ID Card'];

    const validateForm = () => {
        let isValid = true;
        const newErrors = {};

        // Clear all errors first
        setNameError('');
        setEmailError('');
        setPhoneError('');

        // Validate name
        if (!formData.name) {
            setNameError('Name is required');
            isValid = false;
        } else if (!validateName(formData.name)) {
            setNameError('Name can only contain letters, spaces, and dots');
            isValid = false;
        }

        // Validate email
        if (!formData.email) {
            setEmailError('Email is required');
            isValid = false;
        } else if (!validateGmail(formData.email)) {
            setEmailError('Please enter a valid Gmail address');
            isValid = false;
        }

        // Validate phone
        if (!formData.phone) {
            setPhoneError('Phone number is required');
            isValid = false;
        } else if (!validatePhone(formData.phone)) {
            setPhoneError('Phone number must be 10 digits');
            isValid = false;
        }

        // Validate address fields
        if (!formData.street) {
            newErrors.streetError = 'Street address is required';
            isValid = false;
        } else {
            newErrors.streetError = '';
        }
        
        if (!formData.district) {
            newErrors.districtError = 'District is required';
            isValid = false;
        } else {
            newErrors.districtError = '';
        }
        
        if (!formData.country) {
            newErrors.countryError = 'Country is required';
            isValid = false;
        } else {
            newErrors.countryError = '';
        }

        // Update form data with address errors
        setFormData(prev => ({
            ...prev,
            ...newErrors
        }));

        return isValid;
    };

    const renderStepContent = (step) => {
        switch (step) {
            case 0:
                return (
                    <Box component="form" onSubmit={(e) => e.preventDefault()} sx={{ mt: 2 }} noValidate>
                        <ImageUpload
                            imagePreview={imagePreview}
                            onImageChange={handleImageChange}
                            onRemoveImage={handleRemoveImage}
                            size={120}
                            variant="card"
                            label="Upload Profile Photo"
                            id="sub-admin-profile-upload"
                        />
                        <TextField
                            fullWidth
                            label="ID"
                            name="id"
                            value={formData.id}
                            InputProps={{
                                readOnly: true,
                                sx: {
                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                    '& .MuiOutlinedInput-notchedOutline': {
                                        borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : 'rgba(0, 0, 0, 0.23)',
                                    },
                                    '&:hover .MuiOutlinedInput-notchedOutline': {
                                        borderColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)',
                                    },
                                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                                        borderColor: 'var(--org-primary, #4F46E5)',
                                    },
                                }
                            }}
                            InputLabelProps={{
                                sx: {
                                    color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                    '&.Mui-focused': {
                                        color: 'var(--org-primary, #4F46E5)',
                                    },
                                }
                            }}
                            sx={{ mb: 2 }}
                        />
                        <TextField
                            fullWidth
                            label="Name *"
                            name="name"
                            value={formData.name}
                            onChange={handleInputChange}
                            error={!!nameError}
                            helperText={nameError}
                            sx={{ mb: 2 }}
                            InputProps={{
                                sx: {
                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                    '& .MuiOutlinedInput-notchedOutline': {
                                        borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : 'rgba(0, 0, 0, 0.23)',
                                    },
                                    '&:hover .MuiOutlinedInput-notchedOutline': {
                                        borderColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)',
                                    },
                                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                                        borderColor: nameError ? '#d32f2f' : 'var(--org-primary, #4F46E5)',
                                    },
                                }
                            }}
                            InputLabelProps={{
                                sx: {
                                    color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                    '&.Mui-focused': {
                                        color: nameError ? '#d32f2f' : 'var(--org-primary, #4F46E5)',
                                    },
                                }
                            }}
                        />
                        <TextField
                            fullWidth
                            label="Email *"
                            name="email"
                            type="email"
                            value={formData.email}
                            onChange={handleInputChange}
                            error={!!emailError}
                            helperText={emailError}
                            sx={{ mb: 2 }}
                            InputProps={{
                                sx: {
                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                    '& .MuiOutlinedInput-notchedOutline': {
                                        borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : 'rgba(0, 0, 0, 0.23)',
                                    },
                                    '&:hover .MuiOutlinedInput-notchedOutline': {
                                        borderColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)',
                                    },
                                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                                        borderColor: emailError ? '#d32f2f' : 'var(--org-primary, #4F46E5)',
                                    },
                                }
                            }}
                            InputLabelProps={{
                                sx: {
                                    color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                    '&.Mui-focused': {
                                        color: emailError ? '#d32f2f' : 'var(--org-primary, #4F46E5)',
                                    },
                                }
                            }}
                        />
                        <TextField
                            fullWidth
                            label={selectedSubAdmin ? 'Password (Saved — Enter New to Change)' : 'Password'}
                            placeholder={selectedSubAdmin ? '•••••••• (saved — leave blank to keep current)' : ''}
                            helperText={
                                selectedSubAdmin
                                    ? 'Existing password is encrypted for security. Leave blank to keep it, or type a new one to change it.'
                                    : ''
                            }
                            name="password"
                            type={showPassword ? 'text' : 'password'}
                            value={formData.password}
                            onChange={handleInputChange}
                            required={!selectedSubAdmin}
                            sx={{ mb: 2 }}
                            InputProps={{
                                endAdornment: (
                                    <IconButton
                                        onClick={() => setShowPassword(!showPassword)}
                                        edge="end"
                                        sx={{
                                            color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                            '&:hover': {
                                                backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)',
                                            }
                                        }}
                                    >
                                        {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                                    </IconButton>
                                ),
                                sx: {
                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                    '& .MuiOutlinedInput-notchedOutline': {
                                        borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : 'rgba(0, 0, 0, 0.23)',
                                    },
                                    '&:hover .MuiOutlinedInput-notchedOutline': {
                                        borderColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)',
                                    },
                                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                                        borderColor: 'var(--org-primary, #4F46E5)',
                                    },
                                }
                            }}
                            InputLabelProps={{
                                shrink: selectedSubAdmin ? true : undefined,
                                sx: {
                                    color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                    '&.Mui-focused': {
                                        color: 'var(--org-primary, #4F46E5)',
                                    },
                                }
                            }}
                        />
                        <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
                            <FormControl sx={{ minWidth: 120 }}>
                                <InputLabel sx={{
                                    color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                    '&.Mui-focused': {
                                        color: 'var(--org-primary, #4F46E5)',
                                    },
                                }}>
                                    Code
                                </InputLabel>
                                <Select
                                    name="countryCode"
                                    value={formData.countryCode}
                                    onChange={handleInputChange}
                                    label="Code"
                                    sx={{
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                        '& .MuiOutlinedInput-notchedOutline': {
                                            borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : 'rgba(0, 0, 0, 0.23)',
                                        },
                                        '&:hover .MuiOutlinedInput-notchedOutline': {
                                            borderColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)',
                                        },
                                        '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                                            borderColor: 'var(--org-primary, #4F46E5)',
                                        },
                                        '& .MuiSelect-icon': {
                                            color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                        },
                                    }}
                                    MenuProps={{
                                        PaperProps: {
                                            sx: {
                                                backgroundColor: darkMode ? '#424242' : '#ffffff',
                                                color: darkMode ? '#ffffff' : '#2c3e50',
                                                '& .MuiMenuItem-root': {
                                                    '&:hover': {
                                                        backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)',
                                                    },
                                                },
                                            },
                                        },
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
                                label="Phone Number *"
                                name="phone"
                                value={formData.phone}
                                onChange={handleInputChange}
                                error={!!phoneError}
                                helperText={phoneError}
                                InputProps={{
                                    sx: {
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                        '& .MuiOutlinedInput-notchedOutline': {
                                            borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : 'rgba(0, 0, 0, 0.23)',
                                        },
                                        '&:hover .MuiOutlinedInput-notchedOutline': {
                                            borderColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)',
                                        },
                                        '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                                            borderColor: phoneError ? '#d32f2f' : 'var(--org-primary, #4F46E5)',
                                        },
                                    }
                                }}
                                InputLabelProps={{
                                    sx: {
                                        color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                        '&.Mui-focused': {
                                            color: phoneError ? '#d32f2f' : 'var(--org-primary, #4F46E5)',
                                        },
                                    }
                                }}
                            />
                        </Box>
                        <Typography variant="subtitle1" sx={{
                            mb: 1,
                            color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50'
                        }}>
                            Address
                        </Typography>
                        <TextField
                            fullWidth
                            label="Street & House Number *"
                            name="street"
                            value={formData.street}
                            onChange={handleInputChange}
                            error={!!formData.streetError}
                            helperText={formData.streetError}
                            sx={{ mb: 2 }}
                            InputProps={{
                                sx: {
                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                    '& .MuiOutlinedInput-notchedOutline': {
                                        borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : 'rgba(0, 0, 0, 0.23)',
                                    },
                                    '&:hover .MuiOutlinedInput-notchedOutline': {
                                        borderColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)',
                                    },
                                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                                        borderColor: formData.streetError ? '#d32f2f' : 'var(--org-primary, #4F46E5)',
                                    },
                                }
                            }}
                            InputLabelProps={{
                                sx: {
                                    color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                                    '&.Mui-focused': {
                                        color: formData.streetError ? '#d32f2f' : 'var(--org-primary, #4F46E5)',
                                    },
                                }
                            }}
                        />
                        <Autocomplete
                            freeSolo
                            forcePopupIcon
                            openOnFocus
                            options={townDistrictOptions}
                            groupBy={(option) => (typeof option === 'string' ? 'Other' : option.district)}
                            getOptionLabel={(option) => (typeof option === 'string' ? option : option.label)}
                            isOptionEqualToValue={(option, value) =>
                                (typeof option === 'string' ? option : option.label) ===
                                (typeof value === 'string' ? value : value?.label)
                            }
                            value={
                                townDistrictOptions.find((opt) => opt.label === formData.district) ||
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
                                    districtError: !resolved ? 'Town & District is required' : ''
                                }));
                            }}
                            onInputChange={(event, inputValue) => {
                                setFormData(prev => ({
                                    ...prev,
                                    district: inputValue || '',
                                    districtError: !inputValue ? 'Town & District is required' : ''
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
                                    label="Town & District (Sri Lanka) *"
                                    placeholder="Search by town or district (e.g., Anuradhapura, Kekirawa, Maharagama)..."
                                    error={!!formData.districtError}
                                    helperText={formData.districtError}
                                    sx={{ mb: 2 }}
                                    InputProps={{
                                        ...params.InputProps,
                                        sx: {
                                            color: darkMode ? '#F8FAFC' : '#0F172A',
                                            '& .MuiOutlinedInput-notchedOutline': {
                                                borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : 'rgba(0, 0, 0, 0.23)',
                                            },
                                            '&:hover .MuiOutlinedInput-notchedOutline': {
                                                borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                            },
                                            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                                                borderColor: formData.districtError ? '#d32f2f' : 'var(--org-primary, #4F46E5)',
                                            },
                                        }
                                    }}
                                    InputLabelProps={{
                                        sx: {
                                            color: darkMode ? '#94A3B8' : '#475569',
                                            '&.Mui-focused': {
                                                color: formData.districtError ? '#d32f2f' : (darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)'),
                                            },
                                        }
                                    }}
                                />
                            )}
                            sx={{
                                '& .MuiAutocomplete-popupIndicator': {
                                    color: darkMode ? '#94A3B8' : '#475569'
                                },
                                '& .MuiAutocomplete-clearIndicator': {
                                    color: darkMode ? '#94A3B8' : '#475569'
                                },
                            }}
                        />
                        <Autocomplete
                            freeSolo
                            forcePopupIcon
                            openOnFocus
                            options={countries}
                            value={formData.country}
                            onChange={(event, newValue) => {
                                setFormData(prev => ({
                                    ...prev,
                                    country: newValue || '',
                                    countryError: !newValue ? 'Country is required' : ''
                                }));
                            }}
                            onInputChange={(event, inputValue) => {
                                setFormData(prev => ({
                                    ...prev,
                                    country: inputValue || '',
                                    countryError: !inputValue ? 'Country is required' : ''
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
                                        '& .MuiAutocomplete-option': {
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
                                    label="Country *"
                                    error={!!formData.countryError}
                                    helperText={formData.countryError}
                                    sx={{ mb: 2 }}
                                    InputProps={{
                                        ...params.InputProps,
                                        sx: {
                                            color: darkMode ? '#F8FAFC' : '#0F172A',
                                            '& .MuiOutlinedInput-notchedOutline': {
                                                borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : 'rgba(0, 0, 0, 0.23)',
                                            },
                                            '&:hover .MuiOutlinedInput-notchedOutline': {
                                                borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                            },
                                            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                                                borderColor: formData.countryError ? '#d32f2f' : 'var(--org-primary, #4F46E5)',
                                            },
                                        }
                                    }}
                                    InputLabelProps={{
                                        sx: {
                                            color: darkMode ? '#94A3B8' : '#475569',
                                            '&.Mui-focused': {
                                                color: formData.countryError ? '#d32f2f' : (darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)'),
                                            },
                                        }
                                    }}
                                />
                            )}
                            sx={{
                                '& .MuiAutocomplete-popupIndicator': {
                                    color: darkMode ? '#94A3B8' : '#475569'
                                },
                                '& .MuiAutocomplete-clearIndicator': {
                                    color: darkMode ? '#94A3B8' : '#475569'
                                },
                            }}
                        />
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
                                        id: formData.id || 'Gen_Sub-admin_XXX',
                                        name: formData.name || 'Sub Admin',
                                        email: formData.email,
                                        phone: formData.phone ? `${formData.countryCode} ${formData.phone}` : '',
                                        address: [formData.street, formData.district, formData.country].filter(Boolean).join(', ')
                                    }}
                                    role="subAdmin"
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
                                Standard Organization ID Card Preview (CR80 Portrait)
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
                );
            default:
                return null;
        }
    };

    const handleSaveIdCard = async () => {
        if (!idCardRef.current) return;
        
        try {
            showNotification('🎨 Generating ID card image...', 'info');
            
            // Add a small delay to show the loading message
            await new Promise(resolve => setTimeout(resolve, 500));
            
            const canvas = await html2canvas(idCardRef.current, {
                backgroundColor: '#ffffff',
                scale: 2, // Higher quality
                useCORS: true,
                allowTaint: false
            });
            
            const dataUrl = canvas.toDataURL('image/png', 0.95);
            setIdCardPreview(dataUrl);
            
            showNotification('✅ ID Card generated successfully! Ready to download.', 'success');
        } catch (error) {
            console.error('Error generating ID card:', error);
            showNotification('Failed to generate ID card image. Please try again.', 'error');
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
                setIdCardPreview(imageDataUrl);
            }

            if (!imageDataUrl) {
                throw new Error('Could not generate ID card preview.');
            }

            const token = localStorage.getItem('token');
            const response = await fetch('http://localhost:5000/api/users/send-id-card', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    email: formData.email,
                    name: formData.name || 'Sub Administrator',
                    id: formData.id || 'Gen_Sub-admin_XXX',
                    role: 'Sub Administrator',
                    idCardImage: imageDataUrl,
                }),
            });

            const result = await response.json();
            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Failed to send ID card email.');
            }

            showNotification(`ID card sent to ${formData.email}`, 'success');
        } catch (error) {
            console.error('Error sending sub-admin ID card email:', error);
            showNotification(error.message || 'Failed to send ID card email.', 'error');
        } finally {
            setSendingIdEmail(false);
        }
    };

    return (
        <Box sx={{
            display: 'flex',
            flexDirection: 'column',
            width: '100%',
            minHeight: '100%',
            backgroundColor: darkMode ? '#0B1120' : '#F8FAFC',
            transition: 'all 0.25s ease',
            px: { xs: 2, md: 3 },
            pb: 3,
        }}>
            {/* Enhanced Header */}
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
                        <SubAdminIcon sx={{ color: '#FFFFFF', fontSize: { xs: 24, sm: 28 } }} />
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
                            {t('subAdmin.title')}
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                color: darkMode ? '#94A3B8' : '#64748B',
                                fontSize: { xs: '0.875rem', sm: '0.95rem' },
                            }}
                        >
                            {t('subAdmin.subtitle')}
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
                    {t('subAdmin.addButton')}
                </Button>
            </Box>

            {/* Enhanced Search Section */}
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
                        {t('subAdmin.searchTitle')}
                    </Typography>
                </Box>
                <Grid container spacing={2} alignItems="center">
                    <Grid item xs={12} md={6}>
                        <TextField
                            fullWidth
                            size="small"
                            variant="outlined"
                            placeholder={t('subAdmin.searchPlaceholder')}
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
                                }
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
                                {subAdminDistrictOptions.map((dist) => (
                                    <MenuItem key={dist} value={dist}>{dist}</MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={6} md={3}>
                        <FormControl fullWidth size="small">
                            <InputLabel sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>Sort By</InputLabel>
                            <Select
                                label="Sort By"
                                value={sortBy}
                                onChange={(e) => {
                                    setSortBy(e.target.value);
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
                                <MenuItem value="default">Default Order</MenuItem>
                                <MenuItem value="name-asc">Name (A – Z)</MenuItem>
                                <MenuItem value="name-desc">Name (Z – A)</MenuItem>
                            </Select>
                        </FormControl>
                    </Grid>
                </Grid>
            </Paper>

            {/* Enhanced Table */}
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
                                        minWidth: header.key === 'Email' ? '200px' : header.key === 'Address' ? '180px' : '120px',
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
                                    colSpan={6} 
                                    align="center"
                                    sx={{ 
                                        py: 7,
                                        color: darkMode ? '#94A3B8' : '#64748B',
                                        fontSize: '0.98rem',
                                        borderBottom: 'none',
                                    }}
                                >
                                    Loading sub-admins...
                                </TableCell>
                            </TableRow>
                        ) : filteredSubAdmins.length === 0 ? (
                            <TableRow>
                                <TableCell 
                                    colSpan={6} 
                                    align="center"
                                    sx={{ 
                                        py: 7,
                                        borderBottom: 'none',
                                    }}
                                >
                                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}>
                                        <Avatar
                                            sx={{
                                                width: 56,
                                                height: 56,
                                                backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.14))' : 'var(--org-primary-soft, #EEF2FF)',
                                                color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                            }}
                                        >
                                            <SubAdminIcon sx={{ fontSize: 28 }} />
                                        </Avatar>
                                        <Typography
                                            variant="subtitle1"
                                            sx={{
                                                fontWeight: 700,
                                                color: darkMode ? '#F8FAFC' : '#0F172A',
                                            }}
                                        >
                                            {searchQuery
                                                ? `No sub-admins found matching "${searchQuery}"`
                                                : t('subAdmin.emptyTitle')}
                                        </Typography>
                                        <Typography
                                            variant="body2"
                                            sx={{
                                                color: darkMode ? '#94A3B8' : '#64748B',
                                                maxWidth: 380,
                                            }}
                                        >
                                            {searchQuery
                                                ? 'Try adjusting your search term or clearing the search filter.'
                                                : t('subAdmin.emptySubtitle')}
                                        </Typography>
                                        {!searchQuery && (
                                            <Button
                                                variant="outlined"
                                                size="small"
                                                startIcon={<AddIcon />}
                                                onClick={() => handleOpenDialog()}
                                                sx={{
                                                    mt: 1,
                                                    borderColor: darkMode ? 'var(--org-primary-border, rgba(129, 140, 248, 0.5))' : 'var(--org-primary-border, #C7D2FE)',
                                                    color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                                    borderRadius: '10px',
                                                    px: 2.5,
                                                    fontWeight: 600,
                                                    textTransform: 'none',
                                                    '&:hover': {
                                                        borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                                        backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.14))' : 'var(--org-primary-soft, #EEF2FF)',
                                                    },
                                                }}
                                            >
                                                {t('subAdmin.addFirst')}
                                            </Button>
                                        )}
                                    </Box>
                                </TableCell>
                            </TableRow>
                        ) : (
                            paginatedSubAdmins.map((subAdmin) => (
                                <TableRow 
                                    key={subAdmin.id}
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
                                    <TableCell 
                                        sx={{ 
                                            color: darkMode ? '#F8FAFC' : '#1E293B',
                                            fontWeight: 400,
                                            py: 1.75,
                                            fontSize: '0.875rem',
                                            borderColor: darkMode ? 'rgba(148, 163, 184, 0.12)' : '#E2E8F0',
                                        }}
                                    >
                                        {String(subAdmin.id || '')}
                                    </TableCell>
                                    <TableCell 
                                        sx={{ 
                                            color: darkMode ? '#F8FAFC' : '#1E293B',
                                            fontWeight: 400,
                                            py: 1.75,
                                            fontSize: '0.875rem',
                                            borderColor: darkMode ? 'rgba(148, 163, 184, 0.12)' : '#E2E8F0',
                                        }}
                                    >
                                        {String(subAdmin.name || '')}
                                    </TableCell>
                                    <TableCell 
                                        sx={{ 
                                            color: darkMode ? '#F8FAFC' : '#1E293B',
                                            fontWeight: 400,
                                            py: 1.75,
                                            fontSize: '0.875rem',
                                            borderColor: darkMode ? 'rgba(148, 163, 184, 0.12)' : '#E2E8F0',
                                        }}
                                    >
                                        {String(subAdmin.email || '')}
                                    </TableCell>
                                    <TableCell 
                                        sx={{ 
                                            color: darkMode ? '#F8FAFC' : '#1E293B',
                                            fontWeight: 400,
                                            py: 1.75,
                                            fontSize: '0.875rem',
                                            borderColor: darkMode ? 'rgba(148, 163, 184, 0.12)' : '#E2E8F0',
                                        }}
                                    >
                                        {subAdmin.phone ? `${String(subAdmin.countryCode || '')} ${String(subAdmin.phone)}`.trim() : '-'}
                                    </TableCell>
                                    <TableCell 
                                        sx={{ 
                                            color: darkMode ? '#F8FAFC' : '#1E293B',
                                            fontWeight: 400,
                                            py: 1.75,
                                            fontSize: '0.875rem',
                                            maxWidth: { xs: '150px', sm: '200px' },
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            whiteSpace: 'nowrap',
                                            borderColor: darkMode ? 'rgba(148, 163, 184, 0.12)' : '#E2E8F0',
                                        }}
                                        title={String(subAdmin.address || '')}
                                    >
                                        {String(subAdmin.address || '-')}
                                    </TableCell>
                                    <TableCell align="center" sx={{ py: 1.75, borderColor: darkMode ? 'rgba(148, 163, 184, 0.12)' : '#E2E8F0' }}>
                                        <Box sx={{ 
                                            display: 'flex', 
                                            gap: 1, 
                                            justifyContent: 'center',
                                            flexWrap: 'wrap'
                                        }}>
                                            <IconButton 
                                                onClick={() => handleOpenDialog(subAdmin)} 
                                                sx={{ 
                                                    color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                                    backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.14))' : 'var(--org-primary-soft, #EEF2FF)',
                                                    borderRadius: '8px',
                                                    '&:hover': {
                                                        backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.24))' : '#E0E7FF',
                                                    },
                                                }}
                                                size="small"
                                            >
                                                <EditIcon fontSize="small" />
                                            </IconButton>
                                            <IconButton 
                                                onClick={() => handleDelete(subAdmin)} 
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
                    count={filteredSubAdmins.length}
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
                            '&.Mui-disabled': {
                                color: darkMode ? 'rgba(148, 163, 184, 0.3)' : 'rgba(15, 23, 42, 0.26)',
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
                                backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                                color: darkMode ? '#F8FAFC' : '#0F172A',
                                borderRadius: { xs: 0, sm: 3 },
                                boxShadow: darkMode 
                                    ? '0 24px 48px rgba(0, 0, 0, 0.5)' 
                                    : '0 24px 48px rgba(15, 23, 42, 0.16)',
                                margin: { xs: 0, sm: 2 },
                                maxHeight: { xs: '100vh', sm: '90vh' },
                                height: { xs: '100vh', sm: 'auto' },
                                overflow: 'hidden',
                                border: darkMode ? '1px solid rgba(148, 163, 184, 0.2)' : '1px solid #E2E8F0',
                                position: 'relative',
                                '&::before': {
                                    content: '""',
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    right: 0,
                                    height: 4,
                                    background: 'linear-gradient(90deg, var(--org-primary, #4F46E5) 0%, var(--org-secondary, #0D9488) 100%)',
                                }
                            }
                        }}
                    >
                        <DialogTitle sx={{
                            color: darkMode ? '#F8FAFC' : '#0F172A',
                            borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                            backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                            py: 2.5,
                            px: { xs: 2, sm: 3 },
                            fontSize: { xs: '1.2rem', sm: '1.35rem' },
                            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1.5,
                        }}>
                            <SubAdminIcon sx={{ 
                                fontSize: '1.75rem', 
                                color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.16))' : 'var(--org-primary-soft, #EEF2FF)',
                                borderRadius: '10px',
                                p: 0.6
                            }} />
                            {selectedSubAdmin ? 'Edit Sub-Admin' : 'Add New Sub-Admin'}
                        </DialogTitle>
                        <DialogContent sx={{
                            color: darkMode ? '#F8FAFC' : '#0F172A',
                            px: { xs: 2, sm: 3 },
                            py: { xs: 2, sm: 3 },
                            backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                            minHeight: '400px',
                            overflowY: 'auto',
                            '& .MuiTypography-root': {
                                color: darkMode ? '#F8FAFC' : '#0F172A',
                            }
                        }}>
                            <Stepper 
                                activeStep={activeStep} 
                                sx={{ 
                                    mb: 4, 
                                    mt: 2,
                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                    borderRadius: 2.5,
                                    p: 2.5,
                                    border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                                    '& .MuiStepConnector-line': {
                                        borderColor: darkMode ? 'rgba(148, 163, 184, 0.24)' : '#CBD5E1',
                                        borderTopWidth: 2,
                                    },
                                    '& .MuiStepConnector-root.Mui-active .MuiStepConnector-line, & .MuiStepConnector-root.Mui-completed .MuiStepConnector-line': {
                                        borderColor: 'var(--org-primary, #4F46E5)',
                                    },
                                }}
                            >
                                {steps.map((label) => (
                                    <Step key={label}>
                                        <StepLabel
                                            sx={{
                                                '& .MuiStepLabel-label': {
                                                    color: darkMode ? '#94A3B8' : '#64748B',
                                                    fontSize: '0.875rem',
                                                    fontWeight: 500,
                                                },
                                                '& .MuiStepLabel-label.Mui-active, & .MuiStepLabel-label.Mui-completed': {
                                                    color: darkMode ? '#F8FAFC' : 'var(--org-primary, #4F46E5)',
                                                    fontWeight: 700,
                                                },
                                                '& .MuiStepIcon-root.Mui-active': {
                                                    color: 'var(--org-primary, #4F46E5)',
                                                },
                                                '& .MuiStepIcon-root.Mui-completed': {
                                                    color: 'var(--org-secondary, #0D9488)',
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
                            borderTop: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                            backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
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
                                    {selectedSubAdmin ? 'Update' : 'Add Sub-Admin'}
                                </Button>
                            )}
                        </DialogActions>
                    </Dialog>

                    {/* Clean In-App Delete Confirmation Dialog */}
                    <Dialog
                        open={deleteDialogOpen}
                        onClose={() => !deleteLoading && setDeleteDialogOpen(false)}
                        maxWidth="xs"
                        fullWidth
                        PaperProps={{
                            sx: {
                                backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                                color: darkMode ? '#F8FAFC' : '#0F172A',
                                borderRadius: 3,
                                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0'}`,
                            }
                        }}
                    >
                        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, fontWeight: 700 }}>
                            <Avatar sx={{ width: 36, height: 36, backgroundColor: 'rgba(239, 68, 68, 0.14)', color: '#EF4444' }}>
                                <DeleteIcon fontSize="small" />
                            </Avatar>
                            Delete Sub-Admin
                        </DialogTitle>
                        <DialogContent>
                            <Typography variant="body2" sx={{ color: darkMode ? '#CBD5E1' : '#475569', lineHeight: 1.6 }}>
                                Are you sure you want to permanently remove <strong>{subAdminToDelete?.name || 'this sub-admin'}</strong>? This action cannot be undone.
                            </Typography>
                        </DialogContent>
                        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
                            <Button
                                variant="outlined"
                                disabled={deleteLoading}
                                onClick={() => {
                                    setDeleteDialogOpen(false);
                                    setSubAdminToDelete(null);
                                }}
                                sx={{
                                    borderColor: darkMode ? 'rgba(148, 163, 184, 0.3)' : '#CBD5E1',
                                    color: darkMode ? '#CBD5E1' : '#475569',
                                    textTransform: 'none',
                                    borderRadius: 2,
                                }}
                            >
                                Cancel
                            </Button>
                            <Button
                                variant="contained"
                                disabled={deleteLoading}
                                onClick={confirmDelete}
                                sx={{
                                    backgroundColor: '#EF4444',
                                    color: '#FFFFFF',
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    borderRadius: 2,
                                    '&:hover': { backgroundColor: '#DC2626' },
                                }}
                            >
                                {deleteLoading ? 'Deleting...' : 'Delete Permanently'}
                            </Button>
                        </DialogActions>
                    </Dialog>
        </Box>
    );
};

export default SubAdmin; 