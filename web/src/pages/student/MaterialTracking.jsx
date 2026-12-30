import React, { useState, useEffect, useCallback } from 'react';
import {
    Box,
    Typography,
    Card,
    CardContent,
    Grid,
    Paper,
    Chip,
    Button,
    Tabs,
    Tab,
    TextField,
    InputAdornment,
    CircularProgress,
    Alert,
    Stepper,
    Step,
    StepLabel,
    Stack,
    Divider,
    IconButton,
    Tooltip,
    Snackbar,
} from '@mui/material';
import {
    LocalShipping as ShippingIcon,
    Inventory2 as PackageIcon,
    CheckCircle as DeliveredIcon,
    CloudDownload as DownloadIcon,
    Search as SearchIcon,
    ContentCopy as CopyIcon,
    Refresh as RefreshIcon,
    ReceiptLong as OrderIcon,
    LocationOn as AddressIcon,
    Phone as PhoneIcon,
    School as ClassIcon,
    AccessTime as TimeIcon,
    TaskAlt as ConfirmIcon,
    PictureAsPdf as PdfIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import PortalPageHeader, { PortalStatCard } from '../../components/PortalPageHeader';
import useRealtimeSync from '../../hooks/useRealtimeSync';

const API_BASE_URL = 'http://localhost:5000';

const DELIVERY_STEPS = [
    { key: 'ordered', label: 'Order Placed' },
    { key: 'packed', label: 'Preparing / Packed' },
    { key: 'dispatched', label: 'Dispatched' },
    { key: 'delivered', label: 'Delivered' },
];

const getDeliveryStepIndex = (status) => {
    const s = String(status || 'ordered').toLowerCase();
    if (s === 'delivered' || s === 'completed') return 4; // All steps completed
    if (s === 'dispatched') return 2;
    if (s === 'packed') return 1;
    return 0;
};

const getStatusBadge = (purchase) => {
    const appr = String(purchase.approval_status || 'pending').toLowerCase();
    if (appr === 'pending') {
        return { label: 'Pending Sub-Admin Approval', color: 'warning' };
    }
    if (appr === 'rejected') {
        return { label: 'Rejected by Sub-Admin', color: 'error' };
    }
    const s = String(purchase.status || '').toLowerCase();
    if (purchase.purchase_type !== 'printed_tute') {
        const mode = purchase.effective_access_mode || 'download';
        if (mode === 'none') {
            return { label: 'Approved · View & Download Disabled', color: 'error' };
        }
        const modeLabel = mode === 'download'
            ? 'Approved · View & Download'
            : 'Approved · View Only';
        return { label: modeLabel, color: 'success' };
    }
    switch (s) {
        case 'delivered':
        case 'completed':
            return { label: 'Delivered', color: 'success' };
        case 'dispatched':
            return { label: 'Dispatched / In Transit', color: 'info' };
        case 'packed':
            return { label: 'Preparing / Packed', color: 'primary' };
        default:
            return { label: 'Approved · Order Placed', color: 'info' };
    }
};

const formatDateTime = (val) => {
    if (!val) return '';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const MaterialTracking = () => {
    const { darkMode } = useThemeContext();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [studentType, setStudentType] = useState('online');
    const [purchases, setPurchases] = useState([]);
    const [activeTab, setActiveTab] = useState(0); // 0 = All, 1 = Printed Tutes, 2 = Softcopy
    const [searchQuery, setSearchQuery] = useState('');
    const [downloadingId, setDownloadingId] = useState(null);
    const [confirmingId, setConfirmingId] = useState(null);
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    const loadPurchases = useCallback(async ({ silent = false } = {}) => {
        try {
            if (!silent) setLoading(true);
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            if (!token) return;

            const res = await fetch(`${API_BASE_URL}/api/materials/purchases/my`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) return;
            const json = await res.json();
            setStudentType(json.student_type === 'online' ? 'online' : 'physical');
            setPurchases(Array.isArray(json.purchases) ? json.purchases : []);
        } catch (err) {
            console.error('Failed to load material tracking:', err);
        } finally {
            if (!silent) setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadPurchases();
    }, [loadPurchases]);

    useRealtimeSync(['materials', 'payments', 'classes'], () => {
        loadPurchases({ silent: true });
    });

    const handleDownloadMaterial = async (purchase) => {
        const materialId = purchase.material_id || purchase.material?.id;
        if (!materialId) return;
        try {
            setDownloadingId(purchase.id);
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const res = await fetch(`${API_BASE_URL}/api/materials/download/${materialId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) {
                const errJson = await res.json().catch(() => ({}));
                setSnackbar({
                    open: true,
                    message: errJson.message || 'Unable to download material.',
                    severity: 'error',
                });
                return;
            }
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = purchase.material?.file_name || `${purchase.material?.title || 'material'}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            setSnackbar({ open: true, message: 'Material download started!', severity: 'success' });
        } catch (err) {
            setSnackbar({ open: true, message: 'Failed to download material.', severity: 'error' });
        } finally {
            setDownloadingId(null);
        }
    };

    const handleConfirmReceived = async (purchase) => {
        try {
            setConfirmingId(purchase.id);
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const res = await fetch(`${API_BASE_URL}/api/materials/purchases/${purchase.id}/confirm-delivery`, {
                method: 'PATCH',
                headers: { Authorization: `Bearer ${token}` },
            });
            const json = await res.json().catch(() => ({}));
            if (res.ok && json.success) {
                setSnackbar({ open: true, message: json.message || 'Delivery confirmed!', severity: 'success' });
                await loadPurchases({ silent: true });
            } else {
                setSnackbar({ open: true, message: json.message || 'Could not confirm delivery.', severity: 'error' });
            }
        } catch {
            setSnackbar({ open: true, message: 'Could not confirm delivery.', severity: 'error' });
        } finally {
            setConfirmingId(null);
        }
    };

    const handleCopy = async (text, label) => {
        try {
            await navigator.clipboard.writeText(String(text || ''));
            setSnackbar({ open: true, message: `${label} copied!`, severity: 'success' });
        } catch {}
    };

    const printedOrders = purchases.filter((p) => p.purchase_type === 'printed_tute');
    const softcopyOrders = purchases.filter((p) => p.purchase_type !== 'printed_tute');
    const inTransitCount = printedOrders.filter((p) =>
        ['ordered', 'packed', 'dispatched'].includes(String(p.status || '').toLowerCase())
    ).length;
    const deliveredCount = printedOrders.filter((p) =>
        ['delivered', 'completed'].includes(String(p.status || '').toLowerCase())
    ).length;

    const filteredPurchases = purchases.filter((p) => {
        if (activeTab === 1 && p.purchase_type !== 'printed_tute') return false;
        if (activeTab === 2 && p.purchase_type === 'printed_tute') return false;
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            const hay = [
                p.material?.title,
                p.section?.topic,
                p.class?.class_name,
                p.class?.subject,
                p.payment_reference,
                p.tracking_number,
                p.courier_name,
                p.delivery_address,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    });

    if (!loading && studentType !== 'online') {
        return (
            <Box sx={{ width: '100%', px: { xs: 2, md: 3 }, pb: 4 }}>
                <PortalPageHeader
                    icon={ShippingIcon}
                    title="Material Tracking"
                    subtitle="Track purchased study materials and printed tute deliveries"
                />
                <Alert severity="info" sx={{ borderRadius: '14px' }}>
                    <strong>Material Tracking</strong> is available exclusively for <strong>Online Students</strong> who purchase softcopy or printed tute materials. Physical class students receive printed tutes directly in class and can view materials online inside each class.
                </Alert>
            </Box>
        );
    }

    return (
        <Box sx={{ width: '100%', px: { xs: 2, md: 3 }, pb: 4 }}>
            <PortalPageHeader
                icon={ShippingIcon}
                title="Material Tracking"
                subtitle="Track your purchased softcopy materials and printed tute delivery status in real time"
                actions={
                    <Stack direction="row" spacing={1}>
                        <Button
                            variant="outlined"
                            onClick={() => navigate('/student/classes')}
                            sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                        >
                            Browse Class Materials
                        </Button>
                        <Tooltip title="Refresh Tracking">
                            <IconButton
                                onClick={() => loadPurchases()}
                                sx={{
                                    backgroundColor: darkMode ? 'rgba(99,102,241,0.16)' : '#EEF2FF',
                                    color: 'var(--org-primary, #4F46E5)',
                                    borderRadius: '12px',
                                }}
                            >
                                <RefreshIcon />
                            </IconButton>
                        </Tooltip>
                    </Stack>
                }
            />

            {/* KPI Summary Cards */}
            <Grid container spacing={2.5} sx={{ mb: 3 }}>
                <Grid item xs={12} sm={6} md={3}>
                    <PortalStatCard
                        title="Total Purchases"
                        value={purchases.length}
                        icon={OrderIcon}
                        color="#4F46E5"
                        gradient="linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)"
                        subtitle="All bought materials"
                    />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    <PortalStatCard
                        title="In Transit / Active"
                        value={inTransitCount}
                        icon={ShippingIcon}
                        color="#0284C7"
                        gradient="linear-gradient(135deg, #0284C7 0%, #38BDF8 100%)"
                        subtitle="Printed tutes on the way"
                    />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    <PortalStatCard
                        title="Delivered Tutes"
                        value={deliveredCount}
                        icon={DeliveredIcon}
                        color="#10B981"
                        gradient="linear-gradient(135deg, #10B981 0%, #34D399 100%)"
                        subtitle="Received at your address"
                    />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    <PortalStatCard
                        title="Softcopy Unlocked"
                        value={softcopyOrders.length}
                        icon={DownloadIcon}
                        color="#8B5CF6"
                        gradient="linear-gradient(135deg, #8B5CF6 0%, #A78BFA 100%)"
                        subtitle="Ready to download anytime"
                    />
                </Grid>
            </Grid>

            {/* Filter Bar & Tabs */}
            <Paper
                elevation={0}
                sx={{
                    mb: 3,
                    borderRadius: '16px',
                    overflow: 'hidden',
                    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                    border: `1px solid ${darkMode ? 'rgba(148,163,184,0.18)' : '#E2E8F0'}`,
                }}
            >
                <Box
                    sx={{
                        px: 2.5,
                        pt: 1.5,
                        pb: 1.5,
                        display: 'flex',
                        flexDirection: { xs: 'column', md: 'row' },
                        justifyContent: 'space-between',
                        alignItems: { xs: 'stretch', md: 'center' },
                        gap: 2,
                    }}
                >
                    <Tabs
                        value={activeTab}
                        onChange={(_, v) => setActiveTab(v)}
                        sx={{
                            '& .MuiTab-root': { textTransform: 'none', fontWeight: 700, minHeight: 40 },
                        }}
                    >
                        <Tab label={`All Purchases (${purchases.length})`} />
                        <Tab label={`Printed Tutes (${printedOrders.length})`} />
                        <Tab label={`Softcopy (${softcopyOrders.length})`} />
                    </Tabs>

                    <TextField
                        size="small"
                        placeholder="Search material, order ref, or tracking #..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        sx={{ minWidth: { xs: '100%', md: 290 }, '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon fontSize="small" />
                                </InputAdornment>
                            ),
                        }}
                    />
                </Box>
            </Paper>

            {/* Orders List */}
            {loading ? (
                <Box sx={{ py: 8, textAlign: 'center' }}>
                    <CircularProgress />
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                        Loading your material orders...
                    </Typography>
                </Box>
            ) : filteredPurchases.length === 0 ? (
                <Paper
                    elevation={0}
                    sx={{
                        p: 5,
                        textAlign: 'center',
                        borderRadius: '16px',
                        backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                        border: `1px solid ${darkMode ? 'rgba(148,163,184,0.18)' : '#E2E8F0'}`,
                    }}
                >
                    <PackageIcon sx={{ fontSize: 56, color: darkMode ? '#475569' : '#94A3B8', mb: 1.5 }} />
                    <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.75 }}>
                        No material purchases found
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                        Once you buy a softcopy or order a printed tute inside any of your classes, you can track it right here.
                    </Typography>
                    <Button
                        variant="contained"
                        onClick={() => navigate('/student/classes')}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                        }}
                    >
                        Go to My Classes
                    </Button>
                </Paper>
            ) : (
                <Stack spacing={2.5}>
                    {filteredPurchases.map((order) => {
                        const isPrinted = order.purchase_type === 'printed_tute';
                        const isSectionBundle = order.item_scope === 'section' || Boolean(order.section_id && !order.material_id);
                        const badge = getStatusBadge(order);
                        const activeStep = getDeliveryStepIndex(order.status);
                        const isDispatched = String(order.status || '').toLowerCase() === 'dispatched';

                        return (
                            <Card
                                key={order.id}
                                elevation={0}
                                sx={{
                                    borderRadius: '16px',
                                    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                                    border: `1px solid ${darkMode ? 'rgba(148,163,184,0.18)' : '#E2E8F0'}`,
                                }}
                            >
                                <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                                    {/* Top Row */}
                                    <Box
                                        sx={{
                                            display: 'flex',
                                            flexDirection: { xs: 'column', sm: 'row' },
                                            justifyContent: 'space-between',
                                            alignItems: { xs: 'flex-start', sm: 'center' },
                                            gap: 1.5,
                                            mb: 2,
                                        }}
                                    >
                                        <Box>
                                            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ mb: 0.5 }}>
                                                <Typography variant="h6" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                                    {isSectionBundle
                                                        ? (order.section?.topic || `Section #${order.section_id}`)
                                                        : (order.material?.title || `Material #${order.material_id}`)}
                                                </Typography>
                                                {isSectionBundle && (
                                                    <Chip
                                                        size="small"
                                                        label="Full Section Bundle"
                                                        color="primary"
                                                        sx={{ fontWeight: 800 }}
                                                    />
                                                )}
                                                <Chip
                                                    size="small"
                                                    icon={isPrinted ? <ShippingIcon sx={{ fontSize: '15px !important' }} /> : <DownloadIcon sx={{ fontSize: '15px !important' }} />}
                                                    label={isPrinted ? 'Printed Tute Delivery' : 'Softcopy Download'}
                                                    variant="outlined"
                                                    color={isPrinted ? 'primary' : 'secondary'}
                                                    sx={{ fontWeight: 700 }}
                                                />
                                                <Chip
                                                    size="small"
                                                    label={badge.label}
                                                    color={badge.color}
                                                    sx={{ fontWeight: 800 }}
                                                />
                                            </Stack>
                                            <Stack direction="row" spacing={2} flexWrap="wrap" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                <Typography variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontWeight: 600 }}>
                                                    <ClassIcon sx={{ fontSize: 15 }} />
                                                    {order.class?.class_name || order.class?.subject || order.class_id}
                                                </Typography>
                                                <Typography variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontWeight: 600 }}>
                                                    <TimeIcon sx={{ fontSize: 15 }} />
                                                    Ordered: {formatDateTime(order.purchased_at || order.created_at)}
                                                </Typography>
                                                {order.payment_reference && (
                                                    <Typography variant="caption" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                                                        Ref: {order.payment_reference}
                                                    </Typography>
                                                )}
                                            </Stack>
                                        </Box>

                                        <Box sx={{ textAlign: { xs: 'left', sm: 'right' } }}>
                                            <Typography variant="h6" sx={{ fontWeight: 900, color: '#059669' }}>
                                                Rs. {Number(order.amount || 0).toLocaleString()}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'capitalize' }}>
                                                Paid via {String(order.payment_method || 'online').replace(/_/g, ' ')}
                                            </Typography>
                                        </Box>
                                    </Box>

                                    {/* 4-Step Delivery Tracking Stepper for Printed Tutes */}
                                    {isPrinted && (
                                        <Box
                                            sx={{
                                                p: 2,
                                                mb: 2,
                                                borderRadius: '12px',
                                                backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.55)' : '#F8FAFC',
                                                border: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}`,
                                            }}
                                        >
                                            <Stepper activeStep={activeStep} alternativeLabel>
                                                {DELIVERY_STEPS.map((step) => {
                                                    const ts =
                                                        step.key === 'ordered'
                                                            ? order.purchased_at
                                                            : step.key === 'packed'
                                                                ? order.packed_at
                                                                : step.key === 'dispatched'
                                                                    ? order.dispatched_at
                                                                    : order.delivered_at;
                                                    return (
                                                        <Step key={step.key}>
                                                            <StepLabel
                                                                optional={
                                                                    ts ? (
                                                                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center', fontSize: '0.68rem' }}>
                                                                            {formatDateTime(ts)}
                                                                        </Typography>
                                                                    ) : null
                                                                }
                                                            >
                                                                <Typography variant="caption" sx={{ fontWeight: 700 }}>
                                                                    {step.label}
                                                                </Typography>
                                                            </StepLabel>
                                                        </Step>
                                                    );
                                                })}
                                            </Stepper>

                                            {/* Courier, Tracking Number & Delivery Address Details */}
                                            <Divider sx={{ my: 1.75 }} />
                                            <Grid container spacing={1.5}>
                                                <Grid item xs={12} md={6}>
                                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontWeight: 700 }}>
                                                        <AddressIcon sx={{ fontSize: 15, color: '#EF4444' }} /> Delivery Address
                                                    </Typography>
                                                    <Typography variant="body2" sx={{ fontWeight: 600, mt: 0.25 }}>
                                                        {order.delivery_address || 'Not provided'}
                                                    </Typography>
                                                    {order.contact_phone && (
                                                        <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.35 }}>
                                                            <PhoneIcon sx={{ fontSize: 14 }} /> {order.contact_phone}
                                                        </Typography>
                                                    )}
                                                </Grid>
                                                <Grid item xs={12} md={6}>
                                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontWeight: 700 }}>
                                                        <ShippingIcon sx={{ fontSize: 15, color: '#0284C7' }} /> Courier &amp; Tracking
                                                    </Typography>
                                                    {order.courier_name || order.tracking_number ? (
                                                        <Box sx={{ mt: 0.25 }}>
                                                            {order.courier_name && (
                                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                                    Courier: {order.courier_name}
                                                                </Typography>
                                                            )}
                                                            {order.tracking_number && (
                                                                <Stack direction="row" spacing={0.5} alignItems="center">
                                                                    <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 800, color: 'primary.main' }}>
                                                                        Tracking #: {order.tracking_number}
                                                                    </Typography>
                                                                    <IconButton
                                                                        size="small"
                                                                        onClick={() => handleCopy(order.tracking_number, 'Tracking number')}
                                                                    >
                                                                        <CopyIcon sx={{ fontSize: 15 }} />
                                                                    </IconButton>
                                                                </Stack>
                                                            )}
                                                        </Box>
                                                    ) : (
                                                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                                                            Awaiting dispatch — tracking number will appear once courier picks up your tute.
                                                        </Typography>
                                                    )}
                                                    {order.tracking_note && (
                                                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.35 }}>
                                                            Update: {order.tracking_note}
                                                        </Typography>
                                                    )}
                                                </Grid>
                                            </Grid>
                                        </Box>
                                    )}

                                    {/* Bottom Actions */}
                                    {String(order.approval_status || 'pending').toLowerCase() === 'pending' && (
                                        <Alert severity="warning" sx={{ mb: 1.5, borderRadius: '10px', py: 0.5 }}>
                                            Awaiting Sub-Admin verification of your payment/slip. Download access will unlock automatically once approved.
                                        </Alert>
                                    )}
                                    {String(order.approval_status || '').toLowerCase() === 'rejected' && (
                                        <Alert severity="error" sx={{ mb: 1.5, borderRadius: '10px', py: 0.5 }}>
                                            Rejected by Sub-Admin{order.rejection_reason ? `: ${order.rejection_reason}` : ''}. Go to your Class Materials to upload a valid slip and re-submit.
                                        </Alert>
                                    )}
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                                        <Typography variant="caption" color="text.secondary">
                                            {order.notes
                                                ? `Order Note: ${order.notes}`
                                                : String(order.approval_status || 'pending').toLowerCase() === 'approved'
                                                    ? (order.effective_access_mode || 'download') === 'none'
                                                        ? 'Approved! Both digital view and download are currently disabled by class settings.'
                                                        : (order.effective_access_mode || 'download') === 'download'
                                                            ? 'Approved! View & Download access is unlocked for your account.'
                                                            : 'Approved! In-app View Only access is unlocked inside your Class LMS.'
                                                    : 'Access unlocks once Sub-Admin approves this request.'}
                                        </Typography>
                                        <Stack direction="row" spacing={1} flexWrap="wrap">
                                            {order.bank_slip_path && (
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    color="success"
                                                    startIcon={<PdfIcon />}
                                                    onClick={() =>
                                                        window.open(
                                                            `${API_BASE_URL}${order.bank_slip_path.startsWith('/') ? '' : '/'}${order.bank_slip_path}`,
                                                            '_blank',
                                                            'noopener,noreferrer'
                                                        )
                                                    }
                                                    sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                                                >
                                                    View Bank Slip
                                                </Button>
                                            )}
                                            {isPrinted && isDispatched && String(order.approval_status || '').toLowerCase() === 'approved' && (
                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    color="success"
                                                    startIcon={confirmingId === order.id ? <CircularProgress size={14} color="inherit" /> : <ConfirmIcon />}
                                                    disabled={confirmingId === order.id}
                                                    onClick={() => handleConfirmReceived(order)}
                                                    sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                                                >
                                                    Confirm Received
                                                </Button>
                                            )}
                                            {String(order.approval_status || 'pending').toLowerCase() === 'approved' && (
                                                (order.effective_access_mode || 'download') === 'none' ? (
                                                    <Chip
                                                        size="small"
                                                        label="View & Download Disabled"
                                                        color="error"
                                                        variant="outlined"
                                                        sx={{ fontWeight: 700 }}
                                                    />
                                                ) : isSectionBundle ? (
                                                    <Button
                                                        size="small"
                                                        variant="contained"
                                                        color="primary"
                                                        onClick={() => navigate(`/student/classes/${order.class_id}`)}
                                                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                                                    >
                                                        Open Section in Class LMS
                                                    </Button>
                                                ) : (order.effective_access_mode || 'download') === 'download' ? (
                                                    <Button
                                                        size="small"
                                                        variant="outlined"
                                                        startIcon={downloadingId === order.id ? <CircularProgress size={14} /> : <DownloadIcon />}
                                                        disabled={downloadingId === order.id}
                                                        onClick={() => handleDownloadMaterial(order)}
                                                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                                                    >
                                                        Download Softcopy
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        size="small"
                                                        variant="outlined"
                                                        color="primary"
                                                        onClick={() => navigate(`/student/classes/${order.class_id}`)}
                                                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                                                    >
                                                        View in Class LMS (View Only)
                                                    </Button>
                                                )
                                            )}
                                        </Stack>
                                    </Box>
                                </CardContent>
                            </Card>
                        );
                    })}
                </Stack>
            )}

            <Snackbar
                open={snackbar.open}
                autoHideDuration={4000}
                onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <Alert
                    severity={snackbar.severity}
                    onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                    sx={{ borderRadius: '10px' }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
};

export default MaterialTracking;
