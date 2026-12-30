import React, { useState, useEffect } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Box,
    Typography,
    Button,
    RadioGroup,
    FormControlLabel,
    Radio,
    TextField,
    Alert,
    CircularProgress,
    Chip,
    Divider,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
} from '@mui/material';
import {
    ShoppingCart as BuyIcon,
    CloudDownload as SoftcopyIcon,
    LocalShipping as TuteIcon,
    CheckCircle as CheckIcon,
    WhatsApp as WhatsAppIcon,
    AccountBalance as BankIcon,
    ContentCopy as CopyIcon,
    UploadFile as UploadSlipIcon,
    PictureAsPdf as PdfIcon,
    DeleteOutline as RemoveIcon,
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';

const API_BASE_URL = 'http://localhost:5000';

const formatSriLankanWhatsAppNumber = (raw) => {
    const digits = String(raw || '').replace(/[^\d]/g, '');
    if (!digits) return '';
    if (digits.startsWith('0') && digits.length === 10) return `94${digits.slice(1)}`;
    if (digits.startsWith('94') && digits.length >= 11) return digits;
    if (digits.length === 9 && digits.startsWith('7')) return `94${digits}`;
    return digits;
};

const BuyMaterialDialog = ({ open, onClose, material, section, onPurchased }) => {
    const { darkMode } = useThemeContext();
    const isSectionMode = Boolean(section && !material);
    const activeTarget = isSectionMode ? section : material;
    const targetClassId = activeTarget?.class_id || null;
    const [purchaseType, setPurchaseType] = useState('softcopy');
    const [paymentMethod, setPaymentMethod] = useState('online_card');
    const [paymentReference, setPaymentReference] = useState('');
    const [deliveryAddress, setDeliveryAddress] = useState('');
    const [contactPhone, setContactPhone] = useState('');
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [bankInfo, setBankInfo] = useState({
        accounts: [],
        whatsappContact: null,
    });
    const [copiedText, setCopiedText] = useState('');
    const [slipUploading, setSlipUploading] = useState(false);
    const [uploadedSlip, setUploadedSlip] = useState(null); // { path, name, url, rawFile }

    useEffect(() => {
        if (!open) return;
        setError('');
        setCopiedText('');
        setUploadedSlip(null);
        setSlipUploading(false);
        setPurchaseType('softcopy');
        setPaymentMethod('online_card');
        setPaymentReference('');
        setNotes('');

        // Pre-fill delivery address, phone, bank accounts & class WhatsApp number
        const loadProfileAndBankDefaults = async () => {
            try {
                const token = sessionStorage.getItem('token') || localStorage.getItem('token');
                const user = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}');
                if (!token || !user?.id) return;

                const classQuery = targetClassId ? `?class_id=${encodeURIComponent(targetClassId)}` : '';
                const [profileRes, bankRes] = await Promise.all([
                    fetch(`${API_BASE_URL}/api/students/profile/${encodeURIComponent(user.id)}`, {
                        headers: { Authorization: `Bearer ${token}` },
                    }).catch(() => null),
                    fetch(`${API_BASE_URL}/api/bank-accounts/for-student${classQuery}`, {
                        headers: { Authorization: `Bearer ${token}` },
                    }).catch(() => null),
                ]);

                if (profileRes && profileRes.ok) {
                    const profile = await profileRes.json();
                    const addrParts = [profile.street, profile.city, profile.district].filter(Boolean);
                    if (addrParts.length > 0) setDeliveryAddress(addrParts.join(', '));
                    if (profile.phone) setContactPhone(profile.phone);
                }

                if (bankRes && bankRes.ok) {
                    const bankJson = await bankRes.json();
                    const combinedAccounts = [
                        ...(Array.isArray(bankJson.institute_accounts) ? bankJson.institute_accounts : []),
                        ...(Array.isArray(bankJson.teacher_accounts) ? bankJson.teacher_accounts : []),
                    ];
                    setBankInfo({
                        accounts: combinedAccounts,
                        whatsappContact: bankJson.selected_class_whatsapp || null,
                    });
                }
            } catch {
                // optional prefill
            }
        };
        loadProfileAndBankDefaults();
    }, [open, targetClassId]);

    if (!activeTarget) return null;

    const targetTitle = isSectionMode ? (section.topic || `Section #${section.id}`) : material.title;
    const targetSubtitle = isSectionMode
        ? `Full Section Bundle · ${Array.isArray(section.materials) ? section.materials.length : 0} item(s) included`
        : (material.file_name || material.material_type);
    const price = Number(activeTarget.price || 0);
    const effectiveAccessMode =
        activeTarget.effective_access_mode === 'none'
            ? 'none'
            : activeTarget.effective_access_mode === 'view'
                ? 'view'
                : 'download';
    const isDownloadAllowed = effectiveAccessMode === 'download';
    const isAccessDisabled = effectiveAccessMode === 'none';

    const handleUploadSlipFile = async (file) => {
        if (!file) return;
        setError('');
        setSlipUploading(true);
        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const fd = new FormData();
            fd.append('file', file);
            const res = await fetch(`${API_BASE_URL}/api/materials/upload-bank-slip`, {
                method: 'POST',
                headers: token ? { Authorization: `Bearer ${token}` } : {},
                body: fd,
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.success) {
                throw new Error(json.message || 'Failed to upload bank slip PDF.');
            }
            setUploadedSlip({
                path: json.bank_slip_path,
                name: json.bank_slip_name || file.name,
                url: json.bank_slip_url || `${API_BASE_URL}${json.bank_slip_path}`,
                rawFile: file,
            });
        } catch (err) {
            setError(err.message || 'Failed to upload bank slip PDF.');
        } finally {
            setSlipUploading(false);
        }
    };

    const handleConfirmPurchase = async () => {
        setError('');
        if (purchaseType === 'printed_tute' && !deliveryAddress.trim()) {
            setError('Please enter your delivery address for the printed tute.');
            return;
        }

        try {
            setSubmitting(true);
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const endpoint = isSectionMode
                ? `${API_BASE_URL}/api/materials/sections/${section.id}/purchase`
                : `${API_BASE_URL}/api/materials/${material.id}/purchase`;
            const res = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    purchase_type: purchaseType,
                    payment_method: paymentMethod,
                    payment_reference: paymentReference.trim() || undefined,
                    bank_slip_path: uploadedSlip?.path || undefined,
                    bank_slip_name: uploadedSlip?.name || undefined,
                    delivery_address: purchaseType === 'printed_tute' ? deliveryAddress.trim() : undefined,
                    contact_phone: contactPhone.trim() || undefined,
                    notes: notes.trim() || undefined,
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) {
                throw new Error(data.message || 'Could not complete material purchase.');
            }
            if (onPurchased) {
                onPurchased(data);
            }
            onClose();
        } catch (err) {
            setError(err.message || 'Failed to complete purchase.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Dialog
            open={open}
            onClose={submitting ? undefined : onClose}
            maxWidth="sm"
            fullWidth
            PaperProps={{
                sx: {
                    borderRadius: '18px',
                    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                    color: darkMode ? '#F8FAFC' : '#0F172A',
                },
            }}
        >
            <DialogTitle sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 1.25 }}>
                <BuyIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                {isSectionMode ? 'Buy Class Section Bundle' : 'Buy Class Material'}
            </DialogTitle>
            <Divider />

            <DialogContent sx={{ pt: 2.5 }}>
                {/* Material Summary */}
                <Box
                    sx={{
                        p: 2,
                        borderRadius: '12px',
                        backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.55)' : '#F8FAFC',
                        border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.18)' : '#E2E8F0'}`,
                        mb: 2.5,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 1,
                    }}
                >
                    <Box>
                        <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                            {targetTitle}
                        </Typography>
                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                            {targetSubtitle}
                        </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                        <Chip
                            size="small"
                            label={
                                isAccessDisabled
                                    ? 'View & Download Disabled'
                                    : isDownloadAllowed
                                        ? 'View & Download'
                                        : 'View Only'
                            }
                            color={isAccessDisabled ? 'error' : isDownloadAllowed ? 'info' : 'warning'}
                            variant="outlined"
                            sx={{ fontWeight: 700 }}
                        />
                        <Chip
                            label={price > 0 ? `LKR ${price.toLocaleString()}` : 'Included / LKR 0'}
                            color={price > 0 ? 'primary' : 'success'}
                            sx={{ fontWeight: 800 }}
                        />
                    </Box>
                </Box>

                {error && (
                    <Alert severity="error" sx={{ mb: 2, borderRadius: '10px' }}>
                        {error}
                    </Alert>
                )}

                <Typography variant="caption" sx={{ fontWeight: 800, color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mb: 1 }}>
                    CHOOSE FORMAT
                </Typography>
                <RadioGroup
                    value={purchaseType}
                    onChange={(e) => setPurchaseType(e.target.value)}
                    sx={{ mb: 2 }}
                >
                    <Box
                        sx={{
                            p: 1.25,
                            mb: 1,
                            borderRadius: '10px',
                            border: `1px solid ${purchaseType === 'softcopy' ? 'var(--org-primary, #4F46E5)' : darkMode ? 'rgba(148,163,184,0.2)' : '#E2E8F0'}`,
                            backgroundColor: purchaseType === 'softcopy' ? (darkMode ? 'rgba(79,70,229,0.14)' : '#EEF2FF') : 'transparent',
                        }}
                    >
                        <FormControlLabel
                            value="softcopy"
                            control={<Radio size="small" />}
                            label={
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <SoftcopyIcon fontSize="small" color="primary" />
                                    <Box>
                                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                            {isAccessDisabled
                                                ? 'Digital Material (View & Download Currently Disabled)'
                                                : isDownloadAllowed
                                                    ? 'Digital Material (View & Download After Approval)'
                                                    : 'Digital Material (View Only After Approval)'}
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                            {isAccessDisabled
                                                ? 'Both digital viewing and downloading are currently disabled by your instructor/administrator'
                                                : isDownloadAllowed
                                                    ? 'Unlocks in-app viewing and direct PDF / file download once Sub-Admin approves'
                                                    : 'Unlocks in-app View Only access once Sub-Admin approves (downloading disabled)'}
                                        </Typography>
                                    </Box>
                                </Box>
                            }
                        />
                    </Box>
                    <Box
                        sx={{
                            p: 1.25,
                            borderRadius: '10px',
                            border: `1px solid ${purchaseType === 'printed_tute' ? 'var(--org-primary, #4F46E5)' : darkMode ? 'rgba(148,163,184,0.2)' : '#E2E8F0'}`,
                            backgroundColor: purchaseType === 'printed_tute' ? (darkMode ? 'rgba(79,70,229,0.14)' : '#EEF2FF') : 'transparent',
                        }}
                    >
                        <FormControlLabel
                            value="printed_tute"
                            control={<Radio size="small" />}
                            label={
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                    <TuteIcon fontSize="small" color="secondary" />
                                    <Box>
                                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                            {isAccessDisabled
                                                ? 'Order Printed Tute Only (Digital Access Disabled)'
                                                : isDownloadAllowed
                                                    ? 'Order Printed Tute (+ View & Download)'
                                                    : 'Order Printed Tute (+ Digital View Only)'}
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                            {isAccessDisabled
                                                ? 'Printed booklet delivered after Sub-Admin approval (digital view & download disabled)'
                                                : isDownloadAllowed
                                                    ? 'Printed booklet delivered & View + Download unlocked after Sub-Admin approval'
                                                    : 'Printed booklet delivered & in-app View Only unlocked after Sub-Admin approval'}
                                        </Typography>
                                    </Box>
                                </Box>
                            }
                        />
                    </Box>
                </RadioGroup>

                <FormControl fullWidth size="small" sx={{ mb: 2 }}>
                    <InputLabel>Payment Method</InputLabel>
                    <Select
                        value={paymentMethod}
                        label="Payment Method"
                        onChange={(e) => setPaymentMethod(e.target.value)}
                    >
                        <MenuItem value="online_card">Online Card Payment</MenuItem>
                        <MenuItem value="bank_transfer">Bank Transfer</MenuItem>
                    </Select>
                </FormControl>

                {paymentMethod === 'bank_transfer' && (
                    <Box sx={{ mb: 2 }}>
                        {/* Bank Account Numbers (if set by Super Admin / Teacher) */}
                        {bankInfo.accounts.length > 0 && (
                            <Box
                                sx={{
                                    p: 1.5,
                                    mb: 1.75,
                                    borderRadius: '12px',
                                    backgroundColor: darkMode ? 'rgba(15, 23, 42, 0.55)' : '#F8FAFC',
                                    border: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}`,
                                }}
                            >
                                <Typography variant="caption" sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 0.6, mb: 1, color: '#059669' }}>
                                    <BankIcon sx={{ fontSize: 16 }} /> BANK TRANSFER ACCOUNT DETAILS
                                </Typography>
                                {bankInfo.accounts.slice(0, 2).map((acc) => (
                                    <Box
                                        key={`${acc.owner_role}-${acc.id}`}
                                        sx={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            gap: 1,
                                            py: 0.5,
                                        }}
                                    >
                                        <Box>
                                            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block' }}>
                                                {acc.bank_name} {acc.branch ? `(${acc.branch})` : ''}
                                            </Typography>
                                            <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 800, color: '#059669' }}>
                                                {acc.account_number} · {acc.account_holder_name}
                                            </Typography>
                                        </Box>
                                        <Button
                                            size="small"
                                            startIcon={<CopyIcon sx={{ fontSize: 14 }} />}
                                            onClick={async () => {
                                                try {
                                                    await navigator.clipboard.writeText(acc.account_number);
                                                    setCopiedText(`Copied ${acc.account_number}`);
                                                    setTimeout(() => setCopiedText(''), 2500);
                                                } catch {}
                                            }}
                                            sx={{ textTransform: 'none', fontWeight: 700, minWidth: 0 }}
                                        >
                                            Copy
                                        </Button>
                                    </Box>
                                ))}
                                {copiedText && (
                                    <Typography variant="caption" color="success.main" sx={{ fontWeight: 700 }}>
                                        {copiedText}
                                    </Typography>
                                )}
                            </Box>
                        )}

                        {/* WhatsApp Bank Slip Transfer Card */}
                        {bankInfo.whatsappContact?.whatsapp_number ? (
                            <Box
                                sx={{
                                    p: 1.75,
                                    mb: 2,
                                    borderRadius: '12px',
                                    backgroundColor: darkMode ? 'rgba(37, 211, 102, 0.12)' : '#ECFDF5',
                                    border: '1.5px solid #25D366',
                                }}
                            >
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                        <WhatsAppIcon sx={{ color: '#16A34A', fontSize: 22 }} />
                                        <Box>
                                            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: darkMode ? '#86EFAC' : '#166534', lineHeight: 1.2 }}>
                                                Send Bank Slip via WhatsApp
                                            </Typography>
                                            <Typography variant="caption" sx={{ color: darkMode ? '#CBD5E1' : '#15803D', fontWeight: 600 }}>
                                                Class WhatsApp: {bankInfo.whatsappContact.whatsapp_number}
                                            </Typography>
                                        </Box>
                                    </Box>
                                    <Button
                                        variant="contained"
                                        size="small"
                                        startIcon={<WhatsAppIcon />}
                                        onClick={() => {
                                            const waDigits = formatSriLankanWhatsAppNumber(bankInfo.whatsappContact.whatsapp_number);
                                            const user = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}');
                                            const msgLines = [
                                                isSectionMode
                                                    ? `*Bank Slip Submission — Class Section Bundle*`
                                                    : `*Bank Slip Submission — Class Material*`,
                                                `Student: ${user.name || 'Student'} (${user.id || ''})`,
                                                `Class: ${bankInfo.whatsappContact.class_name || targetClassId || ''}`,
                                                `${isSectionMode ? 'Section' : 'Material'}: ${targetTitle}`,
                                                `Format: ${purchaseType === 'printed_tute' ? 'Printed Tute Pack + Digital' : 'Digital Access'}`,
                                                `Amount: LKR ${price.toLocaleString()}`,
                                                paymentReference.trim() ? `Reference: ${paymentReference.trim()}` : null,
                                                uploadedSlip?.url ? `Bank Slip PDF: ${uploadedSlip.url}` : null,
                                                purchaseType === 'printed_tute' && deliveryAddress.trim()
                                                    ? `Delivery Address: ${deliveryAddress.trim()}`
                                                    : null,
                                                notes.trim() ? `Notes: ${notes.trim()}` : null,
                                                ``,
                                                uploadedSlip?.url
                                                    ? `Bank slip PDF uploaded (${uploadedSlip.name}) and attached via link above.`
                                                    : `Please find my bank transfer slip attached below.`,
                                            ].filter((l) => l !== null);
                                            const fullMsg = msgLines.join('\n');

                                            // If browser supports native file sharing (e.g. mobile WhatsApp), share actual PDF file;
                                            // otherwise open WhatsApp Web directly with the pre-filled message + Slip PDF link
                                            if (
                                                uploadedSlip?.rawFile &&
                                                typeof navigator !== 'undefined' &&
                                                typeof navigator.canShare === 'function' &&
                                                navigator.canShare({ files: [uploadedSlip.rawFile] })
                                            ) {
                                                navigator
                                                    .share({
                                                        title: `Bank Slip — ${targetTitle}`,
                                                        text: fullMsg,
                                                        files: [uploadedSlip.rawFile],
                                                    })
                                                    .catch(() => {
                                                        window.open(
                                                            `https://wa.me/${waDigits}?text=${encodeURIComponent(fullMsg)}`,
                                                            '_blank',
                                                            'noopener,noreferrer'
                                                        );
                                                    });
                                                return;
                                            }

                                            window.open(
                                                `https://wa.me/${waDigits}?text=${encodeURIComponent(fullMsg)}`,
                                                '_blank',
                                                'noopener,noreferrer'
                                            );
                                        }}
                                        sx={{
                                            borderRadius: '10px',
                                            textTransform: 'none',
                                            fontWeight: 800,
                                            backgroundColor: '#25D366',
                                            color: '#FFFFFF',
                                            '&:hover': { backgroundColor: '#16A34A' },
                                        }}
                                    >
                                        Send Slip on WhatsApp
                                    </Button>
                                </Box>

                                {/* Upload Bank Slip PDF / Image */}
                                <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mt: 1.25, mb: 0.75 }}>
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        component="label"
                                        disabled={slipUploading}
                                        startIcon={slipUploading ? <CircularProgress size={14} /> : <UploadSlipIcon />}
                                        sx={{
                                            borderRadius: '8px',
                                            textTransform: 'none',
                                            fontWeight: 700,
                                            borderColor: '#16A34A',
                                            color: darkMode ? '#86EFAC' : '#15803D',
                                        }}
                                    >
                                        {slipUploading
                                            ? 'Uploading Slip...'
                                            : uploadedSlip
                                                ? 'Change Bank Slip PDF'
                                                : 'Attach Bank Slip (PDF / Image)'}
                                        <input
                                            type="file"
                                            accept=".pdf,application/pdf,image/*"
                                            hidden
                                            onChange={(e) => {
                                                const f = e.target.files?.[0];
                                                e.target.value = '';
                                                if (f) handleUploadSlipFile(f);
                                            }}
                                        />
                                    </Button>

                                    {uploadedSlip && (
                                        <Chip
                                            size="small"
                                            icon={<PdfIcon sx={{ fontSize: '16px !important' }} />}
                                            label={uploadedSlip.name}
                                            color="success"
                                            variant="filled"
                                            onClick={() => window.open(uploadedSlip.url, '_blank', 'noopener,noreferrer')}
                                            onDelete={() => setUploadedSlip(null)}
                                            deleteIcon={<RemoveIcon />}
                                            sx={{ fontWeight: 700, maxWidth: 260 }}
                                        />
                                    )}
                                </Box>

                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#166534', display: 'block' }}>
                                    Attach your Bank Slip PDF/photo here (saved to your order and included in the WhatsApp message), then click <strong>Send Slip on WhatsApp</strong> &amp; confirm below.
                                </Typography>
                            </Box>
                        ) : (
                            <Alert severity="info" sx={{ mb: 1.75, borderRadius: '10px', py: 0.5 }}>
                                Class WhatsApp number is not configured yet. Ask your Sub-Admin or Super Admin to add a WhatsApp number for this class, or enter your bank slip reference below.
                            </Alert>
                        )}

                        <TextField
                            fullWidth
                            size="small"
                            label="Bank Slip / Transfer Reference (Optional)"
                            value={paymentReference}
                            onChange={(e) => setPaymentReference(e.target.value)}
                        />
                    </Box>
                )}

                {purchaseType === 'printed_tute' && (
                    <>
                        <TextField
                            fullWidth
                            required
                            size="small"
                            label="Delivery Address"
                            multiline
                            minRows={2}
                            value={deliveryAddress}
                            onChange={(e) => setDeliveryAddress(e.target.value)}
                            sx={{ mb: 2 }}
                        />
                        <TextField
                            fullWidth
                            size="small"
                            label="Contact Phone"
                            value={contactPhone}
                            onChange={(e) => setContactPhone(e.target.value)}
                            sx={{ mb: 2 }}
                        />
                    </>
                )}

                <TextField
                    fullWidth
                    size="small"
                    label="Order Notes (Optional)"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                />
                <Alert severity={isAccessDisabled ? 'warning' : 'info'} sx={{ mt: 2, borderRadius: '10px', py: 0.5 }}>
                    <strong>Sub-Admin Verification Required:</strong>{' '}
                    {isAccessDisabled
                        ? 'Digital viewing and downloading are currently disabled for your student type. Your request will still be reviewed by Sub-Admin (e.g., for printed tute delivery or once digital access is enabled).'
                        : (
                            <>
                                Access is not granted automatically. A Sub-Admin will review your bank slip or payment and unlock{' '}
                                <strong>{isDownloadAllowed ? 'View & Download' : 'View Only'}</strong> access for this material.
                            </>
                        )}
                </Alert>
            </DialogContent>

            <DialogActions sx={{ px: 3, pb: 2.5 }}>
                <Button onClick={onClose} disabled={submitting} sx={{ textTransform: 'none', fontWeight: 600 }}>
                    Cancel
                </Button>
                <Button
                    variant="contained"
                    onClick={handleConfirmPurchase}
                    disabled={submitting || slipUploading}
                    startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : <CheckIcon />}
                    sx={{
                        borderRadius: '10px',
                        textTransform: 'none',
                        fontWeight: 700,
                        px: 3,
                        background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                    }}
                >
                    {submitting
                        ? 'Submitting Request...'
                        : price > 0
                            ? `Submit Request (LKR ${price.toLocaleString()})`
                            : 'Submit Request for Approval'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default BuyMaterialDialog;
