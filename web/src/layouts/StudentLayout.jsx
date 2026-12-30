import React, { useEffect, useRef, useCallback } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { io } from 'socket.io-client';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import StudentProtectionGuard from '../components/StudentProtectionGuard';
import { Box } from '@mui/material';
import { useTheme as useThemeContext } from '../context/ThemeContext';
import { getDeviceId } from '../utils/deviceFingerprint';
import { getBackendUrl } from '../utils/networkConfig';

const API_BASE_URL = getBackendUrl();
const DEFAULT_BLOCKED_MSG = 'Your account has been blocked by the administrator. Please contact support.';

const StudentLayout = () => {
    const { darkMode } = useThemeContext();
    const navigate = useNavigate();
    const kickedRef = useRef(false);

    const forceBlockedLogout = useCallback((message, { preserveLocalStorage = false } = {}) => {
        if (kickedRef.current) return;
        kickedRef.current = true;
        sessionStorage.removeItem('token');
        sessionStorage.removeItem('user');
        if (!preserveLocalStorage) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
        }
        sessionStorage.setItem('blockedNotice', message || DEFAULT_BLOCKED_MSG);
        navigate('/login', { replace: true });
    }, [navigate]);

    useEffect(() => {
        const token = sessionStorage.getItem('token') || localStorage.getItem('token');
        const rawUser = sessionStorage.getItem('user') || localStorage.getItem('user');
        let parsedUser = null;
        try {
            parsedUser = rawUser ? JSON.parse(rawUser) : null;
        } catch (e) {
            parsedUser = null;
        }

        if (!token) {
            navigate('/login', { replace: true });
            return;
        }

        // 1. Immediately verify active student session on mount
        const verifySession = async () => {
            try {
                const res = await fetch(`${API_BASE_URL}/api/students/profile`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (res.status === 403) {
                    const data = await res.json().catch(() => ({}));
                    if (data.blocked) {
                        forceBlockedLogout(data.message);
                    }
                } else if (res.status === 401) {
                    localStorage.removeItem('token');
                    localStorage.removeItem('user');
                    navigate('/login', { replace: true });
                }
            } catch (err) {
                // Network hiccup; subsequent API calls remain protected
            }
        };
        verifySession();

        // 2. Listen for real-time account_blocked event via Socket.IO
        let socket = null;
        if (parsedUser?.email) {
            socket = io(API_BASE_URL, { transports: ['websocket', 'polling'] });
            socket.on('connect', () => {
                socket.emit('join', parsedUser.email);
            });
            socket.on('account_blocked', (payload) => {
                const currentDeviceId = getDeviceId();
                const currentSessionId = parsedUser?.active_session_id || null;
                if (
                    payload?.approvedDeviceId &&
                    payload.approvedDeviceId === currentDeviceId &&
                    (!payload?.activeSessionId || payload.activeSessionId === currentSessionId)
                ) {
                    return;
                }
                forceBlockedLogout(payload?.message);
            });
        }

        // 2b. Enforce single active tab for the same student inside the same browser
        let tabChannel = null;
        const currentTabId = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        if (typeof BroadcastChannel !== 'undefined' && parsedUser?.id) {
            try {
                tabChannel = new BroadcastChannel('sts_student_single_tab');
                tabChannel.onmessage = (event) => {
                    const msg = event?.data;
                    if (
                        msg &&
                        msg.type === 'STUDENT_TAB_CLAIM' &&
                        msg.studentId === parsedUser.id &&
                        msg.tabId !== currentTabId
                    ) {
                        forceBlockedLogout(
                            'Your student portal was opened in another tab. Only one active tab is allowed at a time.',
                            { preserveLocalStorage: true }
                        );
                    }
                };
                tabChannel.postMessage({
                    type: 'STUDENT_TAB_CLAIM',
                    studentId: parsedUser.id,
                    tabId: currentTabId,
                });
            } catch {
                // Ignore if BroadcastChannel is unavailable
            }
        }

        // 3. Intercept fetch & axios responses for any 403 blocked responses across all student pages
        const originalFetch = window.fetch.bind(window);
        window.fetch = async (...args) => {
            const response = await originalFetch(...args);
            if (response.status === 403) {
                try {
                    const cloned = response.clone();
                    const data = await cloned.json();
                    if (data && data.blocked) {
                        forceBlockedLogout(data.message);
                    }
                } catch (e) {
                    // Non-JSON response
                }
            }
            return response;
        };

        const axiosInterceptorId = axios.interceptors.response.use(
            (response) => response,
            (error) => {
                if (error?.response?.status === 403 && error?.response?.data?.blocked) {
                    forceBlockedLogout(error.response.data.message);
                }
                return Promise.reject(error);
            }
        );

        return () => {
            window.fetch = originalFetch;
            axios.interceptors.response.eject(axiosInterceptorId);
            if (socket) {
                socket.disconnect();
            }
            if (tabChannel) {
                tabChannel.close();
            }
        };
    }, [navigate, forceBlockedLogout]);

    return (
        <>
            <StudentProtectionGuard />
            <Navbar />
            <Box
                sx={{
                    display: 'flex',
                    minHeight: '100vh',
                    width: '100%',
                    backgroundColor: 'var(--org-page-bg, #F8FAFC)',
                }}
            >
                <Box sx={{ width: { xs: 0, md: '280px' }, flexShrink: 0 }}>
                    <Sidebar />
                </Box>
                <Box
                    component="main"
                    sx={{
                        flexGrow: 1,
                        minWidth: 0,
                        pt: 3,
                        pb: 4,
                        mt: { xs: '60px', md: '70px' },
                        backgroundColor: 'var(--org-page-bg, #F8FAFC)',
                        height: { xs: 'calc(100vh - 60px)', md: 'calc(100vh - 70px)' },
                        overflowY: 'auto',
                        overflowX: 'hidden',
                        position: 'relative',
                        zIndex: 1,
                        '&::-webkit-scrollbar': {
                            width: '8px',
                        },
                        '&::-webkit-scrollbar-track': {
                            background: darkMode ? '#0F172A' : '#F1F5F9',
                        },
                        '&::-webkit-scrollbar-thumb': {
                            background: darkMode ? '#334155' : '#CBD5E1',
                            borderRadius: '4px',
                        },
                        '&::-webkit-scrollbar-thumb:hover': {
                            background: darkMode ? '#475569' : '#94A3B8',
                        },
                    }}
                >
                    <Outlet />
                </Box>
            </Box>
        </>
    );
};

export default StudentLayout; 