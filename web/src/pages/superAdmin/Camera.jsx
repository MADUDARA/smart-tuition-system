import React, { useState, useEffect } from 'react';
import {
    Box,
    Paper,
    Typography,
    Grid,
    IconButton,
    Button,
    Chip,
    useTheme,
    Card,
    CardContent,
    CardActions,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
} from '@mui/material';
import {
    Videocam as VideocamIcon,
    VideocamOff as VideocamOffIcon,
    Settings as SettingsIcon,
    Refresh as RefreshIcon,
    Add as AddIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    PlayArrow as PlayIcon,
    Stop as StopIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import Navbar from '../../components/Navbar';
import Sidebar from '../../components/Sidebar';

// Sample camera data - replace with actual data from your backend
const sampleCameras = [
    {
        id: 1,
        name: 'Main Entrance',
        location: 'Building A',
        status: 'active',
        streamUrl: 'https://example.com/stream1',
        lastActive: '2024-03-15T10:30:00',
    },
    {
        id: 2,
        name: 'Classroom 101',
        location: 'Building B',
        status: 'inactive',
        streamUrl: 'https://example.com/stream2',
        lastActive: '2024-03-15T09:15:00',
    },
    {
        id: 3,
        name: 'Library',
        location: 'Building C',
        status: 'maintenance',
        streamUrl: 'https://example.com/stream3',
        lastActive: '2024-03-14T16:45:00',
    },
];

const CameraCard = ({ camera, onEdit, onDelete, onStatusChange }) => {
    const theme = useTheme();
    const { darkMode } = useThemeContext();
    const [isPlaying, setIsPlaying] = useState(false);

    const getStatusColor = (status) => {
        switch (status) {
            case 'active':
                return 'success';
            case 'inactive':
                return 'error';
            case 'maintenance':
                return 'warning';
            default:
                return 'default';
        }
    };

    const handlePlayPause = () => {
        setIsPlaying(!isPlaying);
    };

    return (
        <Card
            elevation={3}
            sx={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: darkMode ? '#1E293B' : '#ffffff',
                transition: 'all 0.3s ease',
                '&:hover': {
                    transform: 'translateY(-5px)',
                    boxShadow: darkMode ? '0 8px 16px rgba(0, 0, 0, 0.3)' : '0 8px 16px rgba(0, 0, 0, 0.1)',
                },
                border: darkMode ? '1px solid #333' : 'none',
            }}
        >
            <Box
                sx={{
                    position: 'relative',
                    paddingTop: '56.25%', // 16:9 aspect ratio
                    backgroundColor: darkMode ? '#000' : '#f5f5f5',
                }}
            >
                {isPlaying ? (
                    <Box
                        component="img"
                        src={camera.streamUrl}
                        alt={camera.name}
                        sx={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                        }}
                    />
                ) : (
                    <Box
                        sx={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: darkMode ? '#000' : '#f5f5f5',
                        }}
                    >
                        <VideocamOffIcon sx={{ fontSize: 48, color: darkMode ? '#666' : '#999' }} />
                    </Box>
                )}
                <IconButton
                    onClick={handlePlayPause}
                    sx={{
                        position: 'absolute',
                        bottom: 8,
                        right: 8,
                        backgroundColor: 'rgba(0, 0, 0, 0.5)',
                        '&:hover': {
                            backgroundColor: 'rgba(0, 0, 0, 0.7)',
                        },
                    }}
                >
                    {isPlaying ? (
                        <StopIcon sx={{ color: '#fff' }} />
                    ) : (
                        <PlayIcon sx={{ color: '#fff' }} />
                    )}
                </IconButton>
            </Box>
            <CardContent sx={{ flexGrow: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                    <Typography
                        variant="h6"
                        component="div"
                        sx={{
                            color: darkMode ? '#ffffff' : '#2c3e50',
                        }}
                    >
                        {camera.name}
                    </Typography>
                    <Chip
                        label={String(camera.status || '')}
                        color={camera.status === 'active' ? 'success' : 'default'}
                        size="small"
                    />
                </Box>
                <Typography
                    variant="body2"
                    sx={{
                        color: darkMode ? '#b0b0b0' : 'text.secondary',
                        mb: 1,
                    }}
                >
                    Location: {camera.location}
                </Typography>
                <Typography
                    variant="body2"
                    sx={{
                        color: darkMode ? '#b0b0b0' : 'text.secondary',
                    }}
                >
                    Last Active: {new Date(camera.lastActive).toLocaleString()}
                </Typography>
            </CardContent>
            <CardActions sx={{ justifyContent: 'flex-end', p: 2 }}>
                <IconButton
                    size="small"
                    onClick={() => onEdit(camera)}
                    sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}
                >
                    <EditIcon />
                </IconButton>
                <IconButton
                    size="small"
                    onClick={() => onDelete(camera)}
                    sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}
                >
                    <DeleteIcon />
                </IconButton>
            </CardActions>
        </Card>
    );
};

