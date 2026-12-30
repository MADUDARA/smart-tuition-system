import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { getBackendUrl } from '../utils/networkConfig';

const socket = io(getBackendUrl()); // Dynamically uses localhost or LAN host IP

function useNotifications(userEmail, onNotification) {
  useEffect(() => {
    if (!userEmail) return;
    
    // Join user's room using email
    socket.emit('join', userEmail);

    // Listen for notifications
    socket.on('notification', (notification) => {
      onNotification(notification);
    });

    // Cleanup on unmount
    return () => {
      socket.off('notification');
    };
  }, [userEmail, onNotification]);

  return socket;
}

export default useNotifications; 