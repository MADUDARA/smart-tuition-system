import React from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    Box,
    Typography,
    Avatar,
} from '@mui/material';
import {
    Add as AddIcon,
    Edit as EditIcon,
    NotificationsActive as NotificationsActiveIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';

const SuperAdminFormDialog = ({
    open,
    onClose,
    title,
    isEdit = false,
    icon = null,
    children,
    onSave,
    onCancel,
    saveText = 'Save',
    cancelText = 'Cancel',
    loading = false,
    maxWidth = 'md',
    fullWidth = true,
    // Stepper navigation props
    showStepperActions = false,
    onNext,
    onBack,
    canGoNext = true,
    canGoBack = true,
    nextText = 'Next',
    backText = 'Back',
    // Notification info props
    showNotificationInfo = false,
    notificationTitle = 'Automatic Notification',
    notificationMessage = 'A notification will be sent automatically.',
}) => {
    const { darkMode } = useThemeContext();

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth={maxWidth}
            fullWidth={fullWidth}
            PaperProps={{
                sx: {
                    backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                    color: 'var(--org-card-text, #0F172A)',
                    borderRadius: { xs: 0, sm: 3 },
                    boxShadow: darkMode 
                        ? '0 24px 48px rgba(0, 0, 0, 0.45), 0 8px 24px rgba(0, 0, 0, 0.35)' 
                        : '0 24px 48px rgba(15, 23, 42, 0.14), 0 8px 24px rgba(15, 23, 42, 0.08)',
                    margin: { xs: 0, sm: 2 },
                    maxHeight: { xs: '100vh', sm: '90vh' },
                    height: { xs: '100vh', sm: 'auto' },
                    overflow: 'hidden',
                    border: '1px solid var(--org-card-border, #E2E8F0)',
                    position: 'relative',
                    '&::before': {
                        content: '""',
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        height: 4,
                        background: 'linear-gradient(90deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 55%, var(--org-secondary, #0D9488) 100%)',
                        borderRadius: { xs: 0, sm: '12px 12px 0 0' },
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
                fontSize: { xs: '1.15rem', sm: '1.35rem' },
                fontWeight: 700,
                letterSpacing: '-0.02em',
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                position: 'relative',
                zIndex: 1,
            }}>
                <Avatar
                    sx={{
                        backgroundColor: 'var(--org-primary-soft, rgba(79, 70, 229, 0.14))',
                        color: 'var(--org-primary, #4F46E5)',
                        width: { xs: 40, sm: 44 },
                        height: { xs: 40, sm: 44 },
                        borderRadius: '12px',
                        border: '1px solid var(--org-primary-border, rgba(79, 70, 229, 0.25))',
                        '& svg': { color: 'var(--org-primary, #4F46E5)' },
                    }}
                >
                    {icon || (isEdit ? <EditIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} /> : <AddIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />)}
                </Avatar>
                <Typography variant="h6" sx={{ fontWeight: 700, fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" }}>
                    {title}
                </Typography>
            </DialogTitle>
            
            <DialogContent sx={{
                color: darkMode ? '#F8FAFC' : '#0F172A',
                px: { xs: 2, sm: 3 },
                py: { xs: 2, sm: 3 },
                backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                minHeight: '400px',
                overflowY: 'auto',
                '&::-webkit-scrollbar': {
                    width: 8,
                },
                '&::-webkit-scrollbar-track': {
                    background: darkMode ? 'rgba(15, 23, 42, 0.4)' : '#F1F5F9',
                    borderRadius: 4,
                },
                '&::-webkit-scrollbar-thumb': {
                    background: darkMode ? 'rgba(148, 163, 184, 0.3)' : '#CBD5E1',
                    borderRadius: 4,
                    '&:hover': {
                        background: darkMode ? 'rgba(148, 163, 184, 0.5)' : '#94A3B8',
                    }
                },
                '& .MuiTypography-root': {
                    color: darkMode ? '#F8FAFC' : '#0F172A',
                }
            }}>
                {children}
                
                {/* Notification Info Section */}
                {showNotificationInfo && (
                    <Box sx={{
                        mt: 3,
                        p: 2,
                        backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                        border: '1px solid var(--org-primary-border, #C7D2FE)',
                        borderRadius: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 2,
                    }}>
                        <Box sx={{
                            width: 40,
                            height: 40,
                            flexShrink: 0,
                            borderRadius: '10px',
                            backgroundColor: 'var(--org-primary-soft, rgba(79, 70, 229, 0.12))',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            border: '1px solid var(--org-primary-border, rgba(79, 70, 229, 0.25))',
                        }}>
                            <NotificationsActiveIcon sx={{ fontSize: 20, color: 'var(--org-primary, #4F46E5)' }} />
                        </Box>
                        <Box>
                            <Typography variant="subtitle2" sx={{
                                color: 'var(--org-primary, #4F46E5) !important',
                                fontWeight: 700,
                                mb: 0.25,
                            }}>
                                {notificationTitle}
                            </Typography>
                            <Typography variant="body2" sx={{
                                color: darkMode ? '#CBD5E1 !important' : '#475569 !important',
                                fontSize: '0.84rem',
                            }}>
                                {notificationMessage}
                            </Typography>
                        </Box>
                    </Box>
                )}
            </DialogContent>
            
            <DialogActions sx={{
                borderTop: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                px: 3,
                py: 2,
                gap: 1,
            }}>
                <Button
                    color="inherit"
                    onClick={onCancel || onClose}
                    sx={{
                        color: darkMode ? '#CBD5E1' : '#475569',
                        textTransform: 'none',
                        fontWeight: 600,
                        borderRadius: '10px',
                        px: 2.25,
                        '&:hover': {
                            backgroundColor: darkMode ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.06)',
                        }
                    }}
                >
                    {cancelText}
                </Button>
                
                {showStepperActions && canGoBack && onBack && (
                    <Button
                        color="inherit"
                        onClick={onBack}
                        sx={{
                            color: darkMode ? '#CBD5E1' : '#334155',
                            textTransform: 'none',
                            fontWeight: 600,
                            borderRadius: '10px',
                            px: 2.25,
                            '&:hover': {
                                backgroundColor: darkMode ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.06)',
                            }
                        }}
                    >
                        {backText}
                    </Button>
                )}
                
                {showStepperActions && canGoNext && onNext ? (
                    <Button
                        onClick={onNext}
                        variant="contained"
                        sx={{
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                            color: 'var(--org-primary-text, #FFFFFF)',
                            px: 3,
                            py: 1,
                            borderRadius: '10px',
                            fontWeight: 600,
                            textTransform: 'none',
                            boxShadow: '0 6px 16px var(--org-primary-shadow, rgba(79, 70, 229, 0.3))',
                            '&:hover': {
                                background: 'linear-gradient(135deg, var(--org-primary-dark, #4338CA) 0%, var(--org-primary, #4F46E5) 100%)',
                                boxShadow: '0 8px 20px var(--org-primary-shadow, rgba(79, 70, 229, 0.4))',
                                transform: 'translateY(-1px)',
                            },
                            transition: 'all 0.2s ease',
                        }}
                    >
                        {nextText}
                    </Button>
                ) : (
                    <Button
                        onClick={onSave}
                        variant="contained"
                        disabled={loading}
                        sx={{
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                            color: 'var(--org-primary-text, #FFFFFF)',
                            px: 3,
                            py: 1,
                            borderRadius: '10px',
                            fontWeight: 600,
                            textTransform: 'none',
                            boxShadow: '0 6px 16px var(--org-primary-shadow, rgba(79, 70, 229, 0.3))',
                            '&:hover': {
                                background: 'linear-gradient(135deg, var(--org-primary-dark, #4338CA) 0%, var(--org-primary, #4F46E5) 100%)',
                                boxShadow: '0 8px 20px var(--org-primary-shadow, rgba(79, 70, 229, 0.4))',
                                transform: 'translateY(-1px)',
                            },
                            '&:disabled': {
                                background: darkMode ? 'rgba(148, 163, 184, 0.16)' : 'rgba(15, 23, 42, 0.12)',
                                color: darkMode ? 'rgba(248, 250, 252, 0.38)' : 'rgba(15, 23, 42, 0.38)',
                                boxShadow: 'none',
                                transform: 'none',
                            },
                            transition: 'all 0.2s ease',
                        }}
                    >
                        {loading ? 'Saving...' : saveText}
                    </Button>
                )}
            </DialogActions>
        </Dialog>
    );
};

export default SuperAdminFormDialog; 