const CameraDialog = ({ open, onClose, camera, onSave }) => {
    const theme = useTheme();
    const { darkMode } = useThemeContext();
    const [formData, setFormData] = useState({
        name: '',
        location: '',
        status: 'inactive',
        streamUrl: '',
    });

    useEffect(() => {
        if (camera) {
            setFormData(camera);
        }
    }, [camera]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave(formData);
        onClose();
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="sm"
            fullWidth
            PaperProps={{
                sx: {
                    backgroundColor: darkMode ? '#1E293B' : '#ffffff',
                    color: darkMode ? '#ffffff' : '#2c3e50',
                },
            }}
        >
            <DialogTitle>
                {camera ? 'Edit Camera' : 'Add New Camera'}
            </DialogTitle>
            <form onSubmit={handleSubmit}>
                <DialogContent>
                    <Grid container spacing={2}>
                        <Grid item xs={12}>
                            <TextField
                                fullWidth
                                label="Camera Name"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                required
                                sx={{
                                    '& .MuiOutlinedInput-root': {
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                        '& fieldset': {
                                            borderColor: darkMode ? '#333' : '#e0e0e0',
                                        },
                                        '&:hover fieldset': {
                                            borderColor: darkMode ? '#444' : '#bdbdbd',
                                        },
                                        '&.Mui-focused fieldset': {
                                            borderColor: 'var(--org-primary, #4F46E5)',
                                        },
                                    },
                                    '& .MuiInputLabel-root': {
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                    },
                                }}
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                fullWidth
                                label="Location"
                                name="location"
                                value={formData.location}
                                onChange={handleChange}
                                required
                                sx={{
                                    '& .MuiOutlinedInput-root': {
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                        '& fieldset': {
                                            borderColor: darkMode ? '#333' : '#e0e0e0',
                                        },
                                        '&:hover fieldset': {
                                            borderColor: darkMode ? '#444' : '#bdbdbd',
                                        },
                                        '&.Mui-focused fieldset': {
                                            borderColor: 'var(--org-primary, #4F46E5)',
                                        },
                                    },
                                    '& .MuiInputLabel-root': {
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                    },
                                }}
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                fullWidth
                                label="Stream URL"
                                name="streamUrl"
                                value={formData.streamUrl}
                                onChange={handleChange}
                                required
                                sx={{
                                    '& .MuiOutlinedInput-root': {
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                        '& fieldset': {
                                            borderColor: darkMode ? '#333' : '#e0e0e0',
                                        },
                                        '&:hover fieldset': {
                                            borderColor: darkMode ? '#444' : '#bdbdbd',
                                        },
                                        '&.Mui-focused fieldset': {
                                            borderColor: 'var(--org-primary, #4F46E5)',
                                        },
                                    },
                                    '& .MuiInputLabel-root': {
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                    },
                                }}
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <FormControl fullWidth>
                                <InputLabel
                                    id="status-label"
                                    sx={{
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                    }}
                                >
                                    Status
                                </InputLabel>
                                <Select
                                    labelId="status-label"
                                    name="status"
                                    value={formData.status}
                                    onChange={handleChange}
                                    label="Status"
                                    sx={{
                                        color: darkMode ? '#ffffff' : '#2c3e50',
                                        '& .MuiOutlinedInput-notchedOutline': {
                                            borderColor: darkMode ? '#333' : '#e0e0e0',
                                        },
                                        '&:hover .MuiOutlinedInput-notchedOutline': {
                                            borderColor: darkMode ? '#444' : '#bdbdbd',
                                        },
                                        '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                                            borderColor: 'var(--org-primary, #4F46E5)',
                                        },
                                    }}
                                >
                                    <MenuItem value="active">Active</MenuItem>
                                    <MenuItem value="inactive">Inactive</MenuItem>
                                    <MenuItem value="maintenance">Maintenance</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose} sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                        Cancel
                    </Button>
                    <Button type="submit" variant="contained" color="primary">
                        Save
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
};

