import React from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, useTheme, Box } from '@mui/material';
import { useTheme as useThemeContext } from '../context/ThemeContext';

const ThemedDialog = ({ open, onClose, maxWidth = 'sm', fullWidth = false, title, children, actions }) => {
    const theme = useTheme();
    const { darkMode } = useThemeContext();

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth={maxWidth}
            fullWidth={fullWidth}
            PaperProps={{
                sx: {
                    backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                    color: darkMode ? '#ffffff' : '#2c3e50',
                    margin: 2,
                    borderRadius: 2,
                    overflow: 'hidden'
                }
            }}
            sx={{
                '& .MuiDialog-container': {
                    backgroundColor: darkMode ? 'rgba(0, 0, 0, 0.8)' : 'rgba(0, 0, 0, 0.5)',
                    backdropFilter: 'none',
                },
                '& .MuiBackdrop-root': {
                    backgroundColor: 'transparent'
                },
                '& .MuiDialog-paper': {
                    backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                    color: darkMode ? '#ffffff' : '#2c3e50',
                    boxShadow: darkMode ? '0 8px 32px rgba(0, 0, 0, 0.5)' : '0 8px 32px rgba(0, 0, 0, 0.1)',
                    margin: 2,
                    borderRadius: 2,
                    overflow: 'hidden'
                },
            }}
        >
            <DialogTitle sx={{
                color: darkMode ? '#ffffff' : '#2c3e50',
                borderBottom: `1px solid ${darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)'}`,
                pb: 2,
                backgroundColor: darkMode ? '#1a1a1a' : '#ffffff'
            }}>
                {title}
            </DialogTitle>
            <DialogContent sx={{
                color: darkMode ? '#ffffff' : '#2c3e50',
                backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                overflowY: 'auto', // Enable vertical scrolling
                // Custom scrollbar styles for Webkit browsers (Chrome, Safari)
                '&::-webkit-scrollbar': {
                    width: '8px',
                },
                '&::-webkit-scrollbar-track': {
                    backgroundColor: darkMode ? '#1e1e1e' : '#f1f1f1', // Darker track in dark mode
                },
                '&::-webkit-scrollbar-thumb': {
                    backgroundColor: darkMode ? '#444' : '#888', // Darker thumb in dark mode
                    borderRadius: '4px',
                },
                '&::-webkit-scrollbar-thumb:hover': {
                    backgroundColor: darkMode ? '#666' : '#555', // Darker thumb on hover in dark mode
                },
                // Custom scrollbar styles for Firefox
                scrollbarWidth: 'thin', /* 'auto' or 'thin' */
                scrollbarColor: darkMode ? '#444 #1e1e1e' : '#888 #f1f1f1', /* thumb track */
                '& .MuiTypography-root': {
                    color: darkMode ? '#ffffff' : '#2c3e50',
                },
            }}>
                {children}
            </DialogContent>
            {actions && (
                <DialogActions sx={{
                    borderTop: `1px solid ${darkMode ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.12)'}`,
                    p: 2,
                    backgroundColor: darkMode ? '#1a1a1a' : '#ffffff'
                }}>
                    {actions}
                </DialogActions>
            )}
        </Dialog>
    );
};

export default ThemedDialog; 