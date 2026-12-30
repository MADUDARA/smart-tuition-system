import React, { useState, useEffect, useCallback } from 'react';
import {
    Box,
    Typography,
    Card,
    CardContent,
    Button,
    Grid,
    Chip,
    Avatar,
    IconButton,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    FormControlLabel,
    Switch,
    Alert,
    CircularProgress,
    Tooltip,
    Divider,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
} from '@mui/material';
import {
    AccountBalance as BankIcon,
    Add as AddIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    ContentCopy as CopyIcon,
    Star as StarIcon,
    StarBorder as StarBorderIcon,
    Person as PersonIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';
import useRealtimeSync from '../hooks/useRealtimeSync';
import { getStoredAuthUser, getStoredAuthToken } from '../utils/teacherAdminPreferences';

const API_BASE_URL = 'http://localhost:5000';

const SRI_LANKAN_BANKS = [
    'Bank of Ceylon (BOC)',
    'Commercial Bank of Ceylon',
    'Sampath Bank',
    'Hatton National Bank (HNB)',
    "People's Bank",
    'Nations Trust Bank (NTB)',
    'Seylan Bank',
    'DFCC Bank',
    'National Development Bank (NDB)',
    'Pan Asia Bank',
    'National Savings Bank (NSB)',
    'Union Bank',
    'Cargills Bank',
    'Amana Bank',
    'Other',
];

const emptyForm = (defaultHolder = '') => ({
    bank_selection: '',
    custom_bank_name: '',
    account_holder_name: defaultHolder,
    account_number: '',
    branch: '',
    account_type: 'savings',
    is_primary: true,
    notes: '',
});

const BankAccountSettingsPanel = ({ onNotify }) => {
    const { darkMode } = useThemeContext();
    const currentUser = getStoredAuthUser();
    const isSuperAdmin = currentUser?.role === 'superAdmin' || currentUser?.role === 'super_admin';
    const isTeacher = currentUser?.role === 'teacher';

    const [accounts, setAccounts] = useState([]);
    const [teacherAccounts, setTeacherAccounts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [formError, setFormError] = useState('');
    const [form, setForm] = useState(() => emptyForm(currentUser?.name || ''));

    const loadBankAccounts = useCallback(async ({ silent = false } = {}) => {
        try {
            if (!silent) setLoading(true);
            const token = getStoredAuthToken();
            if (!token) return;
            const res = await fetch(`${API_BASE_URL}/api/bank-accounts/my`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) return;
            const data = await res.json();
            setAccounts(Array.isArray(data.accounts) ? data.accounts : []);
            setTeacherAccounts(Array.isArray(data.teacher_accounts) ? data.teacher_accounts : []);
        } catch (err) {
            console.error('Failed to load bank accounts:', err);
        } finally {
            if (!silent) setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadBankAccounts();
    }, [loadBankAccounts]);

    useRealtimeSync(['bank_accounts'], () => {
        loadBankAccounts({ silent: true });
    });

    const openAddDialog = () => {
        setEditingId(null);
        setFormError('');
        setForm({
            ...emptyForm(currentUser?.name || ''),
            is_primary: accounts.length === 0,
        });
        setDialogOpen(true);
    };

    const openEditDialog = (acc) => {
        const isKnown = SRI_LANKAN_BANKS.includes(acc.bank_name);
        setEditingId(acc.id);
        setFormError('');
        setForm({
            bank_selection: isKnown ? acc.bank_name : 'Other',
            custom_bank_name: isKnown ? '' : acc.bank_name || '',
            account_holder_name: acc.account_holder_name || '',
            account_number: acc.account_number || '',
            branch: acc.branch || '',
            account_type: acc.account_type || 'savings',
            is_primary: Boolean(acc.is_primary),
            notes: acc.notes || '',
        });
        setDialogOpen(true);
    };

    const handleCopy = async (text, label = 'Account number') => {
        try {
            await navigator.clipboard.writeText(String(text || ''));
            onNotify?.(`${label} copied to clipboard!`, 'success');
        } catch {
            onNotify?.('Unable to copy to clipboard', 'warning');
        }
    };

    const handleSave = async () => {
        setFormError('');
        const bankName =
            form.bank_selection === 'Other'
                ? form.custom_bank_name.trim()
                : form.bank_selection.trim();

        if (!bankName) {
            setFormError('Please select or enter a bank name.');
            return;
        }
        if (!form.account_holder_name.trim()) {
            setFormError('Please enter the account holder name.');
            return;
        }
        if (!form.account_number.trim() || form.account_number.trim().length < 5) {
            setFormError('Please enter a valid bank account number.');
            return;
        }

        try {
            setSaving(true);
            const token = getStoredAuthToken();
            const url = editingId
                ? `${API_BASE_URL}/api/bank-accounts/${editingId}`
                : `${API_BASE_URL}/api/bank-accounts`;
            const method = editingId ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    bank_name: bankName,
                    account_holder_name: form.account_holder_name.trim(),
                    account_number: form.account_number.trim(),
                    branch: form.branch.trim(),
                    account_type: form.account_type,
                    is_primary: form.is_primary,
                    notes: form.notes.trim(),
                }),
            });

            const json = await res.json().catch(() => ({}));
            if (!res.ok) {
                setFormError(json.message || 'Failed to save bank account.');
                return;
            }

            setDialogOpen(false);
            await loadBankAccounts({ silent: true });
            onNotify?.(
                editingId ? 'Bank account updated successfully!' : 'Bank account added successfully!',
                'success'
            );
        } catch (err) {
            setFormError(err.message || 'Failed to save bank account.');
        } finally {
            setSaving(false);
        }
    };

    const handleSetPrimary = async (acc) => {
        try {
            const token = getStoredAuthToken();
            const res = await fetch(`${API_BASE_URL}/api/bank-accounts/${acc.id}`, {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ is_primary: true }),
            });
            if (res.ok) {
                await loadBankAccounts({ silent: true });
                onNotify?.('Primary bank account updated!', 'success');
            }
        } catch {
            onNotify?.('Failed to update primary bank account', 'error');
        }
    };

    const handleDelete = async (acc) => {
        if (!window.confirm(`Remove bank account ${acc.bank_name} (${acc.account_number})?`)) return;
        try {
            const token = getStoredAuthToken();
            const res = await fetch(`${API_BASE_URL}/api/bank-accounts/${acc.id}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
                await loadBankAccounts({ silent: true });
                onNotify?.('Bank account removed.', 'info');
            }
        } catch {
            onNotify?.('Failed to delete bank account', 'error');
        }
    };

    if (!isSuperAdmin && !isTeacher) return null;

    return (
        <Box sx={{ mb: 4 }}>
            {/* Section Header */}
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    justifyContent: 'space-between',
                    alignItems: { xs: 'flex-start', sm: 'center' },
                    gap: 2,
                    mb: 2.5,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Avatar
                        sx={{
                            backgroundColor: darkMode ? 'rgba(16, 185, 129, 0.16)' : '#ECFDF5',
                            border: '2px solid #10B981',
                            width: 44,
                            height: 44,
                        }}
                    >
                        <BankIcon sx={{ color: '#10B981' }} />
                    </Avatar>
                    <Box>
                        <Typography
                            variant="h6"
                            sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A', lineHeight: 1.25 }}
                        >
                            {isSuperAdmin ? 'Institute Bank Account Settings' : 'My Bank Account Settings'}
                        </Typography>
                        <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                            {isSuperAdmin
                                ? 'Configure institute bank account numbers shown to students for bank transfers and manage teacher payout accounts'
                                : 'Set your bank account number for receiving tuition fee settlements and student bank transfers'}
                        </Typography>
                    </Box>
                </Box>

                <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={openAddDialog}
                    sx={{
                        borderRadius: '12px',
                        px: 2.25,
                        py: 1,
                        fontWeight: 700,
                        textTransform: 'none',
                        background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                        whiteSpace: 'nowrap',
                    }}
                >
                    Add Bank Account
                </Button>
            </Box>

            {/* Saved Own Bank Accounts */}
            <Card
                elevation={0}
                sx={{
                    background: darkMode
                        ? 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)'
                        : 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
                    border: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}`,
                    borderRadius: '16px',
                    boxShadow: darkMode ? '0 4px 20px rgba(0,0,0,0.28)' : '0 4px 20px rgba(15, 23, 42, 0.05)',
                }}
            >
                <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                    {loading ? (
                        <Box sx={{ py: 4, textAlign: 'center' }}>
                            <CircularProgress size={28} />
                        </Box>
                    ) : accounts.length === 0 ? (
                        <Box sx={{ py: 4, textAlign: 'center' }}>
                            <BankIcon sx={{ fontSize: 44, color: darkMode ? '#475569' : '#94A3B8', mb: 1 }} />
                            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: darkMode ? '#E2E8F0' : '#334155' }}>
                                No bank account added yet
                            </Typography>
                            <Typography variant="body2" sx={{ color: darkMode ? '#94A3B8' : '#64748B', mb: 2 }}>
                                {isSuperAdmin
                                    ? 'Add your institute bank account number so students can transfer tuition fees with 0% gateway fees.'
                                    : 'Add your bank account number so your institute and students know where to settle class fees.'}
                            </Typography>
                            <Button
                                variant="outlined"
                                startIcon={<AddIcon />}
                                onClick={openAddDialog}
                                sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                            >
                                Set Bank Account Number
                            </Button>
                        </Box>
                    ) : (
                        <Grid container spacing={2}>
                            {accounts.map((acc) => (
                                <Grid item xs={12} md={6} key={acc.id}>
                                    <Box
                                        sx={{
                                            p: 2.25,
                                            borderRadius: '14px',
                                            border: `1.5px solid ${
                                                acc.is_primary
                                                    ? '#10B981'
                                                    : darkMode
                                                        ? '#334155'
                                                        : '#E2E8F0'
                                            }`,
                                            backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.55)' : '#FFFFFF',
                                            height: '100%',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            justifyContent: 'space-between',
                                        }}
                                    >
                                        <Box>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1, mb: 1 }}>
                                                <Box>
                                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                                                        <Typography variant="subtitle1" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                                            {acc.bank_name}
                                                        </Typography>
                                                        {acc.is_primary && (
                                                            <Chip
                                                                icon={<StarIcon sx={{ fontSize: '14px !important' }} />}
                                                                label="Primary"
                                                                size="small"
                                                                color="success"
                                                                sx={{ height: 22, fontWeight: 700, fontSize: '0.72rem' }}
                                                            />
                                                        )}
                                                        <Chip
                                                            label={(acc.account_type || 'savings').toUpperCase()}
                                                            size="small"
                                                            variant="outlined"
                                                            sx={{ height: 22, fontSize: '0.68rem', fontWeight: 600 }}
                                                        />
                                                    </Box>
                                                    {acc.branch && (
                                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                            Branch: {acc.branch}
                                                        </Typography>
                                                    )}
                                                </Box>
                                                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                                    {!acc.is_primary && (
                                                        <Tooltip title="Set as Primary">
                                                            <IconButton size="small" onClick={() => handleSetPrimary(acc)}>
                                                                <StarBorderIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    )}
                                                    <Tooltip title="Edit">
                                                        <IconButton size="small" onClick={() => openEditDialog(acc)}>
                                                            <EditIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                    <Tooltip title="Delete">
                                                        <IconButton size="small" color="error" onClick={() => handleDelete(acc)}>
                                                            <DeleteIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                </Box>
                                            </Box>

                                            <Box
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    px: 1.5,
                                                    py: 1,
                                                    my: 1.25,
                                                    borderRadius: '10px',
                                                    backgroundColor: darkMode ? 'rgba(30, 41, 59, 0.9)' : '#F1F5F9',
                                                }}
                                            >
                                                <Box>
                                                    <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block', lineHeight: 1.1 }}>
                                                        Account Number
                                                    </Typography>
                                                    <Typography
                                                        variant="h6"
                                                        sx={{
                                                            fontFamily: 'monospace',
                                                            fontWeight: 800,
                                                            letterSpacing: 1,
                                                            color: darkMode ? '#F8FAFC' : '#0F172A',
                                                            fontSize: '1.05rem',
                                                        }}
                                                    >
                                                        {acc.account_number}
                                                    </Typography>
                                                </Box>
                                                <Tooltip title="Copy Account Number">
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => handleCopy(acc.account_number, 'Account number')}
                                                    >
                                                        <CopyIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                            </Box>

                                            <Typography variant="body2" sx={{ color: darkMode ? '#CBD5E1' : '#334155', fontWeight: 600 }}>
                                                Account Holder: {acc.account_holder_name}
                                            </Typography>
                                            {acc.notes && (
                                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mt: 0.5 }}>
                                                    Note: {acc.notes}
                                                </Typography>
                                            )}
                                        </Box>
                                    </Box>
                                </Grid>
                            ))}
                        </Grid>
                    )}

                    {/* Super Admin visibility of Teachers' saved bank accounts */}
                    {isSuperAdmin && teacherAccounts.length > 0 && (
                        <>
                            <Divider sx={{ my: 3 }} />
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                                <PersonIcon sx={{ color: '#6366F1', fontSize: 20 }} />
                                <Typography variant="subtitle1" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                    Teachers&apos; Bank Accounts ({teacherAccounts.length})
                                </Typography>
                            </Box>
                            <TableContainer>
                                <Table size="small">
                                    <TableHead>
                                        <TableRow>
                                            <TableCell sx={{ fontWeight: 700 }}>Teacher</TableCell>
                                            <TableCell sx={{ fontWeight: 700 }}>Bank & Branch</TableCell>
                                            <TableCell sx={{ fontWeight: 700 }}>Account Holder</TableCell>
                                            <TableCell sx={{ fontWeight: 700 }}>Account Number</TableCell>
                                            <TableCell sx={{ fontWeight: 700 }} align="right">Copy</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {teacherAccounts.map((tAcc) => (
                                            <TableRow key={tAcc.id}>
                                                <TableCell>
                                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                        {tAcc.owner_name || tAcc.user_id}
                                                    </Typography>
                                                    <Typography variant="caption" color="text.secondary">
                                                        {tAcc.owner_email || ''}
                                                    </Typography>
                                                </TableCell>
                                                <TableCell>
                                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                        {tAcc.bank_name}
                                                    </Typography>
                                                    {tAcc.branch && (
                                                        <Typography variant="caption" color="text.secondary">
                                                            {tAcc.branch}
                                                        </Typography>
                                                    )}
                                                </TableCell>
                                                <TableCell>{tAcc.account_holder_name}</TableCell>
                                                <TableCell sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                                                    {tAcc.account_number}
                                                    {tAcc.is_primary && (
                                                        <Chip label="Primary" size="small" color="success" sx={{ ml: 1, height: 18, fontSize: '0.65rem' }} />
                                                    )}
                                                </TableCell>
                                                <TableCell align="right">
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => handleCopy(tAcc.account_number, `${tAcc.owner_name || 'Teacher'} account number`)}
                                                    >
                                                        <CopyIcon fontSize="small" />
                                                    </IconButton>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </>
                    )}
                </CardContent>
            </Card>

            {/* Add / Edit Bank Account Dialog */}
            <Dialog
                open={dialogOpen}
                onClose={() => !saving && setDialogOpen(false)}
                maxWidth="sm"
                fullWidth
                PaperProps={{
                    sx: {
                        borderRadius: '16px',
                        backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                    },
                }}
            >
                <DialogTitle sx={{ fontWeight: 800, pb: 1.5, borderBottom: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}` }}>
                    {editingId ? 'Edit Bank Account' : 'Add Bank Account'}
                </DialogTitle>
                <DialogContent sx={{ pt: '24px !important', pb: 2 }}>
                    {formError && (
                        <Alert severity="error" sx={{ mb: 2, borderRadius: '10px' }}>
                            {formError}
                        </Alert>
                    )}
                    <Grid container spacing={2}>
                        <Grid item xs={12}>
                            <FormControl fullWidth>
                                <InputLabel id="bank-name-select-label">Bank Name *</InputLabel>
                                <Select
                                    labelId="bank-name-select-label"
                                    label="Bank Name *"
                                    value={form.bank_selection}
                                    onChange={(e) => setForm((prev) => ({ ...prev, bank_selection: e.target.value }))}
                                    sx={{ borderRadius: '10px' }}
                                >
                                    {SRI_LANKAN_BANKS.map((bank) => (
                                        <MenuItem key={bank} value={bank}>
                                            {bank}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        </Grid>
                        {form.bank_selection === 'Other' && (
                            <Grid item xs={12}>
                                <TextField
                                    fullWidth
                                    label="Enter Bank Name *"
                                    value={form.custom_bank_name}
                                    onChange={(e) => setForm((prev) => ({ ...prev, custom_bank_name: e.target.value }))}
                                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                                />
                            </Grid>
                        )}
                        <Grid item xs={12} sm={6}>
                            <TextField
                                fullWidth
                                label="Account Number *"
                                value={form.account_number}
                                onChange={(e) => setForm((prev) => ({ ...prev, account_number: e.target.value }))}
                                placeholder="e.g. 008456123987"
                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <TextField
                                fullWidth
                                label="Branch"
                                value={form.branch}
                                onChange={(e) => setForm((prev) => ({ ...prev, branch: e.target.value }))}
                                placeholder="e.g. Colombo Main / Kandy"
                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                            />
                        </Grid>
                        <Grid item xs={12} sm={7}>
                            <TextField
                                fullWidth
                                label="Account Holder Name *"
                                value={form.account_holder_name}
                                onChange={(e) => setForm((prev) => ({ ...prev, account_holder_name: e.target.value }))}
                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                            />
                        </Grid>
                        <Grid item xs={12} sm={5}>
                            <FormControl fullWidth>
                                <InputLabel id="account-type-label">Account Type</InputLabel>
                                <Select
                                    labelId="account-type-label"
                                    label="Account Type"
                                    value={form.account_type}
                                    onChange={(e) => setForm((prev) => ({ ...prev, account_type: e.target.value }))}
                                    sx={{ borderRadius: '10px' }}
                                >
                                    <MenuItem value="savings">Savings</MenuItem>
                                    <MenuItem value="current">Current</MenuItem>
                                    <MenuItem value="business">Business</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>
                        <Grid item xs={12}>
                            <TextField
                                fullWidth
                                multiline
                                rows={2}
                                label="Payment Instructions / Notes (Optional)"
                                value={form.notes}
                                onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                                placeholder="e.g. Mention your Student ID & Class Name as transfer reference"
                                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                            />
                        </Grid>
                        <Grid item xs={12}>
                            <FormControlLabel
                                control={
                                    <Switch
                                        checked={form.is_primary}
                                        onChange={(e) => setForm((prev) => ({ ...prev, is_primary: e.target.checked }))}
                                        color="success"
                                    />
                                }
                                label="Set as Primary Bank Account"
                            />
                        </Grid>
                    </Grid>
                </DialogContent>
                <DialogActions sx={{ px: 3, py: 2, borderTop: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}` }}>
                    <Button
                        onClick={() => setDialogOpen(false)}
                        disabled={saving}
                        sx={{ textTransform: 'none', fontWeight: 600 }}
                    >
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        onClick={handleSave}
                        disabled={saving}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            px: 3,
                            background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                        }}
                    >
                        {saving ? 'Saving...' : editingId ? 'Update Account' : 'Save Bank Account'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default BankAccountSettingsPanel;
