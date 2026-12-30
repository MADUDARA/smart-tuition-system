import React, { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { Box, Typography, Button } from '@mui/material';
import { Shield as ShieldIcon, VisibilityOff as PrivacyIcon } from '@mui/icons-material';
import { io } from 'socket.io-client';
import { useOrganization } from '../context/OrganizationContext';
import { getBackendUrl } from '../utils/networkConfig';

const API_BASE_URL = getBackendUrl();

const getStudentIdentity = () => {
    try {
        const raw = sessionStorage.getItem('user') || localStorage.getItem('user');
        const u = raw ? JSON.parse(raw) : {};
        return {
            name: u.name || 'Student',
            id: u.id || u.student_id || '',
            email: u.email || '',
        };
    } catch {
        return { name: 'Student', id: '', email: '' };
    }
};

const getInitialClassProtection = () => {
    const cfg = window.__studentClassProtection;
    return {
        allowScreenshots: Boolean(cfg?.allowScreenshots),
        allowRecording: Boolean(cfg?.allowRecording),
        teacherName: String(cfg?.teacherName || '').trim(),
    };
};

const isEditableElement = (target) => {
    if (!target || !target.tagName) return false;
    const tag = target.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || target.isContentEditable;
};

/**
 * System-wide Student Portal Anti-Screenshot & Anti-Capture Guard.
 * Mounted once in StudentLayout so EVERY student page (Live Streams, Recorded Videos,
 * Materials, PDF/Image Previews, MCQ Papers, Dashboard) is protected:
 *  - Blocks right-click, copy/cut, drag-to-save, PrintScreen, Ctrl+S/P/U, Ctrl+Shift+S/I/J/C, F12
 *  - Activates an instant blackout privacy curtain on window blur / Win+Shift+S / PrintScreen
 *  - Blocks browser Print / Save-as-PDF via @media print CSS
 *  - Blocks navigator.mediaDevices.getDisplayMedia inside student sessions
 *  - Renders a subtle forensic student identity watermark across the viewport
 */
const StudentProtectionGuard = () => {
    const location = useLocation();
    const [shieldReason, setShieldReason] = useState(''); // '' | 'blur' | 'capture'
    const [classPermissions, setClassPermissions] = useState(() => getInitialClassProtection());
    const [enrolledClasses, setEnrolledClasses] = useState([]);
    const { settings: orgSettings } = useOrganization();
    const orgName = String(orgSettings?.organizationName || 'Smart Tuition System').trim();

    const applyResolvedPermissions = useCallback((next) => {
        const normalized = {
            classId: next.classId || null,
            allowScreenshots: Boolean(next.allowScreenshots),
            allowRecording: Boolean(next.allowRecording),
            teacherName: String(next.teacherName || '').trim(),
        };
        window.__studentClassProtection = normalized;
        setClassPermissions({
            allowScreenshots: normalized.allowScreenshots,
            allowRecording: normalized.allowRecording,
            teacherName: normalized.teacherName,
        });
        if (normalized.allowScreenshots || normalized.allowRecording) {
            setShieldReason('');
        }
    }, []);

    // Fetch student's enrolled classes & their screenshot/recording settings on mount
    const fetchEnrolledProtection = useCallback(async () => {
        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const identity = getStudentIdentity();
            if (!token || !identity.id) return;
            const res = await fetch(`${API_BASE_URL}/api/students/${encodeURIComponent(identity.id)}/classes`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) return;
            const data = await res.json();
            if (Array.isArray(data)) {
                setEnrolledClasses(data);
            }
        } catch {
            // Keep default protection on network error
        }
    }, []);

    useEffect(() => {
        fetchEnrolledProtection();
    }, [fetchEnrolledProtection]);

    // Real-time Socket.IO listener for instant Teacher's Admin / Teacher toggle updates on ANY student page
    useEffect(() => {
        const socket = io(API_BASE_URL, { transports: ['websocket', 'polling'] });
        socket.on('class:protection-updated', (payload) => {
            if (!payload?.classId) return;
            setEnrolledClasses((prev) =>
                prev.map((cls) =>
                    String(cls.class_id) === String(payload.classId)
                        ? {
                              ...cls,
                              allow_student_screenshots: Boolean(payload.allow_student_screenshots),
                              allow_student_recording: Boolean(payload.allow_student_recording),
                          }
                        : cls
                )
            );
        });
        return () => {
            socket.disconnect();
        };
    }, []);

    // Automatically resolve effective permissions based on current route + enrolled classes
    useEffect(() => {
        if (enrolledClasses.length === 0) return;
        const match = /^\/student\/classes\/([^/]+)/.exec(location.pathname || '');
        if (match) {
            const routeClassId = decodeURIComponent(match[1]);
            const targetClass = enrolledClasses.find((c) => String(c.class_id) === String(routeClassId));
            if (targetClass) {
                applyResolvedPermissions({
                    classId: targetClass.class_id,
                    allowScreenshots: Boolean(targetClass.allow_student_screenshots),
                    allowRecording: Boolean(targetClass.allow_student_recording),
                    teacherName: targetClass.teacher_name || '',
                });
                return;
            }
        }

        // On general student pages (Dashboard, My Classes, QR, etc.):
        // allow screenshots/recording when all active enrolled classes enable them
        const activeClasses = enrolledClasses.filter(
            (c) => String(c.status || 'active').toLowerCase() === 'active'
        );
        const list = activeClasses.length > 0 ? activeClasses : enrolledClasses;
        const allAllowScreenshots = list.length > 0 && list.every((c) => Boolean(c.allow_student_screenshots));
        const allAllowRecording = list.length > 0 && list.every((c) => Boolean(c.allow_student_recording));
        const teacherNames = [...new Set(list.map((c) => c.teacher_name).filter(Boolean))];
        applyResolvedPermissions({
            classId: null,
            allowScreenshots: allAllowScreenshots,
            allowRecording: allAllowRecording,
            teacherName: teacherNames.length === 1 ? teacherNames[0] : '',
        });
    }, [location.pathname, enrolledClasses, applyResolvedPermissions]);

    const { allowScreenshots, allowRecording, teacherName } = classPermissions;
    const hideWatermark = allowScreenshots && allowRecording;

    // Listen for per-class screenshot / recording permission changes emitted by Student ClassLMS / MCQSpeedTest
    useEffect(() => {
        const handleProtectionChange = (event) => {
            const detail = event?.detail || window.__studentClassProtection || {};
            // Ignore empty reset if enrolled classes themselves allow screenshots on general pages
            if (!detail.classId && enrolledClasses.length > 0) {
                const activeClasses = enrolledClasses.filter(
                    (c) => String(c.status || 'active').toLowerCase() === 'active'
                );
                const list = activeClasses.length > 0 ? activeClasses : enrolledClasses;
                applyResolvedPermissions({
                    classId: null,
                    allowScreenshots: list.length > 0 && list.every((c) => Boolean(c.allow_student_screenshots)),
                    allowRecording: list.length > 0 && list.every((c) => Boolean(c.allow_student_recording)),
                    teacherName: '',
                });
                return;
            }
            applyResolvedPermissions(detail);
        };
        window.addEventListener('student-class-protection-change', handleProtectionChange);
        return () => {
            window.removeEventListener('student-class-protection-change', handleProtectionChange);
        };
    }, [enrolledClasses, applyResolvedPermissions]);

    useEffect(() => {
        let captureTimer = null;

        // 1. Inject anti-print & anti-selection CSS rules ONLY when screenshots are disabled for current view
        let styleEl = null;
        if (!allowScreenshots) {
            styleEl = document.createElement('style');
            styleEl.setAttribute('data-student-protection', 'true');
            styleEl.innerHTML = `
                @media print {
                    html, body {
                        display: none !important;
                        visibility: hidden !important;
                    }
                }
                body.student-protected-session {
                    -webkit-user-select: none;
                    user-select: none;
                    -webkit-touch-callout: none;
                }
                body.student-protected-session input,
                body.student-protected-session textarea {
                    -webkit-user-select: text;
                    user-select: text;
                }
                body.student-protected-session img,
                body.student-protected-session video {
                    -webkit-user-drag: none;
                }
            `;
            document.head.appendChild(styleEl);
            document.body.classList.add('student-protected-session');
        } else {
            document.body.classList.remove('student-protected-session');
        }

        // 2. Block in-browser screen-capture API (getDisplayMedia) ONLY when screen recording is disabled
        const originalGetDisplayMedia = navigator.mediaDevices?.getDisplayMedia?.bind(navigator.mediaDevices);
        if (!allowRecording && navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function') {
            try {
                navigator.mediaDevices.getDisplayMedia = async () => {
                    setShieldReason('capture');
                    throw new DOMException('Screen recording is disabled for this class.', 'NotAllowedError');
                };
            } catch {
                // Some browsers freeze navigator.mediaDevices properties
            }
        }

        const triggerCaptureShield = () => {
            setShieldReason('capture');
            if (captureTimer) clearTimeout(captureTimer);
            captureTimer = setTimeout(() => {
                setShieldReason((prev) => (prev === 'capture' ? '' : prev));
            }, 4000);
        };

        // 3. Block right-click, copy/cut, drag-save when screenshots are disabled
        const handleContextMenu = (e) => {
            if (!allowScreenshots) {
                e.preventDefault();
            }
        };

        const handleCopyOrCut = (e) => {
            if (!allowScreenshots && !isEditableElement(e.target)) {
                e.preventDefault();
            }
        };

        const handleDragStart = (e) => {
            if (!allowScreenshots && !isEditableElement(e.target)) {
                e.preventDefault();
            }
        };

        // 4. Intercept screenshot, print, save, and DevTools shortcuts when screenshots are disabled
        const handleKeyDown = (e) => {
            if (allowScreenshots) return;
            const key = String(e.key || '').toLowerCase();
            const isPrintScreen = key === 'printscreen' || e.keyCode === 44;
            const isSavePrintSource = (e.ctrlKey || e.metaKey) && ['s', 'p', 'u'].includes(key);
            const isScreenOrDevTools = (e.ctrlKey || e.metaKey) && e.shiftKey && ['s', 'i', 'j', 'c'].includes(key);
            const isF12 = key === 'f12';
            const isWinShiftS = e.metaKey && e.shiftKey && key === 's';

            if (isPrintScreen || isSavePrintSource || isScreenOrDevTools || isF12 || isWinShiftS) {
                e.preventDefault();
                e.stopPropagation();
                triggerCaptureShield();
            }
        };

        const handleKeyUp = (e) => {
            if (allowScreenshots) return;
            if (String(e.key || '').toLowerCase() === 'printscreen' || e.keyCode === 44) {
                if (navigator.clipboard?.writeText) {
                    navigator.clipboard.writeText('Screenshots are prohibited for this class.').catch(() => {});
                }
                triggerCaptureShield();
            }
        };

        // 5. Instant privacy curtain ONLY when both screenshots & recording are blocked
        const handleWindowBlur = () => {
            if (allowScreenshots || allowRecording) return;
            // Avoid triggering blackout if focus moved inside an embedded PDF iframe within the same app
            setTimeout(() => {
                const activeTag = document.activeElement?.tagName?.toLowerCase();
                if (activeTag === 'iframe') return;
                if (!document.hasFocus()) {
                    setShieldReason((prev) => prev || 'blur');
                }
            }, 60);
        };

        const handleVisibilityChange = () => {
            if (allowScreenshots || allowRecording) {
                setShieldReason('');
                return;
            }
            if (document.hidden) {
                setShieldReason((prev) => prev || 'blur');
            } else {
                setShieldReason((prev) => (prev === 'blur' ? '' : prev));
            }
        };

        const handleWindowFocus = () => {
            setShieldReason((prev) => (prev === 'blur' ? '' : prev));
        };

        const handleBeforePrint = () => {
            if (!allowScreenshots) {
                triggerCaptureShield();
            }
        };

        window.addEventListener('contextmenu', handleContextMenu, true);
        document.addEventListener('copy', handleCopyOrCut, true);
        document.addEventListener('cut', handleCopyOrCut, true);
        document.addEventListener('dragstart', handleDragStart, true);
        window.addEventListener('keydown', handleKeyDown, true);
        window.addEventListener('keyup', handleKeyUp, true);
        window.addEventListener('blur', handleWindowBlur);
        window.addEventListener('focus', handleWindowFocus);
        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('beforeprint', handleBeforePrint);

        return () => {
            if (captureTimer) clearTimeout(captureTimer);
            document.body.classList.remove('student-protected-session');
            if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
            if (!allowRecording && navigator.mediaDevices && originalGetDisplayMedia) {
                try {
                    navigator.mediaDevices.getDisplayMedia = originalGetDisplayMedia;
                } catch {
                    // ignore
                }
            }
            window.removeEventListener('contextmenu', handleContextMenu, true);
            document.removeEventListener('copy', handleCopyOrCut, true);
            document.removeEventListener('cut', handleCopyOrCut, true);
            document.removeEventListener('dragstart', handleDragStart, true);
            window.removeEventListener('keydown', handleKeyDown, true);
            window.removeEventListener('keyup', handleKeyUp, true);
            window.removeEventListener('blur', handleWindowBlur);
            window.removeEventListener('focus', handleWindowFocus);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('beforeprint', handleBeforePrint);
        };
    }, [allowScreenshots, allowRecording]);

    const watermarkLabel = teacherName ? `${orgName} • ${teacherName}` : orgName;

    return (
        <>
            {/* Subtle Forensic Identity Watermark Grid (hidden when class enables both screenshots & recording) */}
            {!hideWatermark && (
            <Box
                aria-hidden="true"
                sx={{
                    position: 'fixed',
                    inset: 0,
                    zIndex: 9990,
                    pointerEvents: 'none',
                    userSelect: 'none',
                    overflow: 'hidden',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gridTemplateRows: 'repeat(3, 1fr)',
                    alignItems: 'center',
                    justifyItems: 'center',
                    opacity: 0.065,
                }}
            >
                {Array.from({ length: 9 }).map((_, idx) => (
                    <Typography
                        key={idx}
                        sx={{
                            transform: 'rotate(-24deg)',
                            fontWeight: 800,
                            fontSize: { xs: '0.72rem', md: '0.88rem' },
                            color: '#64748B',
                            whiteSpace: 'nowrap',
                            letterSpacing: '0.04em',
                        }}
                    >
                        {watermarkLabel}
                    </Typography>
                ))}
            </Box>
            )}

            {/* Full-Viewport Privacy Curtain (activates on Snipping Tool / PrintScreen / Window Blur) */}
            {Boolean(shieldReason) && (
                <Box
                    onClick={() => setShieldReason('')}
                    sx={{
                        position: 'fixed',
                        inset: 0,
                        zIndex: 99999,
                        backgroundColor: 'rgba(2, 6, 23, 0.98)',
                        backdropFilter: 'blur(18px)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center',
                        p: 3,
                        color: '#F8FAFC',
                        userSelect: 'none',
                    }}
                >
                    <Box
                        sx={{
                            width: 72,
                            height: 72,
                            borderRadius: '20px',
                            mb: 2,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: shieldReason === 'capture' ? 'rgba(239, 68, 68, 0.18)' : 'rgba(14, 165, 233, 0.18)',
                            color: shieldReason === 'capture' ? '#F87171' : '#38BDF8',
                        }}
                    >
                        {shieldReason === 'capture' ? <ShieldIcon sx={{ fontSize: 38 }} /> : <PrivacyIcon sx={{ fontSize: 38 }} />}
                    </Box>
                    <Typography variant="h5" sx={{ fontWeight: 800, mb: 1, color: shieldReason === 'capture' ? '#FCA5A5' : '#F8FAFC' }}>
                        {shieldReason === 'capture'
                            ? 'Screenshots & Third-Party Recording Prohibited'
                            : 'Protected Student Content Hidden'}
                    </Typography>
                    <Typography variant="body2" sx={{ color: '#94A3B8', maxWidth: 460, mb: 3, lineHeight: 1.6 }}>
                        {shieldReason === 'capture'
                            ? 'Screen capture shortcuts, printing, and third-party recording are disabled across the Student Portal. All content is watermarked with your student account.'
                            : 'Content is automatically hidden while the window is unfocused (such as when opening Snipping Tool or external apps). Click below to resume.'}
                    </Typography>
                    <Button
                        variant="contained"
                        onClick={() => setShieldReason('')}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            px: 3,
                            py: 1,
                        }}
                    >
                        Resume Viewing
                    </Button>
                </Box>
            )}
        </>
    );
};

export default StudentProtectionGuard;
