import React, { useState, useEffect, useCallback } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Box,
    Typography,
    Button,
    IconButton,
    Divider,
    Chip,
    CircularProgress,
    Alert,
    Stack,
    TextField,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Paper,
    Grid,
} from '@mui/material';
import {
    Close as CloseIcon,
    LocalShipping as ShippingIcon,
    Save as SaveIcon,
    PictureAsPdf as PdfIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';

const API_BASE_URL = 'http://localhost:5000';

const STATUS_OPTIONS = [
    { value: 'ordered', label: 'Order Placed' },
    { value: 'packed', label: 'Preparing / Packed' },
    { value: 'dispatched', label: 'Dispatched (In Transit)' },
    { value: 'delivered', label: 'Delivered' },
];

const MaterialOrdersManagerDialog = ({ open, onClose, classId = null, onToast }) => {
    const { darkMode } = useThemeContext();
    const [loading, setLoading] = useState(false);
    const [orders, setOrders] = useState([]);
    const [drafts, setDrafts] = useState({});
    const [savingId, setSavingId] = useState(null);

    const loadOrders = useCallback(async () => {
        try {
            setLoading(true);
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            if (!token) return;
            const res = await fetch(`${API_BASE_URL}/api/materials/purchases/manage`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) return;
            const json = await res.json();
            const list = Array.isArray(json.purchases) ? json.purchases : [];
            const filtered = classId
                ? list.filter((o) => String(o.class_id) === String(classId))
                : list;
            setOrders(filtered);
            const initDrafts = {};
            filtered.forEach((o) => {
                initDrafts[o.id] = {
                    status: o.status || 'ordered',
                    courier_name: o.courier_name || '',
                    tracking_number: o.tracking_number || '',
                    tracking_note: o.tracking_note || '',
                };
            });
            setDrafts(initDrafts);
        } catch (err) {
            console.error('Failed to load material orders:', err);
        } finally {
            setLoading(false);
        }
    }, [classId]);

    useEffect(() => {
        if (open) loadOrders();
    }, [open, loadOrders]);

    const handleSaveTracking = async (orderId) => {
        const draft = drafts[orderId];
        if (!draft) return;
        try {
            setSavingId(orderId);
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const res = await fetch(`${API_BASE_URL}/api/materials/purchases/${orderId}/tracking`, {
                method: 'PATCH',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(draft),
            });
            const json = await res.json().catch(() => ({}));
            if (res.ok && json.success) {
                onToast?.('Material tracking updated! Student view updated live.', 'success');
                await loadOrders();
            } else {
                onToast?.(json.message || 'Failed to update tracking', 'error');
            }
        } catch {
            onToast?.('Failed to update tracking', 'error');
        } finally {
            setSavingId(null);
        }
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="md"
            fullWidth
            PaperProps={{
                sx: {
                    borderRadius: '16px',
                    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                },
            }}
        >
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <ShippingIcon sx={{ color: '#0284C7' }} />
                    Online Student Material Orders &amp; Delivery Tracking
                </Box>
                <IconButton size="small" onClick={onClose}>
                    <CloseIcon fontSize="small" />
                </IconButton>
            </DialogTitle>
            <Divider />
            <DialogContent sx={{ pt: 2.5 }}>
                {loading ? (
                    <Box sx={{ py: 5, textAlign: 'center' }}>
                        <CircularProgress size={30} />
                    </Box>
                ) : orders.length === 0 ? (
                    <Alert severity="info" sx={{ borderRadius: '12px' }}>
                        No online student material purchases or printed tute orders yet for this class.
                    </Alert>
                ) : (
                    <Stack spacing={2}>
                        {orders.map((order) => {
                            const draft = drafts[order.id] || {};
                            const isPrinted = order.purchase_type === 'printed_tute';
                            return (
                                <Paper
                                    key={order.id}
                                    variant="outlined"
                                    sx={{
                                        p: 2,
                                        borderRadius: '12px',
                                        borderColor: darkMode ? '#334155' : '#E2E8F0',
                                        backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                    }}
                                >
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
                                        <Box>
                                            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                                                <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                                                    {order.material?.title || `Material #${order.material_id}`}
                                                </Typography>
                                                <Chip
                                                    size="small"
                                                    label={isPrinted ? 'Printed Tute' : 'Softcopy'}
                                                    color={isPrinted ? 'primary' : 'secondary'}
                                                    variant="outlined"
                                                    sx={{ height: 22, fontWeight: 700 }}
                                                />
                                            </Stack>
                                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                                                Student: <strong>{order.student?.name || order.student_id}</strong> ({order.student_id}) · Paid: Rs. {Number(order.amount || 0).toLocaleString()}
                                            </Typography>
                                            {isPrinted && (
                                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                                    Address: {order.delivery_address || 'N/A'} {order.contact_phone ? `· Phone: ${order.contact_phone}` : ''}
                                                </Typography>
                                            )}
                                        </Box>
                                        <Stack direction="row" spacing={1} alignItems="center">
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
                                                    sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700 }}
                                                >
                                                    View Slip PDF
                                                </Button>
                                            )}
                                            <Chip
                                                size="small"
                                                label={String(order.status || 'completed').toUpperCase()}
                                                color={order.status === 'delivered' || order.status === 'completed' ? 'success' : order.status === 'dispatched' ? 'info' : 'warning'}
                                                sx={{ fontWeight: 800 }}
                                            />
                                        </Stack>
                                    </Box>

                                    {isPrinted && (
                                        <Grid container spacing={1.25} alignItems="center">
                                            <Grid item xs={12} sm={3}>
                                                <FormControl fullWidth size="small">
                                                    <InputLabel>Status</InputLabel>
                                                    <Select
                                                        label="Status"
                                                        value={draft.status || 'ordered'}
                                                        onChange={(e) =>
                                                            setDrafts((prev) => ({
                                                                ...prev,
                                                                [order.id]: { ...prev[order.id], status: e.target.value },
                                                            }))
                                                        }
                                                    >
                                                        {STATUS_OPTIONS.map((opt) => (
                                                            <MenuItem key={opt.value} value={opt.value}>
                                                                {opt.label}
                                                            </MenuItem>
                                                        ))}
                                                    </Select>
                                                </FormControl>
                                            </Grid>
                                            <Grid item xs={12} sm={3}>
                                                <TextField
                                                    fullWidth
                                                    size="small"
                                                    label="Courier Name"
                                                    placeholder="e.g., PromptX / SL Post"
                                                    value={draft.courier_name || ''}
                                                    onChange={(e) =>
                                                        setDrafts((prev) => ({
                                                            ...prev,
                                                            [order.id]: { ...prev[order.id], courier_name: e.target.value },
                                                        }))
                                                    }
                                                />
                                            </Grid>
                                            <Grid item xs={12} sm={3}>
                                                <TextField
                                                    fullWidth
                                                    size="small"
                                                    label="Tracking Number"
                                                    placeholder="e.g., LK8841209"
                                                    value={draft.tracking_number || ''}
                                                    onChange={(e) =>
                                                        setDrafts((prev) => ({
                                                            ...prev,
                                                            [order.id]: { ...prev[order.id], tracking_number: e.target.value },
                                                        }))
                                                    }
                                                />
                                            </Grid>
                                            <Grid item xs={12} sm={3}>
                                                <Button
                                                    fullWidth
                                                    variant="contained"
                                                    size="small"
                                                    startIcon={savingId === order.id ? <CircularProgress size={14} color="inherit" /> : <SaveIcon />}
                                                    disabled={savingId === order.id}
                                                    onClick={() => handleSaveTracking(order.id)}
                                                    sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700, py: 0.95 }}
                                                >
                                                    Update
                                                </Button>
                                            </Grid>
                                            <Grid item xs={12}>
                                                <TextField
                                                    fullWidth
                                                    size="small"
                                                    label="Tracking Note (Optional)"
                                                    placeholder="e.g., Dispatched via Prompt Express — arrives in 2 days"
                                                    value={draft.tracking_note || ''}
                                                    onChange={(e) =>
                                                        setDrafts((prev) => ({
                                                            ...prev,
                                                            [order.id]: { ...prev[order.id], tracking_note: e.target.value },
                                                        }))
                                                    }
                                                />
                                            </Grid>
                                        </Grid>
                                    )}
                                </Paper>
                            );
                        })}
                    </Stack>
                )}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button onClick={onClose} sx={{ textTransform: 'none', fontWeight: 700 }}>
                    Close
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default MaterialOrdersManagerDialog;
