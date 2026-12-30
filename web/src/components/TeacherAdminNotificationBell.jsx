import React, { useState, useEffect } from 'react';
import {
    IconButton,
    Badge,
    Menu,
    MenuItem,
    Box,
    Typography,
    List,
    ListItem,
    ListItemText,
    ListItemIcon,
    Divider,
    Button,
    Chip,
    Avatar,
    Alert
} from '@mui/material';
import {
    Notifications as NotificationsIcon,
    NotificationsNone as NotificationsNoneIcon,
    School as SchoolIcon,
    People as PeopleIcon,
    Assessment as AssessmentIcon,
    Warning as WarningIcon,
    Info as InfoIcon,
    CheckCircle as CheckCircleIcon,
    Error as ErrorIcon,
    MarkAsUnread as MarkAsUnreadIcon,
    MoreVert as MoreVertIcon
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';
import axios from 'axios';

const TeacherAdminNotificationBell = () => {
    const { darkMode } = useThemeContext();
    const [anchorEl, setAnchorEl] = useState(null);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        loadNotifications();
        // Set up real-time updates every 30 seconds
        const interval = setInterval(loadNotifications, 30000);
        return () => clearInterval(interval);
    }, []);

    const loadNotifications = async () => {
        try {
            const response = await axios.get('/api/notifications/role-based', {
                headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
            });
            
            const notificationData = response.data.data.notifications || [];
            setNotifications(notificationData.slice(0, 10)); // Show latest 10
            setUnreadCount(notificationData.filter(n => !n.is_read).length);
        } catch (error) {
            console.error('Error loading notifications:', error);
        }
    };

    const handleClick = (event) => {
        setAnchorEl(event.currentTarget);
    };

    const handleClose = () => {
        setAnchorEl(null);
    };

    const markAsRead = async (notificationId) => {
        try {
            await axios.patch(`/api/notifications/${notificationId}/read`, {}, {
                headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
            });
            
            // Update local state
            setNotifications(notifications.map(n => 
                n.id === notificationId ? { ...n, is_read: true } : n
            ));
            setUnreadCount(prev => Math.max(0, prev - 1));
        } catch (error) {
            console.error('Error marking notification as read:', error);
        }
    };

    const getNotificationIcon = (type) => {
        const iconProps = { fontSize: 'small' };
        switch (type) {
            case 'success':
                return <CheckCircleIcon color="success" {...iconProps} />;
            case 'warning':
                return <WarningIcon color="warning" {...iconProps} />;
            case 'error':
                return <ErrorIcon color="error" {...iconProps} />;
            case 'info':
            default:
                return <InfoIcon color="info" {...iconProps} />;
        }
    };

    const getNotificationTypeIcon = (title) => {
        if (title.includes('Student') || title.includes('Enrollment')) {
            return <PeopleIcon fontSize="small" />;
        } else if (title.includes('Material') || title.includes('Class')) {
            return <SchoolIcon fontSize="small" />;
        } else if (title.includes('Report') || title.includes('Summary')) {
            return <AssessmentIcon fontSize="small" />;
        }
        return <InfoIcon fontSize="small" />;
    };

    const formatTimeAgo = (dateString) => {
        const now = new Date();
        const notificationDate = new Date(dateString);
        const diffInMs = now - notificationDate;
        const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
        const diffInHours = Math.floor(diffInMinutes / 60);
        const diffInDays = Math.floor(diffInHours / 24);

        if (diffInMinutes < 1) return 'Just now';
        if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
        if (diffInHours < 24) return `${diffInHours}h ago`;
        if (diffInDays < 7) return `${diffInDays}d ago`;
        return notificationDate.toLocaleDateString();
    };

    const renderNotificationItem = (notification, index) => (
        <React.Fragment key={notification.id || index}>
            <ListItem
                sx={{
                    cursor: 'pointer',
                    backgroundColor: notification.is_read 
                        ? 'transparent' 
                        : darkMode ? 'var(--org-primary-soft, rgba(25, 118, 210, 0.1))' : 'var(--org-primary-soft, rgba(25, 118, 210, 0.05))',
                    '&:hover': {
                        backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.04)'
                    },
                    borderLeft: notification.is_read 
                        ? 'none' 
                        : `3px solid ${notification.type === 'warning' ? '#ff9800' : notification.type === 'error' ? '#f44336' : '#2196f3'}`,
                    minHeight: 80,
                    alignItems: 'flex-start',
                    py: 1.5
                }}
                onClick={() => !notification.is_read && markAsRead(notification.id)}
            >
                <ListItemIcon sx={{ mt: 0.5 }}>
                    <Avatar 
                        sx={{ 
                            width: 36, 
                            height: 36,
                            bgcolor: notification.type === 'warning' ? '#ff9800' 
                                   : notification.type === 'error' ? '#f44336'
                                   : notification.type === 'success' ? '#4caf50'
                                   : '#2196f3'
                        }}
                    >
                        {getNotificationTypeIcon(notification.title)}
                    </Avatar>
                </ListItemIcon>
                <ListItemText
                    primary={
                        <Box display="flex" alignItems="center" gap={1}>
                            <Typography 
                                variant="subtitle2" 
                                fontWeight={notification.is_read ? 'normal' : 'bold'}
                                sx={{ 
                                    color: darkMode ? '#fff' : '#000',
                                    fontSize: '0.875rem'
                                }}
                            >
                                {notification.title}
                            </Typography>
                            {notification.priority === 'high' && (
                                <Chip label="High" color="error" size="small" />
                            )}
                            {!notification.is_read && (
                                <Box
                                    sx={{
                                        width: 8,
                                        height: 8,
                                        borderRadius: '50%',
                                        backgroundColor: 'var(--org-primary, #1976D2)'
                                    }}
                                />
                            )}
                        </Box>
                    }
                    secondary={
                        <Box>
                            <Typography 
                                variant="body2" 
                                color="text.secondary"
                                sx={{ 
                                    fontSize: '0.75rem',
                                    mb: 0.5,
                                    lineHeight: 1.3
                                }}
                            >
                                {notification.message}
                            </Typography>
                            <Box display="flex" justifyContent="space-between" alignItems="center">
                                <Typography 
                                    variant="caption" 
                                    color="text.secondary"
                                    sx={{ fontSize: '0.7rem' }}
                                >
                                    {formatTimeAgo(notification.created_at)}
                                </Typography>
                                {notification.sender_role && notification.sender_role !== 'system' && (
                                    <Chip 
                                        label={notification.sender_role.replace('_', ' ').toUpperCase()} 
                                        size="small"
                                        variant="outlined"
                                        sx={{ fontSize: '0.6rem', height: 20 }}
                                    />
                                )}
                            </Box>
                        </Box>
                    }
                />
            </ListItem>
            {index < notifications.length - 1 && <Divider />}
        </React.Fragment>
    );

    return (
        <>
            <IconButton
                onClick={handleClick}
                sx={{
                    color: darkMode ? '#ffffff' : '#2c3e50',
                    '&:hover': {
                        backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.04)'
                    }
                }}
            >
                <Badge 
                    badgeContent={unreadCount} 
                    color="error"
                    max={99}
                    sx={{
                        '& .MuiBadge-badge': {
                            fontSize: '0.7rem',
                            minWidth: '18px',
                            height: '18px'
                        }
                    }}
                >
                    {unreadCount > 0 ? <NotificationsIcon /> : <NotificationsNoneIcon />}
                </Badge>
            </IconButton>

            <Menu
                anchorEl={anchorEl}
                open={Boolean(anchorEl)}
                onClose={handleClose}
                PaperProps={{
                    sx: {
                        width: 400,
                        maxHeight: 500,
                        backgroundColor: darkMode ? '#1a1a1a' : '#ffffff',
                        border: darkMode ? '1px solid #333' : '1px solid #e0e0e0'
                    }
                }}
                transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
            >
                {/* Header */}
                <Box sx={{ p: 2, borderBottom: darkMode ? '1px solid #333' : '1px solid #e0e0e0' }}>
                    <Box display="flex" justifyContent="space-between" alignItems="center">
                        <Typography variant="h6" fontWeight="bold">
                            Notifications
                        </Typography>
                        <Chip 
                            label={String(`${unreadCount || 0} unread`)} 
                            color="primary" 
                            size="small" 
                            variant="outlined"
                        />
                    </Box>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        Class updates and system notifications
                    </Typography>
                </Box>

                {/* Notifications List */}
                {notifications.length > 0 ? (
                    <List sx={{ p: 0, maxHeight: 350, overflow: 'auto' }}>
                        {notifications.map(renderNotificationItem)}
                    </List>
                ) : (
                    <Box sx={{ p: 3, textAlign: 'center' }}>
                        <NotificationsNoneIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
                        <Typography variant="body2" color="text.secondary">
                            No notifications yet
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                            You'll see class updates and important notifications here
                        </Typography>
                    </Box>
                )}

                {/* Footer */}
                {notifications.length > 0 && (
                    <Box sx={{ p: 2, borderTop: darkMode ? '1px solid #333' : '1px solid #e0e0e0' }}>
                        <Button 
                            fullWidth 
                            variant="outlined" 
                            size="small"
                            onClick={() => {
                                handleClose();
                                // Navigate to full notifications page
                                window.location.href = '/teachers-admin/notifications';
                            }}
                        >
                            View All Notifications
                        </Button>
                    </Box>
                )}

                {/* Role Info */}
                <Box sx={{ p: 1.5, backgroundColor: darkMode ? '#0d1117' : '#f5f5f5' }}>
                    <Alert severity="info" sx={{ fontSize: '0.75rem' }}>
                        📱 You receive in-app notifications only (no email access for Teacher Admin role)
                    </Alert>
                </Box>
            </Menu>
        </>
    );
};

export default TeacherAdminNotificationBell; 