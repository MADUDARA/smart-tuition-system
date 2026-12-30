import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
    Box,
    Typography,
    Button,
    Dialog,
    DialogTitle,
    DialogContent,
    Alert,
    CircularProgress,
    IconButton,
    Chip,
    Grid,
    TextField,
    Switch,
    FormControlLabel,
    Divider,
    Tooltip,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Avatar,
} from '@mui/material';
import {
    QrCodeScanner as QrCodeScannerIcon,
    Close as CloseIcon,
    CheckCircle as CheckCircleIcon,
    Cancel as CancelIcon,
    CardGiftcard as FreeCardIcon,
    WarningAmber as WarningIcon,
    Videocam as VideocamIcon,
    VideocamOff as VideocamOffIcon,
    Search as SearchIcon,
    Schedule as LateIcon,
    Replay as ScanNextIcon,
    CalendarMonth as CalendarMonthIcon,
    ReceiptLong as ReceiptIcon,
    UploadFile as UploadFileIcon,
    LockOpen as LockOpenIcon,
} from '@mui/icons-material';
import jsQR from 'jsqr';
import { useTheme as useThemeContext } from '../context/ThemeContext';

const API_BASE_URL = 'http://localhost:5000';

const getCurrentMonthStr = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const playScanTone = (type = 'ok') => {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = type === 'warn' ? 'sawtooth' : 'sine';
        osc.frequency.value = type === 'warn' ? 320 : 880;
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (type === 'warn' ? 0.35 : 0.18));
        osc.start();
        osc.stop(ctx.currentTime + (type === 'warn' ? 0.36 : 0.2));
    } catch {
        // Ignore audio errors
    }
};

