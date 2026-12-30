import React, { useState, useEffect } from 'react';
import {
    Box,
    Button,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    IconButton,
    Paper,
    Typography,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    CircularProgress,
    useTheme,
    InputAdornment,
    Divider,
    Grid,
    Card,
    CardContent,
    CardMedia,
    CardActions,
    Avatar,
    Chip
} from '@mui/material';
import { Edit as EditIcon, Delete as DeleteIcon, Add as AddIcon, Search as SearchIcon, Email as EmailIcon, Phone as PhoneIcon, LocationOn as LocationIcon } from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import Navbar from '../../components/Navbar';
import AdminSearchBar from '../../components/AdminSearchBar';
import ImageUpload from '../../components/ImageUpload';

const TeacherPage = () => {
    const theme = useTheme();
    const { darkMode } = useThemeContext();
    const [teachers, setTeachers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [openDialog, setOpenDialog] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedTeacher, setSelectedTeacher] = useState(null);
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        street: '',
        city: '',
        district: '',
        country: 'Sri Lanka',
        subjects: '',
        qualification: '',
        experience: 0,
        description: '',
        profileImage: null
    });
    const [profileImagePreview, setProfileImagePreview] = useState(null);

    useEffect(() => {
        fetchTeachers();
    }, []);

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
            setTeachers(data);
        } catch (error) {
            console.error('Error fetching teachers:', error);
            alert('Failed to fetch teachers. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleOpenDialog = (teacher = null) => {
        if (teacher) {
            setSelectedTeacher(teacher);
            setFormData({
                name: teacher.name,
                email: teacher.email,
                phone: teacher.phone,
                street: teacher.street || '',
                city: teacher.city || '',
                district: teacher.district || '',
                country: teacher.country || 'Sri Lanka',
                subjects: teacher.subjects,
                qualification: teacher.qualification,
                experience: teacher.experience,
                description: teacher.description || '',
                profileImage: null
            });
            setProfileImagePreview(teacher.profile_image_path ? `http://localhost:5000/${teacher.profile_image_path}` : null);
        } else {
            setSelectedTeacher(null);
            setFormData({
                name: '',
                email: '',
                phone: '',
                street: '',
                city: '',
                district: '',
                country: 'Sri Lanka',
                subjects: '',
                qualification: '',
                experience: 0,
                description: '',
                profileImage: null
            });
            setProfileImagePreview(null);
        }
        setOpenDialog(true);
    };

    const handleCloseDialog = () => {
        setOpenDialog(false);
        setSelectedTeacher(null);
        setFormData({
            name: '',
            email: '',
            phone: '',
            street: '',
            city: '',
            district: '',
            country: 'Sri Lanka',
            subjects: '',
            qualification: '',
            experience: 0,
            description: '',
            profileImage: null
        });
        setProfileImagePreview(null);
    };

    const handleProfileImageChange = (event) => {
        const file = event.target.files[0];
        if (file) {
            setFormData({ ...formData, profileImage: file });
            const reader = new FileReader();
            reader.onloadend = () => {
                setProfileImagePreview(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSubmit = async () => {
        try {
            const token = localStorage.getItem('token');
            const formDataToSend = new FormData();

            // Add all required fields
            formDataToSend.append('name', formData.name);
            formDataToSend.append('email', formData.email);
            formDataToSend.append('password', 'password123'); // Add default password
            formDataToSend.append('phone', formData.phone);

            // Combine address fields into a single address
            const address = `${formData.street}, ${formData.city}, ${formData.district}, ${formData.country}`;
            formDataToSend.append('address', address);

            formDataToSend.append('subjects', formData.subjects);
            formDataToSend.append('qualification', formData.qualification);
            formDataToSend.append('experience', formData.experience.toString());
            formDataToSend.append('description', formData.description);

            if (formData.profileImage) {
                formDataToSend.append('id_card', formData.profileImage);
            }

            // Log the form data being sent
            console.log('Form Data being sent:', {
                name: formData.name,
                email: formData.email,
                phone: formData.phone,
                address: address,
                subjects: formData.subjects,
                qualification: formData.qualification,
                experience: formData.experience,
                description: formData.description
            });

            // Log each field in FormData
            for (let pair of formDataToSend.entries()) {
                console.log(pair[0] + ': ' + pair[1]);
            }

            const url = selectedTeacher
                ? `http://localhost:5000/api/teachers/${selectedTeacher.id}`
                : 'http://localhost:5000/api/teachers/register';

            console.log('Sending request to:', url);

            const response = await fetch(url, {
                method: selectedTeacher ? 'PUT' : 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`
                },
                body: formDataToSend
            });

            const responseData = await response.json();
            console.log('Server response:', responseData);

            if (!response.ok) {
                console.error('Server response:', responseData);
                throw new Error(responseData.message || 'Failed to save teacher');
            }

            console.log('Teacher saved successfully:', responseData);
            await fetchTeachers();
            handleCloseDialog();
        } catch (error) {
            console.error('Error saving teacher:', error);
            alert(error.message || 'Failed to save teacher. Please try again.');
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm('Are you sure you want to delete this teacher?')) {
            try {
                const token = localStorage.getItem('token');
                const response = await fetch(`http://localhost:5000/api/teachers/${id}`, {
                    method: 'DELETE',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                });

                if (!response.ok) {
                    throw new Error('Failed to delete teacher');
                }

                await fetchTeachers();
            } catch (error) {
                console.error('Error deleting teacher:', error);
                alert('Failed to delete teacher. Please try again.');
            }
        }
    };

    const textFieldStyles = {
        marginBottom: 2,
        '& .MuiOutlinedInput-root': {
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
        },
        '& .MuiInputBase-input': {
            color: darkMode ? '#ffffff' : '#000000',
        },
    };

    const tableStyles = {
        '& .MuiTableHead-root': {
            backgroundColor: darkMode ? '#1a1a1a' : '#f5f5f5',
            '& .MuiTableCell-head': {
                color: darkMode ? '#ffffff' : '#000000',
                fontWeight: 'bold',
                borderBottom: `1px solid ${darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)'}`,
            },
        },
        '& .MuiTableBody-root': {
            '& .MuiTableRow-root': {
                '&:nth-of-type(odd)': {
                    backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                },
                '&:hover': {
                    backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)',
                },
            },
            '& .MuiTableCell-body': {
                color: darkMode ? '#ffffff' : '#000000',
                borderBottom: `1px solid ${darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)'}`,
            },
        },
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', minHeight: '100vh', backgroundColor: darkMode ? '#121212' : '#f8f9fa' }}>
                <Navbar />
                <Box
                    component="main"
                    sx={{
                        flexGrow: 1,
                        p: 3,
                        mt: 8,
                        backgroundColor: darkMode ? '#121212' : '#f8f9fa',
                    }}
                >
                    <Box display="flex" justifyContent="center" alignItems="center" minHeight="80vh">
                        <CircularProgress />
                    </Box>
                </Box>
            </Box>
        );
    }

    return (
        <Box sx={{ display: 'flex' }}>
            <Navbar />
            <Box
                component="main"
                sx={{
                    flexGrow: 1,
                    p: 3,
                    mt: 8,
                    backgroundColor: darkMode ? '#121212' : '#f5f5f5',
                    minHeight: '100vh',
                }}
            >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                    <Typography variant="h4" sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                        Teachers
                    </Typography>
                    <Button
                        variant="contained"
                        startIcon={<AddIcon />}
                        onClick={() => handleOpenDialog()}
                        aria-label="Add Teacher"
                    >
                        Add Teacher
                    </Button>
                </Box>

                <Box sx={{ mb: 3 }}>
                    <TextField
                        fullWidth
                        variant="outlined"
                        placeholder="Search teachers..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        InputProps={{
                            startAdornment: <SearchIcon sx={{ mr: 1, color: darkMode ? '#ffffff' : '#2c3e50' }} />,
                        }}
                        sx={{
                            backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                            '& .MuiOutlinedInput-root': {
                                '& fieldset': {
                                    borderColor: darkMode ? '#333' : '#e0e0e0',
                                },
                                '&:hover fieldset': {
                                    borderColor: darkMode ? '#666' : '#bdbdbd',
                                },
                            },
                        }}
                    />
                </Box>

                {loading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
                        <CircularProgress />
                    </Box>
                ) : (
                    <Grid container spacing={3}>
                        {teachers
                            .filter(teacher =>
                                teacher.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                teacher.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                teacher.subjects.toLowerCase().includes(searchQuery.toLowerCase())
                            )
                            .map((teacher) => (
                                <Grid item xs={12} sm={6} md={4} lg={3} key={teacher.id}>
                                    <Card
                                        sx={{
                                            height: '100%',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            background: darkMode
                                                ? 'linear-gradient(145deg, #1a1a1a, #242424)'
                                                : 'linear-gradient(145deg, #ffffff, #f8f9fa)',
                                            transition: 'all 0.3s ease-in-out',
                                            position: 'relative',
                                            overflow: 'hidden',
                                            '&::before': {
                                                content: '""',
                                                position: 'absolute',
                                                top: 0,
                                                left: 0,
                                                right: 0,
                                                height: '4px',
                                                background: 'linear-gradient(90deg, var(--org-primary, #1976D2), #42a5f5, #90caf9)',
                                                opacity: 0,
                                                transition: 'opacity 0.3s ease-in-out',
                                            },
                                            '&:hover': {
                                                transform: 'translateY(-8px)',
                                                boxShadow: darkMode
                                                    ? '0 12px 20px rgba(0, 0, 0, 0.4)'
                                                    : '0 12px 20px rgba(0, 0, 0, 0.15)',
                                                '&::before': {
                                                    opacity: 1,
                                                },
                                                '& .MuiCardMedia-root': {
                                                    transform: 'scale(1.05)',
                                                },
                                                '& .MuiCardContent-root': {
                                                    background: darkMode
                                                        ? 'linear-gradient(145deg, #242424, #2c2c2c)'
                                                        : 'linear-gradient(145deg, #fafafa, #f5f5f5)',
                                                },
                                                '& .MuiCardActions-root': {
                                                    opacity: 1,
                                                    transform: 'translateY(0)',
                                                },
                                            },
                                        }}
                                    >
                                        <CardMedia
                                            component="div"
                                            sx={{
                                                height: 200,
                                                position: 'relative',
                                                background: darkMode
                                                    ? 'linear-gradient(145deg, #333, #444)'
                                                    : 'linear-gradient(145deg, #f5f5f5, #e0e0e0)',
                                                transition: 'transform 0.3s ease-in-out',
                                                overflow: 'hidden',
                                                '&::after': {
                                                    content: '""',
                                                    position: 'absolute',
                                                    top: 0,
                                                    left: 0,
                                                    right: 0,
                                                    bottom: 0,
                                                    background: darkMode
                                                        ? 'linear-gradient(to bottom, var(--org-primary-soft, rgba(25, 118, 210, 0.2)), rgba(66, 165, 245, 0.6))'
                                                        : 'linear-gradient(to bottom, var(--org-primary-soft, rgba(25, 118, 210, 0.1)), rgba(66, 165, 245, 0.4))',
                                                    opacity: 0,
                                                    transition: 'opacity 0.3s ease-in-out',
                                                },
                                                '&:hover::after': {
                                                    opacity: 1,
                                                },
                                            }}
                                        >
                                            {teacher.profile_image_path ? (
                                                <img
                                                    src={`http://localhost:5000/${teacher.profile_image_path}`}
                                                    alt={teacher.name}
                                                    style={{
                                                        width: '100%',
                                                        height: '100%',
                                                        objectFit: 'cover',
                                                        transition: 'transform 0.3s ease-in-out',
                                                    }}
                                                />
                                            ) : (
                                                <Avatar
                                                    sx={{
                                                        width: 120,
                                                        height: 120,
                                                        position: 'absolute',
                                                        top: '50%',
                                                        left: '50%',
                                                        transform: 'translate(-50%, -50%)',
                                                        fontSize: '3rem',
                                                        background: darkMode
                                                            ? 'linear-gradient(145deg, #666, #888)'
                                                            : 'linear-gradient(145deg, #e0e0e0, #f5f5f5)',
                                                        transition: 'all 0.3s ease-in-out',
                                                        '&:hover': {
                                                            transform: 'translate(-50%, -50%) scale(1.1)',
                                                            boxShadow: '0 0 20px rgba(25, 118, 210, 0.3)',
                                                        },
                                                    }}
                                                >
                                                    {teacher.name.charAt(0)}
                                                </Avatar>
                                            )}
                                        </CardMedia>
                                        <CardContent
                                            sx={{
                                                flexGrow: 1,
                                                transition: 'all 0.3s ease-in-out',
                                                position: 'relative',
                                                background: darkMode
                                                    ? 'linear-gradient(145deg, #1a1a1a, #242424)'
                                                    : 'linear-gradient(145deg, #ffffff, #f8f9fa)',
                                            }}
                                        >
                                            <Typography
                                                gutterBottom
                                                variant="h5"
                                                component="div"
                                                sx={{
                                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                                    fontWeight: 'bold',
                                                    transition: 'color 0.3s ease-in-out',
                                                    background: 'linear-gradient(90deg, var(--org-primary, #1976D2), #42a5f5)',
                                                    WebkitBackgroundClip: 'text',
                                                    WebkitTextFillColor: 'transparent',
                                                    '&:hover': {
                                                        background: 'linear-gradient(90deg, #42a5f5, var(--org-primary, #1976D2))',
                                                        WebkitBackgroundClip: 'text',
                                                        WebkitTextFillColor: 'transparent',
                                                    },
                                                }}
                                            >
                                                {teacher.name}
                                            </Typography>
                                            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                                                <EmailIcon sx={{
                                                    mr: 1,
                                                    color: darkMode ? '#b0b0b0' : '#666',
                                                    transition: 'color 0.3s ease-in-out',
                                                }} />
                                                <Typography
                                                    variant="body2"
                                                    sx={{
                                                        color: darkMode ? '#b0b0b0' : '#666',
                                                        transition: 'color 0.3s ease-in-out',
                                                    }}
                                                >
                                                    {teacher.email}
                                                </Typography>
                                            </Box>
                                            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                                                <PhoneIcon sx={{
                                                    mr: 1,
                                                    color: darkMode ? '#b0b0b0' : '#666',
                                                    transition: 'color 0.3s ease-in-out',
                                                }} />
                                                <Typography
                                                    variant="body2"
                                                    sx={{
                                                        color: darkMode ? '#b0b0b0' : '#666',
                                                        transition: 'color 0.3s ease-in-out',
                                                    }}
                                                >
                                                    {teacher.phone}
                                                </Typography>
                                            </Box>
                                            <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                                                <LocationIcon sx={{
                                                    mr: 1,
                                                    color: darkMode ? '#b0b0b0' : '#666',
                                                    transition: 'color 0.3s ease-in-out',
                                                }} />
                                                <Typography
                                                    variant="body2"
                                                    sx={{
                                                        color: darkMode ? '#b0b0b0' : '#666',
                                                        transition: 'color 0.3s ease-in-out',
                                                    }}
                                                >
                                                    {teacher.address}
                                                </Typography>
                                            </Box>
                                            <Box sx={{ mb: 2 }}>
                                                <Typography
                                                    variant="body2"
                                                    sx={{
                                                        color: darkMode ? '#b0b0b0' : '#666',
                                                        fontWeight: 'bold',
                                                        mb: 1,
                                                    }}
                                                >
                                                    Subjects:
                                                </Typography>
                                                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                                    {teacher.subjects.split(',').map((subject, index) => (
                                                        <Chip
                                                            key={index}
                                                            label={subject.trim()}
                                                            size="small"
                                                            sx={{
                                                                background: darkMode
                                                                    ? 'linear-gradient(145deg, #333, #444)'
                                                                    : 'linear-gradient(145deg, #e0e0e0, #f5f5f5)',
                                                                color: darkMode ? '#ffffff' : '#2c3e50',
                                                                transition: 'all 0.3s ease-in-out',
                                                                '&:hover': {
                                                                    background: 'linear-gradient(90deg, var(--org-primary, #1976D2), #42a5f5)',
                                                                    color: '#ffffff',
                                                                    transform: 'translateY(-2px)',
                                                                    boxShadow: '0 2px 8px rgba(25, 118, 210, 0.3)',
                                                                },
                                                            }}
                                                        />
                                                    ))}
                                                </Box>
                                            </Box>
                                            <Box sx={{ mb: 2 }}>
                                                <Typography
                                                    variant="body2"
                                                    sx={{
                                                        color: darkMode ? '#b0b0b0' : '#666',
                                                        fontWeight: 'bold',
                                                        transition: 'color 0.3s ease-in-out',
                                                    }}
                                                >
                                                    Experience: {teacher.experience} years
                                                </Typography>
                                            </Box>
                                        </CardContent>
                                        <CardActions
                                            sx={{
                                                justifyContent: 'flex-end',
                                                p: 2,
                                                opacity: 0.7,
                                                transform: 'translateY(10px)',
                                                transition: 'all 0.3s ease-in-out',
                                                background: darkMode
                                                    ? 'linear-gradient(145deg, rgba(0,0,0,0.2), rgba(0,0,0,0.3))'
                                                    : 'linear-gradient(145deg, rgba(0,0,0,0.02), rgba(0,0,0,0.05))',
                                            }}
                                        >
                                            <IconButton
                                                color="primary"
                                                onClick={() => handleOpenDialog(teacher)}
                                                sx={{
                                                    mr: 1,
                                                    transition: 'all 0.3s ease-in-out',
                                                    background: 'linear-gradient(145deg, var(--org-primary-soft, rgba(25, 118, 210, 0.1)), rgba(66, 165, 245, 0.1))',
                                                    '&:hover': {
                                                        transform: 'scale(1.1)',
                                                        background: 'linear-gradient(145deg, var(--org-primary-soft, rgba(25, 118, 210, 0.2)), rgba(66, 165, 245, 0.2))',
                                                        boxShadow: '0 0 10px rgba(25, 118, 210, 0.3)',
                                                    },
                                                }}
                                            >
                                                <EditIcon />
                                            </IconButton>
                                            <IconButton
                                                color="error"
                                                onClick={() => handleDelete(teacher.id)}
                                                sx={{
                                                    transition: 'all 0.3s ease-in-out',
                                                    background: 'linear-gradient(145deg, rgba(211, 47, 47, 0.1), rgba(244, 67, 54, 0.1))',
                                                    '&:hover': {
                                                        transform: 'scale(1.1)',
                                                        background: 'linear-gradient(145deg, rgba(211, 47, 47, 0.2), rgba(244, 67, 54, 0.2))',
                                                        boxShadow: '0 0 10px rgba(211, 47, 47, 0.3)',
                                                    },
                                                }}
                                            >
                                                <DeleteIcon />
                                            </IconButton>
                                        </CardActions>
                                    </Card>
                                </Grid>
                            ))}
                    </Grid>
                )}

                <Dialog
                    open={openDialog}
                    onClose={handleCloseDialog}
                    maxWidth="md"
                    fullWidth
                    PaperProps={{
                        sx: {
                            backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                            color: darkMode ? '#ffffff' : '#000000',
                        },
                    }}
                >
                    <DialogTitle>
                        {selectedTeacher ? 'Edit Teacher' : 'Add New Teacher'}
                    </DialogTitle>
                    <DialogContent>
                        <Box display="flex" flexDirection="column" gap={2} mt={2}>
                            <ImageUpload
                                imagePreview={profileImagePreview}
                                onImageChange={handleProfileImageChange}
                                id="profile-image-upload"
                            />

                            <TextField
                                label="Name"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                fullWidth
                                sx={textFieldStyles}
                            />
                            <TextField
                                label="Email"
                                type="email"
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                fullWidth
                                sx={textFieldStyles}
                            />
                            <TextField
                                label="Phone"
                                value={formData.phone}
                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                fullWidth
                                sx={textFieldStyles}
                            />
                            <FormControl fullWidth sx={textFieldStyles}>
                                <InputLabel>Subject</InputLabel>
                                <Select
                                    value={formData.subjects}
                                    onChange={(e) => setFormData({ ...formData, subjects: e.target.value })}
                                    label="Subject"
                                    sx={{
                                        color: darkMode ? '#ffffff' : '#000000',
                                        '& .MuiSelect-icon': {
                                            color: darkMode ? '#ffffff' : '#000000',
                                        },
                                    }}
                                >
                                    <MenuItem value="Mathematics">Mathematics</MenuItem>
                                    <MenuItem value="Physics">Physics</MenuItem>
                                    <MenuItem value="Chemistry">Chemistry</MenuItem>
                                    <MenuItem value="Biology">Biology</MenuItem>
                                    <MenuItem value="ICT">ICT</MenuItem>
                                    <MenuItem value="Business Studies">Business Studies</MenuItem>
                                    <MenuItem value="Accounting">Accounting</MenuItem>
                                    <MenuItem value="Economics">Economics</MenuItem>
                                </Select>
                            </FormControl>
                            <TextField
                                label="Qualification"
                                value={formData.qualification}
                                onChange={(e) => setFormData({ ...formData, qualification: e.target.value })}
                                fullWidth
                                sx={textFieldStyles}
                            />
                            <TextField
                                label="Experience (years)"
                                type="number"
                                value={formData.experience}
                                onChange={(e) => setFormData({ ...formData, experience: parseInt(e.target.value) })}
                                fullWidth
                                inputProps={{ min: 0 }}
                                sx={textFieldStyles}
                            />
                            <TextField
                                label="Description"
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                fullWidth
                                multiline
                                rows={4}
                                placeholder="Enter teacher's description, achievements, or any additional information..."
                                sx={textFieldStyles}
                            />
                            <Divider
                                sx={{
                                    my: 3,
                                    borderColor: darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)',
                                    borderWidth: '1px',
                                    backgroundColor: 'transparent'
                                }}
                            />
                            <Typography
                                variant="h6"
                                sx={{
                                    mb: 2,
                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                    fontWeight: 'bold',
                                    borderBottom: `2px solid ${darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)'}`,
                                    pb: 1
                                }}
                            >
                                Address Details
                            </Typography>
                            <TextField
                                label="Street Address"
                                value={formData.street}
                                onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                                fullWidth
                                sx={textFieldStyles}
                            />
                            <TextField
                                label="City"
                                value={formData.city}
                                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                                fullWidth
                                sx={textFieldStyles}
                            />
                            <TextField
                                label="District"
                                value={formData.district}
                                onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                                fullWidth
                                sx={textFieldStyles}
                            />
                            <TextField
                                label="Country"
                                value={formData.country}
                                onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                                fullWidth
                                sx={textFieldStyles}
                            />
                        </Box>
                    </DialogContent>
                    <DialogActions>
                        <Button
                            onClick={handleCloseDialog}
                            sx={{
                                color: darkMode ? '#ffffff' : '#000000',
                            }}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleSubmit}
                            variant="contained"
                            color="primary"
                        >
                            {selectedTeacher ? 'Update' : 'Add'}
                        </Button>
                    </DialogActions>
                </Dialog>
            </Box>
        </Box>
    );
};

export default TeacherPage; 