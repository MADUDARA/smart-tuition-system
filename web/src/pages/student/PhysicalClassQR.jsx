import React, { useState, useEffect } from 'react';
import {
    Box,
    Typography,
    Card,
    CardContent,
    Grid,
    CircularProgress,
    Alert,
    Chip,
    Button,
    Divider,
    Tooltip,
} from '@mui/material';
import {
    QrCode2 as QrCodeIcon,
    CheckCircle as CheckCircleIcon,
    Cancel as UnpaidIcon,
    CardGiftcard as FreeCardIcon,
    Download as DownloadIcon,
    Class as ClassIcon,
    CalendarMonth as CalendarMonthIcon,
    Badge as BadgeIcon,
    VerifiedUser as VerifiedUserIcon,
    Schedule as ScheduleIcon,
    EventBusy as EventBusyIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import PortalPageHeader, { getUnifiedCardSx } from '../../components/PortalPageHeader';
import useRealtimeSync from '../../hooks/useRealtimeSync';
import QRCode from 'qrcode';

const API_BASE_URL = 'http://localhost:5000';

const PhysicalClassQR = () => {
    const { darkMode } = useThemeContext();
    const [permanentPass, setPermanentPass] = useState(null);
    const [qrImages, setQrImages] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        loadPermanentQRPass();
    }, []);

    useRealtimeSync(['students', 'enrollments', 'classes', 'payments', 'free_cards', 'qr'], () => {
        loadPermanentQRPass({ silent: true });
    });

    const loadPermanentQRPass = async ({ silent = false } = {}) => {
        try {
            if (!silent) setLoading(true);
            setError('');

            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const response = await fetch(`${API_BASE_URL}/api/physical-class-qr/student`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            if (!response.ok) {
                throw new Error('Failed to load your QR passes');
            }

            const data = await response.json();
            const pass = data.permanent_pass || null;
            setPermanentPass(pass);

            // Generate ONE distinct QR image for EACH enrolled class
            if (pass?.classes && Array.isArray(pass.classes)) {
                const entries = await Promise.all(
                    pass.classes.map(async (cls) => {
                        const payload = cls.qr_payload || pass.qr_payload;
                        if (!payload) return [cls.class_id, ''];
                        const url = await QRCode.toDataURL(payload, {
                            width: 280,
                            margin: 2,
                            errorCorrectionLevel: 'M',
                            color: {
                                dark: '#0F172A',
                                light: '#FFFFFF',
                            },
                        });
                        return [cls.class_id, url];
                    })
                );
                setQrImages(Object.fromEntries(entries));
            } else {
                setQrImages({});
            }
        } catch (err) {
            console.error('Error loading class QR passes:', err);
            setError(err.message || 'Failed to load your class QR passes');
        } finally {
            setLoading(false);
        }
    };

    const handleDownloadClassQR = (cls) => {
        const imgUrl = qrImages[cls.class_id];
        if (!imgUrl || !permanentPass) return;
        const safeClassId = String(cls.class_id || 'class').replace(/[^a-zA-Z0-9_-]/g, '_');
        const link = document.createElement('a');
        link.href = imgUrl;
        link.download = `${permanentPass.student_id}_${safeClassId}_QR_Pass.png`;
        link.click();
    };

    const renderScheduleStatusBadge = (scheduleStatus) => {
        if (!scheduleStatus) return null;
        if (scheduleStatus.valid) {
            return (
                <Chip
                    icon={<ScheduleIcon sx={{ fontSize: '15px !important' }} />}
                    label="Active Today (Within 2h Window)"
                    size="small"
                    sx={{
                        fontWeight: 700,
                        borderRadius: '8px',
                        backgroundColor: darkMode ? 'rgba(22, 163, 74, 0.22)' : '#DCFCE7',
                        color: darkMode ? '#86EFAC' : '#15803D',
                        '& .MuiChip-icon': { color: 'inherit' },
                    }}
                />
            );
        }
        const label =
            scheduleStatus.reason === 'after_2_hours'
                ? 'Closed (>2h Past Schedule)'
                : scheduleStatus.reason === 'too_early'
                    ? 'Later Today (>2h Early)'
                    : 'Not Scheduled Today';
        return (
            <Chip
                icon={<EventBusyIcon sx={{ fontSize: '15px !important' }} />}
                label={label}
                size="small"
                sx={{
                    fontWeight: 700,
                    borderRadius: '8px',
                    backgroundColor: darkMode ? 'rgba(245, 158, 11, 0.2)' : '#FEF3C7',
                    color: darkMode ? '#FCD34D' : '#B45309',
                    '& .MuiChip-icon': { color: 'inherit' },
                }}
            />
        );
    };

    const renderPaymentBadge = (cls) => {
        if (cls.payment_status === 'free_card') {
            return (
                <Chip
                    icon={<FreeCardIcon sx={{ fontSize: '16px !important' }} />}
                    label="Free Card Active"
                    size="small"
                    sx={{
                        fontWeight: 700,
                        borderRadius: '8px',
                        backgroundColor: '#7C3AED',
                        color: '#FFFFFF',
                        '& .MuiChip-icon': { color: '#FFFFFF' },
                    }}
                />
            );
        }
        if (cls.payment_status === 'paid') {
            return (
                <Chip
                    icon={<CheckCircleIcon sx={{ fontSize: '16px !important' }} />}
                    label={`Paid • ${cls.target_month_label}`}
                    size="small"
                    sx={{
                        fontWeight: 700,
                        borderRadius: '8px',
                        backgroundColor: '#16A34A',
                        color: '#FFFFFF',
                        '& .MuiChip-icon': { color: '#FFFFFF' },
                    }}
                />
            );
        }
        return (
            <Chip
                icon={<UnpaidIcon sx={{ fontSize: '16px !important' }} />}
                label={`Unpaid • ${cls.target_month_label}`}
                size="small"
                sx={{
                    fontWeight: 700,
                    borderRadius: '8px',
                    backgroundColor: '#DC2626',
                    color: '#FFFFFF',
                    '& .MuiChip-icon': { color: '#FFFFFF' },
                }}
            />
        );
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}>
                <CircularProgress />
            </Box>
        );
    }

    return (
        <Box sx={{ width: '100%', px: { xs: 2, md: 3 }, pb: 4 }}>
            <PortalPageHeader
                icon={QrCodeIcon}
                title="Physical Class QR Passes"
                subtitle="Each enrolled class has its own unique QR code — show the matching class QR at the hall entrance during that class's scheduled time"
            />

            {error && (
                <Alert severity="error" sx={{ mb: 3, borderRadius: '12px' }}>
                    {error}
                </Alert>
            )}

            {permanentPass && (
                <Box>
                    {/* Student Summary Bar */}
                    <Card
                        elevation={0}
                        sx={{
                            ...getUnifiedCardSx(darkMode),
                            mb: 3,
                            overflow: 'hidden',
                        }}
                    >
                        <Box
                            sx={{
                                height: 5,
                                background: 'linear-gradient(90deg, var(--org-primary, #4F46E5) 0%, var(--org-secondary, #0D9488) 100%)',
                            }}
                        />
                        <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
                            <Box
                                sx={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                    gap: 2,
                                }}
                            >
                                <Box>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 0.75 }}>
                                        <Typography variant="h6" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                            {permanentPass.student_name}
                                        </Typography>
                                        <Chip
                                            icon={<VerifiedUserIcon sx={{ fontSize: '15px !important' }} />}
                                            label="1 QR Code Per Class"
                                            size="small"
                                            sx={{
                                                fontWeight: 700,
                                                backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                                color: 'var(--org-primary, #4F46E5)',
                                                '& .MuiChip-icon': { color: 'inherit' },
                                            }}
                                        />
                                    </Box>
                                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                        <Chip
                                            icon={<BadgeIcon sx={{ fontSize: '15px !important' }} />}
                                            label={permanentPass.student_id}
                                            size="small"
                                            variant="outlined"
                                            sx={{ fontWeight: 700, fontFamily: 'monospace' }}
                                        />
                                        {permanentPass.nic && (
                                            <Chip
                                                label={`NIC: ${permanentPass.nic}`}
                                                size="small"
                                                variant="outlined"
                                                sx={{ fontWeight: 600 }}
                                            />
                                        )}
                                        <Chip
                                            icon={<CalendarMonthIcon sx={{ fontSize: '15px !important' }} />}
                                            label={`Billing Month: ${permanentPass.current_month_label}`}
                                            size="small"
                                            variant="outlined"
                                            sx={{ fontWeight: 600 }}
                                        />
                                    </Box>
                                </Box>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: darkMode ? '#94A3B8' : '#64748B',
                                        maxWidth: 380,
                                        lineHeight: 1.5,
                                    }}
                                >
                                    Present the specific QR code for the class you are attending. Showing a QR code from a different class, or outside today&apos;s scheduled 2-hour scan window, will be flagged as a Wrong QR Code.
                                </Typography>
                            </Box>
                        </CardContent>
                    </Card>

                    {/* Per-Class QR Cards */}
                    {!permanentPass.classes || permanentPass.classes.length === 0 ? (
                        <Card elevation={0} sx={{ ...getUnifiedCardSx(darkMode), p: 5, textAlign: 'center' }}>
                            <ClassIcon sx={{ fontSize: 52, color: darkMode ? '#475569' : '#CBD5E1', mb: 1 }} />
                            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                No Enrolled Classes Found
                            </Typography>
                            <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B', mt: 0.5 }}>
                                Your class-specific QR codes and monthly payment status will appear here once you enroll in a class.
                            </Typography>
                        </Card>
                    ) : (
                        <Grid container spacing={3}>
                            {permanentPass.classes.map((cls) => {
                                const qrUrl = qrImages[cls.class_id];
                                const scheduleSlots = Array.isArray(cls.schedule_slots) ? cls.schedule_slots : [];
                                return (
                                    <Grid item xs={12} lg={6} key={cls.class_id}>
                                        <Card
                                            elevation={0}
                                            sx={{
                                                ...getUnifiedCardSx(darkMode),
                                                height: '100%',
                                                overflow: 'hidden',
                                                display: 'flex',
                                                flexDirection: 'column',
                                            }}
                                        >
                                            <Box
                                                sx={{
                                                    height: 5,
                                                    background:
                                                        cls.payment_status === 'free_card'
                                                            ? 'linear-gradient(90deg, #6D28D9 0%, #8B5CF6 100%)'
                                                            : cls.payment_status === 'paid'
                                                                ? 'linear-gradient(90deg, #15803D 0%, #22C55E 100%)'
                                                                : 'linear-gradient(90deg, #B91C1C 0%, #EF4444 100%)',
                                                }}
                                            />
                                            <CardContent sx={{ p: { xs: 2.25, sm: 2.75 }, flexGrow: 1 }}>
                                                {/* Header Row */}
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 1.25, mb: 2 }}>
                                                    <Box>
                                                        <Typography variant="h6" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A', lineHeight: 1.25 }}>
                                                            {cls.class_name}
                                                        </Typography>
                                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                            {cls.subject}
                                                            {cls.class_type ? ` • ${cls.class_type}` : ''}
                                                            {cls.al_year ? ` • A/L ${cls.al_year}` : ''}
                                                        </Typography>
                                                    </Box>
                                                    <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                                                        {renderPaymentBadge(cls)}
                                                    </Box>
                                                </Box>

                                                <Grid container spacing={2.25} alignItems="center">
                                                    {/* Class-Specific QR Code */}
                                                    <Grid item xs={12} sm={5} sx={{ textAlign: 'center' }}>
                                                        <Box
                                                            sx={{
                                                                display: 'inline-flex',
                                                                p: 1.5,
                                                                backgroundColor: '#FFFFFF',
                                                                borderRadius: '14px',
                                                                border: `2px solid ${darkMode ? 'rgba(148,163,184,0.28)' : '#E2E8F0'}`,
                                                                boxShadow: '0 6px 18px rgba(15, 23, 42, 0.08)',
                                                                mb: 1.25,
                                                            }}
                                                        >
                                                            {qrUrl ? (
                                                                <img
                                                                    src={qrUrl}
                                                                    alt={`QR Pass for ${cls.class_name}`}
                                                                    style={{ width: 170, height: 170, display: 'block' }}
                                                                />
                                                            ) : (
                                                                <Box sx={{ width: 170, height: 170, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                                    <CircularProgress size={32} />
                                                                </Box>
                                                            )}
                                                        </Box>
                                                        <Button
                                                            fullWidth
                                                            size="small"
                                                            variant="contained"
                                                            startIcon={<DownloadIcon />}
                                                            onClick={() => handleDownloadClassQR(cls)}
                                                            disabled={!qrUrl}
                                                            sx={{
                                                                borderRadius: '10px',
                                                                py: 0.85,
                                                                textTransform: 'none',
                                                                fontWeight: 700,
                                                                background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                                            }}
                                                        >
                                                            Download Class QR
                                                        </Button>
                                                    </Grid>

                                                    {/* Schedule & Monthly Payment Details */}
                                                    <Grid item xs={12} sm={7}>
                                                        <Box sx={{ mb: 1.5 }}>
                                                            <Typography variant="caption" sx={{ display: 'block', fontWeight: 700, color: darkMode ? '#94A3B8' : '#64748B', mb: 0.6 }}>
                                                                CLASS SCHEDULE
                                                            </Typography>
                                                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.6, mb: 0.75 }}>
                                                                {scheduleSlots.length > 0 ? (
                                                                    scheduleSlots.map((slot, idx) => (
                                                                        <Chip
                                                                            key={`${cls.class_id}-slot-${idx}`}
                                                                            size="small"
                                                                            variant="outlined"
                                                                            icon={<ScheduleIcon sx={{ fontSize: '14px !important' }} />}
                                                                            label={`${slot.day} ${slot.startTime}${slot.endTime ? ` - ${slot.endTime}` : ''}`}
                                                                            sx={{ fontWeight: 600, fontSize: '0.72rem' }}
                                                                        />
                                                                    ))
                                                                ) : (
                                                                    <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                                        No weekly schedule assigned
                                                                    </Typography>
                                                                )}
                                                            </Box>
                                                            {renderScheduleStatusBadge(cls.schedule_status)}
                                                        </Box>

                                                        <Divider sx={{ my: 1.25 }} />

                                                        {/* 6-Month Visual Strip */}
                                                        <Typography variant="caption" sx={{ display: 'block', fontWeight: 700, color: darkMode ? '#94A3B8' : '#64748B', mb: 0.6 }}>
                                                            RECENT 6 MONTHS
                                                        </Typography>
                                                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.6, mb: 1 }}>
                                                            {(cls.recent_months || []).map((m) => {
                                                                const isPaid = m.status === 'paid';
                                                                const isFree = m.status === 'free_card';
                                                                return (
                                                                    <Tooltip
                                                                        key={m.month}
                                                                        title={
                                                                            isFree
                                                                                ? `${m.label}: Free Card`
                                                                                : isPaid
                                                                                    ? `${m.label}: Paid (${m.payment?.receipt_id || 'Completed'})`
                                                                                    : `${m.label}: Not Paid`
                                                                        }
                                                                    >
                                                                        <Chip
                                                                            size="small"
                                                                            label={m.short_label}
                                                                            sx={{
                                                                                fontWeight: 700,
                                                                                fontSize: '0.71rem',
                                                                                borderRadius: '8px',
                                                                                backgroundColor: isFree
                                                                                    ? darkMode ? 'rgba(124, 58, 237, 0.25)' : '#EDE9FE'
                                                                                    : isPaid
                                                                                        ? darkMode ? 'rgba(22, 163, 74, 0.25)' : '#DCFCE7'
                                                                                        : darkMode ? 'rgba(220, 38, 38, 0.18)' : '#FEE2E2',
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

                                                        {cls.last_paid_month && !cls.is_free_card && (
                                                            <Typography variant="caption" sx={{ display: 'block', color: darkMode ? '#CBD5E1' : '#475569' }}>
                                                                Last payment: <strong>{cls.last_paid_month.label}</strong> (LKR {Number(cls.last_paid_month.amount || 0).toLocaleString()})
                                                            </Typography>
                                                        )}
                                                    </Grid>
                                                </Grid>
                                            </CardContent>
                                        </Card>
                                    </Grid>
                                );
                            })}
                        </Grid>
                    )}
                </Box>
            )}
        </Box>
    );
};

export default PhysicalClassQR;
