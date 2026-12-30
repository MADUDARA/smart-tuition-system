import React, { useState, useEffect, useCallback } from 'react';
import {
    Box,
    Typography,
    List,
    ListItem,
    ListItemText,
    ListItemIcon,
    ListItemSecondaryAction,
    IconButton,
    Divider,
    Badge,
    Tabs,
    Tab,
    Switch,
    FormControlLabel,
    Button,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Paper,
    Alert,
    Avatar,
    Fade,
    useTheme,
    Chip,
    FormControl,
    FormGroup,
    TextField,
    InputLabel,
    Select,
    MenuItem,
    Snackbar,
    Tooltip,
    CircularProgress,
} from '@mui/material';
import {
    NotificationsActive as NotificationsActiveIcon,
    NotificationsOff as NotificationsOffIcon,
    Delete as DeleteIcon,
    Settings as SettingsIcon,
    Message as MessageIcon,
    Warning as WarningIcon,
    Info as InfoIcon,
    CheckCircle as SuccessIcon,
    Error as ErrorIcon,
    MarkEmailRead as MarkReadIcon,
    Refresh as RefreshIcon,
    Send as SendIcon,
    AdminPanelSettings as AdminActionIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../../context/ThemeContext';
import { useLanguage } from '../../../context/LanguageContext';
import useRealtimeNotifications from '../../../hooks/useRealtimeNotifications';
import { getStoredAuthToken, getStoredAuthUser } from '../../../utils/teacherAdminPreferences';

const Notifications = () => {
    const { darkMode } = useThemeContext();
    const { t } = useLanguage();
    const theme = useTheme();
    const [activeTab, setActiveTab] = useState(0);
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [settings, setSettings] = useState({
        emailNotifications: true,
        pushNotifications: true,
        classUpdates: true,
        materialUpdates: true,
        attendanceAlerts: true,
        resultNotifications: true,
    });

    // Get current user (sessionStorage first for multi-tab support, localStorage fallback)
    const user = getStoredAuthUser();
    const isSuperAdmin = user?.role === 'superAdmin';
    const settingsStorageKey = `notification_prefs_${user?.id || 'default'}`;

    const [sendDialogOpen, setSendDialogOpen] = useState(false);
    const [sending, setSending] = useState(false);
    const [sendForm, setSendForm] = useState({
        targetRole: 'all',
        title: '',
        message: '',
        type: 'info',
    });
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    // Load saved notification preferences
    useEffect(() => {
        try {
            const raw = localStorage.getItem(settingsStorageKey);
            if (raw) {
                setSettings(prev => ({ ...prev, ...JSON.parse(raw) }));
            }
        } catch {}
    }, [settingsStorageKey]);

    // Real-time notifications using Socket.IO
    const {
        notifications: realtimeNotifications,
        isConnected,
        markAsRead: markRealtimeAsRead,
        markAllAsRead: markAllRealtimeAsRead
    } = useRealtimeNotifications(user?.email);

    const loadNotifications = useCallback(async () => {
        setLoading(true);
        try {
            const token = getStoredAuthToken();
            const response = await fetch('http://localhost:5000/api/comprehensive-notifications?limit=100', {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (response.ok) {
                const payload = await response.json();
                const dbNotifications = Array.isArray(payload?.data?.notifications)
                    ? payload.data.notifications
                    : Array.isArray(payload?.notifications)
                        ? payload.notifications
                        : Array.isArray(payload)
                            ? payload
                            : [];

                // Combine real-time Socket.IO notifications with database notifications
                const combinedNotifications = [...realtimeNotifications, ...dbNotifications];
                // Deduplicate by ID (keeping newest first)
                const uniqueMap = new Map();
                for (const notif of combinedNotifications) {
                    if (!notif) continue;
                    const key = notif.id ?? `${notif.title}-${notif.created_at}`;
                    if (!uniqueMap.has(key)) {
                        uniqueMap.set(key, notif);
                    }
                }
                const sorted = Array.from(uniqueMap.values()).sort(
                    (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
                );
                setNotifications(sorted);
            } else {
                console.error('Failed to fetch notifications:', response.status);
                setNotifications(realtimeNotifications);
            }
        } catch (error) {
            console.error('Error fetching notifications:', error);
            setNotifications(realtimeNotifications);
        } finally {
            setLoading(false);
        }
    }, [realtimeNotifications]);

    // Fetch notifications on mount and whenever new real-time notifications arrive
    useEffect(() => {
        loadNotifications();
    }, [loadNotifications]);

    const handleMarkAsRead = async (notificationId) => {
        try {
            if (markRealtimeAsRead) {
                await markRealtimeAsRead(notificationId);
            }

            const token = getStoredAuthToken();
            await fetch(`http://localhost:5000/api/comprehensive-notifications/${notificationId}/read`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            setNotifications(prev =>
                prev.map(n => (n.id === notificationId ? { ...n, read_status: true } : n))
            );
        } catch (error) {
            console.error('Error marking notification as read:', error);
        }
    };

    const handleMarkAllAsRead = async () => {
        try {
            if (markAllRealtimeAsRead) {
                await markAllRealtimeAsRead();
            }

            const token = getStoredAuthToken();
            await fetch('http://localhost:5000/api/comprehensive-notifications/mark-all-read', {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            setNotifications(prev => prev.map(n => ({ ...n, read_status: true })));
            setSnackbar({ open: true, message: 'All notifications marked as read', severity: 'success' });
        } catch (error) {
            console.error('Error marking all notifications as read:', error);
        }
    };

    const handleDeleteNotification = async (notificationId) => {
        try {
            const token = getStoredAuthToken();
            const res = await fetch(`http://localhost:5000/api/comprehensive-notifications/${notificationId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            if (res.ok) {
                setNotifications(prev => prev.filter(n => n.id !== notificationId));
            }
        } catch (error) {
            console.error('Error deleting notification:', error);
        }
    };

    const handleSendManualNotification = async () => {
        if (!sendForm.title.trim() || !sendForm.message.trim()) {
            setSnackbar({ open: true, message: 'Please enter both title and message', severity: 'warning' });
            return;
        }
        try {
            setSending(true);
            const token = getStoredAuthToken();
            const res = await fetch('http://localhost:5000/api/comprehensive-notifications/send', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    targetRole: sendForm.targetRole,
                    title: sendForm.title.trim(),
                    message: sendForm.message.trim(),
                    type: sendForm.type,
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.message || 'Failed to send notification');
            }
            setSnackbar({
                open: true,
                message: data.message || 'Notification sent successfully!',
                severity: 'success',
            });
            setSendDialogOpen(false);
            setSendForm({ targetRole: 'all', title: '', message: '', type: 'info' });
            loadNotifications();
        } catch (error) {
            setSnackbar({ open: true, message: error.message || 'Failed to send notification', severity: 'error' });
        } finally {
            setSending(false);
        }
    };

    const handleTabChange = (event, newValue) => {
        setActiveTab(newValue);
    };

    const handleSettingsChange = (setting) => (event) => {
        setSettings(prev => ({
            ...prev,
            [setting]: event.target.checked
        }));
    };

    const handleSaveSettings = () => {
        try {
            localStorage.setItem(settingsStorageKey, JSON.stringify(settings));
            setSnackbar({ open: true, message: 'Notification preferences saved', severity: 'success' });
        } catch {}
        setSettingsOpen(false);
    };

    const getNotificationIcon = (type) => {
        switch (type) {
            case 'success':
                return <SuccessIcon sx={{ color: '#10b981' }} />;
            case 'error':
            case 'system_error':
                return <ErrorIcon sx={{ color: '#ef4444' }} />;
            case 'warning':
                return <WarningIcon sx={{ color: '#f59e0b' }} />;
            case 'sub_admin_action':
                return <AdminActionIcon sx={{ color: '#6366f1' }} />;
            case 'info':
                return <InfoIcon sx={{ color: '#0ea5e9' }} />;
            case 'message':
                return <MessageIcon sx={{ color: '#9c27b0' }} />;
            default:
                return <InfoIcon sx={{ color: '#64748b' }} />;
        }
    };

    const filterNotifications = () => {
        switch (activeTab) {
            case 1:
                return notifications.filter(n => !n.read_status);
            case 2:
                return notifications.filter(n => n.read_status);
            default:
                return notifications;
        }
    };

    const unreadCount = notifications.filter(n => !n.read_status).length;

    return (
        <Box sx={{
            display: 'flex',
            flexDirection: 'column',
            width: '100%',
            minHeight: '100%',
            backgroundColor: darkMode ? '#0B1120' : '#F8FAFC',
            px: { xs: 2, md: 3 },
            pb: 3,
        }}>
            {/* Header - Same style as Sub Admin Management */}
            <Fade in timeout={400}>
                <Box sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', md: 'row' },
                    justifyContent: 'space-between',
                    alignItems: { xs: 'stretch', md: 'center' },
                    mb: 3,
                    p: { xs: 2.5, sm: 3 },
                    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                    borderRadius: '16px',
                    border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                    boxShadow: darkMode 
                        ? '0 8px 24px rgba(0, 0, 0, 0.28)'
                        : '0 4px 20px rgba(15, 23, 42, 0.05)',
                    gap: 2,
                }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Avatar
                            sx={{
                                background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                width: { xs: 48, sm: 54 },
                                height: { xs: 48, sm: 54 },
                                borderRadius: '14px',
                                boxShadow: '0 8px 20px var(--org-primary-border, rgba(79, 70, 229, 0.3))',
                            }}
                        >
                            <Badge badgeContent={unreadCount} color="error">
                                <NotificationsActiveIcon sx={{ color: '#FFFFFF', fontSize: { xs: 24, sm: 28 } }} />
                            </Badge>
                        </Avatar>
                        <Box>
                            <Typography
                                variant="h4"
                                sx={{
                                    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                    color: darkMode ? '#F8FAFC' : '#0F172A',
                                    fontWeight: 800,
                                    mb: 0.5,
                                    fontSize: { xs: '1.4rem', sm: '1.75rem', md: '2rem' },
                                }}
                            >
                                {t('notifications.title')}
                            </Typography>
                            <Typography
                                variant="body2"
                                sx={{
                                    color: darkMode ? '#94A3B8' : '#64748B',
                                    fontSize: { xs: '0.875rem', sm: '0.95rem' },
                                }}
                            >
                                {t('notifications.subtitle')}
                            </Typography>
                        </Box>
                    </Box>

                    <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap' }}>
                        {isSuperAdmin && (
                            <Button
                                variant="contained"
                                startIcon={<SendIcon />}
                                onClick={() => setSendDialogOpen(true)}
                                sx={{
                                    background: 'linear-gradient(135deg, #0D9488 0%, #14B8A6 100%)',
                                    color: '#FFFFFF',
                                    borderRadius: '12px',
                                    px: 2.25,
                                    py: 1,
                                    fontWeight: 700,
                                    textTransform: 'none',
                                    '&:hover': { background: '#0F766E' },
                                }}
                            >
                                Send Notification
                            </Button>
                        )}
                        <Button
                            variant="contained"
                            startIcon={<MarkReadIcon />}
                            onClick={handleMarkAllAsRead}
                            disabled={unreadCount === 0}
                            sx={{
                                background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                color: '#FFFFFF',
                                borderRadius: '12px',
                                px: 2.5,
                                py: 1,
                                fontWeight: 700,
                                textTransform: 'none',
                                '&:hover': { background: 'var(--org-primary-dark, #4338CA)' },
                                '&.Mui-disabled': {
                                    background: darkMode ? 'rgba(148, 163, 184, 0.14)' : '#E2E8F0',
                                    color: darkMode ? '#64748B' : '#94A3B8',
                                },
                            }}
                        >
                            {t('notifications.markAllRead')}
                        </Button>
                        <Button
                            variant="outlined"
                            startIcon={<SettingsIcon />}
                            onClick={() => setSettingsOpen(true)}
                            sx={{
                                borderColor: darkMode ? 'var(--org-primary-border, rgba(129, 140, 248, 0.5))' : 'var(--org-primary-border, #C7D2FE)',
                                color: darkMode ? '#A5B4FC' : 'var(--org-primary, #4F46E5)',
                                borderRadius: '12px',
                                px: 2,
                                py: 1,
                                fontWeight: 600,
                                textTransform: 'none',
                                '&:hover': {
                                    borderColor: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                    backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.14))' : 'var(--org-primary-soft, #EEF2FF)',
                                },
                            }}
                        >
                            {t('nav.settings')}
                        </Button>
                        <Button
                            variant="text"
                            startIcon={<RefreshIcon />}
                            onClick={loadNotifications}
                            sx={{
                                color: darkMode ? '#CBD5E1' : '#475569',
                                borderRadius: '12px',
                                px: 2,
                                py: 1,
                                fontWeight: 600,
                                textTransform: 'none',
                                '&:hover': {
                                    color: darkMode ? 'var(--org-primary-light, #818CF8)' : 'var(--org-primary, #4F46E5)',
                                    backgroundColor: darkMode ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.14))' : 'var(--org-primary-soft, #EEF2FF)',
                                },
                            }}
                            >
                                Refresh
                            </Button>
                </Box>
            </Box>
                </Fade>

                {/* Connection Status */}
                {!isConnected && (
                    <Alert severity="warning" sx={{ mb: 2 }}>
                        Real-time notifications are disconnected. Some notifications may not appear immediately.
                    </Alert>
                )}

                {/* Notification Tabs */}
                <Paper sx={{ 
                    mb: 3, 
                    backgroundColor: darkMode ? '#1E293B' : '#fff',
                    borderRadius: '16px',
                    border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                }}>
                <Tabs
                    value={activeTab}
                    onChange={handleTabChange}
                    sx={{
                        borderBottom: 1,
                            borderColor: 'divider',
                            px: 2,
                        '& .MuiTab-root': {
                                color: darkMode ? '#b0b0b0' : '#666',
                                '&.Mui-selected': {
                                    color: theme.palette.primary.main,
                                }
                            }
                    }}
                >
                    <Tab
                            label={
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    {t('notifications.all')}
                                    <Chip 
                                        label={notifications.length} 
                                        size="small" 
                                        color="primary" 
                                        variant="outlined"
                                    />
                                </Box>
                            } 
                    />
                    <Tab
                            label={
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    {t('notifications.unread')}
                                    <Chip 
                                        label={unreadCount} 
                                        size="small" 
                                        color="error" 
                                        variant={unreadCount > 0 ? "filled" : "outlined"}
                                    />
                                </Box>
                            } 
                    />
                    <Tab
                            label={
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    {t('notifications.read')}
                                    <Chip 
                                        label={notifications.filter(n => n.read_status).length} 
                                        size="small" 
                                        color="success" 
                                        variant="outlined"
                                    />
                                </Box>
                            } 
                    />
                </Tabs>

                    {/* Notifications List */}
                    <Box sx={{ minHeight: '400px' }}>
                    {loading ? (
                            <Box sx={{ p: 4, textAlign: 'center' }}>
                                <Typography color="text.secondary">Loading notifications...</Typography>
                            </Box>
                        ) : filterNotifications().length === 0 ? (
                            <Box sx={{ p: 4, textAlign: 'center' }}>
                                <NotificationsOffIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
                                <Typography variant="h6" color="text.secondary" gutterBottom>
                                    No notifications found
                                </Typography>
                                <Typography color="text.secondary">
                                    {activeTab === 1 ? "You don't have any unread notifications yet." :
                                     activeTab === 2 ? "You don't have any read notifications yet." :
                                     "You don't have any notifications yet."}
                                </Typography>
                            </Box>
                        ) : (
                            <List sx={{ p: 0 }}>
                                {filterNotifications().map((notification, index) => (
                            <React.Fragment key={notification.id}>
                                <ListItem
                                    sx={{
                                        backgroundColor: notification.read_status
                                            ? 'transparent'
                                                    : (darkMode ? '#4F46E508' : '#4F46E508'),
                                                borderLeft: notification.read_status 
                                                    ? 'none' 
                                                    : `4px solid ${theme.palette.primary.main}`,
                                                '&:hover': {
                                                    backgroundColor: darkMode ? '#333' : '#f5f5f5',
                                                }
                                            }}
                                        >
                                            <ListItemIcon>
                                        {getNotificationIcon(notification.type)}
                                    </ListItemIcon>
                                    <ListItemText
                                                primary={
                                                    <Typography
                                                        variant="subtitle1"
                                                        sx={{
                                                            fontWeight: notification.read_status ? 'normal' : 'bold',
                                                            color: darkMode ? '#ffffff' : '#2c3e50',
                                                        }}
                                                    >
                                                        {notification.title || 'Notification'}
                                                    </Typography>
                                                }
                                        secondary={
                                                    <Box>
                                                <Typography
                                                    variant="body2"
                                                            color="text.secondary"
                                                            sx={{ mb: 1 }}
                                                >
                                                    {notification.message}
                                                </Typography>
                                                        <Typography
                                                            variant="caption"
                                                            color="text.secondary"
                                                            sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}
                                                        >
                                                            <span>{new Date(notification.created_at).toLocaleString()}</span>
                                                            {(notification.sender?.name || notification.sender_email) && (
                                                                <span>• From: {notification.sender?.name || notification.sender_email}</span>
                                                            )}
                                                        </Typography>
                                                    </Box>
                                        }
                                    />
                                    <ListItemSecondaryAction>
                                                <Box sx={{ display: 'flex', gap: 1 }}>
                                        {!notification.read_status && (
                                            <IconButton
                                                onClick={() => handleMarkAsRead(notification.id)}
                                                            size="small"
                                                            sx={{ color: theme.palette.primary.main }}
                                                        >
                                                            <MarkReadIcon />
                                            </IconButton>
                                        )}
                                        <IconButton
                                            onClick={() => handleDeleteNotification(notification.id)}
                                                        size="small"
                                                        sx={{ color: theme.palette.error.main }}
                                        >
                                            <DeleteIcon />
                                        </IconButton>
                                                </Box>
                                    </ListItemSecondaryAction>
                                </ListItem>
                                        {index < filterNotifications().length - 1 && <Divider />}
                            </React.Fragment>
                                ))}
                            </List>
                    )}
                    </Box>
            </Paper>

                {/* Notification Settings Dialog */}
            <Dialog
                open={settingsOpen}
                onClose={() => setSettingsOpen(false)}
                maxWidth="sm"
                fullWidth
                PaperProps={{
                    sx: {
                            backgroundColor: darkMode ? '#1E293B' : '#fff',
                            borderRadius: '16px',
                        }
                    }}
                >
                    <DialogTitle sx={{ 
                                color: darkMode ? '#ffffff' : '#2c3e50',
                        borderBottom: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                    }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                            <SettingsIcon />
                            Notification Settings
                        </Box>
                    </DialogTitle>
                    <DialogContent sx={{ pt: 3 }}>
                        <FormControl component="fieldset" fullWidth>
                            <FormGroup>
                        <FormControlLabel
                            control={
                                <Switch
                                            checked={settings.emailNotifications}
                                            onChange={handleSettingsChange('emailNotifications')}
                                    color="primary"
                                />
                            }
                                    label={
                                        <Box>
                                            <Typography variant="subtitle1">Email Notifications</Typography>
                                            <Typography variant="body2" color="text.secondary">
                                                Receive notifications via email
                                            </Typography>
                                        </Box>
                                    }
                                    sx={{ mb: 2 }}
                                />
                                
                        <FormControlLabel
                            control={
                                <Switch
                                            checked={settings.pushNotifications}
                                            onChange={handleSettingsChange('pushNotifications')}
                                    color="primary"
                                />
                            }
                                    label={
                                        <Box>
                                            <Typography variant="subtitle1">Push Notifications</Typography>
                                            <Typography variant="body2" color="text.secondary">
                                                Receive push notifications in browser
                                            </Typography>
                                        </Box>
                                    }
                                    sx={{ mb: 2 }}
                                />

                        <FormControlLabel
                            control={
                                <Switch
                                            checked={settings.classUpdates}
                                            onChange={handleSettingsChange('classUpdates')}
                                    color="primary"
                                />
                            }
                                    label={
                                        <Box>
                                            <Typography variant="subtitle1">Class Updates</Typography>
                                            <Typography variant="body2" color="text.secondary">
                                                Notifications about class changes and updates
                        </Typography>
                    </Box>
                                    }
                                    sx={{ mb: 2 }}
                                />

                        <FormControlLabel
                            control={
                                <Switch
                                            checked={settings.materialUpdates}
                                            onChange={handleSettingsChange('materialUpdates')}
                                    color="primary"
                                />
                            }
                                    label={
                                        <Box>
                                            <Typography variant="subtitle1">Material Updates</Typography>
                                            <Typography variant="body2" color="text.secondary">
                                                Notifications about new study materials
                                            </Typography>
                                        </Box>
                                    }
                                    sx={{ mb: 2 }}
                                />

                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={settings.attendanceAlerts}
                                            onChange={handleSettingsChange('attendanceAlerts')}
                                            color="primary"
                                        />
                                    }
                                    label={
                                        <Box>
                                            <Typography variant="subtitle1">Attendance Alerts</Typography>
                                            <Typography variant="body2" color="text.secondary">
                                                Notifications about attendance records
                                            </Typography>
                                        </Box>
                                    }
                                    sx={{ mb: 2 }}
                                />

                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={settings.resultNotifications}
                                            onChange={handleSettingsChange('resultNotifications')}
                                            color="primary"
                                        />
                                    }
                                    label={
                                        <Box>
                                            <Typography variant="subtitle1">Result Notifications</Typography>
                                            <Typography variant="body2" color="text.secondary">
                                                Notifications about test results and assessments
                                            </Typography>
                                        </Box>
                                    }
                                    sx={{ mb: 2 }}
                                />
                            </FormGroup>
                        </FormControl>
                </DialogContent>
                <DialogActions>
                        <Button onClick={() => setSettingsOpen(false)}>Cancel</Button>
                        <Button variant="contained" onClick={handleSaveSettings}>Save</Button>
                </DialogActions>
            </Dialog>

            {/* Super Admin Send Notification Dialog */}
            <Dialog
                open={sendDialogOpen}
                onClose={() => !sending && setSendDialogOpen(false)}
                maxWidth="sm"
                fullWidth
                PaperProps={{
                    sx: {
                        backgroundColor: darkMode ? '#1E293B' : '#fff',
                        borderRadius: '16px',
                    },
                }}
            >
                <DialogTitle
                    sx={{
                        color: darkMode ? '#ffffff' : '#2c3e50',
                        borderBottom: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                    }}
                >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <SendIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                        Send Announcement / Notification
                    </Box>
                </DialogTitle>
                <DialogContent sx={{ pt: 3, display: 'flex', flexDirection: 'column', gap: 2.25, mt: 1 }}>
                    <FormControl fullWidth size="small">
                        <InputLabel>Target Audience</InputLabel>
                        <Select
                            value={sendForm.targetRole}
                            label="Target Audience"
                            onChange={(e) => setSendForm(prev => ({ ...prev, targetRole: e.target.value }))}
                        >
                            <MenuItem value="all">All Active Users</MenuItem>
                            <MenuItem value="subAdmin">Sub Admins</MenuItem>
                            <MenuItem value="teachersAdmin">Teacher&apos;s Admins</MenuItem>
                            <MenuItem value="teacher">Teachers</MenuItem>
                            <MenuItem value="student">Students</MenuItem>
                        </Select>
                    </FormControl>
                    <FormControl fullWidth size="small">
                        <InputLabel>Notification Type</InputLabel>
                        <Select
                            value={sendForm.type}
                            label="Notification Type"
                            onChange={(e) => setSendForm(prev => ({ ...prev, type: e.target.value }))}
                        >
                            <MenuItem value="info">Info</MenuItem>
                            <MenuItem value="success">Success</MenuItem>
                            <MenuItem value="warning">Warning / Important</MenuItem>
                            <MenuItem value="message">Announcement</MenuItem>
                        </Select>
                    </FormControl>
                    <TextField
                        fullWidth
                        size="small"
                        label="Title"
                        value={sendForm.title}
                        onChange={(e) => setSendForm(prev => ({ ...prev, title: e.target.value }))}
                        placeholder="e.g., Holiday Notice or Schedule Update"
                    />
                    <TextField
                        fullWidth
                        multiline
                        rows={4}
                        label="Message"
                        value={sendForm.message}
                        onChange={(e) => setSendForm(prev => ({ ...prev, message: e.target.value }))}
                        placeholder="Write the notification message..."
                    />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5 }}>
                    <Button onClick={() => setSendDialogOpen(false)} disabled={sending}>
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        onClick={handleSendManualNotification}
                        disabled={sending}
                        startIcon={sending ? <CircularProgress size={16} color="inherit" /> : <SendIcon />}
                    >
                        {sending ? 'Sending...' : 'Send Now'}
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={4000}
                onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <Alert
                    onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
                    severity={snackbar.severity}
                    sx={{ borderRadius: '10px' }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
};

export default Notifications; 