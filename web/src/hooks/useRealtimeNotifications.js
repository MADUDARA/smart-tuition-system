import { useEffect, useState, useCallback } from 'react';
import io from 'socket.io-client';
import { getBackendUrl } from '../utils/networkConfig';
import { getStoredAuthToken } from '../utils/teacherAdminPreferences';

const useRealtimeNotifications = (userEmail) => {
    const [socket, setSocket] = useState(null);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [isConnected, setIsConnected] = useState(false);

    // Initialize Socket.IO connection
    useEffect(() => {
        if (!userEmail) return;

        const newSocket = io(getBackendUrl(), {
            transports: ['websocket', 'polling']
        });

        newSocket.on('connect', () => {
            console.log('✅ Connected to real-time notifications');
            setIsConnected(true);
            
            // Join user's notification room
            newSocket.emit('join', userEmail);
            console.log(`👤 Joined notification room for: ${userEmail}`);
        });

        newSocket.on('disconnect', () => {
            console.log('❌ Disconnected from real-time notifications');
            setIsConnected(false);
        });

        // Listen for new notifications
        newSocket.on('newNotification', (notification) => {
            console.log('🔔 New real-time notification received:', notification);

            setNotifications(prev => {
                if (notification?.id != null && prev.some(n => n.id === notification.id)) {
                    return prev;
                }
                setUnreadCount(count => count + 1);
                return [notification, ...prev];
            });

            // Show browser notification if permission granted
            if ('Notification' in window && Notification.permission === 'granted') {
                new Notification(notification.title || 'Notification', {
                    body: notification.message,
                    icon: '/logo192.png',
                    badge: '/logo192.png'
                });
            }
        });

        // Listen for notification count updates
        newSocket.on('notificationCount', (data) => {
            console.log('📊 Notification count updated:', data.count);
            setUnreadCount(data.count);
        });

        // Listen for broadcast notifications
        newSocket.on('broadcastNotification', (notification) => {
            console.log('📢 Broadcast notification received:', notification);

            setNotifications(prev => {
                if (notification?.id != null && prev.some(n => n.id === notification.id)) {
                    return prev;
                }
                setUnreadCount(count => count + 1);
                return [notification, ...prev];
            });
        });

        setSocket(newSocket);

        // Cleanup on unmount
        return () => {
            newSocket.close();
        };
    }, [userEmail]);

    // Request notification permission
    useEffect(() => {
        if ('Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
        }
    }, []);

    // Mark notification as read
    const markAsRead = useCallback(async (notificationId) => {
        try {
            const token = getStoredAuthToken();
            const response = await fetch(`http://localhost:5000/api/comprehensive-notifications/${notificationId}/read`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (response.ok) {
                setNotifications(prev => 
                    prev.map(notif => 
                        notif.id === notificationId 
                            ? { ...notif, read_status: true }
                            : notif
                    )
                );
                setUnreadCount(prev => Math.max(0, prev - 1));
            }
        } catch (error) {
            console.error('Error marking notification as read:', error);
        }
    }, []);

    // Mark all notifications as read
    const markAllAsRead = useCallback(async () => {
        try {
            const token = getStoredAuthToken();
            const response = await fetch('http://localhost:5000/api/comprehensive-notifications/mark-all-read', {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (response.ok) {
                setNotifications(prev => 
                    prev.map(notif => ({ ...notif, read_status: true }))
                );
                setUnreadCount(0);
            }
        } catch (error) {
            console.error('Error marking all notifications as read:', error);
        }
    }, []);

    // Send test notification (for development)
    const sendTestNotification = useCallback(() => {
        if (socket && isConnected) {
            socket.emit('testNotification', {
                title: 'Test Notification',
                message: 'This is a test notification from the frontend',
                type: 'info'
            });
        }
    }, [socket, isConnected]);

    return {
        socket,
        notifications,
        unreadCount,
        isConnected,
        markAsRead,
        markAllAsRead,
        sendTestNotification
    };
};

export default useRealtimeNotifications; 