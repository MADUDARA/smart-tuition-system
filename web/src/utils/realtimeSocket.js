import { io } from 'socket.io-client';
import { getBackendUrl } from './networkConfig';

let sharedSocket = null;

/**
 * Returns a single shared Socket.IO client connection for the current browser tab.
 * Reuses one WebSocket/polling connection across all mounted components and hooks.
 */
export const getRealtimeSocket = () => {
  if (sharedSocket) return sharedSocket;

  const url = getBackendUrl();
  sharedSocket = io(url, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    withCredentials: true,
  });

  sharedSocket.on('connect', () => {
    try {
      const rawUser =
        sessionStorage.getItem('user') ||
        localStorage.getItem('user');
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        if (parsed?.email) {
          sharedSocket.emit('join', parsed.email);
        }
      }
    } catch {
      // Ignore storage parse errors
    }
  });

  return sharedSocket;
};
