import React, { useState } from 'react';
import { 
    Box, 
    Avatar, 
    Typography, 
    IconButton, 
    Chip,
    Button
} from '@mui/material';
import { 
    PhotoCamera as PhotoCameraIcon,
    Delete as DeleteIcon,
    CloudUpload as CloudUploadIcon
} from '@mui/icons-material';
import { useTheme } from '@mui/material/styles';
import { useTheme as useThemeContext } from '../context/ThemeContext';

const ImageUpload = ({
    imagePreview,
    onImageChange,
    onRemoveImage,
    size = 120,
    accept = "image/*",
    id = "image-upload",
    maxSize = 5 * 1024 * 1024, // 5MB default
    showFileInfo = true,
    variant = "avatar", // "avatar" or "card"
    label = "Upload Profile Photo"
}) => {
    const theme = useTheme();
    const { darkMode } = useThemeContext();
    const [imageError, setImageError] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);

    const handleImageChange = (event) => {
        const file = event.target.files[0];
        setImageError(''); // Clear previous errors

        if (file) {
            console.log('ImageUpload: File selected:', file);
            // Validate file type
            if (!file.type.startsWith('image/')) {
                setImageError('Please select a valid image file');
                return;
            }

            // Validate file size
            if (file.size > maxSize) {
                setImageError(`Image size should be less than ${(maxSize / 1024 / 1024).toFixed(0)}MB`);
                return;
            }

            setSelectedFile(file);
            console.log('ImageUpload: Calling onImageChange with event');
            onImageChange(event);
            
            // Also create a preview immediately for better UX
            const reader = new FileReader();
            reader.onloadend = () => {
                console.log('ImageUpload: Created immediate preview');
            };
            reader.readAsDataURL(file);
        }
    };

    const handleRemoveImage = () => {
        setSelectedFile(null);
        setImageError('');
        // Reset the file input
        const fileInput = document.getElementById(id);
        if (fileInput) {
            fileInput.value = '';
        }
        if (onRemoveImage) {
            onRemoveImage();
        }
    };

    if (variant === "card") {
        console.log('ImageUpload: Rendering card variant with imagePreview:', imagePreview);
        return (
            <Box sx={{ 
                display: 'flex', 
                flexDirection: 'column', 
                alignItems: 'center', 
                mb: 3,
                p: 2,
                border: `2px dashed ${darkMode ? 'rgba(255, 255, 255, 0.23)' : 'rgba(0, 0, 0, 0.23)'}`,
                borderRadius: 2,
                backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.02)',
                transition: 'all 0.3s ease',
                '&:hover': {
                    borderColor: 'var(--org-primary, #4F46E5)',
                    backgroundColor: 'var(--org-primary-soft, rgba(79, 70, 229, 0.06))',
                }
            }}>
                <Box sx={{ position: 'relative', mb: 2 }}>
                    <Avatar
                        src={imagePreview}
                        sx={{ 
                            width: size, 
                            height: size, 
                            border: '3px solid var(--org-primary, #4F46E5)',
                            backgroundColor: darkMode ? '#424242' : '#e0e0e0',
                            boxShadow: '0 4px 8px rgba(0,0,0,0.1)'
                        }}
                    >
                        {!imagePreview && <PhotoCameraIcon />}
                    </Avatar>
                    {imagePreview && (
                        <Typography variant="caption" sx={{ mt: 1, color: 'green' }}>
                            Image loaded successfully
                        </Typography>
                    )}
                    {imagePreview && (
                        <IconButton
                            onClick={handleRemoveImage}
                            sx={{
                                position: 'absolute',
                                top: -8,
                                right: -8,
                                backgroundColor: '#f44336',
                                color: 'white',
                                '&:hover': {
                                    backgroundColor: '#d32f2f',
                                },
                                width: 32,
                                height: 32,
                            }}
                        >
                            <DeleteIcon fontSize="small" />
                        </IconButton>
                    )}
                </Box>
                
                <input
                    accept={accept}
                    style={{ display: 'none' }}
                    id={id}
                    type="file"
                    onChange={handleImageChange}
                />
                
                <Box sx={{ textAlign: 'center' }}>
                    <label htmlFor={id}>
                        <Button
                            variant="outlined"
                            component="span"
                            startIcon={<CloudUploadIcon />}
                            sx={{
                                mb: 1,
                                borderColor: 'var(--org-primary, #4F46E5)',
                                color: 'var(--org-primary, #4F46E5)',
                                '&:hover': {
                                    borderColor: 'var(--org-primary-dark, #4338CA)',
                                    backgroundColor: 'var(--org-primary-soft, rgba(79, 70, 229, 0.08))',
                                }
                            }}
                        >
                            {imagePreview ? 'Change Photo' : label}
                        </Button>
                    </label>
                    
                    <Typography 
                        variant="caption" 
                        sx={{ 
                            display: 'block',
                            color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
                            mt: 1
                        }}
                    >
                        Supported formats: JPG, PNG, GIF (Max {(maxSize / 1024 / 1024).toFixed(0)}MB)
                    </Typography>
                    
                    {imageError && (
                        <Chip
                            label={imageError}
                            color="error"
                            size="small"
                            sx={{ mt: 1 }}
                        />
                    )}
                    
                    {selectedFile && showFileInfo && (
                        <Chip
                            label={`${selectedFile.name} (${(selectedFile.size / 1024 / 1024).toFixed(2)}MB)`}
                            color="primary"
                            size="small"
                            sx={{ mt: 1 }}
                        />
                    )}
                </Box>
            </Box>
        );
    }

    // Default avatar variant
    return (
        <Box sx={{ display: 'flex', justifyContent: 'center', mb: 3 }}>
            <input
                accept={accept}
                style={{ display: 'none' }}
                id={id}
                type="file"
                onChange={handleImageChange}
            />
            <label htmlFor={id}>
                <Box sx={{ position: 'relative', cursor: 'pointer' }}>
                    <Avatar
                        src={imagePreview}
                        sx={{
                            width: size,
                            height: size,
                            border: '2px solid var(--org-primary, #4F46E5)',
                            backgroundColor: darkMode ? '#424242' : '#e0e0e0',
                        }}
                    />
                    <Box
                        sx={{
                            position: 'absolute',
                            bottom: 2,
                            right: 2,
                            width: 34,
                            height: 34,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: 'var(--org-primary, #4F46E5)',
                            color: 'var(--org-primary-text, #FFFFFF)',
                            borderRadius: '50%',
                        }}
                    >
                        <PhotoCameraIcon sx={{ fontSize: 18, color: 'var(--org-primary-text, #FFFFFF)' }} />
                    </Box>
                </Box>
            </label>
            {imageError && (
                <Chip
                    label={imageError}
                    color="error"
                    size="small"
                    sx={{ mt: 1, display: 'block' }}
                />
            )}
        </Box>
    );
};

export default ImageUpload; 