const QRCodeScanner = ({
    open,
    onClose,
    classId,
    className,
    classes = [],
    onClassChange,
    selectedDate,
    onAttendanceMarked,
}) => {
    const { darkMode } = useThemeContext();
    const [cameraActive, setCameraActive] = useState(false);
    const [cameraError, setCameraError] = useState('');
    const [cameras, setCameras] = useState([]);
    const [selectedCameraId, setSelectedCameraId] = useState('');

    const [targetMonth, setTargetMonth] = useState(getCurrentMonthStr());
    const [autoMarkAttendance, setAutoMarkAttendance] = useState(true);
    const [manualInput, setManualInput] = useState('');
    const [verifying, setVerifying] = useState(false);
    const [markingManual, setMarkingManual] = useState(false);
    const [grantingAccess, setGrantingAccess] = useState(false);
    const [accessNotice, setAccessNotice] = useState('');
    const [scanError, setScanError] = useState('');
    const [wrongQrInfo, setWrongQrInfo] = useState(null);
    const [scanResult, setScanResult] = useState(null);
    const [recentScans, setRecentScans] = useState([]);

    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const fileInputRef = useRef(null);
    const streamRef = useRef(null);
    const rafRef = useRef(null);
    const lastDecodedRef = useRef({ value: '', time: 0 });
    const verifyingRef = useRef(false);

    useEffect(() => {
        if (selectedDate && /^\d{4}-\d{2}/.test(selectedDate)) {
            setTargetMonth(selectedDate.slice(0, 7));
        }
    }, [selectedDate]);

    const stopScanner = useCallback(() => {
        if (rafRef.current) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        }
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
        }
        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }
        setCameraActive(false);
    }, []);

    const verifyPayload = useCallback(
        async (rawPayload, overrides = {}) => {
            const payloadStr = String(rawPayload || '').trim();
            if (!payloadStr || verifyingRef.current) return;

            verifyingRef.current = true;
            setVerifying(true);
            setScanError('');
            setWrongQrInfo(null);
            setAccessNotice('');

            try {
                const token = sessionStorage.getItem('token') || localStorage.getItem('token');
                const response = await fetch(`${API_BASE_URL}/api/physical-class-qr/verify-scan`, {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        qr_payload: payloadStr,
                        class_id: classId,
                        target_month: targetMonth,
                        attendance_date: selectedDate || new Date().toISOString().split('T')[0],
                        auto_mark_attendance: overrides.auto_mark_attendance ?? autoMarkAttendance,
                        mark_even_if_unpaid: overrides.mark_even_if_unpaid ?? false,
                        attendance_status: overrides.attendance_status || 'present',
                    }),
                });

                const data = await response.json().catch(() => ({}));
                if (!response.ok) {
                    playScanTone('warn');
                    if (data.wrong_qr) {
                        setScanResult(null);
                        setWrongQrInfo(data);
                        setScanError('');
                    } else {
                        setScanError(data.message || 'Unable to verify QR code');
                        if (data.blocked) {
                            setScanResult(null);
                        }
                    }
                    return;
                }

                setWrongQrInfo(null);
                setScanResult(data);
                const status = data.payment_summary?.payment_status;
                playScanTone(status === 'paid' || status === 'free_card' ? 'ok' : 'warn');

                setRecentScans((prev) => {
                    const entry = {
                        key: `${data.student.id}-${Date.now()}`,
                        student_id: data.student.id,
                        student_name: data.student.name,
                        payment_status: status || 'unpaid',
                        target_month_label: data.payment_summary?.target_month_label || targetMonth,
                        attendance_marked: Boolean(data.attendance?.marked),
                        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    };
                    return [entry, ...prev.filter((p) => p.student_id !== data.student.id)].slice(0, 8);
                });

                if (data.attendance?.marked && onAttendanceMarked) {
                    onAttendanceMarked(data.attendance);
                }
            } catch (err) {
                console.error('QR verification error:', err);
                playScanTone('warn');
                setScanError('Failed to connect to server while verifying QR code.');
            } finally {
                verifyingRef.current = false;
                setVerifying(false);
            }
        },
        [classId, targetMonth, selectedDate, autoMarkAttendance, onAttendanceMarked]
    );

    const startScanner = useCallback(
        async (preferredDeviceId = '') => {
            stopScanner();
            setCameraError('');
            try {
                const videoConstraints = preferredDeviceId
                    ? { deviceId: { exact: preferredDeviceId }, width: { ideal: 640 }, height: { ideal: 480 } }
                    : { facingMode: { ideal: 'environment' }, width: { ideal: 640 }, height: { ideal: 480 } };

                const stream = await navigator.mediaDevices.getUserMedia({
                    video: videoConstraints,
                    audio: false,
                });

                streamRef.current = stream;
                setCameraActive(true);

                // Populate available cameras after permission is granted
                if (navigator.mediaDevices?.enumerateDevices) {
                    const devices = await navigator.mediaDevices.enumerateDevices();
                    const videoInputs = devices.filter((d) => d.kind === 'videoinput');
                    setCameras(videoInputs);
                    if (!preferredDeviceId && videoInputs.length > 0) {
                        const activeTrack = stream.getVideoTracks()[0];
                        const currentId = activeTrack?.getSettings?.().deviceId || videoInputs[0].deviceId;
                        setSelectedCameraId(currentId);
                    }
                }

                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    await videoRef.current.play().catch(() => {});
                }
            } catch (err) {
                console.error('Camera error:', err);
                setCameraError(
                    'Camera unavailable or permission denied. You can still scan using a USB QR scanner or type the Student ID below.'
                );
                setCameraActive(false);
            }
        },
        [stopScanner]
    );

    // Continuous QR frame decode loop using jsQR
    useEffect(() => {
        if (!open || !cameraActive) return;

        let cancelled = false;
        const scanTick = () => {
            if (cancelled) return;
            const video = videoRef.current;
            const canvas = canvasRef.current;

            if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                if (ctx) {
                    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                    const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
                        inversionAttempts: 'dontInvert',
                    });

                    if (decoded?.data) {
                        const now = Date.now();
                        const sameRecent =
                            lastDecodedRef.current.value === decoded.data &&
                            now - lastDecodedRef.current.time < 3500;

                        if (!sameRecent && !verifyingRef.current) {
                            lastDecodedRef.current = { value: decoded.data, time: now };
                            verifyPayload(decoded.data);
                        }
                    }
                }
            }
            rafRef.current = requestAnimationFrame(scanTick);
        };

        rafRef.current = requestAnimationFrame(scanTick);
        return () => {
            cancelled = true;
            if (rafRef.current) {
                cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
            }
        };
    }, [open, cameraActive, verifyPayload]);

    useEffect(() => {
        if (open) {
            setScanError('');
            setWrongQrInfo(null);
            startScanner();
        } else {
            stopScanner();
            setScanResult(null);
            setWrongQrInfo(null);
            setManualInput('');
        }
        return () => stopScanner();
    }, [open, startScanner, stopScanner]);

    const handleManualSubmit = (e) => {
        e.preventDefault();
        if (!manualInput.trim()) return;
        lastDecodedRef.current = { value: manualInput.trim(), time: Date.now() };
        verifyPayload(manualInput.trim());
        setManualInput('');
    };

    const handleUploadQRImage = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        setScanError('');

        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                try {
                    const tempCanvas = document.createElement('canvas');
                    tempCanvas.width = img.width;
                    tempCanvas.height = img.height;
                    const ctx = tempCanvas.getContext('2d');
                    if (!ctx) {
                        setScanError('Could not read uploaded image.');
                        return;
                    }
                    ctx.drawImage(img, 0, 0);
                    const imgData = ctx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
                    const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
                        inversionAttempts: 'attemptBoth',
                    });
                    if (!decoded?.data) {
                        playScanTone('warn');
                        setScanError('No readable QR code found in the selected image. Try cropping closer to the QR code.');
                        return;
                    }
                    lastDecodedRef.current = { value: decoded.data, time: Date.now() };
                    verifyPayload(decoded.data);
                } catch (err) {
                    console.error('QR image decode error:', err);
                    setScanError('Failed to decode QR image.');
                }
            };
            img.onerror = () => setScanError('Invalid image file.');
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    };

    const handleManualMarkAttendance = async (status) => {
        if (!scanResult?.student?.id) return;
        try {
            setMarkingManual(true);
            await verifyPayload(scanResult.student.id, {
                auto_mark_attendance: true,
                mark_even_if_unpaid: true,
                attendance_status: status,
            });
        } finally {
            setMarkingManual(false);
        }
    };

    const handleGrantManualLmsAccess = async () => {
        if (!scanResult?.student?.id || !classId) return;
        try {
            setGrantingAccess(true);
            setScanError('');
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const res = await fetch(`${API_BASE_URL}/api/student-access/grant`, {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    student_id: scanResult.student.id,
                    class_id: classId,
                    scope: 'current_month',
                    reason: 'Granted manually during QR entrance scan',
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.message || 'Could not grant manual access');
            }
            setAccessNotice(data.message || 'Manual LMS access granted for this month.');
        } catch (err) {
            setScanError(err.message || 'Failed to grant manual class access.');
        } finally {
            setGrantingAccess(false);
        }
    };

    const paymentSummary = scanResult?.payment_summary;
    const payStatus = paymentSummary?.payment_status;

    const getWrongQrTitle = (reason) => {
        switch (reason) {
            case 'different_class':
                return 'WRONG QR CODE — DIFFERENT CLASS';
            case 'not_enrolled':
                return 'WRONG QR CODE — NOT ENROLLED IN THIS CLASS';
            case 'not_scheduled_today':
            case 'no_schedule':
                return 'WRONG QR CODE — CLASS NOT SCHEDULED TODAY';
            case 'after_2_hours':
                return 'WRONG QR CODE — AFTER 2-HOUR SCHEDULE WINDOW';
            case 'too_early':
                return 'WRONG QR CODE — OUTSIDE SCHEDULE WINDOW';
            default:
                return 'WRONG QR CODE DETECTED';
        }
    };

    const getBannerConfig = () => {
        if (payStatus === 'free_card') {
            return {
                bg: 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 100%)',
                icon: <FreeCardIcon sx={{ fontSize: 34, color: '#FFFFFF' }} />,
                title: 'FREE CARD ACTIVE',
                subtitle: `No monthly fee required • ${paymentSummary?.free_card?.reason || 'Approved Free Card'}`,
            };
        }
        if (payStatus === 'paid') {
            return {
                bg: 'linear-gradient(135deg, #15803D 0%, #22C55E 100%)',
                icon: <CheckCircleIcon sx={{ fontSize: 34, color: '#FFFFFF' }} />,
                title: `PAID — ${String(paymentSummary?.target_month_label || '').toUpperCase()}`,
                subtitle: paymentSummary?.current_month_payment
                    ? `LKR ${Number(paymentSummary.current_month_payment.amount || 0).toLocaleString()} • ${paymentSummary.current_month_payment.payment_method} • ${paymentSummary.current_month_payment.receipt_id}`
                    : 'Payment verified for this month',
            };
        }
        return {
            bg: 'linear-gradient(135deg, #B91C1C 0%, #EF4444 100%)',
            icon: <CancelIcon sx={{ fontSize: 34, color: '#FFFFFF' }} />,
            title: `NOT PAID — ${String(paymentSummary?.target_month_label || '').toUpperCase()}`,
            subtitle: paymentSummary?.last_paid_month
                ? `Last paid month: ${paymentSummary.last_paid_month.label} (${paymentSummary.last_paid_month.receipt_id})`
                : 'No completed payments found for this class yet',
        };
    };

    const inputSx = {
        '& .MuiOutlinedInput-root': {
            backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
            color: darkMode ? '#F8FAFC' : '#0F172A',
            borderRadius: '10px',
            '& fieldset': { borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#CBD5E1' },
            '&:hover fieldset': { borderColor: 'var(--org-primary, #4F46E5)' },
            '&.Mui-focused fieldset': { borderColor: 'var(--org-primary, #4F46E5)' },
        },
        '& .MuiInputLabel-root': { color: darkMode ? '#94A3B8' : '#64748B' },
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="md"
            fullWidth
            PaperProps={{
                sx: {
                    backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                    color: darkMode ? '#F8FAFC' : '#0F172A',
                    borderRadius: '18px',
                    border: '1px solid var(--org-card-border, #E2E8F0)',
                },
            }}
        >
            <DialogTitle
                sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    pb: 1.5,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Avatar
                        sx={{
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                            width: 40,
                            height: 40,
                            borderRadius: '12px',
                        }}
                    >
                        <QrCodeScannerIcon sx={{ color: '#FFFFFF', fontSize: 22 }} />
                    </Avatar>
                    <Box>
                        <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.2 }}>
                            Student QR Scanner — Payment Month Check
                        </Typography>
                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                            {className ? `Class: ${className}` : 'Scan any student permanent QR pass or ID card'}
                        </Typography>
                    </Box>
                </Box>
                <IconButton onClick={onClose} size="small">
                    <CloseIcon />
                </IconButton>
            </DialogTitle>
            <Divider />

            <DialogContent sx={{ pt: 2.5, pb: 3 }}>
                <Grid container spacing={2.5}>
                    {/* Left Column: Live Camera + Manual / USB Scanner Input */}
                    <Grid item xs={12} md={5}>
                        {/* Active Scanning Class Selector (for same teacher with multiple class types) */}
                        {classes.length > 1 && onClassChange && (
                            <FormControl fullWidth size="small" sx={{ ...inputSx, mb: 1.5 }}>
                                <InputLabel>Scanning For Class</InputLabel>
                                <Select
                                    value={classId || ''}
                                    label="Scanning For Class"
                                    onChange={(e) => {
                                        const found = classes.find((c) => c.class_id === e.target.value);
                                        if (found) {
                                            onClassChange(found);
                                            setScanResult(null);
                                            setWrongQrInfo(null);
                                            setScanError('');
                                            lastDecodedRef.current = { value: '', time: 0 };
                                        }
                                    }}
                                >
                                    {classes.map((cls) => (
                                        <MenuItem key={cls.class_id} value={cls.class_id}>
                                            {cls.class_name} ({cls.class_type || 'Regular'})
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        )}

                        {/* Check Month & Camera Selector */}
                        <Box sx={{ display: 'flex', gap: 1.25, mb: 1.5 }}>
                            <TextField
                                fullWidth
                                size="small"
                                type="month"
                                label="Check Payment Month"
                                value={targetMonth}
                                onChange={(e) => setTargetMonth(e.target.value)}
                                InputLabelProps={{ shrink: true }}
                                sx={inputSx}
                            />
                            {cameras.length > 1 && (
                                <FormControl size="small" sx={{ ...inputSx, minWidth: 130 }}>
                                    <InputLabel>Camera</InputLabel>
                                    <Select
                                        value={selectedCameraId}
                                        label="Camera"
                                        onChange={(e) => {
                                            setSelectedCameraId(e.target.value);
                                            startScanner(e.target.value);
                                        }}
                                    >
                                        {cameras.map((cam, idx) => (
                                            <MenuItem key={cam.deviceId} value={cam.deviceId}>
                                                {cam.label || `Camera ${idx + 1}`}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            )}
                        </Box>

                        {/* Camera Preview Box */}
                        <Box
                            sx={{
                                position: 'relative',
                                borderRadius: '14px',
                                overflow: 'hidden',
                                backgroundColor: '#0B1120',
                                aspectRatio: '4 / 3',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                border: `2px solid ${cameraActive ? 'var(--org-primary, #4F46E5)' : darkMode ? '#334155' : '#CBD5E1'}`,
                                mb: 1.5,
                            }}
                        >
                            <video
                                ref={videoRef}
                                autoPlay
                                playsInline
                                muted
                                style={{
                                    width: '100%',
                                    height: '100%',
                                    objectFit: 'cover',
                                    display: cameraActive ? 'block' : 'none',
                                }}
                            />
                            <canvas ref={canvasRef} style={{ display: 'none' }} />

                            {cameraActive && (
                                <>
                                    <Box
                                        sx={{
                                            position: 'absolute',
                                            width: '62%',
                                            height: '68%',
                                            border: '2px solid rgba(56, 189, 248, 0.9)',
                                            borderRadius: '14px',
                                            boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.35)',
                                            pointerEvents: 'none',
                                        }}
                                    />
                                    <Chip
                                        size="small"
                                        label={verifying ? 'Checking...' : 'Camera Ready — Point at QR'}
                                        sx={{
                                            position: 'absolute',
                                            bottom: 10,
                                            backgroundColor: 'rgba(15, 23, 42, 0.82)',
                                            color: '#F8FAFC',
                                            fontWeight: 700,
                                            fontSize: '0.72rem',
                                        }}
                                    />
                                </>
                            )}

                            {!cameraActive && (
                                <Box sx={{ textAlign: 'center', p: 2 }}>
                                    <VideocamOffIcon sx={{ fontSize: 40, color: '#64748B', mb: 1 }} />
                                    <Typography variant="caption" sx={{ display: 'block', color: '#94A3B8', mb: 1.5 }}>
                                        {cameraError || 'Camera paused'}
                                    </Typography>
                                    <Button
                                        size="small"
                                        variant="contained"
                                        startIcon={<VideocamIcon />}
                                        onClick={() => startScanner(selectedCameraId)}
                                        sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700 }}
                                    >
                                        Start Camera
                                    </Button>
                                </Box>
                            )}
                        </Box>

                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                            <FormControlLabel
                                control={
                                    <Switch
                                        size="small"
                                        checked={autoMarkAttendance}
                                        onChange={(e) => setAutoMarkAttendance(e.target.checked)}
                                    />
                                }
                                label={
                                    <Typography variant="caption" sx={{ fontWeight: 600 }}>
                                        Auto-mark Present if Paid / Free Card
                                    </Typography>
                                }
                            />
                            {cameraActive && (
                                <Tooltip title="Stop Camera">
                                    <IconButton size="small" onClick={stopScanner}>
                                        <VideocamOffIcon fontSize="small" />
                                    </IconButton>
                                </Tooltip>
                            )}
                        </Box>

                        {/* USB QR Gun / Manual Student ID Entry */}
                        <Box component="form" onSubmit={handleManualSubmit} sx={{ display: 'flex', gap: 1 }}>
                            <TextField
                                fullWidth
                                size="small"
                                placeholder="USB Scanner or enter Student ID (e.g. STU000007)"
                                value={manualInput}
                                onChange={(e) => setManualInput(e.target.value)}
                                sx={inputSx}
                            />
                            <Button
                                type="submit"
                                variant="contained"
                                disabled={verifying || !manualInput.trim()}
                                sx={{
                                    borderRadius: '10px',
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    minWidth: 82,
                                }}
                            >
                                {verifying ? <CircularProgress size={18} color="inherit" /> : <SearchIcon />}
                            </Button>
                        </Box>

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            style={{ display: 'none' }}
                            onChange={handleUploadQRImage}
                        />
                        <Button
                            fullWidth
                            variant="outlined"
                            size="small"
                            startIcon={<UploadFileIcon />}
                            onClick={() => fileInputRef.current?.click()}
                            disabled={verifying}
                            sx={{
                                mt: 1.25,
                                borderRadius: '10px',
                                textTransform: 'none',
                                fontWeight: 700,
                            }}
                        >
                            Upload QR Image (PNG / Photo)
                        </Button>
                    </Grid>

                    {/* Right Column: Instant Payment Month Identification Result */}
                    <Grid item xs={12} md={7}>
                        {scanError && (
                            <Alert severity="error" sx={{ mb: 2, borderRadius: '12px' }}>
                                {scanError}
                            </Alert>
                        )}

                        {wrongQrInfo ? (
                            <Box
                                sx={{
                                    borderRadius: '16px',
                                    overflow: 'hidden',
                                    border: `2px solid ${darkMode ? 'rgba(239, 68, 68, 0.55)' : '#EF4444'}`,
                                    backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
                                }}
                            >
                                <Box
                                    sx={{
                                        background: 'linear-gradient(135deg, #991B1B 0%, #DC2626 100%)',
                                        color: '#FFFFFF',
                                        p: 2.25,
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 1.75,
                                    }}
                                >
                                    <WarningIcon sx={{ fontSize: 36, color: '#FEF08A', flexShrink: 0 }} />
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography variant="h6" sx={{ fontWeight: 900, letterSpacing: '0.02em', lineHeight: 1.2 }}>
                                            {getWrongQrTitle(wrongQrInfo.wrong_qr_reason)}
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.92)', display: 'block', mt: 0.35 }}>
                                            Attendance was NOT marked — Entry rejected
                                        </Typography>
                                    </Box>
                                </Box>

                                <Box sx={{ p: 2.25 }}>
                                    <Alert severity="error" sx={{ mb: 2, borderRadius: '10px', fontWeight: 600 }}>
                                        {wrongQrInfo.message}
                                    </Alert>

                                    {wrongQrInfo.student && (
                                        <Box sx={{ mb: 1.75 }}>
                                            <Typography variant="caption" sx={{ fontWeight: 800, color: darkMode ? '#94A3B8' : '#64748B', display: 'block' }}>
                                                SCANNED STUDENT
                                            </Typography>
                                            <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                                                {wrongQrInfo.student.name} ({wrongQrInfo.student.id})
                                            </Typography>
                                        </Box>
                                    )}

                                    {wrongQrInfo.wrong_qr_reason === 'different_class' && (
                                        <Box
                                            sx={{
                                                p: 1.5,
                                                borderRadius: '10px',
                                                backgroundColor: darkMode ? 'rgba(220, 38, 38, 0.12)' : '#FEF2F2',
                                                border: `1px solid ${darkMode ? 'rgba(248, 113, 113, 0.25)' : '#FECACA'}`,
                                                mb: 2,
                                            }}
                                        >
                                            <Typography variant="caption" sx={{ display: 'block', fontWeight: 700, mb: 0.5 }}>
                                                QR Belongs To: <strong>{wrongQrInfo.scanned_class?.class_name || wrongQrInfo.scanned_class?.class_id}</strong>
                                            </Typography>
                                            <Typography variant="caption" sx={{ display: 'block', fontWeight: 700 }}>
                                                Scanner Class: <strong>{wrongQrInfo.selected_class?.class_name || className || classId}</strong>
                                            </Typography>
                                        </Box>
                                    )}

                                    {wrongQrInfo.schedule_check && (
                                        <Box
                                            sx={{
                                                p: 1.5,
                                                borderRadius: '10px',
                                                backgroundColor: darkMode ? 'rgba(30, 41, 59, 0.6)' : '#F8FAFC',
                                                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.18)' : '#E2E8F0'}`,
                                                mb: 2,
                                            }}
                                        >
                                            <Typography variant="caption" sx={{ display: 'block', fontWeight: 800, color: darkMode ? '#94A3B8' : '#64748B', mb: 0.75 }}>
                                                CLASS SCHEDULE CHECK ({wrongQrInfo.schedule_check.today} • {wrongQrInfo.schedule_check.current_time})
                                            </Typography>
                                            {Array.isArray(wrongQrInfo.schedule_check.slots) && wrongQrInfo.schedule_check.slots.length > 0 ? (
                                                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.6 }}>
                                                    {wrongQrInfo.schedule_check.slots.map((s, idx) => (
                                                        <Chip
                                                            key={`sch-${idx}`}
                                                            size="small"
                                                            label={`${s.day}: ${s.startTime}${s.endTime ? ` - ${s.endTime}` : ''}`}
                                                            sx={{ fontWeight: 700, fontSize: '0.72rem' }}
                                                        />
                                                    ))}
                                                </Box>
                                            ) : (
                                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                    No weekly schedule slots configured for this class.
                                                </Typography>
                                            )}
                                        </Box>
                                    )}

                                    {Array.isArray(wrongQrInfo.enrolled_classes) && wrongQrInfo.enrolled_classes.length > 0 && (
                                        <Box sx={{ mb: 2 }}>
                                            <Typography variant="caption" sx={{ display: 'block', fontWeight: 800, color: darkMode ? '#94A3B8' : '#64748B', mb: 0.6 }}>
                                                STUDENT&apos;S ENROLLED CLASSES
                                            </Typography>
                                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.6 }}>
                                                {wrongQrInfo.enrolled_classes.map((ec) => (
                                                    <Chip
                                                        key={ec.class_id}
                                                        size="small"
                                                        variant="outlined"
                                                        label={`${ec.class_name} (${ec.class_type || 'Regular'})`}
                                                        sx={{ fontWeight: 600, fontSize: '0.72rem' }}
                                                    />
                                                ))}
                                            </Box>
                                        </Box>
                                    )}

                                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                        {wrongQrInfo.wrong_qr_reason === 'different_class' &&
                                            onClassChange &&
                                            classes.some((c) => c.class_id === wrongQrInfo.scanned_class?.class_id) && (
                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    color="primary"
                                                    onClick={() => {
                                                        const match = classes.find((c) => c.class_id === wrongQrInfo.scanned_class?.class_id);
                                                        if (match) {
                                                            onClassChange(match);
                                                            setWrongQrInfo(null);
                                                            setScanError('');
                                                            lastDecodedRef.current = { value: '', time: 0 };
                                                        }
                                                    }}
                                                    sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700 }}
                                                >
                                                    Switch to {wrongQrInfo.scanned_class?.class_name}
                                                </Button>
                                            )}
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            startIcon={<ScanNextIcon fontSize="small" />}
                                            onClick={() => {
                                                lastDecodedRef.current = { value: '', time: 0 };
                                                setWrongQrInfo(null);
                                                setScanResult(null);
                                                setScanError('');
                                            }}
                                            sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700 }}
                                        >
                                            Scan Next
                                        </Button>
                                    </Box>
                                </Box>
                            </Box>
                        ) : !scanResult ? (
                            <Box
                                sx={{
                                    height: '100%',
                                    minHeight: 300,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    textAlign: 'center',
                                    p: 3,
                                    borderRadius: '16px',
                                    backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.5)' : '#F8FAFC',
                                    border: `1px dashed ${darkMode ? 'rgba(148, 163, 184, 0.25)' : '#CBD5E1'}`,
                                }}
                            >
                                <CalendarMonthIcon sx={{ fontSize: 52, color: 'var(--org-primary, #4F46E5)', opacity: 0.7, mb: 1.5 }} />
                                <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                                    Waiting for Student Class QR Scan
                                </Typography>
                                <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B', maxWidth: 360, mt: 0.75 }}>
                                    Scan the student&apos;s class-specific QR pass to verify matching class, today&apos;s 2-hour schedule window, paid months, and mark attendance.
                                </Typography>
                            </Box>
                        ) : (
                            <Box
                                sx={{
                                    borderRadius: '16px',
                                    overflow: 'hidden',
                                    border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0'}`,
                                    backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
                                }}
                            >
                                {/* HERO Payment Month Status Banner */}
                                {(() => {
                                    const banner = getBannerConfig();
                                    return (
                                        <Box
                                            sx={{
                                                background: banner.bg,
                                                color: '#FFFFFF',
                                                p: 2.25,
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 1.75,
                                            }}
                                        >
                                            {banner.icon}
                                            <Box sx={{ minWidth: 0 }}>
                                                <Typography variant="h6" sx={{ fontWeight: 900, letterSpacing: '0.02em', lineHeight: 1.2 }}>
                                                    {banner.title}
                                                </Typography>
                                                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.92)', display: 'block', mt: 0.35 }}>
                                                    {banner.subtitle}
                                                </Typography>
                                            </Box>
                                        </Box>
                                    );
                                })()}

                                <Box sx={{ p: 2.25 }}>
                                    {/* Student Info */}
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
                                        <Box>
                                            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                                                {scanResult.student.name}
                                            </Typography>
                                            <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                {scanResult.student.id}
                                                {scanResult.student.nic ? ` • NIC: ${scanResult.student.nic}` : ''}
                                                {scanResult.student.phone ? ` • ${scanResult.student.phone}` : ''}
                                            </Typography>
                                        </Box>
                                        <Chip
                                            size="small"
                                            icon={scanResult.is_enrolled_in_selected_class ? <CheckCircleIcon sx={{ fontSize: '15px !important' }} /> : <WarningIcon sx={{ fontSize: '15px !important' }} />}
                                            label={scanResult.is_enrolled_in_selected_class ? 'Enrolled in Class' : 'Not Enrolled in Class'}
                                            color={scanResult.is_enrolled_in_selected_class ? 'success' : 'warning'}
                                            variant="outlined"
                                            sx={{ fontWeight: 700 }}
                                        />
                                    </Box>

                                    {/* 6-Month Payment Overview Strip */}
                                    {paymentSummary?.recent_months && (
                                        <Box sx={{ mb: 2 }}>
                                            <Typography variant="caption" sx={{ display: 'block', fontWeight: 800, color: darkMode ? '#94A3B8' : '#64748B', mb: 0.75 }}>
                                                PAYMENT MONTHS ({paymentSummary.class_name})
                                            </Typography>
                                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                                                {paymentSummary.recent_months.map((m) => {
                                                    const isSelected = m.month === paymentSummary.target_month;
                                                    const isPaid = m.status === 'paid';
                                                    const isFree = m.status === 'free_card';
                                                    return (
                                                        <Tooltip
                                                            key={m.month}
                                                            title={
                                                                isFree
                                                                    ? `${m.label}: Free Card`
                                                                    : isPaid
                                                                        ? `${m.label}: Paid LKR ${Number(m.payment?.amount || 0).toLocaleString()} (${m.payment?.receipt_id || ''})`
                                                                        : `${m.label}: Unpaid`
                                                            }
                                                        >
                                                            <Chip
                                                                size="small"
                                                                label={`${m.short_label} • ${isFree ? 'Free' : isPaid ? 'Paid' : 'Unpaid'}`}
                                                                sx={{
                                                                    fontWeight: 700,
                                                                    fontSize: '0.73rem',
                                                                    borderRadius: '8px',
                                                                    border: isSelected ? '2px solid var(--org-primary, #4F46E5)' : '1px solid transparent',
                                                                    backgroundColor: isFree
                                                                        ? darkMode ? 'rgba(124, 58, 237, 0.25)' : '#EDE9FE'
                                                                        : isPaid
                                                                            ? darkMode ? 'rgba(22, 163, 74, 0.25)' : '#DCFCE7'
                                                                            : darkMode ? 'rgba(220, 38, 38, 0.2)' : '#FEE2E2',
                                                                    color: isFree
                                                                        ? darkMode ? '#C4B5FD' : '#6D28D9'
                                                                        : isPaid
                                                                            ? darkMode ? '#86EFAC' : '#15803D'
                                                                            : darkMode ? '#FCA5A5' : '#B91C1C',
                                                                }}
                                                            />
                                                        </Tooltip>
                                                    );
                                                })}
                                            </Box>
                                        </Box>
                                    )}

                                    {/* All Classes with This Teacher (multi-class-type awareness) */}
                                    {Array.isArray(scanResult.all_class_payments) && scanResult.all_class_payments.length > 1 && (
                                        <Box
                                            sx={{
                                                p: 1.25,
                                                borderRadius: '10px',
                                                backgroundColor: darkMode ? 'rgba(30, 41, 59, 0.5)' : '#F8FAFC',
                                                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.14)' : '#E2E8F0'}`,
                                                mb: 2,
                                            }}
                                        >
                                            <Typography variant="caption" sx={{ display: 'block', fontWeight: 800, color: darkMode ? '#94A3B8' : '#64748B', mb: 0.75 }}>
                                                ALL CLASSES FOR THIS STUDENT ({scanResult.all_class_payments.length})
                                            </Typography>
                                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                                                {scanResult.all_class_payments.map((cp) => {
                                                    const isCurrent = cp.class_id === classId;
                                                    const stLabel =
                                                        cp.payment_status === 'free_card'
                                                            ? 'Free Card'
                                                            : cp.payment_status === 'paid'
                                                                ? 'Paid'
                                                                : 'Unpaid';
                                                    return (
                                                        <Chip
                                                            key={cp.class_id}
                                                            size="small"
                                                            onClick={() => {
                                                                if (!isCurrent && onClassChange) {
                                                                    const found = classes.find((c) => c.class_id === cp.class_id);
                                                                    if (found) {
                                                                        onClassChange(found);
                                                                    }
                                                                }
                                                            }}
                                                            label={`${cp.class_name} [${cp.class_type || 'Regular'}] • ${stLabel}`}
                                                            sx={{
                                                                fontWeight: isCurrent ? 800 : 600,
                                                                fontSize: '0.72rem',
                                                                borderRadius: '8px',
                                                                border: isCurrent ? '2px solid var(--org-primary, #4F46E5)' : '1px solid transparent',
                                                                backgroundColor:
                                                                    cp.payment_status === 'free_card'
                                                                        ? darkMode ? 'rgba(124, 58, 237, 0.24)' : '#EDE9FE'
                                                                        : cp.payment_status === 'paid'
                                                                            ? darkMode ? 'rgba(22, 163, 74, 0.24)' : '#DCFCE7'
                                                                            : darkMode ? 'rgba(220, 38, 38, 0.2)' : '#FEE2E2',
                                                                color:
                                                                    cp.payment_status === 'free_card'
                                                                        ? darkMode ? '#C4B5FD' : '#6D28D9'
                                                                        : cp.payment_status === 'paid'
                                                                            ? darkMode ? '#86EFAC' : '#15803D'
                                                                            : darkMode ? '#FCA5A5' : '#B91C1C',
                                                            }}
                                                        />
                                                    );
                                                })}
                                            </Box>
                                        </Box>
                                    )}

                                    {/* All Paid Months List */}
                                    {paymentSummary?.paid_months?.length > 0 && (
                                        <Box
                                            sx={{
                                                p: 1.25,
                                                borderRadius: '10px',
                                                backgroundColor: darkMode ? 'rgba(30, 41, 59, 0.6)' : '#F8FAFC',
                                                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.14)' : '#E2E8F0'}`,
                                                mb: 2,
                                            }}
                                        >
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.75 }}>
                                                <ReceiptIcon sx={{ fontSize: 16, color: 'var(--org-primary, #4F46E5)' }} />
                                                <Typography variant="caption" sx={{ fontWeight: 700 }}>
                                                    All Paid Months ({paymentSummary.paid_months.length})
                                                </Typography>
                                            </Box>
                                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.6 }}>
                                                {paymentSummary.paid_months.map((pm) => (
                                                    <Chip
                                                        key={pm.month}
                                                        size="small"
                                                        label={`${pm.label} (LKR ${Number(pm.amount || 0).toLocaleString()})`}
                                                        sx={{ fontSize: '0.72rem', fontWeight: 600 }}
                                                    />
                                                ))}
                                            </Box>
                                        </Box>
                                    )}

                                    <Divider sx={{ my: 1.5 }} />

                                    {/* Attendance Status & Quick Controls */}
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                                        {scanResult.attendance?.marked ? (
                                            <Chip
                                                icon={<CheckCircleIcon />}
                                                color="success"
                                                label={
                                                    scanResult.attendance.already_marked
                                                        ? `Already Marked ${scanResult.attendance.status.toUpperCase()} Today`
                                                        : `Attendance Marked ${scanResult.attendance.status.toUpperCase()}`
                                                }
                                                sx={{ fontWeight: 700 }}
                                            />
                                        ) : (
                                            <Typography variant="caption" sx={{ color: darkMode ? '#FCA5A5' : '#B91C1C', fontWeight: 700 }}>
                                                {scanResult.attendance?.reason || 'Attendance not marked yet'}
                                            </Typography>
                                        )}

                                        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                            {payStatus === 'unpaid' && classId && (
                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    color="primary"
                                                    disabled={grantingAccess}
                                                    onClick={handleGrantManualLmsAccess}
                                                    startIcon={<LockOpenIcon fontSize="small" />}
                                                    sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700 }}
                                                >
                                                    {grantingAccess ? 'Granting...' : 'Give Class Access'}
                                                </Button>
                                            )}
                                            {(!scanResult.attendance?.marked || scanResult.attendance?.status !== 'present') && (
                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    color="success"
                                                    disabled={markingManual}
                                                    onClick={() => handleManualMarkAttendance('present')}
                                                    startIcon={<CheckCircleIcon fontSize="small" />}
                                                    sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700 }}
                                                >
                                                    Mark Present
                                                </Button>
                                            )}
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                color="warning"
                                                disabled={markingManual}
                                                onClick={() => handleManualMarkAttendance('late')}
                                                startIcon={<LateIcon fontSize="small" />}
                                                sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700 }}
                                            >
                                                Mark Late
                                            </Button>
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                startIcon={<ScanNextIcon fontSize="small" />}
                                                onClick={() => {
                                                    lastDecodedRef.current = { value: '', time: 0 };
                                                    setScanResult(null);
                                                    setScanError('');
                                                }}
                                                sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700 }}
                                            >
                                                Scan Next
                                            </Button>
                                        </Box>
                                        {accessNotice && (
                                            <Alert severity="success" sx={{ mt: 1.5, borderRadius: '10px', py: 0.25 }}>
                                                {accessNotice}
                                            </Alert>
                                        )}
                                    </Box>
                                </Box>
                            </Box>
                        )}
                    </Grid>
                </Grid>

                {/* Recent Scans Log */}
                {recentScans.length > 0 && (
                    <Box sx={{ mt: 2.5 }}>
                        <Typography variant="caption" sx={{ display: 'block', fontWeight: 800, color: darkMode ? '#94A3B8' : '#64748B', mb: 1 }}>
                            RECENT SCANS THIS SESSION
                        </Typography>
                        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                            {recentScans.map((item) => (
                                <Chip
                                    key={item.key}
                                    size="small"
                                    onClick={() => verifyPayload(item.student_id, { auto_mark_attendance: false })}
                                    label={`${item.student_name} (${item.student_id}) • ${
                                        item.payment_status === 'free_card'
                                            ? 'Free Card'
                                            : item.payment_status === 'paid'
                                                ? `Paid ${item.target_month_label}`
                                                : `Unpaid ${item.target_month_label}`
                                    } • ${item.time}`}
                                    sx={{
                                        fontWeight: 600,
                                        fontSize: '0.73rem',
                                        backgroundColor:
                                            item.payment_status === 'free_card'
                                                ? darkMode ? 'rgba(124, 58, 237, 0.22)' : '#EDE9FE'
                                                : item.payment_status === 'paid'
                                                    ? darkMode ? 'rgba(22, 163, 74, 0.22)' : '#DCFCE7'
                                                    : darkMode ? 'rgba(220, 38, 38, 0.2)' : '#FEE2E2',
                                        color:
                                            item.payment_status === 'free_card'
                                                ? darkMode ? '#C4B5FD' : '#6D28D9'
                                                : item.payment_status === 'paid'
                                                    ? darkMode ? '#86EFAC' : '#15803D'
                                                    : darkMode ? '#FCA5A5' : '#B91C1C',
                                    }}
                                />
                            ))}
                        </Box>
                    </Box>
                )}
            </DialogContent>
        </Dialog>
    );
};

export default QRCodeScanner;
