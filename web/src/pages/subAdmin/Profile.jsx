import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Avatar,
  TextField,
  Button,
  Grid,
  IconButton,
  CircularProgress,
  Alert,
  Snackbar,
  Card,
  CardContent,
  Divider,
  Chip
} from '@mui/material';
import {
  PhotoCamera as PhotoCameraIcon,
  Edit as EditIcon,
  Save as SaveIcon,
  Cancel as CancelIcon,
  Person as PersonIcon,
  Email as EmailIcon,
  Phone as PhoneIcon,
  LocationOn as LocationIcon,
  School as SchoolIcon,
  Work as WorkIcon
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';

const Profile = () => {
  const { darkMode } = useThemeContext();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [imagePreview, setImagePreview] = useState(null);
  
  const [userData, setUserData] = useState({
    name: '',
    email: '',
    phone: '',
    role: '',
    profile_image_path: null
  });

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    profileImage: null
  });

  useEffect(() => {
    fetchUserProfile();
  }, []);

  const fetchUserProfile = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const userEmail = localStorage.getItem('userEmail');
      
      if (!token) {
        throw new Error('No authentication token found');
      }

      // Fetch user data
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
      
      setUserData({
        name: data.name || '',
        email: data.email || userEmail || '',
        phone: data.phone || '',
        role: data.role || 'Sub Admin',
        profile_image_path: data.profile_image_path || null
      });

      setFormData({
        name: data.name || '',
        email: data.email || userEmail || '',
        phone: data.phone || '',
        profileImage: null
      });

      if (data.profile_image_path) {
        setImagePreview(`http://localhost:5000/${data.profile_image_path}`);
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
      setSnackbar({
        open: true,
        message: 'Failed to load profile data',
        severity: 'error'
      });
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

    try {
      const token = localStorage.getItem('token');
      const formDataToSend = new FormData();

      formDataToSend.append('name', formData.name);
      formDataToSend.append('email', formData.email);
      formDataToSend.append('phone', formData.phone);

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

      setSnackbar({
        open: true,
        message: 'Profile updated successfully!',
        severity: 'success'
      });

      setEditing(false);
      await fetchUserProfile();
    } catch (error) {
      console.error('Error updating profile:', error);
      setSnackbar({
        open: true,
        message: error.message || 'Failed to update profile',
        severity: 'error'
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setFormData({
      name: userData.name,
      email: userData.email,
      phone: userData.phone,
      profileImage: null
    });
    setImagePreview(userData.profile_image_path ? `http://localhost:5000/${userData.profile_image_path}` : null);
    setEditing(false);
  };

  if (loading) {
    return (
      <Box sx={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        backgroundColor: darkMode ? '#121212' : '#f5f5f5'
      }}>
        <CircularProgress size={60} />
      </Box>
    );
  }

  return (
    <Box sx={{
      p: 3,
      backgroundColor: darkMode ? '#121212' : '#f5f5f5',
      minHeight: '100vh',
      transition: 'all 0.3s ease',
    }}>
      {/* Header */}
      <Box sx={{ mb: 4 }}>
        <Typography
          variant="h4"
          component="h1"
          sx={{
            color: darkMode ? '#ffffff' : '#2c3e50',
            fontWeight: 700,
            mb: 1
          }}
        >
          Profile Settings
        </Typography>
        <Typography
          variant="body1"
          sx={{
            color: darkMode ? '#b0b0b0' : '#666',
            fontSize: '1.1rem'
          }}
        >
          Manage your account information and preferences
        </Typography>
      </Box>

      <Grid container spacing={3}>
        {/* Profile Picture Section */}
        <Grid item xs={12} md={4}>
          <Card sx={{
            backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
            borderRadius: 3,
            boxShadow: darkMode 
              ? '0 8px 32px rgba(0, 0, 0, 0.3)'
              : '0 8px 32px rgba(0, 0, 0, 0.1)',
            border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
            p: 3,
            textAlign: 'center'
          }}>
            <Box sx={{ position: 'relative', display: 'inline-block', mb: 3 }}>
              <Avatar
                src={imagePreview}
                sx={{
                  width: 150,
                  height: 150,
                  fontSize: '3rem',
                  bgcolor: 'var(--org-primary, #1976D2)',
                  border: `4px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                  boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)'
                }}
              >
                {userData.name ? userData.name[0].toUpperCase() : 'U'}
              </Avatar>
              
              {editing && (
                <IconButton
                  component="label"
                  sx={{
                    position: 'absolute',
                    bottom: 0,
                    right: 0,
                    backgroundColor: 'var(--org-primary, #1976D2)',
                    color: 'white',
                    '&:hover': {
                      backgroundColor: 'var(--org-primary-dark, #1565C0)',
                    },
                    border: '3px solid white',
                    boxShadow: '0 2px 10px rgba(0, 0, 0, 0.2)'
                  }}
                >
                  <PhotoCameraIcon />
                  <input
                    hidden
                    accept="image/*"
                    type="file"
                    onChange={handleImageChange}
                  />
                </IconButton>
              )}
            </Box>

            <Typography variant="h5" sx={{ 
              fontWeight: 600, 
              color: darkMode ? '#ffffff' : '#2c3e50',
              mb: 1
            }}>
              {userData.name || 'User Name'}
            </Typography>
            
            <Chip
              label={userData.role}
              color="primary"
              variant="outlined"
              sx={{ mb: 2 }}
            />

            <Typography variant="body2" sx={{ 
              color: darkMode ? '#b0b0b0' : '#666',
              mb: 3
            }}>
              {userData.email}
            </Typography>

            {!editing ? (
              <Button
                variant="outlined"
                startIcon={<EditIcon />}
                onClick={() => setEditing(true)}
                sx={{
                  borderRadius: 2,
                  px: 3,
                  py: 1.5,
                  fontWeight: 600
                }}
              >
                Edit Profile
              </Button>
            ) : (
              <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                <Button
                  variant="contained"
                  startIcon={<SaveIcon />}
                  onClick={handleSubmit}
                  disabled={saving}
                  sx={{
                    borderRadius: 2,
                    px: 2,
                    py: 1.5,
                    fontWeight: 600
                  }}
                >
                  {saving ? 'Saving...' : 'Save'}
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<CancelIcon />}
                  onClick={handleCancel}
                  sx={{
                    borderRadius: 2,
                    px: 2,
                    py: 1.5,
                    fontWeight: 600
                  }}
                >
                  Cancel
                </Button>
              </Box>
            )}
          </Card>
        </Grid>

        {/* Profile Details Section */}
        <Grid item xs={12} md={8}>
          <Card sx={{
            backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
            borderRadius: 3,
            boxShadow: darkMode 
              ? '0 8px 32px rgba(0, 0, 0, 0.3)'
              : '0 8px 32px rgba(0, 0, 0, 0.1)',
            border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`
          }}>
            <CardContent sx={{ p: 4 }}>
              <Typography variant="h6" sx={{ 
                fontWeight: 600, 
                color: darkMode ? '#ffffff' : '#2c3e50',
                mb: 3,
                display: 'flex',
                alignItems: 'center',
                gap: 1
              }}>
                <PersonIcon sx={{ color: 'var(--org-primary, #1976D2)' }} />
                Personal Information
              </Typography>

              <form onSubmit={handleSubmit}>
                <Grid container spacing={3}>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Full Name"
                      value={editing ? formData.name : userData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      disabled={!editing}
                      sx={{
                        '& .MuiOutlinedInput-root': {
                          backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                          color: darkMode ? '#ffffff' : '#2c3e50',
                          '& fieldset': {
                            borderColor: darkMode ? '#444' : '#e0e0e0',
                          },
                          '&:hover fieldset': {
                            borderColor: darkMode ? '#666' : '#bdbdbd',
                          },
                          '&.Mui-focused fieldset': {
                            borderColor: 'var(--org-primary, #1976D2)',
                          },
                        },
                        '& .MuiInputLabel-root': {
                          color: darkMode ? '#b0b0b0' : '#666',
                        },
                      }}
                    />
                  </Grid>

                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Phone Number"
                      value={editing ? formData.phone : userData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      disabled={!editing}
                      sx={{
                        '& .MuiOutlinedInput-root': {
                          backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                          color: darkMode ? '#ffffff' : '#2c3e50',
                          '& fieldset': {
                            borderColor: darkMode ? '#444' : '#e0e0e0',
                          },
                          '&:hover fieldset': {
                            borderColor: darkMode ? '#666' : '#bdbdbd',
                          },
                          '&.Mui-focused fieldset': {
                            borderColor: 'var(--org-primary, #1976D2)',
                          },
                        },
                        '& .MuiInputLabel-root': {
                          color: darkMode ? '#b0b0b0' : '#666',
                        },
                      }}
                    />
                  </Grid>

                  <Grid item xs={12}>
                    <TextField
                      fullWidth
                      label="Email Address"
                      value={editing ? formData.email : userData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      disabled={!editing}
                      sx={{
                        '& .MuiOutlinedInput-root': {
                          backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                          color: darkMode ? '#ffffff' : '#2c3e50',
                          '& fieldset': {
                            borderColor: darkMode ? '#444' : '#e0e0e0',
                          },
                          '&:hover fieldset': {
                            borderColor: darkMode ? '#666' : '#bdbdbd',
                          },
                          '&.Mui-focused fieldset': {
                            borderColor: 'var(--org-primary, #1976D2)',
                          },
                        },
                        '& .MuiInputLabel-root': {
                          color: darkMode ? '#b0b0b0' : '#666',
                        },
                      }}
                    />
                  </Grid>
                </Grid>
              </form>

              <Divider sx={{ my: 4, borderColor: darkMode ? '#444' : '#e0e0e0' }} />

              {/* Account Information */}
              <Typography variant="h6" sx={{ 
                fontWeight: 600, 
                color: darkMode ? '#ffffff' : '#2c3e50',
                mb: 3,
                display: 'flex',
                alignItems: 'center',
                gap: 1
              }}>
                <WorkIcon sx={{ color: 'var(--org-primary, #1976D2)' }} />
                Account Information
              </Typography>

              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <Box sx={{ 
                    p: 2, 
                    backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                    borderRadius: 2,
                    border: `1px solid ${darkMode ? '#444' : '#e0e0e0'}`
                  }}>
                    <Typography variant="body2" sx={{ 
                      color: darkMode ? '#b0b0b0' : '#666',
                      mb: 1
                    }}>
                      Role
                    </Typography>
                    <Typography variant="body1" sx={{ 
                      fontWeight: 600,
                      color: darkMode ? '#ffffff' : '#2c3e50'
                    }}>
                      {userData.role}
                    </Typography>
                  </Box>
                </Grid>

                <Grid item xs={12} sm={6}>
                  <Box sx={{ 
                    p: 2, 
                    backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                    borderRadius: 2,
                    border: `1px solid ${darkMode ? '#444' : '#e0e0e0'}`
                  }}>
                    <Typography variant="body2" sx={{ 
                      color: darkMode ? '#b0b0b0' : '#666',
                      mb: 1
                    }}>
                      Account Status
                    </Typography>
                    <Chip
                      label="Active"
                      color="success"
                      size="small"
                      sx={{ fontWeight: 600 }}
                    />
                  </Box>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default Profile; 