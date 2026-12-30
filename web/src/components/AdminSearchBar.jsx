import React from 'react';
import { Paper, TextField, InputAdornment, Box } from '@mui/material';
import { Search as SearchIcon } from '@mui/icons-material';
import { useTheme } from '@mui/material/styles';
import { useTheme as useThemeContext } from '../context/ThemeContext';

const AdminSearchBar = ({ value, onChange, placeholder = "Search...", sx = {} }) => {
    const theme = useTheme();
    const { darkMode } = useThemeContext();

    return (
        <Box sx={{ mb: 3, ...sx }}>
            <Paper
                elevation={3}
                sx={{
                    p: 2,
                    backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                    borderRadius: 2,
                    transition: 'all 0.3s ease',
                }}
            >
                <TextField
                    fullWidth
                    variant="outlined"
                    placeholder={placeholder}
                    value={value}
                    onChange={onChange}
                    InputProps={{
                        startAdornment: (
                            <InputAdornment position="start">
                                <SearchIcon sx={{
                                    color: darkMode ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
                                    mr: 1
                                }} />
                            </InputAdornment>
                        ),
                    }}
                    sx={{
                        '& .MuiOutlinedInput-root': {
                            backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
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
                        '& .MuiInputBase-input': {
                            color: darkMode ? '#ffffff' : '#000000',
                        },
                    }}
                />
            </Paper>
        </Box>
    );
};

export default AdminSearchBar; 