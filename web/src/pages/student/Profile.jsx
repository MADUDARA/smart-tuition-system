import React, { useState, useEffect } from 'react';
import {
    Box,
    Paper,
    Typography,
    Avatar,
    Button,
    TextField,
    Grid,
    Divider,
    useTheme,
    CircularProgress,
    Alert,
    Snackbar,
    Card,
    CardContent
} from '@mui/material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import PortalPageHeader, { getUnifiedCardSx } from '../../components/PortalPageHeader';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import SchoolIcon from '@mui/icons-material/School';
import PersonIcon from '@mui/icons-material/Person';
import EmailIcon from '@mui/icons-material/Email';
import PhoneIcon from '@mui/icons-material/Phone';
import LocationOnIcon from '@mui/icons-material/LocationOn';

const Profile = () => {
    const theme = useTheme();
    const { darkMode } = useThemeContext();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [imagePreview, setImagePreview] = useState(null);
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        countryCode: '+94',
        street: '',
        city: '',
        district: '',
        country: 'Sri Lanka',
        profileImage: null
    });
    const [studentInfo, setStudentInfo] = useState({
        studentId: '',
        grade: '',
        className: '',
        parentName: '',
        parentPhone: ''
    });

    useEffect(() => {
        fetchUserProfile();
    }, []);

    const fetchUserProfile = async () => {
        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const response = await fetch('http://localhost:5000/api/users/profile', {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error('Failed to fetch profile');
            }

            const data = await response.json();
            setFormData({
                name: data.name || '',
                email: data.email || '',
                phone: data.phone || '',
                countryCode: data.countryCode || '+94',
                street: data.street || '',
                city: data.city || '',
                district: data.district || '',
                country: data.country || 'Sri Lanka',
                profileImage: null
            });

            // Fetch student-specific information
            const studentResponse = await fetch('http://localhost:5000/api/students/profile', {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (studentResponse.ok) {
                const studentData = await studentResponse.json();
                setStudentInfo({
                    studentId: studentData.student_id || '',
                    grade: studentData.grade || '',
                    className: studentData.class_name || '',
                    parentName: studentData.parent_name || '',
                    parentPhone: studentData.parent_phone || ''
                });
            }

            if (data.profile_image_path) {
                setImagePreview(`http://localhost:5000/${data.profile_image_path}`);
            }
        } catch (error) {
            console.error('Error fetching profile:', error);
            setError('Failed to load profile');
        } finally {
            setLoading(false);
        }
    };

    const handleImageChange = (event) => {
        const file = event.target.files[0];
        if (file) {
            setFormData({ ...formData, profileImage: file });
            const reader = new FileReader();
            reader.onloadend = () => {
                setImagePreview(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        setSuccess('');

        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const formDataToSend = new FormData();

            // Add all form fields
            Object.keys(formData).forEach(key => {
                if (key !== 'profileImage') {
                    formDataToSend.append(key, formData[key]);
                }
            });

            if (formData.profileImage) {
                formDataToSend.append('profile_image', formData.profileImage);
            }

            const response = await fetch('http://localhost:5000/api/users/profile', {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
                body: formDataToSend
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Failed to update profile');
            }

            setSuccess('Profile updated successfully');
            await fetchUserProfile();
        } catch (error) {
            console.error('Error updating profile:', error);
            setError(error.message || 'Failed to update profile');
        } finally {
            setSaving(false);
        }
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
                borderColor: 'var(--org-primary, #1976D2)',
            },
        },
        '& .MuiInputLabel-root': {
            color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
        },
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <CircularProgress />
            </Box>
        );
    }

    return (
        <Box sx={{
            px: { xs: 2, md: 3 },
            pb: 3,
            backgroundColor: 'var(--org-page-bg, #F8FAFC)',
            minHeight: '100%',
            transition: 'all 0.3s ease',
        }}>
            <PortalPageHeader
                icon={PersonIcon}
                title="Student Profile"
                badge="Student"
                subtitle="View your academic details and update your personal contact information"
            />

            {/* Student Information Card */}
            <Card
                elevation={0}
                sx={{
                    mb: 3,
                    ...getUnifiedCardSx(darkMode),
                    transition: 'all 0.3s ease',
                }}
            >
                <CardContent>
                    <Typography
                        variant="h6"
                        sx={{
                            color: darkMode ? '#ffffff' : '#2c3e50',
                            mb: 2,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1
                        }}
                    >
                        <SchoolIcon />
                        Academic Information
                    </Typography>
                    <Grid container spacing={2}>
                        <Grid item xs={12} md={4}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                <PersonIcon sx={{ color: 'var(--org-primary, #1976D2)' }} />
                                <Typography variant="body2" color="textSecondary">
                                    Student ID:
                                </Typography>
                            </Box>
                            <Typography variant="body1" sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                {studentInfo.studentId || 'Not assigned'}
                            </Typography>
                        </Grid>
                        <Grid item xs={12} md={4}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                <SchoolIcon sx={{ color: 'var(--org-primary, #1976D2)' }} />
                                <Typography variant="body2" color="textSecondary">
                                    Grade:
                                </Typography>
                            </Box>
                            <Typography variant="body1" sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                {studentInfo.grade || 'Not assigned'}
                            </Typography>
                        </Grid>
                        <Grid item xs={12} md={4}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                <SchoolIcon sx={{ color: 'var(--org-primary, #1976D2)' }} />
                                <Typography variant="body2" color="textSecondary">
                                    Class:
                                </Typography>
                            </Box>
                            <Typography variant="body1" sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                {studentInfo.className || 'Not assigned'}
                            </Typography>
                        </Grid>
                    </Grid>
                </CardContent>
            </Card>

            {/* Parent Information Card */}
            <Card
                elevation={3}
                sx={{
                    mb: 3,
                    backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                    transition: 'all 0.3s ease',
                }}
            >
                <CardContent>
                    <Typography
                        variant="h6"
                        sx={{
                            color: darkMode ? '#ffffff' : '#2c3e50',
                            mb: 2,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1
                        }}
                    >
                        <PersonIcon />
                        Parent Information
                    </Typography>
                    <Grid container spacing={2}>
                        <Grid item xs={12} md={6}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                <PersonIcon sx={{ color: 'var(--org-primary, #1976D2)' }} />
                                <Typography variant="body2" color="textSecondary">
                                    Parent Name:
                                </Typography>
                            </Box>
                            <Typography variant="body1" sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                {studentInfo.parentName || 'Not provided'}
                            </Typography>
                        </Grid>
                        <Grid item xs={12} md={6}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                <PhoneIcon sx={{ color: 'var(--org-primary, #1976D2)' }} />
                                <Typography variant="body2" color="textSecondary">
                                    Parent Phone:
                                </Typography>
                            </Box>
                            <Typography variant="body1" sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                {studentInfo.parentPhone || 'Not provided'}
                            </Typography>
                        </Grid>
                    </Grid>
                </CardContent>
            </Card>

            {/* Personal Information Form */}
            <Paper
                elevation={3}
                sx={{
                    p: 3,
                    backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                    transition: 'all 0.3s ease',
                }}
            >
                <Typography
                    variant="h6"
                    sx={{
                        color: darkMode ? '#ffffff' : '#2c3e50',
                        mb: 3,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1
                    }}
                >
                    <PersonIcon />
                    Personal Information
                </Typography>

                <form onSubmit={handleSubmit}>
                    <Grid container spacing={3}>
                        <Grid item xs={12} display="flex" justifyContent="center" mb={3}>
                            <Box sx={{ position: 'relative' }}>
                                <input
                                    accept="image/*"
                                    style={{ display: 'none' }}
                                    id="profile-image-upload"
                                    type="file"
                                    onChange={handleImageChange}
                                />
                                <label htmlFor="profile-image-upload">
                                    <Box sx={{ position: 'relative', cursor: 'pointer' }}>
                                        <Avatar
                                            src={imagePreview}
                                            sx={{
                                                width: 120,
                                                height: 120,
                                                border: '2px solid var(--org-primary, #1976D2)',
                                                backgroundColor: darkMode ? '#424242' : '#e0e0e0',
                                            }}
                                        />
                                        <Box
                                            sx={{
                                                position: 'absolute',
                                                bottom: 0,
                                                right: 0,
                                                backgroundColor: 'var(--org-primary, #1976D2)',
                                                borderRadius: '50%',
                                                padding: '4px',
                                            }}
                                        >
                                            <PhotoCameraIcon sx={{ color: 'white' }} />
                                        </Box>
                                    </Box>
                                </label>
                            </Box>
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <TextField
                                label="Full Name"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                fullWidth
                                sx={textFieldStyles}
                            />
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <TextField
                                label="Email"
                                type="email"
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                fullWidth
                                sx={textFieldStyles}
                            />
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <TextField
                                label="Phone"
                                value={formData.phone}
                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                fullWidth
                                sx={textFieldStyles}
                            />
                        </Grid>

                        <Grid item xs={12}>
                            <Divider sx={{ my: 2 }} />
                            <Typography
                                variant="h6"
                                sx={{
                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                    mb: 2,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1
                                }}
                            >
                                <LocationOnIcon />
                                Address Information
                            </Typography>
                        </Grid>

                        <Grid item xs={12}>
                            <TextField
                                label="Street Address"
                                value={formData.street}
                                onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                                fullWidth
                                sx={textFieldStyles}
                            />
                        </Grid>

                        <Grid item xs={12} md={4}>
                            <TextField
                                label="City"
                                value={formData.city}
                                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                                fullWidth
                                sx={textFieldStyles}
                            />
                        </Grid>

                        <Grid item xs={12} md={4}>
                            <TextField
                                label="District"
                                value={formData.district}
                                onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                                fullWidth
                                sx={textFieldStyles}
                            />
                        </Grid>

                        <Grid item xs={12} md={4}>
                            <TextField
                                label="Country"
                                value={formData.country}
                                onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                                fullWidth
                                sx={textFieldStyles}
                            />
                        </Grid>

                        <Grid item xs={12} display="flex" justifyContent="flex-end" mt={2}>
                            <Button
                                type="submit"
                                variant="contained"
                                disabled={saving}
                                sx={{
                                    backgroundColor: 'var(--org-primary, #1976D2)',
                                    '&:hover': {
                                        backgroundColor: 'var(--org-primary-dark, #1565C0)',
                                    },
                                }}
                            >
                                {saving ? <CircularProgress size={24} /> : 'Save Changes'}
                            </Button>
                        </Grid>
                    </Grid>
                </form>
            </Paper>

            <Snackbar
                open={!!error || !!success}
                autoHideDuration={6000}
                onClose={() => {
                    setError('');
                    setSuccess('');
                }}
            >
                <Alert
                    onClose={() => {
                        setError('');
                        setSuccess('');
                    }}
                    severity={error ? 'error' : 'success'}
                    sx={{ width: '100%' }}
                >
                    {error || success}
                </Alert>
            </Snackbar>
        </Box>
    );
};

export default Profile; 