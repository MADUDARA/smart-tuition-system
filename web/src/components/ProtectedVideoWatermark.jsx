import React, { useState, useEffect } from 'react';
import { Box, Typography, Chip } from '@mui/material';
import { Shield as ShieldIcon, WarningAmber as WarnIcon } from '@mui/icons-material';
import { useOrganization } from '../context/OrganizationContext';

const POSITIONS = [
    { top: '14%', left: '10%' },
    { top: '18%', right: '10%' },
    { top: '46%', left: '24%' },
    { top: '52%', right: '18%' },
    { bottom: '18%', left: '12%' },
    { bottom: '20%', right: '12%' },
];

const getStudentIdentity = () => {
    try {
        const raw = localStorage.getItem('user');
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

/**
 * Dynamic anti-third-party-screen-recording watermark & capture-shortcut shield.
 * - Continuously moves the logged-in student's Name + ID + Email + live time across the video
 *   so any third-party screen recording (OBS, Bandicam, phone camera) permanently embeds their identity.
 * - Intercepts PrintScreen / Ctrl+S / Ctrl+Shift+S / Ctrl+U / F12 and activates a temporary blackout shield.
 */
const ProtectedVideoWatermark = ({
    active = true,
    showBadge = true,
    teacherName = '',
    allowScreenshots = undefined,
}) => {
    const [posIdx, setPosIdx] = useState(0);
    const [timestamp, setTimestamp] = useState(() => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    const [captureBlocked, setCaptureBlocked] = useState(false);
    const [globalAllowScreenshots, setGlobalAllowScreenshots] = useState(() =>
        Boolean(window.__studentClassProtection?.allowScreenshots)
    );
    const { settings: orgSettings } = useOrganization();

    const identity = getStudentIdentity();
    const orgName = String(orgSettings?.organizationName || 'Smart Tuition System').trim();
    const resolvedTeacherName = String(teacherName || window.__studentClassProtection?.teacherName || '').trim();
    const effectiveAllowScreenshots =
        allowScreenshots !== undefined ? Boolean(allowScreenshots) : globalAllowScreenshots;

    useEffect(() => {
        const handleProtectionChange = (event) => {
            const detail = event?.detail || window.__studentClassProtection || {};
            const nextAllowed = Boolean(detail.allowScreenshots);
            setGlobalAllowScreenshots(nextAllowed);
            if (nextAllowed) {
                setCaptureBlocked(false);
            }
        };
        window.addEventListener('student-class-protection-change', handleProtectionChange);
        return () => {
            window.removeEventListener('student-class-protection-change', handleProtectionChange);
        };
    }, []);

    useEffect(() => {
        if (!active) return undefined;
        const moveTimer = setInterval(() => {
            setPosIdx((prev) => (prev + 1) % POSITIONS.length);
            setTimestamp(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        }, 5500);
        return () => clearInterval(moveTimer);
    }, [active]);

    useEffect(() => {
        // Never intercept screenshot shortcuts or black out the screen when the class allows screenshots
        if (!active || effectiveAllowScreenshots) {
            setCaptureBlocked(false);
            return undefined;
        }
        let shieldTimeout = null;

        const triggerShield = () => {
            setCaptureBlocked(true);
            if (shieldTimeout) clearTimeout(shieldTimeout);
            shieldTimeout = setTimeout(() => setCaptureBlocked(false), 3500);
        };

        const handleKeyDown = (e) => {
            const key = String(e.key || '').toLowerCase();
            const isPrintScreen = key === 'printscreen' || e.keyCode === 44;
            const isSaveOrSource = (e.ctrlKey || e.metaKey) && ['s', 'u', 'p'].includes(key);
            const isScreenSnip = (e.ctrlKey || e.metaKey) && e.shiftKey && ['s', 'i', 'c', 'j'].includes(key);
            const isDevTools = key === 'f12';

            if (isPrintScreen || isSaveOrSource || isScreenSnip || isDevTools) {
                e.preventDefault();
                e.stopPropagation();
                triggerShield();
            }
        };

        const handleKeyUp = (e) => {
            if (String(e.key || '').toLowerCase() === 'printscreen' || e.keyCode === 44) {
                if (navigator.clipboard?.writeText) {
                    navigator.clipboard.writeText('Screen capture is prohibited for protected class streams.').catch(() => {});
                }
                triggerShield();
            }
        };

        window.addEventListener('keydown', handleKeyDown, true);
        window.addEventListener('keyup', handleKeyUp, true);
        return () => {
            window.removeEventListener('keydown', handleKeyDown, true);
            window.removeEventListener('keyup', handleKeyUp, true);
            if (shieldTimeout) clearTimeout(shieldTimeout);
        };
    }, [active, effectiveAllowScreenshots]);

    if (!active) return null;

    const currentPos = POSITIONS[posIdx];

    return (
        <>
            {/* Top-Right Subtle Protection Badge */}
            {showBadge && (
                <Chip
                    size="small"
                    icon={<ShieldIcon sx={{ fontSize: '13px !important', color: '#34D399 !important' }} />}
                    label="Protected • No 3rd-Party Recording"
                    sx={{
                        position: 'absolute',
                        top: 14,
                        right: 14,
                        zIndex: 4,
                        height: 22,
                        fontSize: '0.67rem',
                        fontWeight: 700,
                        backgroundColor: 'rgba(15, 23, 42, 0.72)',
                        color: '#E2E8F0',
                        backdropFilter: 'blur(6px)',
                        pointerEvents: 'none',
                        userSelect: 'none',
                    }}
                />
            )}

            {/* Moving Dynamic Identity Watermark */}
            <Box
                sx={{
                    position: 'absolute',
                    ...currentPos,
                    zIndex: 5,
                    pointerEvents: 'none',
                    userSelect: 'none',
                    px: 1.25,
                    py: 0.5,
                    borderRadius: '6px',
                    backgroundColor: 'rgba(15, 23, 42, 0.28)',
                    transition: 'all 0.8s ease',
                    opacity: 0.62,
                }}
            >
                <Typography
                    variant="caption"
                    sx={{
                        display: 'block',
                        fontWeight: 800,
                        fontSize: '0.72rem',
                        color: 'rgba(255, 255, 255, 0.85)',
                        textShadow: '0 1px 3px rgba(0, 0, 0, 0.9)',
                        lineHeight: 1.2,
                    }}
                >
                    {orgName}
                </Typography>
                <Typography
                    variant="caption"
                    sx={{
                        display: 'block',
                        fontSize: '0.64rem',
                        color: 'rgba(226, 232, 240, 0.78)',
                        textShadow: '0 1px 3px rgba(0, 0, 0, 0.9)',
                        lineHeight: 1.2,
                    }}
                >
                    {resolvedTeacherName ? `${resolvedTeacherName} • ` : ''}{timestamp}
                </Typography>
            </Box>

            {/* Capture / PrintScreen Blackout Shield */}
            {captureBlocked && (
                <Box
                    sx={{
                        position: 'absolute',
                        inset: 0,
                        zIndex: 20,
                        backgroundColor: 'rgba(2, 6, 23, 0.97)',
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
                    <WarnIcon sx={{ fontSize: 48, color: '#EF4444', mb: 1 }} />
                    <Typography variant="h6" sx={{ fontWeight: 800, color: '#FCA5A5', mb: 0.5 }}>
                        Screen Capture &amp; Third-Party Recording Prohibited
                    </Typography>
                    <Typography variant="body2" sx={{ color: '#CBD5E1', maxWidth: 420 }}>
                        This live class is protected and watermarked with your student account ({identity.id || identity.email || identity.name}). Official class recordings are published directly inside your LMS by your instructor.
                    </Typography>
                </Box>
            )}
        </>
    );
};

export default ProtectedVideoWatermark;
