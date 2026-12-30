import React, { useState, useEffect } from 'react';
import {
    Box,
    Card,
    CardContent,
    Typography,
    Button,
    List,
    ListItem,
    ListItemText,
    ListItemIcon,
    ListItemSecondaryAction,
    Chip,
    Avatar,
    Divider,
    IconButton,
    Menu,
    MenuItem,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    Alert,
    CircularProgress,
    Drawer,
    useTheme,
} from '@mui/material';
import {
    Payment as PaymentIcon,
    CheckCircle as ApproveIcon,
    Cancel as RejectIcon,
    MoreVert as MoreIcon,
    Notifications as NotificationsIcon,
    Close as CloseIcon,
    Refresh as RefreshIcon,
    Email as EmailIcon,
    AccessTime as TimeIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';
import { useNotificationCount } from '../hooks/useNotificationCount';
import stripeService from '../services/stripeService';

const SubAdminNotificationCenter = () => {
    const { darkMode } = useThemeContext();
    const theme = useTheme();
    const [open, setOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(false);
    const [selectedNotification, setSelectedNotification] = useState(null);
    const [actionDialog, setActionDialog] = useState({ open: false, type: '', notification: null });
    const [comments, setComments] = useState('');
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState('');
    const { pendingApprovals, refreshCounts } = useNotificationCount();

    useEffect(() => {
        if (open) {
            loadNotifications();
        }
    }, [open]);

    // Helper function to safely get payment details
    const getPaymentDetails = (paymentDetails) => {
        if (typeof paymentDetails === 'string') {
            try {
                return JSON.parse(paymentDetails);
            } catch (error) {
                console.error('Error parsing payment details:', error);
                return {};
            }
        }
        return paymentDetails || {};
    };

    const loadNotifications = async () => {
        try {
            setLoading(true);
            const response = await stripeService.getPendingApprovals();
            
            // Transform approvals into notifications
            const notificationData = response.approvals?.map(approval => {
                const details = getPaymentDetails(approval.payment_details);
                return {
                    id: approval.id,
                    type: 'payment_approval',
                    title: 'Payment Approval Required',
                    message: `Payment receipt from ${details.studentName}`,
                    amount: details.amount,
                    studentName: details.studentName,
                    description: details.description,
                    timestamp: approval.requested_at,
                    paymentId: approval.payment_intent_id,
                    isRead: false,
                    priority: 'high',
                };
            }) || [];

            setNotifications(notificationData);
        } catch (err) {
            console.error('Error loading notifications:', err);
            setError('Failed to load notifications');
        } finally {
            setLoading(false);
        }
    };

    const handleQuickAction = async (notification, action) => {
        setActionDialog({ open: true, type: action, notification });
    };

    const handleProcessAction = async () => {
        if (!actionDialog.notification) return;

        try {
            setProcessing(true);
            setError('');

            if (actionDialog.type === 'approve') {
                await stripeService.approvePayment(actionDialog.notification.paymentId, comments);
                setError('Payment approved successfully! ✅');
            } else {
                await stripeService.rejectPayment(actionDialog.notification.paymentId, comments);
                setError('Payment rejected successfully! ❌');
            }

            setTimeout(() => setError(''), 3000);
            setActionDialog({ open: false, type: '', notification: null });
            setComments('');
            
            // Refresh notifications and counts
            await loadNotifications();
            refreshCounts();

        } catch (error) {
            console.error('Error processing action:', error);
            setError('Failed to process action. Please try again.');
            setTimeout(() => setError(''), 3000);
        } finally {
            setProcessing(false);
        }
    };

    const formatTimeAgo = (timestamp) => {
        const now = new Date();
        const time = new Date(timestamp);
        const diffMs = now - time;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        return `${diffDays}d ago`;
    };

    const getNotificationIcon = (type) => {
        switch (type) {
            case 'payment_approval':
                return <PaymentIcon sx={{ color: '#ed6c02' }} />;
            default:
                return <NotificationsIcon sx={{ color: 'var(--org-primary, #1976D2)' }} />;
        }
    };

    const getPriorityColor = (priority) => {
        switch (priority) {
            case 'high':
                return '#ef4444';
            case 'medium':
                return '#f59e0b';
            case 'low':
                return '#10b981';
            default:
                return '#6b7280';
        }
    };

    return (
        <>
            {/* Notification Drawer */}
            <Drawer
                anchor="right"
                open={open}
                onClose={() => setOpen(false)}
                PaperProps={{
                    sx: {
                        width: { xs: '100%', sm: 400 },
                        backgroundColor: darkMode ? '#1a1a1a' : '#fff',
                    }
                }}
            >
                <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                    {/* Header */}
                    <Box sx={{
                        p: 2,
                        backgroundColor: darkMode ? '#2d2d2d' : '#f5f5f5',
                        borderBottom: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                    }}>
                        <Typography variant="h6" sx={{ color: darkMode ? '#ffffff' : '#1e293b' }}>
                            📋 Notifications
                        </Typography>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                            <IconButton onClick={loadNotifications} size="small">
                                <RefreshIcon />
                            </IconButton>
                            <IconButton onClick={() => setOpen(false)} size="small">
                                <CloseIcon />
                            </IconButton>
                        </Box>
                    </Box>

                    {/* Error Alert */}
                    {error && (
                        <Alert 
                            severity={error.includes('✅') ? 'success' : error.includes('❌') ? 'warning' : 'error'} 
                            sx={{ m: 1 }}
                            onClose={() => setError('')}
                        >
                            {error}
                        </Alert>
                    )}

                    {/* Notification List */}
                    <Box sx={{ flex: 1, overflow: 'auto' }}>
                        {loading ? (
                            <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                                <CircularProgress />
                            </Box>
                        ) : notifications.length === 0 ? (
                            <Box sx={{ p: 4, textAlign: 'center' }}>
                                <NotificationsIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
                                <Typography variant="h6" color="text.secondary">
                                    No notifications
                                </Typography>
                                <Typography variant="body2" color="text.secondary">
                                    All caught up! 🎉
                                </Typography>
                            </Box>
                        ) : (
                            <List sx={{ p: 0 }}>
                                {notifications.map((notification, index) => (
                                    <React.Fragment key={notification.id}>
                                        <ListItem
                                            sx={{
                                                flexDirection: 'column',
                                                alignItems: 'flex-start',
                                                p: 2,
                                                backgroundColor: notification.isRead 
                                                    ? 'transparent' 
                                                    : darkMode ? 'var(--org-primary-soft, rgba(25, 118, 210, 0.1))' : 'var(--org-primary-soft, rgba(25, 118, 210, 0.05))',
                                            }}
                                        >
                                            {/* Notification Header */}
                                            <Box sx={{ display: 'flex', width: '100%', alignItems: 'flex-start', mb: 1 }}>
                                                <Avatar sx={{ mr: 2, width: 32, height: 32 }}>
                                                    {getNotificationIcon(notification.type)}
                                                </Avatar>
                                                <Box sx={{ flex: 1 }}>
                                                    <Typography variant="subtitle2" sx={{ 
                                                        fontWeight: 600, 
                                                        color: darkMode ? '#ffffff' : '#1e293b',
                                                        mb: 0.5 
                                                    }}>
                                                        {notification.title}
                                                    </Typography>
                                                    <Typography variant="body2" sx={{ 
                                                        color: darkMode ? '#b0b0b0' : '#546e7a',
                                                        mb: 1 
                                                    }}>
                                                        {notification.message}
                                                    </Typography>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                                        <Chip
                                                            label={`Rs. ${(notification.amount / 100).toFixed(2)}`}
                                                            size="small"
                                                            color="primary"
                                                            variant="outlined"
                                                        />
                                                        <Chip
                                                            label={notification.priority}
                                                            size="small"
                                                            sx={{
                                                                backgroundColor: getPriorityColor(notification.priority),
                                                                color: 'white',
                                                                fontSize: '0.7rem'
                                                            }}
                                                        />
                                                    </Box>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                        <TimeIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                                                        <Typography variant="caption" color="text.secondary">
                                                            {formatTimeAgo(notification.timestamp)}
                                                        </Typography>
                                                    </Box>
                                                </Box>
                                            </Box>

                                            {/* Quick Actions */}
                                            <Box sx={{ display: 'flex', gap: 1, width: '100%', mt: 1 }}>
                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    color="success"
                                                    startIcon={<ApproveIcon />}
                                                    onClick={() => handleQuickAction(notification, 'approve')}
                                                    sx={{ flex: 1 }}
                                                >
                                                    Approve
                                                </Button>
                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    color="error"
                                                    startIcon={<RejectIcon />}
                                                    onClick={() => handleQuickAction(notification, 'reject')}
                                                    sx={{ flex: 1 }}
                                                >
                                                    Reject
                                                </Button>
                                            </Box>
                                        </ListItem>
                                        {index < notifications.length - 1 && (
                                            <Divider sx={{ backgroundColor: darkMode ? '#333' : '#e0e0e0' }} />
                                        )}
                                    </React.Fragment>
                                ))}
                            </List>
                        )}
                    </Box>

                    {/* Footer */}
                    <Box sx={{
                        p: 2,
                        backgroundColor: darkMode ? '#2d2d2d' : '#f5f5f5',
                        borderTop: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                        textAlign: 'center'
                    }}>
                        <Typography variant="caption" color="text.secondary">
                            {notifications.length} notification{notifications.length !== 1 ? 's' : ''}
                        </Typography>
                    </Box>
                </Box>
            </Drawer>

            {/* Action Dialog */}
            <Dialog
                open={actionDialog.open}
                onClose={() => setActionDialog({ open: false, type: '', notification: null })}
                maxWidth="sm"
                fullWidth
                PaperProps={{
                    sx: {
                        backgroundColor: darkMode ? '#1a1a1a' : '#fff',
                        borderRadius: '16px',
                    }
                }}
            >
                <DialogTitle sx={{ 
                    color: darkMode ? '#ffffff' : '#1e293b',
                    borderBottom: `1px solid ${darkMode ? '#333' : '#e5e7eb'}`,
                    pb: 2
                }}>
                    {actionDialog.type === 'approve' ? '✅ Approve Payment' : '❌ Reject Payment'}
                </DialogTitle>
                
                <DialogContent sx={{ pt: 3 }}>
                    {actionDialog.notification && (
                        <Box sx={{ mb: 3 }}>
                            <Typography variant="h6" sx={{ color: darkMode ? '#ffffff' : '#1e293b', mb: 2 }}>
                                Payment Details:
                            </Typography>
                            <Box sx={{ 
                                p: 2, 
                                backgroundColor: darkMode ? '#2d2d2d' : '#f8f9fa',
                                borderRadius: '8px'
                            }}>
                                <Typography sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                                    <strong>Student:</strong> {actionDialog.notification.studentName}
                                </Typography>
                                <Typography sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                                    <strong>Amount:</strong> Rs. {(actionDialog.notification.amount / 100).toFixed(2)}
                                </Typography>
                                <Typography sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                                    <strong>Description:</strong> {actionDialog.notification.description}
                                </Typography>
                            </Box>
                        </Box>
                    )}
                    
                    <TextField
                        fullWidth
                        multiline
                        rows={3}
                        label="Comments (Optional)"
                        value={comments}
                        onChange={(e) => setComments(e.target.value)}
                        placeholder={`Add a comment for ${actionDialog.type}...`}
                        sx={{
                            '& .MuiOutlinedInput-root': {
                                color: darkMode ? '#ffffff' : '#1e293b',
                                backgroundColor: darkMode ? '#2d2d2d' : '#fff',
                            },
                            '& .MuiInputLabel-root': {
                                color: darkMode ? '#b0b0b0' : '#546e7a',
                            },
                        }}
                    />
                </DialogContent>
                
                <DialogActions sx={{ p: 3, borderTop: `1px solid ${darkMode ? '#333' : '#e5e7eb'}` }}>
                    <Button
                        onClick={() => setActionDialog({ open: false, type: '', notification: null })}
                        sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={handleProcessAction}
                        variant="contained"
                        color={actionDialog.type === 'approve' ? 'success' : 'error'}
                        disabled={processing}
                        startIcon={processing ? <CircularProgress size={16} /> : null}
                    >
                        {processing ? 'Processing...' : (actionDialog.type === 'approve' ? 'Approve' : 'Reject')}
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
};

export default SubAdminNotificationCenter; 