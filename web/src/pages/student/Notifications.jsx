import React, { useState, useEffect } from 'react';
import {
    Box,
    Typography,
    Card,
    CardContent,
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
} from '@mui/material';
import {
    Notifications as NotificationsIcon,
    NotificationsActive as NotificationsActiveIcon,
    NotificationsOff as NotificationsOffIcon,
    Delete as DeleteIcon,
    Settings as SettingsIcon,
    Email as EmailIcon,
    Message as MessageIcon,
    Warning as WarningIcon,
    Info as InfoIcon,
    CheckCircle as SuccessIcon,
    Error as ErrorIcon,
    Group as GroupIcon,
    MarkEmailRead as MarkReadIcon,
    Refresh as RefreshIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import useNotifications from '../../hooks/useNotifications';
import PortalPageHeader, { getUnifiedCardSx } from '../../components/PortalPageHeader';

const Notifications = () => {
    const { darkMode } = useThemeContext();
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

    const { 
        fetchNotifications, 
        markAsRead, 
        markAllAsRead, 
        deleteNotification 
    } = useNotifications();

    useEffect(() => {
        loadNotifications();
    }, []);

    const loadNotifications = async () => {
        setLoading(true);
        try {
            const data = await fetchNotifications();
            setNotifications(data || []);
        } catch (error) {
            console.error('Error loading notifications:', error);
            setNotifications([]);
        } finally {
            setLoading(false);
        }
    };

    const handleMarkAsRead = async (notificationId) => {
        try {
            await markAsRead(notificationId);
            loadNotifications();
        } catch (error) {
            console.error('Error marking notification as read:', error);
        }
    };

    const handleMarkAllAsRead = async () => {
        try {
            await markAllAsRead();
            loadNotifications();
        } catch (error) {
            console.error('Error marking all notifications as read:', error);
        }
    };

    const handleDeleteNotification = async (notificationId) => {
        try {
            await deleteNotification(notificationId);
            loadNotifications();
        } catch (error) {
            console.error('Error deleting notification:', error);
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
        // Save settings to backend
        console.log('Saving notification settings:', settings);
        setSettingsOpen(false);
    };

    const getNotificationIcon = (type) => {
        switch (type) {
            case 'success':
                return <SuccessIcon sx={{ color: '#4caf50' }} />;
            case 'warning':
                return <WarningIcon sx={{ color: '#ff9800' }} />;
            case 'error':
                return <ErrorIcon sx={{ color: '#f44336' }} />;
            case 'email':
                return <EmailIcon sx={{ color: '#2196f3' }} />;
            case 'message':
                return <MessageIcon sx={{ color: '#9c27b0' }} />;
            default:
                return <InfoIcon sx={{ color: '#2196f3' }} />;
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
        <Box sx={{ width: '100%', px: { xs: 2, md: 3 }, pb: 3 }}>
            <Box sx={{ maxWidth: '100%', mx: 'auto' }}>
                <PortalPageHeader
                    icon={NotificationsIcon}
                    title="Notifications"
                    badge={unreadCount > 0 ? `${unreadCount} Unread` : undefined}
                    subtitle="Stay updated with your classes, live sessions, and announcements"
                    onRefresh={loadNotifications}
                    refreshTooltip="Refresh notifications"
                    actions={
                        <>
                            <Button
                                variant="contained"
                                size="small"
                                startIcon={<MarkReadIcon />}
                                onClick={handleMarkAllAsRead}
                                disabled={unreadCount === 0}
                                sx={{
                                    borderRadius: '10px',
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                }}
                            >
                                Mark All Read
                            </Button>
                            <Button
                                variant="outlined"
                                size="small"
                                startIcon={<SettingsIcon />}
                                onClick={() => setSettingsOpen(true)}
                                sx={{
                                    borderRadius: '10px',
                                    textTransform: 'none',
                                    fontWeight: 600,
                                    borderColor: 'var(--org-primary, #4F46E5)',
                                    color: 'var(--org-primary, #4F46E5)',
                                }}
                            >
                                Preferences
                            </Button>
                        </>
                    }
                />

                {/* Notification Tabs */}
                <Paper elevation={0} sx={{
                    mb: 3,
                    ...getUnifiedCardSx(darkMode),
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
                                    All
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
                                    Unread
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
                                    Read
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
                                                    : (darkMode ? '#1976d208' : '#1976d208'),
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
                                                        >
                                                            {new Date(notification.created_at).toLocaleString()}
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
                            backgroundColor: darkMode ? '#1a1a1a' : '#fff',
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
                                                Receive browser push notifications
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
                                                Get notified about class schedule changes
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
                                                Get notified when new materials are uploaded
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
                                                Get notified about attendance updates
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
                                                Get notified when test results are available
                                            </Typography>
                                        </Box>
                                    }
                                />
                            </FormGroup>
                        </FormControl>
                    </DialogContent>
                    <DialogActions sx={{ p: 3, borderTop: `1px solid ${darkMode ? '#333' : '#e0e0e0'}` }}>
                        <Button 
                            onClick={() => setSettingsOpen(false)}
                            sx={{ color: darkMode ? '#b0b0b0' : '#666' }}
                        >
                            Cancel
                        </Button>
                        <Button 
                            onClick={handleSaveSettings} 
                            variant="contained"
                            sx={{
                                backgroundColor: theme.palette.primary.main,
                                '&:hover': {
                                    backgroundColor: theme.palette.primary.dark,
                                },
                            }}
                        >
                            Save Settings
                        </Button>
                    </DialogActions>
                </Dialog>
            </Box>
        </Box>
    );
};

export default Notifications; 