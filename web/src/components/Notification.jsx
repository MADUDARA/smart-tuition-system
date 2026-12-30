import React from 'react';
import { Snackbar, Alert } from '@mui/material';
import { useTheme as useThemeContext } from '../context/ThemeContext';

const Notification = ({ open, message, severity, onClose }) => {
    const { darkMode } = useThemeContext();

    const getBackgroundColor = () => {
        if (severity === 'success') {
            return darkMode ? 'rgba(5, 150, 105, 0.94)' : '#059669';
        }
        if (severity === 'warning') {
            return darkMode ? 'rgba(217, 119, 6, 0.94)' : '#D97706';
        }
        if (severity === 'info') {
            return darkMode ? 'rgba(79, 70, 229, 0.94)' : 'var(--org-primary, #4F46E5)';
        }
        return darkMode ? 'rgba(220, 38, 38, 0.94)' : '#DC2626';
    };

    return (
        <Snackbar
            open={open}
            autoHideDuration={5000}
            onClose={onClose}
            anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            sx={{
                top: { xs: '72px !important', md: '82px !important' },
                zIndex: 10005,
            }}
        >
            <Alert
                onClose={onClose}
                severity={severity}
                variant="filled"
                sx={{
                    width: '100%',
                    backgroundColor: getBackgroundColor(),
                    color: '#FFFFFF',
                    backdropFilter: 'blur(12px)',
                    fontWeight: 500,
                    '& .MuiAlert-icon': { color: '#FFFFFF' },
                    '& .MuiAlert-message': { color: '#FFFFFF' },
                    '& .MuiAlert-action': { color: '#FFFFFF' },
                    boxShadow: darkMode
                        ? '0 10px 28px rgba(0, 0, 0, 0.45)'
                        : '0 10px 28px rgba(15, 23, 42, 0.16)',
                    borderRadius: '12px',
                    border: '1px solid rgba(255, 255, 255, 0.16)',
                }}
            >
                {message}
            </Alert>
        </Snackbar>
    );
};

export default Notification;
