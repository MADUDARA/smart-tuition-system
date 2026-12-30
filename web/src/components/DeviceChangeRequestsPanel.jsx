import React, { useState, useMemo } from 'react';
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
    IconButton,
    Tooltip,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    Alert,
    CircularProgress,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Divider,
} from '@mui/material';
import {
    CheckCircle as ApproveIcon,
    Cancel as RejectIcon,
    DevicesOther as DevicesOtherIcon,
    Refresh as RefreshIcon,
    ArrowForward as ArrowForwardIcon,
    Close as CloseIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';

const API_BASE_URL = 'http://localhost:5000';

const formatDateTime = (value) => {
    if (!value) return '-';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '-';
    return d.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const DeviceChangeRequestsPanel = ({
    requests = [],
    loading = false,
    onRefresh,
    onActionComplete,
}) => {
    const { darkMode } = useThemeContext();
    const [statusFilter, setStatusFilter] = useState('all');
    const [reviewModal, setReviewModal] = useState(null); // { request, action: 'approve' | 'reject' }
    const [reviewNote, setReviewNote] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [feedback, setFeedback] = useState({ type: '', message: '' });

    const filteredRequests = useMemo(() => {
        if (statusFilter === 'all') return requests;
        return requests.filter((r) => r.status === statusFilter);
    }, [requests, statusFilter]);

    const cardSurfaceSx = {
        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
        borderRadius: '16px',
        border: '1px solid var(--org-card-border, #E2E8F0)',
        boxShadow: darkMode
            ? '0 8px 24px rgba(0, 0, 0, 0.28)'
            : '0 4px 20px rgba(15, 23, 42, 0.05)',
    };

    const tableHeadCellSx = {
        backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
        color: darkMode ? '#94A3B8' : '#475569',
        fontWeight: 700,
        fontSize: '0.75rem',
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
        py: 1.75,
    };

    const tableBodyCellSx = {
        color: darkMode ? '#E2E8F0' : '#0F172A',
        borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.1)' : '#F1F5F9'}`,
        fontSize: '0.875rem',
        py: 1.75,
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
        '& .MuiSelect-icon': { color: darkMode ? '#94A3B8' : '#64748B' },
    };

    const handleConfirmAction = async () => {
        if (!reviewModal?.request) return;
        try {
            setSubmitting(true);
            setFeedback({ type: '', message: '' });
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const endpoint =
                reviewModal.action === 'approve'
                    ? `${API_BASE_URL}/api/device-requests/${reviewModal.request.id}/approve`
                    : `${API_BASE_URL}/api/device-requests/${reviewModal.request.id}/reject`;

            const res = await fetch(endpoint, {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ note: reviewNote.trim() }),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.message || `Failed to ${reviewModal.action} request`);
            }

            setFeedback({
                type: 'success',
                message:
                    data.message ||
                    (reviewModal.action === 'approve'
                        ? 'Device change request approved.'
                        : 'Device change request rejected.'),
            });
            setReviewModal(null);
            setReviewNote('');
            if (onActionComplete) {
                await onActionComplete();
            } else if (onRefresh) {
                await onRefresh();
            }
        } catch (err) {
            setFeedback({ type: 'error', message: err.message || 'Action failed. Please try again.' });
        } finally {
            setSubmitting(false);
        }
    };

    const getStatusChip = (status) => {
        if (status === 'approved') {
            return (
                <Chip
                    size="small"
                    label="Approved"
                    sx={{
                        fontWeight: 700,
                        fontSize: '0.74rem',
                        borderRadius: '8px',
                        backgroundColor: '#16A34A',
                        color: '#FFFFFF',
                    }}
                />
            );
        }
        if (status === 'rejected') {
            return (
                <Chip
                    size="small"
                    label="Rejected"
                    sx={{
                        fontWeight: 700,
                        fontSize: '0.74rem',
                        borderRadius: '8px',
                        backgroundColor: '#DC2626',
                        color: '#FFFFFF',
                    }}
                />
            );
        }
        return (
            <Chip
                size="small"
                label="Pending"
                sx={{
                    fontWeight: 700,
                    fontSize: '0.74rem',
                    borderRadius: '8px',
                    backgroundColor: '#D97706',
                    color: '#FFFFFF',
                }}
            />
        );
    };

    return (
        <Box>
            {feedback.message && (
                <Alert
                    severity={feedback.type === 'error' ? 'error' : 'success'}
                    onClose={() => setFeedback({ type: '', message: '' })}
                    sx={{ mb: 2.5, borderRadius: '12px' }}
                >
                    {feedback.message}
                </Alert>
            )}

            {/* Filter & Refresh Toolbar */}
            <Box
                sx={{
                    ...cardSurfaceSx,
                    p: { xs: 2, sm: 2.5 },
                    mb: 2.5,
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    justifyContent: 'space-between',
                    alignItems: { xs: 'stretch', sm: 'center' },
                    gap: 2,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                    <DevicesOtherIcon sx={{ color: 'var(--org-primary, #4F46E5)', fontSize: 22 }} />
                    <Box>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                            Student Device Change Requests
                        </Typography>
                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                            Students can only sign in from one device. Approve or reject requests to switch devices.
                        </Typography>
                    </Box>
                </Box>

                <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
                    <FormControl size="small" sx={{ ...inputSx, minWidth: 150 }}>
                        <InputLabel>Status</InputLabel>
                        <Select
                            value={statusFilter}
                            label="Status"
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            <MenuItem value="all">All Requests</MenuItem>
                            <MenuItem value="pending">Pending</MenuItem>
                            <MenuItem value="approved">Approved</MenuItem>
                            <MenuItem value="rejected">Rejected</MenuItem>
                        </Select>
                    </FormControl>

                    <Button
                        variant="outlined"
                        size="small"
                        startIcon={loading ? <CircularProgress size={16} /> : <RefreshIcon />}
                        onClick={onRefresh}
                        disabled={loading}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 600,
                            px: 2,
                            py: 0.9,
                            borderColor: 'var(--org-primary, #4F46E5)',
                            color: 'var(--org-primary, #4F46E5)',
                        }}
                    >
                        Refresh
                    </Button>
                </Box>
            </Box>

            <Paper elevation={0} sx={{ ...cardSurfaceSx, overflow: 'hidden' }}>
                <TableContainer>
                    <Table>
                        <TableHead>
                            <TableRow>
                                <TableCell sx={tableHeadCellSx}>Student</TableCell>
                                <TableCell sx={tableHeadCellSx}>Device Switch</TableCell>
                                <TableCell sx={tableHeadCellSx}>Reason</TableCell>
                                <TableCell sx={tableHeadCellSx}>Requested At</TableCell>
                                <TableCell sx={tableHeadCellSx}>Status</TableCell>
                                <TableCell align="center" sx={tableHeadCellSx}>Actions</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={6} align="center" sx={{ ...tableBodyCellSx, py: 5 }}>
                                        <CircularProgress size={28} />
                                    </TableCell>
                                </TableRow>
                            ) : filteredRequests.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} align="center" sx={{ ...tableBodyCellSx, py: 6 }}>
                                        <DevicesOtherIcon sx={{ fontSize: 44, color: darkMode ? '#475569' : '#CBD5E1', mb: 1 }} />
                                        <Typography variant="subtitle1" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                            No device change requests found
                                        </Typography>
                                        <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B', mt: 0.5 }}>
                                            When a student requests to sign in from a different device, their request will appear here.
                                        </Typography>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredRequests.map((req) => (
                                    <TableRow
                                        key={req.id}
                                        hover
                                        sx={{
                                            '&:hover': {
                                                backgroundColor: darkMode ? 'rgba(148, 163, 184, 0.06)' : '#F8FAFC',
                                            },
                                        }}
                                    >
                                        <TableCell sx={tableBodyCellSx}>
                                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                {req.student_name}
                                            </Typography>
                                            <Typography variant="caption" sx={{ display: 'block', color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                {req.student_id} {req.student_email ? `• ${req.student_email}` : ''}
                                            </Typography>
                                            {req.class_names?.length > 0 && (
                                                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
                                                    {req.class_names.slice(0, 2).map((cname) => (
                                                        <Chip
                                                            key={cname}
                                                            size="small"
                                                            label={cname}
                                                            sx={{
                                                                height: 20,
                                                                fontSize: '0.68rem',
                                                                fontWeight: 600,
                                                                backgroundColor: 'var(--org-primary-soft, #EEF2FF)',
                                                                color: 'var(--org-primary, #4F46E5)',
                                                            }}
                                                        />
                                                    ))}
                                                </Box>
                                            )}
                                        </TableCell>

                                        <TableCell sx={tableBodyCellSx}>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                                                <Chip
                                                    size="small"
                                                    variant="outlined"
                                                    label={req.old_device_name || 'Previous Device'}
                                                    sx={{ fontSize: '0.73rem', fontWeight: 600 }}
                                                />
                                                <ArrowForwardIcon sx={{ fontSize: 15, color: darkMode ? '#94A3B8' : '#64748B' }} />
                                                <Chip
                                                    size="small"
                                                    label={req.new_device_name || 'New Device'}
                                                    sx={{
                                                        fontSize: '0.73rem',
                                                        fontWeight: 700,
                                                        backgroundColor: darkMode ? 'rgba(14, 165, 233, 0.18)' : '#E0F2FE',
                                                        color: darkMode ? '#7DD3FC' : '#0369A1',
                                                    }}
                                                />
                                            </Box>
                                        </TableCell>

                                        <TableCell sx={{ ...tableBodyCellSx, maxWidth: 260 }}>
                                            <Typography variant="body2" sx={{ fontSize: '0.83rem', whiteSpace: 'pre-wrap' }}>
                                                {req.reason}
                                            </Typography>
                                            {req.reviewer_note && (
                                                <Typography variant="caption" sx={{ display: 'block', mt: 0.5, color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                    Note: {req.reviewer_note}
                                                </Typography>
                                            )}
                                        </TableCell>

                                        <TableCell sx={tableBodyCellSx}>
                                            <Typography variant="body2" sx={{ fontSize: '0.8rem' }}>
                                                {formatDateTime(req.created_at)}
                                            </Typography>
                                            {req.reviewed_at && (
                                                <Typography variant="caption" sx={{ display: 'block', color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                    Reviewed by {req.reviewer_name || 'Admin'}
                                                </Typography>
                                            )}
                                        </TableCell>

                                        <TableCell sx={tableBodyCellSx}>{getStatusChip(req.status)}</TableCell>

                                        <TableCell align="center" sx={tableBodyCellSx}>
                                            {req.status === 'pending' ? (
                                                <Box sx={{ display: 'flex', justifyContent: 'center', gap: 0.75 }}>
                                                    <Tooltip title="Approve Device Switch">
                                                        <Button
                                                            size="small"
                                                            variant="contained"
                                                            color="success"
                                                            startIcon={<ApproveIcon sx={{ fontSize: 16 }} />}
                                                            onClick={() => {
                                                                setReviewNote('');
                                                                setReviewModal({ request: req, action: 'approve' });
                                                            }}
                                                            sx={{
                                                                borderRadius: '8px',
                                                                textTransform: 'none',
                                                                fontWeight: 700,
                                                                fontSize: '0.76rem',
                                                                px: 1.5,
                                                            }}
                                                        >
                                                            Approve
                                                        </Button>
                                                    </Tooltip>
                                                    <Tooltip title="Reject Request">
                                                        <Button
                                                            size="small"
                                                            variant="outlined"
                                                            color="error"
                                                            startIcon={<RejectIcon sx={{ fontSize: 16 }} />}
                                                            onClick={() => {
                                                                setReviewNote('');
                                                                setReviewModal({ request: req, action: 'reject' });
                                                            }}
                                                            sx={{
                                                                borderRadius: '8px',
                                                                textTransform: 'none',
                                                                fontWeight: 700,
                                                                fontSize: '0.76rem',
                                                                px: 1.5,
                                                            }}
                                                        >
                                                            Reject
                                                        </Button>
                                                    </Tooltip>
                                                </Box>
                                            ) : (
                                                <Typography variant="caption" sx={{ color: darkMode ? '#64748B' : '#94A3B8' }}>
                                                    Completed
                                                </Typography>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Paper>

            {/* Approve / Reject Confirmation Dialog */}
            <Dialog
                open={Boolean(reviewModal)}
                onClose={() => !submitting && setReviewModal(null)}
                maxWidth="xs"
                fullWidth
                PaperProps={{
                    sx: {
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        color: darkMode ? '#F8FAFC' : '#0F172A',
                        borderRadius: '16px',
                        border: '1px solid var(--org-card-border, #E2E8F0)',
                    },
                }}
            >
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
                    {reviewModal?.action === 'approve' ? 'Approve Device Change' : 'Reject Device Change'}
                    <IconButton size="small" disabled={submitting} onClick={() => setReviewModal(null)}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <Divider />
                {reviewModal?.request && (
                    <DialogContent sx={{ pt: 2 }}>
                        <Typography variant="body2" sx={{ mb: 1.5, color: darkMode ? '#CBD5E1' : '#334155' }}>
                            {reviewModal.action === 'approve' ? (
                                <>
                                    Allow <strong>{reviewModal.request.student_name}</strong> ({reviewModal.request.student_id}) to switch from{' '}
                                    <strong>{reviewModal.request.old_device_name || 'previous device'}</strong> to{' '}
                                    <strong>{reviewModal.request.new_device_name}</strong>? Their previous device will be signed out immediately.
                                </>
                            ) : (
                                <>
                                    Reject the device change request from <strong>{reviewModal.request.student_name}</strong> ({reviewModal.request.student_id})?
                                </>
                            )}
                        </Typography>

                        <TextField
                            fullWidth
                            size="small"
                            multiline
                            minRows={2}
                            label={reviewModal.action === 'approve' ? 'Note to student (optional)' : 'Reason for rejection (optional)'}
                            placeholder={
                                reviewModal.action === 'approve'
                                    ? 'e.g., Approved for your new laptop'
                                    : 'e.g., Please verify with your class teacher first'
                            }
                            value={reviewNote}
                            onChange={(e) => setReviewNote(e.target.value)}
                            sx={inputSx}
                        />
                    </DialogContent>
                )}
                <DialogActions sx={{ px: 3, pb: 2.25, gap: 1 }}>
                    <Button
                        onClick={() => setReviewModal(null)}
                        disabled={submitting}
                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={handleConfirmAction}
                        disabled={submitting}
                        variant="contained"
                        color={reviewModal?.action === 'approve' ? 'success' : 'error'}
                        startIcon={submitting ? <CircularProgress size={16} sx={{ color: '#FFFFFF' }} /> : null}
                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                    >
                        {submitting
                            ? 'Processing...'
                            : reviewModal?.action === 'approve'
                                ? 'Confirm Approval'
                                : 'Confirm Rejection'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default DeviceChangeRequestsPanel;
