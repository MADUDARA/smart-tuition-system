import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, IconButton, Menu, MenuItem, Typography, Box, Divider, Tooltip } from '@mui/material';
import { Notifications as NotificationsIcon, Check as CheckIcon, Delete as DeleteIcon } from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';
import { getStoredAuthToken, getStoredAuthUser } from '../utils/teacherAdminPreferences';
import axios from 'axios';

const getNotificationsRouteForRole = (role) => {
    switch (role) {
        case 'superAdmin':
            return '/super-admin/notifications';
        case 'subAdmin':
            return '/subadmin/notifications';
        case 'teachersAdmin':
        case 'teacher_admin':
            return '/teachers-admin/notifications';
        case 'teacher':
            return '/teacher/notifications';
        case 'student':
            return '/student/notifications';
        case 'customAdmin':
        case 'customUser':
            return '/portal/notifications';
        default:
            return '/super-admin/notifications';
    }
};

const NotificationIcon = () => {
    const navigate = useNavigate();
    const [anchorEl, setAnchorEl] = useState(null);
    const [notifications, setNotifications] = useState([]);
    const [error, setError] = useState(null);
    const { darkMode } = useThemeContext();

    const fetchNotifications = useCallback(async () => {
        try {
            const token = getStoredAuthToken();
            const user = getStoredAuthUser();

            if (!user?.id || !token) return;

            const response = await axios.get('http://localhost:5000/api/comprehensive-notifications?limit=50', {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const list = Array.isArray(response.data?.data?.notifications)
                ? response.data.data.notifications
                : Array.isArray(response.data)
                    ? response.data
                    : [];
            setNotifications(list);
            setError(null);
        } catch (err) {
            console.error('Error fetching notifications:', err);
            setError('Failed to fetch notifications');
        }
    }, []);

    useEffect(() => {
        fetchNotifications();
        const interval = setInterval(fetchNotifications, 30000);
        return () => clearInterval(interval);
    }, [fetchNotifications]);

    const handleClick = (event) => {
        setAnchorEl(event.currentTarget);
        fetchNotifications();
    };

    const handleClose = () => {
        setAnchorEl(null);
    };

    const handleViewAll = () => {
        const user = getStoredAuthUser();
        handleClose();
        navigate(getNotificationsRouteForRole(user?.role));
    };

    const handleMarkAsRead = async (event, id) => {
        event.stopPropagation();
        try {
            const token = getStoredAuthToken();
            await axios.patch(`http://localhost:5000/api/comprehensive-notifications/${id}/read`, {}, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });
            setNotifications(prev =>
                prev.map(notification =>
                    notification.id === id ? { ...notification, read_status: true } : notification
                )
            );
        } catch (err) {
            console.error('Error marking notification as read:', err);
        }
    };

    const handleDelete = async (event, id) => {
        event.stopPropagation();
        try {
            const token = getStoredAuthToken();
            await axios.delete(`http://localhost:5000/api/comprehensive-notifications/${id}`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });
            setNotifications(prev => prev.filter(notification => notification.id !== id));
        } catch (err) {
            console.error('Error deleting notification:', err);
        }
    };

    const unreadCount = notifications.filter(n => !n.read_status).length;

    return (
        <>
            <IconButton
                color="inherit"
                onClick={handleClick}
                sx={{
                    '&:hover': {
                        backgroundColor: darkMode ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.04)',
                    },
                }}
            >
                <Badge badgeContent={unreadCount} color="error">
                    <NotificationsIcon />
                </Badge>
            </IconButton>
            <Menu
                anchorEl={anchorEl}
                open={Boolean(anchorEl)}
                onClose={handleClose}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                PaperProps={{
                    sx: {
                        width: 400,
                        maxWidth: '92vw',
                        maxHeight: 460,
                        borderRadius: '14px',
                        backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                        boxShadow: darkMode
                            ? '0 12px 32px rgba(0, 0, 0, 0.45)'
                            : '0 12px 32px rgba(15, 23, 42, 0.14)',
                    },
                }}
            >
                <Box sx={{ px: 2, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                        Notifications
                    </Typography>
                    {unreadCount > 0 && (
                        <Typography variant="caption" sx={{ color: 'var(--org-primary, #4F46E5)', fontWeight: 700 }}>
                            {unreadCount} unread
                        </Typography>
                    )}
                </Box>
                <Divider />
                {error && (
                    <MenuItem disabled sx={{ whiteSpace: 'normal' }}>
                        <Typography variant="body2" color="error">
                            {error}
                        </Typography>
                    </MenuItem>
                )}
                {notifications.length === 0 ? (
                    <MenuItem disabled>
                        <Typography variant="body2" color="text.secondary">
                            No notifications
                        </Typography>
                    </MenuItem>
                ) : (
                    notifications.slice(0, 5).map((notification) => (
                        <MenuItem
                            key={notification.id}
                            onClick={handleViewAll}
                            sx={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'flex-start',
                                whiteSpace: 'normal',
                                wordBreak: 'break-word',
                                py: 1.25,
                                px: 2,
                                borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.12)' : '#F1F5F9'}`,
                                backgroundColor: notification.read_status
                                    ? 'transparent'
                                    : darkMode
                                        ? 'rgba(99, 102, 241, 0.08)'
                                        : 'rgba(79, 70, 229, 0.04)',
                            }}
                        >
                            <Box
                                sx={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'flex-start',
                                    width: '100%',
                                    gap: 1,
                                }}
                            >
                                <Typography
                                    variant="subtitle2"
                                    sx={{
                                        flex: 1,
                                        minWidth: 0,
                                        whiteSpace: 'normal',
                                        wordBreak: 'break-word',
                                        fontWeight: notification.read_status ? 500 : 700,
                                        color: darkMode ? '#F8FAFC' : '#0F172A',
                                        lineHeight: 1.35,
                                    }}
                                >
                                    {notification.title}
                                </Typography>
                                <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                                    {!notification.read_status && (
                                        <Tooltip title="Mark as read">
                                            <IconButton
                                                size="small"
                                                onClick={(e) => handleMarkAsRead(e, notification.id)}
                                                sx={{ p: 0.5 }}
                                            >
                                                <CheckIcon fontSize="small" />
                                            </IconButton>
                                        </Tooltip>
                                    )}
                                    <Tooltip title="Delete">
                                        <IconButton
                                            size="small"
                                            onClick={(e) => handleDelete(e, notification.id)}
                                            sx={{ p: 0.5 }}
                                        >
                                            <DeleteIcon fontSize="small" />
                                        </IconButton>
                                    </Tooltip>
                                </Box>
                            </Box>
                            <Typography
                                variant="body2"
                                color="text.secondary"
                                sx={{
                                    mt: 0.5,
                                    width: '100%',
                                    whiteSpace: 'normal',
                                    wordBreak: 'break-word',
                                    lineHeight: 1.4,
                                }}
                            >
                                {notification.message}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                                {new Date(notification.created_at).toLocaleString()}
                            </Typography>
                        </MenuItem>
                    ))
                )}
                <MenuItem
                    onClick={handleViewAll}
                    sx={{ justifyContent: 'center', py: 1.25 }}
                >
                    <Typography variant="body2" color="primary" sx={{ fontWeight: 700 }}>
                        View all notifications ({notifications.length})
                    </Typography>
                </MenuItem>
            </Menu>
        </>
    );
};

export default NotificationIcon;