import React, { useState, useEffect, useCallback } from 'react';
import {
    Box,
    Typography,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Chip,
    Button,
    Stack,
    CircularProgress,
    Alert,
    Tabs,
    Tab,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    IconButton,
    Tooltip,
    Snackbar,
    Select,
    MenuItem,
} from '@mui/material';
import {
    CheckCircle as ApproveIcon,
    Cancel as RejectIcon,
    PictureAsPdf as PdfIcon,
    Refresh as RefreshIcon,
    LocalShipping as TuteIcon,
    CloudDownload as SoftcopyIcon,
    HourglassTop as PendingIcon,
    Visibility as ViewOnlyIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';
import useRealtimeSync from '../hooks/useRealtimeSync';

const API_BASE_URL = 'http://localhost:5000';

const formatDateTime = (val) => {
    if (!val) return '-';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return '-';
    return d.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const MaterialPurchaseRequestsPanel = ({ onPendingCountChange }) => {
    const { darkMode } = useThemeContext();
    const [loading, setLoading] = useState(true);
    const [orders, setOrders] = useState([]);
    const [filterStatus, setFilterStatus] = useState('pending'); // 'pending' | 'approved' | 'rejected' | 'all'
    const [processingId, setProcessingId] = useState(null);
    const [accessOverrideById, setAccessOverrideById] = useState({});
    const [rejectTarget, setRejectTarget] = useState(null);
    const [rejectReason, setRejectReason] = useState('');
    const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

    const loadOrders = useCallback(async ({ silent = false } = {}) => {
        try {
            if (!silent) setLoading(true);
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            if (!token) return;
            const res = await fetch(`${API_BASE_URL}/api/materials/purchases/manage`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) return;
            const json = await res.json();
            const list = Array.isArray(json.purchases) ? json.purchases : [];
            setOrders(list);
            const pendingCnt = list.filter((o) => String(o.approval_status || 'pending').toLowerCase() === 'pending').length;
            onPendingCountChange?.(pendingCnt);
        } catch (err) {
            console.error('Failed to load material purchase requests:', err);
        } finally {
            if (!silent) setLoading(false);
        }
    }, [onPendingCountChange]);

    useEffect(() => {
        loadOrders();
    }, [loadOrders]);

    useRealtimeSync(['materials', 'payments'], () => {
        loadOrders({ silent: true });
    });

    const handleApprove = async (order) => {
        try {
            setProcessingId(order.id);
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const selectedOverride = accessOverrideById[order.id] ?? (order.granted_access || 'default');
            const payload =
                ['none', 'view', 'download'].includes(selectedOverride)
                    ? { granted_access: selectedOverride }
                    : { granted_access: null };
            const res = await fetch(`${API_BASE_URL}/api/materials/purchases/${order.id}/approve`, {
                method: 'PATCH',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload),
            });
            const json = await res.json().catch(() => ({}));
            if (res.ok && json.success) {
                setSnackbar({
                    open: true,
                    message: json.message || 'Material access approved and unlocked for student!',
                    severity: 'success',
                });
                await loadOrders({ silent: true });
            } else {
                setSnackbar({ open: true, message: json.message || 'Failed to approve request', severity: 'error' });
            }
        } catch {
            setSnackbar({ open: true, message: 'Failed to approve request', severity: 'error' });
        } finally {
            setProcessingId(null);
        }
    };

    const handleConfirmReject = async () => {
        if (!rejectTarget) return;
        try {
            setProcessingId(rejectTarget.id);
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const res = await fetch(`${API_BASE_URL}/api/materials/purchases/${rejectTarget.id}/reject`, {
                method: 'PATCH',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ reason: rejectReason.trim() }),
            });
            const json = await res.json().catch(() => ({}));
            if (res.ok && json.success) {
                setSnackbar({ open: true, message: 'Request rejected and student notified.', severity: 'info' });
                setRejectTarget(null);
                setRejectReason('');
                await loadOrders({ silent: true });
            } else {
                setSnackbar({ open: true, message: json.message || 'Failed to reject request', severity: 'error' });
            }
        } catch {
            setSnackbar({ open: true, message: 'Failed to reject request', severity: 'error' });
        } finally {
            setProcessingId(null);
        }
    };

    const pendingCount = orders.filter((o) => String(o.approval_status || 'pending').toLowerCase() === 'pending').length;
    const approvedCount = orders.filter((o) => String(o.approval_status || '').toLowerCase() === 'approved').length;
    const rejectedCount = orders.filter((o) => String(o.approval_status || '').toLowerCase() === 'rejected').length;

    const visibleOrders = orders.filter((o) => {
        if (filterStatus === 'all') return true;
        return String(o.approval_status || 'pending').toLowerCase() === filterStatus;
    });

    return (
        <Paper
            elevation={0}
            sx={{
                p: 2.5,
                mb: 3,
                borderRadius: '16px',
                backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                border: `1px solid ${darkMode ? 'rgba(148,163,184,0.18)' : '#E2E8F0'}`,
            }}
        >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
                <Box>
                    <Typography variant="h6" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                        Material Purchase &amp; Bank Slip Review
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        Review Online and Physical student payments or bank slips before granting View Only or View &amp; Download access.
                    </Typography>
                </Box>
                <Tooltip title="Refresh Requests">
                    <IconButton onClick={() => loadOrders()}>
                        <RefreshIcon />
                    </IconButton>
                </Tooltip>
            </Box>

            <Tabs
                value={filterStatus}
                onChange={(_, v) => setFilterStatus(v)}
                sx={{ mb: 2, borderBottom: 1, borderColor: 'divider', '& .MuiTab-root': { textTransform: 'none', fontWeight: 700 } }}
            >
                <Tab value="pending" label={`Pending Review (${pendingCount})`} />
                <Tab value="approved" label={`Approved (${approvedCount})`} />
                <Tab value="rejected" label={`Rejected (${rejectedCount})`} />
                <Tab value="all" label={`All (${orders.length})`} />
            </Tabs>

            {loading ? (
                <Box sx={{ py: 5, textAlign: 'center' }}>
                    <CircularProgress size={30} />
                </Box>
            ) : visibleOrders.length === 0 ? (
                <Alert severity="info" sx={{ borderRadius: '12px' }}>
                    {filterStatus === 'pending'
                        ? 'No pending material purchase requests to review right now.'
                        : 'No material requests found in this category.'}
                </Alert>
            ) : (
                <TableContainer>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell sx={{ fontWeight: 800 }}>Student</TableCell>
                                <TableCell sx={{ fontWeight: 800 }}>Class &amp; Material</TableCell>
                                <TableCell sx={{ fontWeight: 800 }}>Payment &amp; Slip</TableCell>
                                <TableCell sx={{ fontWeight: 800 }}>Status</TableCell>
                                <TableCell sx={{ fontWeight: 800 }} align="right">Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {visibleOrders.map((order) => {
                                const appr = String(order.approval_status || 'pending').toLowerCase();
                                const isPrinted = order.purchase_type === 'printed_tute';
                                return (
                                    <TableRow key={order.id} hover>
                                        <TableCell>
                                            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
                                                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                    {order.student?.name || order.student_id}
                                                </Typography>
                                                <Chip
                                                    size="small"
                                                    label={order.student_type === 'online' ? 'Online' : 'Physical'}
                                                    color={order.student_type === 'online' ? 'info' : 'warning'}
                                                    variant="outlined"
                                                    sx={{ height: 20, fontWeight: 700, fontSize: '0.68rem' }}
                                                />
                                            </Stack>
                                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                                {order.student_id} {order.student?.phone ? `· ${order.student.phone}` : ''}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary">
                                                {formatDateTime(order.purchased_at || order.created_at)}
                                            </Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" sx={{ mb: 0.25 }}>
                                                <Typography variant="body2" sx={{ fontWeight: 800 }}>
                                                    {order.item_scope === 'section' || (order.section_id && !order.material_id)
                                                        ? (order.section?.topic || `Section #${order.section_id}`)
                                                        : (order.material?.title || `Material #${order.material_id}`)}
                                                </Typography>
                                                {(order.item_scope === 'section' || (order.section_id && !order.material_id)) && (
                                                    <Chip
                                                        size="small"
                                                        label="Full Section Bundle"
                                                        color="primary"
                                                        sx={{ height: 20, fontWeight: 800, fontSize: '0.68rem' }}
                                                    />
                                                )}
                                            </Stack>
                                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                                                {order.class?.class_name || order.class?.subject || order.class_id}
                                            </Typography>
                                            <Chip
                                                size="small"
                                                icon={isPrinted ? <TuteIcon sx={{ fontSize: '14px !important' }} /> : <SoftcopyIcon sx={{ fontSize: '14px !important' }} />}
                                                label={isPrinted ? 'Printed Tute + Digital' : 'Digital Material'}
                                                variant="outlined"
                                                color={isPrinted ? 'primary' : 'secondary'}
                                                sx={{ height: 22, fontWeight: 700, fontSize: '0.7rem', mr: 0.5 }}
                                            />
                                            <Chip
                                                size="small"
                                                icon={
                                                    (order.effective_access_mode || 'view') === 'download'
                                                        ? <SoftcopyIcon sx={{ fontSize: '13px !important' }} />
                                                        : (order.effective_access_mode || 'view') === 'view'
                                                            ? <ViewOnlyIcon sx={{ fontSize: '13px !important' }} />
                                                            : <RejectIcon sx={{ fontSize: '13px !important' }} />
                                                }
                                                label={
                                                    (order.effective_access_mode || 'view') === 'download'
                                                        ? 'View & Download'
                                                        : (order.effective_access_mode || 'view') === 'view'
                                                            ? 'View Only'
                                                            : 'View & Download Disabled'
                                                }
                                                color={
                                                    (order.effective_access_mode || 'view') === 'download'
                                                        ? 'success'
                                                        : (order.effective_access_mode || 'view') === 'none'
                                                            ? 'error'
                                                            : 'default'
                                                }
                                                variant="outlined"
                                                sx={{ height: 22, fontWeight: 700, fontSize: '0.68rem' }}
                                            />
                                            {isPrinted && order.delivery_address && (
                                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                                                    Address: {order.delivery_address}
                                                </Typography>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <Typography variant="body2" sx={{ fontWeight: 800, color: '#059669' }}>
                                                LKR {Number(order.amount || 0).toLocaleString()}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textTransform: 'capitalize' }}>
                                                {String(order.payment_method || 'bank_transfer').replace(/_/g, ' ')}
                                            </Typography>
                                            {order.payment_reference && (
                                                <Typography variant="caption" sx={{ fontFamily: 'monospace', display: 'block' }}>
                                                    Ref: {order.payment_reference}
                                                </Typography>
                                            )}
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
                                                    sx={{ mt: 0.75, borderRadius: '8px', textTransform: 'none', fontWeight: 700, py: 0.25 }}
                                                >
                                                    View Bank Slip
                                                </Button>
                                            )}
                                            {order.notes && (
                                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                                                    Note: {order.notes}
                                                </Typography>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            {appr === 'approved' ? (
                                                <Box>
                                                    <Chip
                                                        size="small"
                                                        icon={<ApproveIcon sx={{ fontSize: '15px !important' }} />}
                                                        label="Approved"
                                                        color="success"
                                                        sx={{ fontWeight: 800 }}
                                                    />
                                                    {order.approved_by_name && (
                                                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.4 }}>
                                                            By {order.approved_by_name}
                                                        </Typography>
                                                    )}
                                                </Box>
                                            ) : appr === 'rejected' ? (
                                                <Box>
                                                    <Chip
                                                        size="small"
                                                        icon={<RejectIcon sx={{ fontSize: '15px !important' }} />}
                                                        label="Rejected"
                                                        color="error"
                                                        sx={{ fontWeight: 800 }}
                                                    />
                                                    {order.rejection_reason && (
                                                        <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.4, maxWidth: 200 }}>
                                                            {order.rejection_reason}
                                                        </Typography>
                                                    )}
                                                </Box>
                                            ) : (
                                                <Chip
                                                    size="small"
                                                    icon={<PendingIcon sx={{ fontSize: '15px !important' }} />}
                                                    label="Pending Review"
                                                    color="warning"
                                                    sx={{ fontWeight: 800 }}
                                                />
                                            )}
                                        </TableCell>
                                        <TableCell align="right">
                                            {appr === 'pending' ? (
                                                <Stack direction="row" spacing={0.75} justifyContent="flex-end" alignItems="center" flexWrap="wrap" useFlexGap>
                                                    <Select
                                                        size="small"
                                                        value={accessOverrideById[order.id] ?? (order.granted_access || 'default')}
                                                        onChange={(e) =>
                                                            setAccessOverrideById((prev) => ({ ...prev, [order.id]: e.target.value }))
                                                        }
                                                        sx={{
                                                            height: 31,
                                                            fontSize: '0.72rem',
                                                            fontWeight: 700,
                                                            borderRadius: '8px',
                                                            minWidth: 138,
                                                        }}
                                                    >
                                                        <MenuItem value="default" sx={{ fontSize: '0.75rem' }}>
                                                            Policy ({(order.policy_access_mode || 'view') === 'download' ? 'Download' : (order.policy_access_mode || 'view') === 'view' ? 'View Only' : 'Disabled'})
                                                        </MenuItem>
                                                        <MenuItem value="view" sx={{ fontSize: '0.75rem' }}>View Only</MenuItem>
                                                        <MenuItem value="download" sx={{ fontSize: '0.75rem' }}>View &amp; Download</MenuItem>
                                                        <MenuItem value="none" sx={{ fontSize: '0.75rem', color: 'error.main' }}>Disabled (No View / Download)</MenuItem>
                                                    </Select>
                                                    <Button
                                                        size="small"
                                                        variant="contained"
                                                        color="success"
                                                        startIcon={processingId === order.id ? <CircularProgress size={14} color="inherit" /> : <ApproveIcon />}
                                                        disabled={processingId === order.id}
                                                        onClick={() => handleApprove(order)}
                                                        sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap' }}
                                                    >
                                                        Approve Access
                                                    </Button>
                                                    <Button
                                                        size="small"
                                                        variant="outlined"
                                                        color="error"
                                                        startIcon={<RejectIcon />}
                                                        disabled={processingId === order.id}
                                                        onClick={() => {
                                                            setRejectTarget(order);
                                                            setRejectReason('');
                                                        }}
                                                        sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700 }}
                                                    >
                                                        Reject
                                                    </Button>
                                                </Stack>
                                            ) : appr === 'rejected' ? (
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    color="success"
                                                    disabled={processingId === order.id}
                                                    onClick={() => handleApprove(order)}
                                                    sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700 }}
                                                >
                                                    Approve Now
                                                </Button>
                                            ) : (
                                                <Chip
                                                    size="small"
                                                    label={
                                                        (order.effective_access_mode || 'view') === 'download'
                                                            ? 'View & Download Granted'
                                                            : (order.effective_access_mode || 'view') === 'view'
                                                                ? 'View Only Granted'
                                                                : 'Approved (View & Download Off)'
                                                    }
                                                    color={(order.effective_access_mode || 'view') === 'none' ? 'error' : 'success'}
                                                    variant="outlined"
                                                    sx={{ fontWeight: 700, fontSize: '0.7rem' }}
                                                />
                                            )}
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}

            {/* Reject Reason Dialog */}
            <Dialog open={Boolean(rejectTarget)} onClose={() => setRejectTarget(null)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 800 }}>Reject Material Purchase Request</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                        Student: <strong>{rejectTarget?.student?.name || rejectTarget?.student_id}</strong> —{' '}
                        {rejectTarget?.item_scope === 'section'
                            ? `Section: ${rejectTarget?.section?.topic || `#${rejectTarget?.section_id}`}`
                            : rejectTarget?.material?.title}
                    </Typography>
                    <TextField
                        fullWidth
                        multiline
                        rows={2}
                        label="Reason for Rejection"
                        placeholder="e.g., Bank slip unclear or wrong amount transferred"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                    />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setRejectTarget(null)} sx={{ textTransform: 'none' }}>
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        color="error"
                        onClick={handleConfirmReject}
                        disabled={processingId === rejectTarget?.id}
                        sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700 }}
                    >
                        Confirm Reject
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={4000}
                onClose={() => setSnackbar((p) => ({ ...p, open: false }))}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
                <Alert severity={snackbar.severity} onClose={() => setSnackbar((p) => ({ ...p, open: false }))}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Paper>
    );
};

export default MaterialPurchaseRequestsPanel;
