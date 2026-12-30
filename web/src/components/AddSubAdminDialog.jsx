import React, { useState, useEffect } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    TextField,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Stepper,
    Step,
    StepLabel,
    Box,
    useTheme,
    Avatar,
    Typography,
    IconButton,
    Chip,
    Grid,
    Paper,
    InputAdornment,
    Divider,
    Card,
    CardContent,
} from '@mui/material';
import { 
    PhotoCamera as PhotoCameraIcon,
    Delete as DeleteIcon,
    CloudUpload as CloudUploadIcon,
    Visibility,
    VisibilityOff,
    Phone as PhoneIcon,
    Email as EmailIcon,
    Person as PersonIcon,
    LocationOn as LocationIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import AdminIdCard from './AdminIdCard';
import ImageUpload from './ImageUpload';
import QRCode from 'qrcode';

const AddSubAdminDialog = ({ open, onClose, onSuccess }) => {
    const theme = useTheme();
    const { darkMode } = useThemeContext();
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
    const [imageError, setImageError] = useState('');
    const [emailError, setEmailError] = useState('');
    const [nameError, setNameError] = useState('');
    const [phoneError, setPhoneError] = useState('');
    const [qrCodeUrl, setQrCodeUrl] = useState('');
    const { showNotification } = useNotification();

    // Country codes for phone numbers
    const countryCodes = [
        { code: '+94', country: 'LK', label: 'Sri Lanka (+94)' },
        { code: '+1', country: 'US', label: 'United States (+1)' },
        { code: '+44', country: 'GB', label: 'United Kingdom (+44)' },
        { code: '+91', country: 'IN', label: 'India (+91)' },
    ];

    useEffect(() => {
        if (open) {
            generateNextId();
        }
    }, [open]);

    const generateNextId = async () => {
        try {
            const token = localStorage.getItem('token');
            const response = await fetch('http://localhost:5000/api/sub-admin', {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            const subAdmins = await response.json();

            if (subAdmins.length === 0) {
                setFormData(prev => ({ ...prev, id: 'Gen_Sub-admin_001' }));
                return;
            }

            const lastId = subAdmins
                .map(admin => String(admin.id))
                .filter(id => id && typeof id === 'string' && id.startsWith('Gen_Sub-admin_'))
                .sort()
                .pop();

            if (!lastId) {
                setFormData(prev => ({ ...prev, id: 'Gen_Sub-admin_001' }));
                return;
            }

            const lastNumber = parseInt(lastId.split('_').pop());
            const nextNumber = lastNumber + 1;
            const newId = `Gen_Sub-admin_${nextNumber.toString().padStart(3, '0')}`;
            setFormData(prev => ({ ...prev, id: newId }));
            generateQRCode({
                id: newId,
                name: '',
                email: '',
                phone: '',
                address: '',
            });
        } catch (error) {
            console.error('Error generating ID:', error);
            showNotification('Error generating ID. Please try again.', 'error');
        }
    };

    const generateQRCode = async (data) => {
        try {
            const qrData = JSON.stringify(data);
            const url = await QRCode.toDataURL(qrData, {
                width: 200,
                margin: 2,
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

    const handleNext = () => {
        if (activeStep === 0 && !validateForm()) {
            return;
        }
        setActiveStep((prevStep) => prevStep + 1);
    };

    const handleBack = () => {
        setActiveStep((prevStep) => prevStep - 1);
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

    const handleIdCardChange = (event) => {
        const file = event.target.files[0];
        if (file) {
            setFormData(prev => ({ ...prev, idCard: file }));
            const reader = new FileReader();
            reader.onloadend = () => setIdCardPreview(reader.result);
            reader.readAsDataURL(file);
        }
    };

    const handleRemoveImage = () => {
        setFormData(prev => ({ ...prev, profileImage: null }));
        setImagePreview(null);
    };

    const handleRemoveIdCard = () => {
        setFormData(prev => ({ ...prev, idCard: null }));
        setIdCardPreview(null);
    };

    const validateForm = () => {
        let isValid = true;

        // Clear previous errors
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
            setPhoneError('Please enter a valid Sri Lankan phone number');
            isValid = false;
        }

        // Validate address fields
        if (!formData.street) {
            isValid = false;
        }
        if (!formData.district) {
            isValid = false;
        }
        if (!formData.country) {
            isValid = false;
        }

        return isValid;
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

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateForm()) {
            return;
        }

        try {
            const token = localStorage.getItem('token');
            const formDataToSend = new FormData();

            formDataToSend.append('name', formData.name);
            formDataToSend.append('email', formData.email);
            formDataToSend.append('password', formData.password);
            formDataToSend.append('phone', formData.phone);

            const addressComponents = [
                formData.street,
                formData.district,
                formData.country
            ].filter(Boolean);
            const formattedAddress = addressComponents.join(', ');
            formDataToSend.append('address', formattedAddress);

            // Add profile picture if it exists
            if (formData.profileImage) {
                formDataToSend.append('profile_picture', formData.profileImage);
            }

            // Add ID card if it exists
            if (formData.idCard) {
                formDataToSend.append('id_card', formData.idCard);
            }

            const response = await fetch('http://localhost:5000/api/sub-admin/register', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
                body: formDataToSend
            });

            const data = await response.json();

            if (!response.ok) {
                if (data.existingRole) {
                    throw new Error(`Email already registered as ${data.existingRole}`);
                }
                throw new Error(data.message || 'Failed to save sub-admin');
            }

            showNotification('Sub-admin added successfully', 'success');
            onSuccess?.();
            onClose();
        } catch (error) {
            console.error('Error saving sub-admin:', error);
            showNotification(error.message || 'Failed to save sub-admin. Please try again.', 'error');
        }
    };

    const handleClose = () => {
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
        setImagePreview(null);
        setIdCardPreview(null);
        setImageError('');
        setEmailError('');
        setNameError('');
        setPhoneError('');
        onClose();
    };

    const steps = ['Basic Information', 'ID Card'];

    const fieldSx = {
        '& .MuiInputLabel-root': {
            color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
        },
        '& .MuiInputBase-input': {
            color: darkMode ? '#ffffff' : '#2c3e50',
        },
        '& .MuiOutlinedInput-root': {
            '& fieldset': {
                borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : 'rgba(0, 0, 0, 0.23)',
            },
            '&:hover fieldset': {
                borderColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)',
            },
            '&.Mui-focused fieldset': {
                borderColor: 'var(--org-primary, #1976D2)',
            },
        },
        '& .MuiFormHelperText-root': {
            color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
        },
    };

    return (
        <Dialog
            open={open}
            onClose={handleClose}
            maxWidth="md"
            fullWidth
            PaperProps={{
                sx: {
                    backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                    color: darkMode ? '#ffffff' : '#2c3e50',
                    borderRadius: { xs: 0, sm: 3 },
                    margin: { xs: 0, sm: 2 },
                    maxHeight: { xs: '100vh', sm: '90vh' },
                    height: { xs: '100vh', sm: 'auto' },
                }
            }}
        >
            <DialogTitle sx={{
                color: darkMode ? '#ffffff' : '#2c3e50',
                borderBottom: `1px solid ${darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)'}`,
                pb: 2,
                fontSize: { xs: '1.2rem', sm: '1.5rem' },
                px: { xs: 2, sm: 3 },
                pt: { xs: 2, sm: 3 },
            }}>
                Add New Sub-Admin
            </DialogTitle>
            <DialogContent sx={{
                color: darkMode ? '#ffffff' : '#2c3e50',
                px: { xs: 2, sm: 3 },
                py: { xs: 2, sm: 3 },
                '& .MuiTypography-root': {
                    color: darkMode ? '#ffffff' : '#2c3e50',
                }
            }}>
                <Stepper 
                    activeStep={activeStep} 
                    sx={{
                        mb: 3,
                        mt: 1,
                        '& .MuiStepLabel-label': {
                            color: darkMode ? '#ffffff' : '#2c3e50',
                            fontSize: { xs: '0.8rem', sm: '1rem' },
                        },
                        '& .MuiStepIcon-root': {
                            color: darkMode ? 'rgba(255, 255, 255, 0.3)' : 'rgba(0, 0, 0, 0.3)',
                        },
                        '& .MuiStepIcon-root.Mui-active': {
                            color: 'var(--org-primary, #1976D2)',
                        },
                        '& .MuiStepIcon-root.Mui-completed': {
                            color: 'var(--org-primary, #1976D2)',
                        }
                    }}
                >
                    {steps.map((label) => (
                        <Step key={label}>
                            <StepLabel>{label}</StepLabel>
                        </Step>
                    ))}
                </Stepper>

                {activeStep === 0 ? (
                    <Box component="form" onSubmit={handleSubmit}>
                        {/* Profile Photo Section */}
                        <Card 
                            elevation={0}
                            sx={{ 
                                mb: 3,
                                backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)',
                                border: `2px dashed ${darkMode ? 'rgba(255, 255, 255, 0.12)' : 'var(--org-primary, #1976D2)'}`,
                                borderRadius: 2,
                            }}
                        >
                            <CardContent sx={{ textAlign: 'center', py: { xs: 2, sm: 3 } }}>
                                <ImageUpload
                                    imagePreview={imagePreview}
                                    onImageChange={handleImageChange}
                                    onRemoveImage={handleRemoveImage}
                                    size={120}
                                    variant="card"
                                    label="Upload Profile Photo"
                                    id="sub-admin-dialog-profile-upload"
                                />
                                <Typography 
                                    variant="caption" 
                                    sx={{ 
                                        mt: 1, 
                                        display: 'block',
                                        color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
                                        fontSize: { xs: '0.7rem', sm: '0.75rem' }
                                    }}
                                >
                                    Supported formats: JPG, PNG, GIF (Max 5MB)
                                </Typography>
                            </CardContent>
                        </Card>

                        {/* Basic Information Section */}
                        <Typography 
                            variant="h6" 
                            sx={{ 
                                mb: 2, 
                                color: darkMode ? '#ffffff' : '#2c3e50',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1,
                                fontSize: { xs: '1.1rem', sm: '1.25rem' }
                            }}
                        >
                            <PersonIcon /> Basic Information
                        </Typography>

                        <Grid container spacing={{ xs: 2, sm: 3 }}>
                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    label="ID"
                                    value={formData.id}
                                    disabled
                                    sx={fieldSx}
                                />
                            </Grid>
                            
                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    label="Name *"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    error={!!nameError}
                                    helperText={nameError}
                                    InputProps={{
                                        startAdornment: (
                                            <InputAdornment position="start">
                                                <PersonIcon sx={{ color: darkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)' }} />
                                            </InputAdornment>
                                        ),
                                    }}
                                    sx={{
                                        ...fieldSx,
                                        '& .MuiFormHelperText-root': {
                                            color: nameError ? '#f44336' : (darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)'),
                                        },
                                    }}
                                />
                            </Grid>

                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    label="Email *"
                                    type="email"
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    error={!!emailError}
                                    helperText={emailError || "Please enter a valid Gmail address"}
                                    InputProps={{
                                        startAdornment: (
                                            <InputAdornment position="start">
                                                <EmailIcon sx={{ color: darkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)' }} />
                                            </InputAdornment>
                                        ),
                                    }}
                                    sx={{
                                        ...fieldSx,
                                        '& .MuiFormHelperText-root': {
                                            color: emailError ? '#f44336' : (darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)'),
                                        },
                                    }}
                                />
                            </Grid>

                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    label="Password *"
                                    type={showPassword ? 'text' : 'password'}
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    InputProps={{
                                        endAdornment: (
                                            <InputAdornment position="end">
                                                <IconButton
                                                    onClick={() => setShowPassword(!showPassword)}
                                                    edge="end"
                                                    sx={{ color: darkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)' }}
                                                >
                                                    {showPassword ? <VisibilityOff /> : <Visibility />}
                                                </IconButton>
                                            </InputAdornment>
                                        ),
                                    }}
                                    sx={fieldSx}
                                />
                            </Grid>
                        </Grid>

                        <Divider sx={{ my: 3, borderColor: darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)' }} />

                        {/* Contact Information Section */}
                        <Typography 
                            variant="h6" 
                            sx={{ 
                                mb: 2, 
                                color: darkMode ? '#ffffff' : '#2c3e50',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1,
                                fontSize: { xs: '1.1rem', sm: '1.25rem' }
                            }}
                        >
                            <PhoneIcon /> Contact Information
                        </Typography>

                        <Grid container spacing={{ xs: 2, sm: 3 }}>
                            <Grid item xs={12} sm={4}>
                                <FormControl fullWidth>
                                    <InputLabel 
                                        sx={{ 
                                            color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
                                            '&.Mui-focused': { color: 'var(--org-primary, #1976D2)' }
                                        }}
                                    >
                                        Code
                                    </InputLabel>
                                    <Select
                                        value={formData.countryCode}
                                        onChange={(e) => setFormData({ ...formData, countryCode: e.target.value })}
                                        label="Code"
                                        sx={{
                                            '& .MuiSelect-select': {
                                                color: darkMode ? '#ffffff' : '#2c3e50',
                                            },
                                            '& .MuiOutlinedInput-notchedOutline': {
                                                borderColor: darkMode ? 'rgba(255, 255, 255, 0.23)' : 'rgba(0, 0, 0, 0.23)',
                                            },
                                            '&:hover .MuiOutlinedInput-notchedOutline': {
                                                borderColor: darkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)',
                                            },
                                            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                                                borderColor: 'var(--org-primary, #1976D2)',
                                            },
                                        }}
                                    >
                                        {countryCodes.map((country) => (
                                            <MenuItem 
                                                key={country.code} 
                                                value={country.code}
                                                sx={{ 
                                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                                    backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                                                    '&:hover': {
                                                        backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)',
                                                    }
                                                }}
                                            >
                                                {country.country} {country.code}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            </Grid>
                            
                            <Grid item xs={12} sm={8}>
                                <TextField
                                    fullWidth
                                    label="Phone Number *"
                                    value={formData.phone}
                                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                    error={!!phoneError}
                                    helperText={phoneError || "Enter a valid Sri Lankan phone number"}
                                    InputProps={{
                                        startAdornment: (
                                            <InputAdornment position="start">
                                                <PhoneIcon sx={{ color: darkMode ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)' }} />
                                            </InputAdornment>
                                        ),
                                    }}
                                    sx={{
                                        ...fieldSx,
                                        '& .MuiFormHelperText-root': {
                                            color: phoneError ? '#f44336' : (darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)'),
                                        },
                                    }}
                                />
                            </Grid>
                        </Grid>

                        <Divider sx={{ my: 3, borderColor: darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)' }} />

                        {/* Address Section */}
                        <Typography 
                            variant="h6" 
                            sx={{ 
                                mb: 2, 
                                color: darkMode ? '#ffffff' : '#2c3e50',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1,
                                fontSize: { xs: '1.1rem', sm: '1.25rem' }
                            }}
                        >
                            <LocationIcon /> Address
                        </Typography>

                        <Grid container spacing={{ xs: 2, sm: 3 }}>
                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    label="Street & House Number *"
                                    value={formData.street}
                                    onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                                    multiline
                                    rows={2}
                                    sx={fieldSx}
                                />
                            </Grid>
                            
                            <Grid item xs={12} sm={6}>
                                <TextField
                                    fullWidth
                                    label="Town & District *"
                                    value={formData.district}
                                    onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                                    sx={fieldSx}
                                />
                            </Grid>
                            
                            <Grid item xs={12} sm={6}>
                                <TextField
                                    fullWidth
                                    label="Country *"
                                    value={formData.country}
                                    onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                                    sx={fieldSx}
                                />
                            </Grid>
                        </Grid>
                    </Box>
                ) : (
                    <Box>
                        <Typography variant="h6" sx={{ 
                            mb: 3, 
                            color: darkMode ? '#ffffff' : '#2c3e50',
                            fontSize: { xs: '1.1rem', sm: '1.25rem' }
                        }}>
                            Upload ID Card
                        </Typography>
                        
                        <Box sx={{ 
                            display: 'flex', 
                            flexDirection: 'column', 
                            alignItems: 'center', 
                            mb: 3,
                            p: { xs: 2, sm: 3 },
                            border: `2px dashed ${darkMode ? 'rgba(255, 255, 255, 0.23)' : 'rgba(0, 0, 0, 0.23)'}`,
                            borderRadius: 2,
                            backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)',
                            transition: 'all 0.3s ease',
                            '&:hover': {
                                borderColor: 'var(--org-primary, #1976D2)',
                                backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(25, 118, 210, 0.05))' : 'var(--org-primary-soft, rgba(25, 118, 210, 0.02))',
                            }
                        }}>
                            <input
                                accept=".jpg,.jpeg,.png,.pdf"
                                style={{ display: 'none' }}
                                id="id-card-upload"
                                type="file"
                                onChange={handleIdCardChange}
                            />
                            <label htmlFor="id-card-upload">
                                <IconButton 
                                    component="span" 
                                    sx={{ 
                                        mb: 2,
                                        backgroundColor: 'var(--org-primary, #1976D2)',
                                        color: 'white',
                                        width: { xs: 56, sm: 64 },
                                        height: { xs: 56, sm: 64 },
                                        '&:hover': {
                                            backgroundColor: 'var(--org-primary-dark, #1565C0)',
                                        }
                                    }}
                                >
                                    <CloudUploadIcon fontSize="large" />
                                </IconButton>
                            </label>
                            <Button
                                component="label"
                                htmlFor="id-card-upload"
                                startIcon={<CloudUploadIcon />}
                                sx={{
                                    color: 'var(--org-primary, #1976D2)',
                                    borderColor: 'var(--org-primary, #1976D2)',
                                    fontSize: { xs: '0.8rem', sm: '1rem' },
                                    px: { xs: 2, sm: 3 },
                                    py: { xs: 1, sm: 1.5 },
                                    '&:hover': {
                                        backgroundColor: 'var(--org-primary-soft, rgba(25, 118, 210, 0.08))',
                                        borderColor: 'var(--org-primary, #1976D2)',
                                    },
                                }}
                                variant="outlined"
                            >
                                Upload ID Card
                            </Button>
                            <Typography 
                                variant="caption" 
                                sx={{ 
                                    mt: 2, 
                                    textAlign: 'center',
                                    color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
                                    fontSize: { xs: '0.7rem', sm: '0.75rem' }
                                }}
                            >
                                Supported formats: JPG, PNG, PDF (Max 5MB)
                            </Typography>
                            
                            {formData.idCard && (
                                <Chip
                                    label={`${formData.idCard.name} (${(formData.idCard.size / 1024 / 1024).toFixed(2)}MB)`}
                                    color="primary"
                                    size="small"
                                    sx={{ mt: 2 }}
                                    onDelete={handleRemoveIdCard}
                                    deleteIcon={<DeleteIcon />}
                                />
                            )}
                        </Box>
                        
                        <AdminIdCard
                            formData={{
                                id: formData.id,
                                name: formData.name,
                                email: formData.email,
                                phone: formData.phone ? `${formData.countryCode}${formData.phone}` : '',
                                address: [
                                    formData.street,
                                    formData.district,
                                    formData.country
                                ].filter(Boolean).join(', ')
                            }}
                            imagePreview={imagePreview}
                            qrCodeUrl={qrCodeUrl}
                            darkMode={darkMode}
                        />
                    </Box>
                )}
            </DialogContent>
            <DialogActions sx={{
                borderTop: `1px solid ${darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)'}`,
                px: { xs: 2, sm: 3 },
                py: { xs: 1.5, sm: 2 },
                gap: { xs: 1, sm: 2 }
            }}>
                <Button 
                    onClick={handleClose} 
                    sx={{
                        color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                        fontSize: { xs: '0.8rem', sm: '1rem' },
                        px: { xs: 2, sm: 3 },
                        '&:hover': {
                            backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)',
                        }
                    }}
                >
                    Cancel
                </Button>
                {activeStep > 0 && (
                    <Button 
                        onClick={handleBack} 
                        sx={{
                            color: darkMode ? 'rgba(255, 255, 255, 0.7)' : '#2c3e50',
                            fontSize: { xs: '0.8rem', sm: '1rem' },
                            px: { xs: 2, sm: 3 },
                            '&:hover': {
                                backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)',
                            }
                        }}
                    >
                        Back
                    </Button>
                )}
                {activeStep < steps.length - 1 ? (
                    <Button
                        onClick={handleNext}
                        variant="contained"
                        sx={{
                            backgroundColor: 'var(--org-primary, #1976D2)',
                            fontSize: { xs: '0.8rem', sm: '1rem' },
                            px: { xs: 2, sm: 3 },
                            '&:hover': {
                                backgroundColor: 'var(--org-primary-dark, #1565C0)',
                            },
                        }}
                    >
                        Next
                    </Button>
                ) : (
                    <Button
                        onClick={handleSubmit}
                        variant="contained"
                        sx={{
                            backgroundColor: 'var(--org-primary, #1976D2)',
                            fontSize: { xs: '0.8rem', sm: '1rem' },
                            px: { xs: 2, sm: 3 },
                            '&:hover': {
                                backgroundColor: 'var(--org-primary-dark, #1565C0)',
                            },
                        }}
                    >
                        Add
                    </Button>
                )}
            </DialogActions>
        </Dialog>
    );
};

export default AddSubAdminDialog; 