const Camera = () => {
    const theme = useTheme();
    const { darkMode } = useThemeContext();
    const [cameras, setCameras] = useState([]);
    const [loading, setLoading] = useState(true);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [selectedCamera, setSelectedCamera] = useState(null);

    useEffect(() => {
        // Simulate API call
        setTimeout(() => {
            setCameras(sampleCameras);
            setLoading(false);
        }, 1000);
    }, []);

    const handleAddCamera = () => {
        setSelectedCamera(null);
        setDialogOpen(true);
    };

    const handleEditCamera = (camera) => {
        setSelectedCamera(camera);
        setDialogOpen(true);
    };

    const handleDeleteCamera = (camera) => {
        // Implement delete functionality
        setCameras((prev) => prev.filter((c) => c.id !== camera.id));
    };

    const handleSaveCamera = (cameraData) => {
        if (selectedCamera) {
            // Update existing camera
            setCameras((prev) =>
                prev.map((c) => (c.id === selectedCamera.id ? { ...c, ...cameraData } : c))
            );
        } else {
            // Add new camera
            const newCamera = {
                ...cameraData,
                id: Date.now(),
                lastActive: new Date().toISOString(),
            };
            setCameras((prev) => [...prev, newCamera]);
        }
    };

    return (
        <Box sx={{
            display: 'flex',
            minHeight: '100vh',
            backgroundColor: darkMode ? '#0B1120' : '#f8f9fa',
            overflow: 'hidden'
        }}>
            <Navbar />
            <Sidebar />
            <Box
                component="main"
                sx={{
                    flexGrow: 1,
                    p: { xs: 1, sm: 2, md: 3, lg: 4, xl: 5 },
                    mt: 8,
                    backgroundColor: darkMode ? '#0B1120' : '#f8f9fa',
                    height: 'calc(100vh - 64px)',
                    overflow: 'auto',
                    maxWidth: '100%',
                    mx: 'auto',
                    width: { xl: '95%', '2xl': '90%' },
                    '&::-webkit-scrollbar': {
                        width: '8px',
                    },
                    '&::-webkit-scrollbar-track': {
                        background: darkMode ? '#1E293B' : '#f1f1f1',
                    },
                    '&::-webkit-scrollbar-thumb': {
                        background: darkMode ? '#333' : '#888',
                        borderRadius: '4px',
                    },
                    '&::-webkit-scrollbar-thumb:hover': {
                        background: darkMode ? '#444' : '#666',
                    },
                }}
            >
                {/* Enhanced Header */}
                <Box sx={{ 
                    display: 'flex', 
                    flexDirection: { xs: 'column', sm: 'column', md: 'row' },
                    justifyContent: 'space-between', 
                    alignItems: { xs: 'stretch', md: 'center' }, 
                    mb: { xs: 2, sm: 3, md: 4 },
                    p: { xs: 1.5, sm: 2, md: 3 },
                    background: darkMode 
                      ? 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)'
                      : 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
                    borderRadius: { xs: '12px', sm: '16px', md: '20px' },
                    border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                    boxShadow: darkMode 
                      ? '0 8px 32px rgba(0,0,0,0.3)'
                      : '0 8px 32px rgba(0,0,0,0.1)',
                }}>
                    <Box sx={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: { xs: 1.5, sm: 2 }, 
                        mb: { xs: 2, sm: 2, md: 0 },
                        width: { xs: '100%', md: 'auto' },
                    }}>
                        <Box
                            sx={{
                                backgroundColor: 'var(--org-primary-soft, #4F46E515)',
                                width: { xs: 40, sm: 48, md: 56, lg: 64 },
                                height: { xs: 40, sm: 48, md: 56, lg: 64 },
                                borderRadius: '50%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                border: `3px solid var(--org-primary, #4F46E5)`,
                                fontSize: { xs: '1.2rem', sm: '1.5rem', md: '1.8rem' },
                            }}
                        >
                            📹
                        </Box>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography
                                variant="h3"
                                sx={{
                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                    fontWeight: 'bold',
                                    mb: 0.5,
                                    fontSize: { 
                                        xs: '1.2rem', 
                                        sm: '1.5rem', 
                                        md: '2rem', 
                                        lg: '2.5rem',
                                        xl: '3rem' 
                                    },
                                    background: darkMode 
                                      ? 'linear-gradient(135deg, #ffffff 0%, #b0b0b0 100%)'
                                      : 'linear-gradient(135deg, #2c3e50 0%, #546e7a 100%)',
                                    backgroundClip: 'text',
                                    textFillColor: 'transparent',
                                    WebkitBackgroundClip: 'text',
                                    WebkitTextFillColor: 'transparent',
                                    lineHeight: 1.2,
                                    wordBreak: 'break-word',
                                }}
                            >
                                Camera Management
                            </Typography>
                            <Typography
                                variant="h6"
                                sx={{
                                    color: darkMode ? '#b0b0b0' : '#546e7a',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1,
                                    fontSize: { 
                                        xs: '0.8rem', 
                                        sm: '0.9rem', 
                                        md: '1rem', 
                                        lg: '1.1rem' 
                                    },
                                    flexWrap: 'wrap',
                                    lineHeight: 1.3,
                                }}
                            >
                                🎥 Monitor and manage security cameras
                            </Typography>
                        </Box>
                    </Box>
                    <Button
                        variant="contained"
                        startIcon={<AddIcon sx={{ fontSize: { xs: '1rem', sm: '1.2rem' } }} />}
                        onClick={handleAddCamera}
                        sx={{
                            backgroundColor: 'var(--org-primary, #4F46E5)',
                            borderRadius: { xs: '8px', sm: '10px', md: '12px' },
                            px: { xs: 2, sm: 2.5, md: 3 },
                            py: { xs: 1, sm: 1.2, md: 1.5 },
                            fontWeight: 600,
                            textTransform: 'none',
                            fontSize: { xs: '0.85rem', sm: '0.9rem', md: '1rem' },
                            minHeight: { xs: '36px', sm: '40px', md: '44px' },
                            width: { xs: '100%', sm: '100%', md: 'auto' },
                            boxShadow: darkMode 
                              ? '0 4px 16px var(--org-primary-border, rgba(79, 70, 229, 0.3))'
                              : '0 4px 16px var(--org-primary-soft, rgba(79, 70, 229, 0.2))',
                            '&:hover': {
                                backgroundColor: 'var(--org-primary-dark, #4338CA)',
                                transform: 'translateY(-2px)',
                                boxShadow: darkMode 
                                  ? '0 6px 20px var(--org-primary-border, rgba(79, 70, 229, 0.4))'
                                  : '0 6px 20px var(--org-primary-border, rgba(79, 70, 229, 0.3))',
                            },
                            transition: 'all 0.3s ease',
                        }}
                    >
                        Add Camera
                    </Button>
                </Box>
                <Grid container spacing={3}>
                    {loading ? (
                        <Grid item xs={12}>
                            <Typography align="center">Loading cameras...</Typography>
                        </Grid>
                    ) : cameras.length === 0 ? (
                        <Grid item xs={12}>
                            <Typography align="center">No cameras found</Typography>
                        </Grid>
                    ) : (
                        cameras.map((camera) => (
                            <Grid item xs={12} sm={6} md={4} key={camera.id}>
                                <CameraCard
                                    camera={camera}
                                    onEdit={handleEditCamera}
                                    onDelete={handleDeleteCamera}
                                />
                            </Grid>
                        ))
                    )}
                </Grid>
                <CameraDialog
                    open={dialogOpen}
                    onClose={() => setDialogOpen(false)}
                    camera={selectedCamera}
                    onSave={handleSaveCamera}
                />
            </Box>
        </Box>
    );
};

export default Camera; 