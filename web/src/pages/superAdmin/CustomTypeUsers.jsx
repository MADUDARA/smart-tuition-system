import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    Box,
    Paper,
    Typography,
    Button,
    TextField,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Grid,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TablePagination,
    IconButton,
    Tooltip,
    Chip,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Snackbar,
    Alert,
    CircularProgress,
    InputAdornment,
} from '@mui/material';
import {
    Add as AddIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    Block as BlockIcon,
    LockOpen as UnblockIcon,
    Search as SearchIcon,
    Clear as ClearIcon,
    AdminPanelSettings as AdminTypeIcon,
    Group as UserTypeIcon,
    Visibility,
    VisibilityOff,
    Settings as SettingsIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import { useOrganization } from '../../context/OrganizationContext';
import { PERMISSION_LABEL_MAP } from '../../utils/customRoleUtils';

const API_BASE_URL = 'http://localhost:5000';

const CustomTypeUsers = ({ category = 'admin' }) => {
    const { typeKey } = useParams();
    const navigate = useNavigate();
    const { darkMode } = useThemeContext();
    const { settings: orgSettings } = useOrganization();

    const typeDef = useMemo(() => {
        const list =
            category === 'admin'
                ? orgSettings.customAdminTypes || []
                : orgSettings.customUserTypes || [];
        return list.find((item) => item.key === typeKey) || null;
    }, [category, orgSettings, typeKey]);

    const [accounts, setAccounts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);

    const [dialog, setDialog] = useState({
        open: false,
        editing: null,
        name: '',
        email: '',
        phone: '',
        password: '',
        showPassword: false,
        saving: false,
    });

    const [snackbar, setSnackbar] = useState({
        open: false,
        message: '',
        severity: 'success',
    });

    const fetchAccounts = useCallback(async () => {
        if (!typeKey) return;
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(
                `${API_BASE_URL}/api/custom-accounts/${category}/${encodeURIComponent(typeKey)}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            const json = await res.json().catch(() => ({}));
            if (res.ok && json.success) {
                setAccounts(Array.isArray(json.data) ? json.data : []);
            } else {
                setAccounts([]);
            }
        } catch (err) {
            console.error('Error loading custom type accounts:', err);
            setAccounts([]);
        } finally {
            setLoading(false);
        }
    }, [category, typeKey]);

    useEffect(() => {
        setPage(0);
        setSearchQuery('');
        setStatusFilter('all');
        fetchAccounts();
    }, [fetchAccounts]);

    const filteredAccounts = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return accounts.filter((acc) => {
            const isBlocked = acc.status === 'blocked' || acc.status === 'inactive';
            if (statusFilter === 'active' && isBlocked) return false;
            if (statusFilter === 'blocked' && !isBlocked) return false;
            if (!q) return true;
            return (
                String(acc.id || '').toLowerCase().includes(q) ||
                String(acc.name || '').toLowerCase().includes(q) ||
                String(acc.email || '').toLowerCase().includes(q) ||
                String(acc.phone || '').toLowerCase().includes(q)
            );
        });
    }, [accounts, searchQuery, statusFilter]);

    const paginatedAccounts = filteredAccounts.slice(
        page * rowsPerPage,
        page * rowsPerPage + rowsPerPage
    );

    const openCreateDialog = () => {
        setDialog({
            open: true,
            editing: null,
            name: '',
            email: '',
            phone: '',
            password: '',
            showPassword: false,
            saving: false,
        });
    };

    const openEditDialog = (acc) => {
        setDialog({
            open: true,
            editing: acc,
            name: acc.name || '',
            email: acc.email || '',
            phone: acc.phone || '',
            password: '',
            showPassword: false,
            saving: false,
        });
    };

    const handleSave = async () => {
        const name = dialog.name.trim();
        const email = dialog.email.trim();
        const password = dialog.password.trim();

        if (!name || !email) {
            setSnackbar({ open: true, message: 'Name and email are required.', severity: 'error' });
            return;
        }
        if (!dialog.editing && password.length < 6) {
            setSnackbar({
                open: true,
                message: 'Password must be at least 6 characters.',
                severity: 'error',
            });
            return;
        }
        if (dialog.editing && password && password.length < 6) {
            setSnackbar({
                open: true,
                message: 'New password must be at least 6 characters.',
                severity: 'error',
            });
            return;
        }

        setDialog((prev) => ({ ...prev, saving: true }));
        try {
            const token = localStorage.getItem('token');
            const isEdit = Boolean(dialog.editing);
            const url = isEdit
                ? `${API_BASE_URL}/api/custom-accounts/${encodeURIComponent(dialog.editing.id)}`
                : `${API_BASE_URL}/api/custom-accounts/${category}/${encodeURIComponent(typeKey)}`;
            const res = await fetch(url, {
                method: isEdit ? 'PUT' : 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    name,
                    email,
                    phone: dialog.phone.trim(),
                    ...(password ? { password } : {}),
                }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.success) {
                throw new Error(json.message || 'Failed to save account');
            }
            setSnackbar({
                open: true,
                message: json.message || (isEdit ? 'Account updated' : 'Account created'),
                severity: 'success',
            });
            setDialog((prev) => ({ ...prev, open: false, saving: false }));
            fetchAccounts();
        } catch (err) {
            setSnackbar({ open: true, message: err.message, severity: 'error' });
            setDialog((prev) => ({ ...prev, saving: false }));
        }
    };

    const handleToggleStatus = async (acc) => {
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(
                `${API_BASE_URL}/api/custom-accounts/${encodeURIComponent(acc.id)}/status`,
                {
                    method: 'PATCH',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({}),
                }
            );
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.success) {
                throw new Error(json.message || 'Failed to update status');
            }
            setSnackbar({ open: true, message: json.message, severity: 'success' });
            fetchAccounts();
        } catch (err) {
            setSnackbar({ open: true, message: err.message, severity: 'error' });
        }
    };

    const handleDelete = async (acc) => {
        if (!window.confirm(`Delete account "${acc.name}" (${acc.email})? This cannot be undone.`)) {
            return;
        }
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(
                `${API_BASE_URL}/api/custom-accounts/${encodeURIComponent(acc.id)}`,
                {
                    method: 'DELETE',
                    headers: { Authorization: `Bearer ${token}` },
                }
            );
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.success) {
                throw new Error(json.message || 'Failed to delete account');
            }
            setSnackbar({ open: true, message: 'Account deleted', severity: 'success' });
            fetchAccounts();
        } catch (err) {
            setSnackbar({ open: true, message: err.message, severity: 'error' });
        }
    };

    const cardSx = {
        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
        color: 'var(--org-card-text, #0F172A)',
        borderRadius: '16px',
        border: '1px solid var(--org-card-border, #E2E8F0)',
        boxShadow: darkMode ? '0 4px 16px rgba(0, 0, 0, 0.24)' : '0 4px 16px rgba(15, 23, 42, 0.04)',
    };

    if (!typeDef) {
        return (
            <Box sx={{ p: 3 }}>
                <Paper elevation={0} sx={{ ...cardSx, p: 4, textAlign: 'center' }}>
                    <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                        Role Type Not Found
                    </Typography>
                    <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B', mb: 2 }}>
                        This custom {category} type may have been removed in Organization Settings.
                    </Typography>
                    <Button
                        variant="contained"
                        startIcon={<SettingsIcon />}
                        onClick={() => navigate('/super-admin/settings')}
                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                    >
                        Open Organization Settings
                    </Button>
                </Paper>
            </Box>
        );
    }

    const accentBg =
        category === 'admin'
            ? 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)'
            : 'linear-gradient(135deg, var(--org-secondary, #0D9488) 0%, #14B8A6 100%)';

    return (
        <Box sx={{ p: { xs: 2, sm: 3 }, minHeight: '100vh', backgroundColor: 'var(--org-page-bg, #F8FAFC)' }}>
            {/* Header Banner */}
            <Paper
                elevation={0}
                sx={{
                    ...cardSx,
                    p: { xs: 2.25, sm: 3 },
                    mb: 3,
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    alignItems: { xs: 'flex-start', sm: 'center' },
                    justifyContent: 'space-between',
                    gap: 2,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Box
                        sx={{
                            width: 52,
                            height: 52,
                            borderRadius: '14px',
                            background: accentBg,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                        }}
                    >
                        {category === 'admin' ? (
                            <AdminTypeIcon sx={{ color: '#FFFFFF', fontSize: 28 }} />
                        ) : (
                            <UserTypeIcon sx={{ color: '#FFFFFF', fontSize: 28 }} />
                        )}
                    </Box>
                    <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                            <Typography variant="h5" sx={{ fontWeight: 800 }}>
                                {typeDef.label}
                            </Typography>
                            <Chip
                                size="small"
                                label={category === 'admin' ? 'Custom Admin Type' : 'Custom User Type'}
                                sx={{ fontWeight: 700, borderRadius: '8px' }}
                            />
                        </Box>
                        <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B', mt: 0.25 }}>
                            {typeDef.description || `Manage ${typeDef.label} accounts and access`}
                        </Typography>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 1 }}>
                            {(typeDef.permissions || []).map((perm) => (
                                <Chip
                                    key={perm}
                                    size="small"
                                    variant="outlined"
                                    label={PERMISSION_LABEL_MAP[perm] || perm}
                                    sx={{ height: 22, fontSize: '0.72rem', fontWeight: 600 }}
                                />
                            ))}
                        </Box>
                    </Box>
                </Box>

                <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={openCreateDialog}
                    sx={{
                        background: accentBg,
                        color: '#FFFFFF',
                        borderRadius: '12px',
                        px: 3,
                        py: 1.25,
                        fontWeight: 700,
                        textTransform: 'none',
                        whiteSpace: 'nowrap',
                    }}
                >
                    Add {typeDef.label}
                </Button>
            </Paper>

            {/* Search & Filter */}
            <Paper elevation={0} sx={{ ...cardSx, p: 2.5, mb: 3 }}>
                <Grid container spacing={2} alignItems="center">
                    <Grid item xs={12} md={8}>
                        <TextField
                            fullWidth
                            size="small"
                            placeholder={`Search ${typeDef.label} by ID, name, email, or phone...`}
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value);
                                setPage(0);
                            }}
                            InputProps={{
                                startAdornment: (
                                    <SearchIcon sx={{ mr: 1, color: darkMode ? '#94A3B8' : '#64748B', fontSize: 20 }} />
                                ),
                                endAdornment: searchQuery ? (
                                    <IconButton size="small" onClick={() => setSearchQuery('')}>
                                        <ClearIcon fontSize="small" />
                                    </IconButton>
                                ) : null,
                                sx: {
                                    borderRadius: '12px',
                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                },
                            }}
                        />
                    </Grid>
                    <Grid item xs={12} md={4}>
                        <FormControl fullWidth size="small">
                            <InputLabel>Status</InputLabel>
                            <Select
                                label="Status"
                                value={statusFilter}
                                onChange={(e) => {
                                    setStatusFilter(e.target.value);
                                    setPage(0);
                                }}
                                sx={{
                                    borderRadius: '12px',
                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                }}
                            >
                                <MenuItem value="all">All Statuses</MenuItem>
                                <MenuItem value="active">Active</MenuItem>
                                <MenuItem value="blocked">Blocked</MenuItem>
                            </Select>
                        </FormControl>
                    </Grid>
                </Grid>
            </Paper>

            {/* Table */}
            <TableContainer component={Paper} elevation={0} sx={{ ...cardSx, overflowX: 'auto' }}>
                <Table size="medium">
                    <TableHead>
                        <TableRow>
                            {['ID', 'Full Name', 'Email', 'Phone', 'Status', 'Actions'].map((label) => (
                                <TableCell
                                    key={label}
                                    align={label === 'Actions' ? 'center' : 'left'}
                                    sx={{
                                        fontWeight: 700,
                                        fontSize: '0.82rem',
                                        textTransform: 'uppercase',
                                        whiteSpace: 'nowrap',
                                        color: darkMode ? '#CBD5E1' : '#334155',
                                        backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                    }}
                                >
                                    {label}
                                </TableCell>
                            ))}
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {loading ? (
                            <TableRow>
                                <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                                    <CircularProgress size={28} />
                                </TableCell>
                            </TableRow>
                        ) : paginatedAccounts.length === 0 ? (
                            <TableRow>
                                <TableCell
                                    colSpan={6}
                                    align="center"
                                    sx={{ py: 5, color: darkMode ? '#94A3B8' : '#64748B' }}
                                >
                                    No {typeDef.label} accounts yet. Click &ldquo;Add {typeDef.label}&rdquo; to create one.
                                </TableCell>
                            </TableRow>
                        ) : (
                            paginatedAccounts.map((acc) => {
                                const blocked = acc.status === 'blocked' || acc.status === 'inactive';
                                return (
                                    <TableRow key={acc.id} hover>
                                        <TableCell sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{acc.id}</TableCell>
                                        <TableCell>{acc.name}</TableCell>
                                        <TableCell>{acc.email}</TableCell>
                                        <TableCell>{acc.phone || '-'}</TableCell>
                                        <TableCell>
                                            <Chip
                                                size="small"
                                                label={blocked ? 'Blocked' : 'Active'}
                                                color={blocked ? 'error' : 'success'}
                                                sx={{ fontWeight: 600, borderRadius: '8px' }}
                                            />
                                        </TableCell>
                                        <TableCell align="center">
                                            <Box sx={{ display: 'flex', justifyContent: 'center', gap: 0.75 }}>
                                                <Tooltip title="Edit">
                                                    <IconButton size="small" color="primary" onClick={() => openEditDialog(acc)}>
                                                        <EditIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                <Tooltip title={blocked ? 'Unblock' : 'Block'}>
                                                    <IconButton
                                                        size="small"
                                                        color={blocked ? 'success' : 'warning'}
                                                        onClick={() => handleToggleStatus(acc)}
                                                    >
                                                        {blocked ? <UnblockIcon fontSize="small" /> : <BlockIcon fontSize="small" />}
                                                    </IconButton>
                                                </Tooltip>
                                                <Tooltip title="Delete">
                                                    <IconButton size="small" color="error" onClick={() => handleDelete(acc)}>
                                                        <DeleteIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            </Box>
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
                <TablePagination
                    rowsPerPageOptions={[5, 10, 25]}
                    component="div"
                    count={filteredAccounts.length}
                    rowsPerPage={rowsPerPage}
                    page={page}
                    onPageChange={(e, newPage) => setPage(newPage)}
                    onRowsPerPageChange={(e) => {
                        setRowsPerPage(parseInt(e.target.value, 10));
                        setPage(0);
                    }}
                />
            </TableContainer>

            {/* Create / Edit Account Dialog */}
            <Dialog
                open={dialog.open}
                onClose={() => !dialog.saving && setDialog((prev) => ({ ...prev, open: false }))}
                maxWidth="xs"
                fullWidth
                PaperProps={{
                    sx: {
                        borderRadius: '16px',
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        color: 'var(--org-card-text, #0F172A)',
                    },
                }}
            >
                <DialogTitle sx={{ fontWeight: 700 }}>
                    {dialog.editing ? `Edit ${typeDef.label}` : `Add ${typeDef.label}`}
                </DialogTitle>
                <DialogContent sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <TextField
                        autoFocus
                        fullWidth
                        size="small"
                        label="Full Name *"
                        value={dialog.name}
                        onChange={(e) => setDialog((prev) => ({ ...prev, name: e.target.value }))}
                    />
                    <TextField
                        fullWidth
                        size="small"
                        type="email"
                        label="Email Address *"
                        value={dialog.email}
                        onChange={(e) => setDialog((prev) => ({ ...prev, email: e.target.value }))}
                    />
                    <TextField
                        fullWidth
                        size="small"
                        label="Phone (Optional)"
                        value={dialog.phone}
                        onChange={(e) => setDialog((prev) => ({ ...prev, phone: e.target.value }))}
                    />
                    <TextField
                        fullWidth
                        size="small"
                        label={dialog.editing ? 'New Password (leave blank to keep current)' : 'Password *'}
                        type={dialog.showPassword ? 'text' : 'password'}
                        value={dialog.password}
                        onChange={(e) => setDialog((prev) => ({ ...prev, password: e.target.value }))}
                        InputProps={{
                            endAdornment: (
                                <InputAdornment position="end">
                                    <IconButton
                                        size="small"
                                        onClick={() =>
                                            setDialog((prev) => ({ ...prev, showPassword: !prev.showPassword }))
                                        }
                                    >
                                        {dialog.showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                                    </IconButton>
                                </InputAdornment>
                            ),
                        }}
                    />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
                    <Button
                        color="inherit"
                        disabled={dialog.saving}
                        onClick={() => setDialog((prev) => ({ ...prev, open: false }))}
                        sx={{ borderRadius: '10px', textTransform: 'none' }}
                    >
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        disabled={dialog.saving}
                        onClick={handleSave}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            background: 'var(--org-primary, #4F46E5)',
                        }}
                    >
                        {dialog.saving ? 'Saving...' : dialog.editing ? 'Save Changes' : 'Create Account'}
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={3500}
                onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Alert
                    severity={snackbar.severity}
                    variant="filled"
                    onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                    sx={{ borderRadius: '10px', fontWeight: 600 }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
};

export default CustomTypeUsers;
