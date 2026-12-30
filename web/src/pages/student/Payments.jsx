import React, { useState, useEffect } from 'react';
import {
    Box,
    Typography,
    Card,
    CardContent,
    Button,
    Grid,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Chip,
    Avatar,
    Fade,
    Alert,
    CircularProgress,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Divider,
    useTheme,
    IconButton,
    Menu,
    ListItemIcon,
    ListItemText,
} from '@mui/material';
import {
    Payment as PaymentIcon,
    AccountBalance as BankIcon,
    CreditCard as CardIcon,
    Receipt as ReceiptIcon,
    History as HistoryIcon,
    Add as AddIcon,
    Download as DownloadIcon,
    Group as GroupIcon,
    CheckCircle as CheckCircleIcon,
    Pending as PendingIcon,
    Cancel as CancelIcon,
    MonetizationOn as MoneyIcon,
    MoreVert as MoreVertIcon,
    Share as ShareIcon,
    Email as EmailIcon,
    ContentCopy as CopyIcon,
    WhatsApp as WhatsAppIcon,
} from '@mui/icons-material';
import { loadStripe } from '@stripe/stripe-js';
import { Elements } from '@stripe/react-stripe-js';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import PortalPageHeader from '../../components/PortalPageHeader';
import { useOrganization } from '../../context/OrganizationContext';
import stripeService from '../../services/stripeService';
import payhereService, { ensurePayHereSdkLoaded } from '../../services/payhereService';
import StripePaymentForm from '../../components/StripePaymentForm';
import useRealtimeSync from '../../hooks/useRealtimeSync';

// Lazy-initialize Stripe only when the payment form is actually rendered
let _stripePromise = null;
const getStripePromise = () => {
    if (!_stripePromise) {
        const key = process.env.REACT_APP_STRIPE_PUBLISHABLE_KEY ||
            'pk_test_51RmtsZ08L1l5ipUZf4PhA2h35NrkFjM7LfgoDOQn47AaZv70uyj54SBM8wfsyGFpQ8DJneZo3krsDAUw9MHkpKKB005392hISO';
        _stripePromise = loadStripe(key);
    }
    return _stripePromise;
};

const Payments = () => {
    const { darkMode } = useThemeContext();
    const { settings: orgSettings } = useOrganization();
    const orgName = orgSettings.organizationName || 'Genesis';
    const orgTagline = orgSettings.organizationTagline || 'Smart Tuition System';
    const theme = useTheme();
    const [loading, setLoading] = useState(true);
    const [payments, setPayments] = useState([]);
    const [paymentSummary, setPaymentSummary] = useState(null);
    const [openPaymentDialog, setOpenPaymentDialog] = useState(false);
    const [paymentAmount, setPaymentAmount] = useState('');
    const [paymentDescription, setPaymentDescription] = useState('');
    const [selectedClass, setSelectedClass] = useState('');
    const [enrolledClasses, setEnrolledClasses] = useState([]);
    const [loadingClasses, setLoadingClasses] = useState(false);
    const [clientSecret, setClientSecret] = useState('');
    const [paymentIntentId, setPaymentIntentId] = useState('');
    const [error, setError] = useState('');
    const [paymentInProgress, setPaymentInProgress] = useState(false);
    const [menuAnchorEl, setMenuAnchorEl] = useState(null);
    const [selectedPayment, setSelectedPayment] = useState(null);
    const [freeCards, setFreeCards] = useState([]);
    const [paymentGateway, setPaymentGateway] = useState('payhere'); // 'payhere' | 'stripe'
    const [payhereConfig, setPayhereConfig] = useState({ configured: false, sandbox: true });
    const [successBanner, setSuccessBanner] = useState('');
    const [bankAccountsInfo, setBankAccountsInfo] = useState({
        institute_accounts: [],
        teacher_accounts: [],
        class_whatsapp_contacts: [],
    });

    useEffect(() => {
        loadPaymentHistory();
        loadEnrolledClasses();
        loadFreeCards();
        loadPayHereConfig();
        loadBankAccountsForStudent();
    }, []);

    const loadPayHereConfig = async () => {
        const cfg = await payhereService.getConfig();
        setPayhereConfig(cfg || { configured: false, sandbox: true });
    };

    const loadBankAccountsForStudent = async () => {
        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            if (!token) return;
            const res = await fetch('http://localhost:5000/api/bank-accounts/for-student', {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
                const json = await res.json();
                setBankAccountsInfo({
                    institute_accounts: Array.isArray(json.institute_accounts) ? json.institute_accounts : [],
                    teacher_accounts: Array.isArray(json.teacher_accounts) ? json.teacher_accounts : [],
                    class_whatsapp_contacts: Array.isArray(json.class_whatsapp_contacts) ? json.class_whatsapp_contacts : [],
                });
            }
        } catch (err) {
            console.warn('Could not load bank transfer accounts:', err);
        }
    };

    useRealtimeSync(['payments', 'free_cards', 'classes', 'enrollments', 'finance', 'bank_accounts'], () => {
        loadPaymentHistory({ silent: true });
        loadEnrolledClasses();
        loadFreeCards();
        loadBankAccountsForStudent();
    });

    const freeCardClassIds = new Set(freeCards.map((c) => String(c.class_id)));

    const loadFreeCards = async () => {
        try {
            const user = JSON.parse(localStorage.getItem('user') || '{}');
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            if (!user.id || !token) return;
            const response = await fetch(`http://localhost:5000/api/free-cards/student/${user.id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (response.ok) {
                const json = await response.json();
                setFreeCards(Array.isArray(json.data) ? json.data : []);
            }
        } catch (err) {
            console.error('Error loading free cards:', err);
        }
    };

    const loadPaymentHistory = async ({ silent = false } = {}) => {
        try {
            if (!silent) setLoading(true);
            setError('');
            const data = await stripeService.getPaymentHistory(1, 50);
            setPayments(data.payments || []);
            setPaymentSummary(data.summary || null);
        } catch (err) {
            console.error('Error loading payment history:', err);
            if (!silent) setError('Failed to load payment history');
            if (!silent) setPayments([]);
            if (!silent) setPaymentSummary(null);
        } finally {
            if (!silent) setLoading(false);
        }
    };

    const loadEnrolledClasses = async () => {
        try {
            setLoadingClasses(true);
            const user = JSON.parse(localStorage.getItem('user') || '{}');
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            
            if (!user.id || !token) {
                console.error('User not authenticated');
                return;
            }

            const response = await fetch(`http://localhost:5000/api/students/${user.id}/classes`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (response.ok) {
                const classes = await response.json();
                setEnrolledClasses(classes || []);
            } else {
                console.error('Failed to fetch enrolled classes');
            }
        } catch (err) {
            console.error('Error loading enrolled classes:', err);
        } finally {
            setLoadingClasses(false);
        }
    };

    const handleStartPayHerePayment = async () => {
        try {
            setPaymentInProgress(true);
            setError('');

            const amount = parseFloat(paymentAmount);
            if (!amount || amount < 50) {
                setError('Amount must be at least Rs. 50');
                return;
            }

            if (!paymentDescription.trim()) {
                setError('Payment description is required');
                return;
            }

            if (!selectedClass) {
                setError('Please select a class for this payment');
                return;
            }

            if (freeCardClassIds.has(String(selectedClass))) {
                setError('You have a free card for this class. No payment is needed.');
                return;
            }

            const initData = await payhereService.initiatePayment({
                amount,
                description: paymentDescription.trim(),
                class_id: selectedClass,
                currency: 'LKR',
            });

            const payhere = await ensurePayHereSdkLoaded();
            const orderId = initData.order_id;
            const isSandbox = Boolean(initData.sandbox);

            payhere.onCompleted = async (completedOrderId) => {
                const targetOrderId = completedOrderId || orderId;
                try {
                    if (isSandbox) {
                        await payhereService.confirmSandboxPayment(targetOrderId);
                    }
                    await loadPaymentHistory();
                    if (!isSandbox) {
                        // Allow PayHere server-to-server notify_url a moment to complete in Live Mode
                        setTimeout(() => loadPaymentHistory({ silent: true }), 2500);
                    }
                    setOpenPaymentDialog(false);
                    setPaymentAmount('');
                    setPaymentDescription('');
                    setSelectedClass('');
                    setError('');
                    setSuccessBanner(
                        `PayHere payment completed (Order #${targetOrderId}). Your payment summary has been updated.`
                    );
                    setTimeout(() => setSuccessBanner(''), 7000);
                } catch (confirmErr) {
                    console.error('Error finalizing PayHere payment:', confirmErr);
                    setError(confirmErr?.error || 'Payment completed on PayHere, refreshing history...');
                    await loadPaymentHistory();
                } finally {
                    setPaymentInProgress(false);
                }
            };

            payhere.onDismissed = async () => {
                await payhereService.cancelOrFailPayment(orderId, 'canceled', 'Student closed PayHere checkout');
                setPaymentInProgress(false);
            };

            payhere.onError = async (errMsg) => {
                await payhereService.cancelOrFailPayment(
                    orderId,
                    'failed',
                    typeof errMsg === 'string' ? errMsg : 'PayHere checkout error'
                );
                setError(typeof errMsg === 'string' ? `PayHere error: ${errMsg}` : 'PayHere payment failed. Please try again.');
                setPaymentInProgress(false);
                await loadPaymentHistory({ silent: true });
            };

            payhere.startPayment(initData.payment);
        } catch (err) {
            console.error('Error starting PayHere payment:', err);
            setError(err?.error || err?.message || 'Failed to start PayHere payment');
            setPaymentInProgress(false);
        }
    };

    const handleCreatePaymentIntent = async () => {
        try {
            setPaymentInProgress(true);
            setError('');
            
            const amount = parseFloat(paymentAmount);
            if (!amount || amount < 50) {
                setError('Amount must be at least Rs. 50');
                return;
            }

            if (!paymentDescription.trim()) {
                setError('Payment description is required');
                return;
            }

            if (!selectedClass) {
                setError('Please select a class for this payment');
                return;
            }

            if (freeCardClassIds.has(String(selectedClass))) {
                setError('You have a free card for this class. No payment is needed.');
                return;
            }

            // Get selected class details
            const selectedClassDetails = enrolledClasses.find(cls => cls.class_id === selectedClass);
            
            const result = await stripeService.createPaymentIntent(
                amount, 
                paymentDescription,
                {
                    type: 'tuition_payment',
                    class_id: selectedClass,
                    class_name: selectedClassDetails?.class_name || '',
                    subject: selectedClassDetails?.subject || '',
                    al_year: selectedClassDetails?.al_year || ''
                }
            );

            setClientSecret(result.clientSecret);
            setPaymentIntentId(result.paymentIntentId);
        } catch (err) {
            console.error('Error creating payment intent:', err);
            setError(err.error || 'Failed to create payment');
        } finally {
            setPaymentInProgress(false);
        }
    };

    const handlePaymentSuccess = async (paymentIntent) => {
        try {
            const intentIdToConfirm = paymentIntent?.id || paymentIntentId;
            if (intentIdToConfirm) {
                await stripeService.confirmPayment(intentIdToConfirm).catch((confirmErr) => {
                    console.warn('Payment confirm sync warning:', confirmErr);
                });
            }

            // Refresh payment history
            await loadPaymentHistory();
            
            // Reset form and close dialog
            setOpenPaymentDialog(false);
            setPaymentAmount('');
            setPaymentDescription('');
            setSelectedClass('');
            setClientSecret('');
            setPaymentIntentId('');
            
            // Show success message (could use a snackbar here)
            console.log('Payment successful:', paymentIntent);
        } catch (err) {
            console.error('Error handling payment success:', err);
        }
    };

    const handlePaymentError = (error) => {
        console.error('Payment error:', error);
        setError(error.message || 'Payment failed');
    };

    const resetPaymentDialog = () => {
        setOpenPaymentDialog(false);
        setPaymentAmount('');
        setPaymentDescription('');
        setSelectedClass('');
        setClientSecret('');
        setPaymentIntentId('');
        setError('');
        setPaymentInProgress(false);
    };

    const downloadReceipt = (payment) => {
        try {
            // Get current user info
            const userInfo = JSON.parse(localStorage.getItem('user') || '{}');
            
            // Format date
            const paymentDate = new Date(payment.date).toLocaleDateString('en-US', { 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
            
            const currentDate = new Date().toLocaleString();
            const receiptNumber = payment.reference || payment.id;
            const studentName = userInfo.name || 'Student User';
            const studentId = userInfo.id || 'N/A';
            const amount = (payment.amount / 100).toFixed(2);
            const status = payment.status.charAt(0).toUpperCase() + payment.status.slice(1);

            // Create receipt HTML content using string concatenation
            const receiptHTML = `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Payment Receipt</title>
    <style>
        body { 
            font-family: Arial, sans-serif; 
            max-width: 600px; 
            margin: 0 auto; 
            padding: 20px;
            background: #f8f9fa;
        }
        .receipt-container {
            background: white;
            padding: 30px;
            border-radius: 12px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
        }
        .header { 
            text-align: center; 
            border-bottom: 2px solid #22c55e; 
            padding-bottom: 20px; 
            margin-bottom: 30px;
        }
        .logo {
            font-size: 28px;
            font-weight: bold;
            color: #22c55e;
            margin-bottom: 10px;
        }
        .receipt-title { 
            font-size: 24px; 
            font-weight: bold; 
            color: #1e293b;
            text-align: center;
            margin: 20px 0;
        }
        .info-row { 
            display: flex; 
            justify-content: space-between; 
            margin: 12px 0; 
            padding: 8px 0;
            border-bottom: 1px solid #e2e8f0;
        }
        .label { 
            font-weight: 600; 
            color: #374151;
        }
        .value { 
            color: #1f2937;
        }
        .amount { 
            font-size: 20px; 
            font-weight: bold; 
            color: #22c55e;
        }
        .status {
            padding: 6px 12px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 600;
            text-transform: uppercase;
        }
        .status.completed {
            background: #dcfce7;
            color: #166534;
        }
        .status.pending {
            background: #fef3c7;
            color: #92400e;
        }
        .footer {
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #e2e8f0;
            text-align: center;
            color: #64748b;
            font-size: 12px;
        }
        .security-info {
            background: #f0f9ff;
            padding: 15px;
            border-radius: 8px;
            margin: 20px 0;
            border-left: 4px solid #0ea5e9;
        }
    </style>
</head>
<body>
    <div class="receipt-container">
        <div class="header">
                                    <div class="logo">🎓 ` + orgName + `</div>
            <div>` + orgTagline + ` - Payment Receipt</div>
        </div>
        
        <div class="receipt-title">Payment Receipt</div>
        
        <div class="info-row">
            <span class="label">Receipt Number:</span>
            <span class="value">#` + receiptNumber + `</span>
        </div>
        
        <div class="info-row">
            <span class="label">Date:</span>
            <span class="value">` + paymentDate + `</span>
        </div>
        
        <div class="info-row">
            <span class="label">Student Name:</span>
            <span class="value">` + studentName + `</span>
        </div>
        
        <div class="info-row">
            <span class="label">Student ID:</span>
            <span class="value">` + studentId + `</span>
        </div>
        
        <div class="info-row">
            <span class="label">Description:</span>
            <span class="value">` + payment.description + `</span>
        </div>
        
        <div class="info-row">
            <span class="label">Payment Method:</span>
            <span class="value">` + payment.method + ` (Secure)</span>
        </div>
        
        <div class="info-row">
            <span class="label">Status:</span>
            <span class="status ` + payment.status + `">` + status + `</span>
        </div>
        
        <div class="info-row" style="border-bottom: 2px solid #22c55e; margin-top: 20px; padding-bottom: 15px;">
            <span class="label" style="font-size: 18px;">Total Amount:</span>
            <span class="amount">Rs. ` + amount + `</span>
        </div>
        
        <div class="security-info">
            <strong>🔒 Security Information:</strong><br/>
            • Payment method: ` + (payment.method || 'Online Payment') + `<br/>
            • SSL encrypted & verified transaction<br/>
            • Official receipt recorded in ` + orgName + `<br/>
            • Transaction Reference: ` + (payment.reference || 'N/A') + `
        </div>
        
        <div class="footer">
                                    <p><strong>` + orgName + ` - ` + orgTagline + `</strong></p>
            <p>This is an official payment receipt. Please keep this for your records.</p>
            <p>For any queries, please contact support.</p>
            <p>Generated on: ` + currentDate + `</p>
        </div>
    </div>
</body>
</html>`;

            // Create and download the receipt
            const blob = new Blob([receiptHTML], { type: 'text/html' });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'Receipt_' + receiptNumber + '_' + new Date().toISOString().split('T')[0] + '.html';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);

            console.log('Receipt downloaded successfully');
            
        } catch (error) {
            console.error('Error downloading receipt:', error);
            setError('Failed to download receipt. Please try again.');
        }
    };

    const handleMenuOpen = (event, payment) => {
        setMenuAnchorEl(event.currentTarget);
        setSelectedPayment(payment);
    };

    const handleMenuClose = () => {
        setMenuAnchorEl(null);
        setSelectedPayment(null);
    };

    const handleDownloadFromMenu = () => {
        if (selectedPayment) {
            downloadReceipt(selectedPayment);
        }
        handleMenuClose();
    };

    const handleShareReceipt = async () => {
        if (!selectedPayment) return;

        try {
            const receiptText = `🎓 *${orgName} - Payment Receipt*

📧 Receipt Number: #${selectedPayment.reference || selectedPayment.id}
📅 Date: ${new Date(selectedPayment.date).toLocaleDateString()}
📝 Description: ${selectedPayment.description}
💰 Amount: Rs. ${(selectedPayment.amount / 100).toFixed(2)}
✅ Status: ${selectedPayment.status.charAt(0).toUpperCase() + selectedPayment.status.slice(1)}

This is an official payment receipt from ${orgName}.
_Thank you for your payment!_ 🙏`;

            // Check if native sharing is supported (mobile devices)
            if (navigator.share) {
                await navigator.share({
                    title: `Payment Receipt - ${orgName}`,
                    text: receiptText,
                });
                console.log('Receipt shared successfully');
            } else {
                // For desktop: try WhatsApp Web first, then fallback to clipboard
                const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(receiptText)}`;
                
                // Try to open WhatsApp
                const whatsappWindow = window.open(whatsappUrl, '_blank');
                
                if (whatsappWindow) {
                    console.log('Opening WhatsApp to share receipt');
                } else {
                    // If popup blocked, copy to clipboard
                    await navigator.clipboard.writeText(receiptText);
                    setError('Receipt copied to clipboard! You can now paste it anywhere.');
                    setTimeout(() => setError(''), 4000);
                }
            }
        } catch (error) {
            console.error('Error sharing receipt:', error);
            try {
                // Final fallback: copy to clipboard
                const simpleText = `Payment Receipt: Rs. ${(selectedPayment.amount / 100).toFixed(2)} - ${selectedPayment.description} (${new Date(selectedPayment.date).toLocaleDateString()})`;
                await navigator.clipboard.writeText(simpleText);
                setError('Receipt details copied to clipboard!');
                setTimeout(() => setError(''), 3000);
            } catch (clipboardError) {
                setError('Failed to share receipt. Please try again.');
            }
        }
        handleMenuClose();
    };

    const handleEmailToSubAdmin = async () => {
        if (!selectedPayment) return;

        try {
            setError('Sending receipt to Sub-Admin...');
            
            const response = await stripeService.sendReceiptToSubAdmin(selectedPayment.id, {
                studentName: JSON.parse(localStorage.getItem('user') || '{}').name || 'Student User',
                amount: selectedPayment.amount,
                description: selectedPayment.description,
                date: selectedPayment.date,
                reference: selectedPayment.reference || selectedPayment.id
            });

            if (response.success) {
                const summary = response.notifications?.summary;
                const emailsSent = summary?.emailsSent || 0;
                const notificationsCreated = summary?.notificationsCreated || 0;
                
                setError(`📧 Receipt sent successfully! Notified ${emailsSent} staff members and created ${notificationsCreated} notifications. ✅`);
                setTimeout(() => setError(''), 5000);
                
                // Reload payment history to show updated status
                await loadPaymentHistory();
            } else {
                setError('Failed to send receipt for approval. Please try again.');
                setTimeout(() => setError(''), 3000);
            }
        } catch (error) {
            console.error('Error sending receipt to Sub-Admin:', error);
            setError('Failed to send receipt to Sub-Admin. Please try again.');
            setTimeout(() => setError(''), 3000);
        }
        
        handleMenuClose();
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'completed':
                return 'success';
            case 'pending':
                return 'warning';
            case 'failed':
                return 'error';
            case 'awaiting_approval':
                return 'info';
            default:
                return 'default';
        }
    };

    const getStatusIcon = (status) => {
        switch (status) {
            case 'completed':
                return <CheckCircleIcon />;
            case 'pending':
                return <PendingIcon />;
            case 'failed':
                return <CancelIcon />;
            case 'awaiting_approval':
                return <EmailIcon />;
            default:
                return <PendingIcon />;
        }
    };

    const fallbackTotalPaid = payments
        .filter((p) => p.status === 'completed')
        .reduce((sum, p) => sum + ((p.amount || 0) / 100), 0);

    const fallbackPendingPayments = payments
        .filter((p) => p.status === 'pending' || p.status === 'awaiting_approval')
        .reduce((sum, p) => sum + ((p.amount || 0) / 100), 0);

    const totalPaid =
        paymentSummary && typeof paymentSummary.total_paid === 'number'
            ? paymentSummary.total_paid
            : fallbackTotalPaid;

    const pendingPayments =
        paymentSummary && typeof paymentSummary.total_pending === 'number'
            ? paymentSummary.total_pending
            : fallbackPendingPayments;

    const totalTransactions =
        paymentSummary && typeof paymentSummary.total_transactions === 'number'
            ? paymentSummary.total_transactions
            : payments.length;

    const unpaidClasses = Array.isArray(paymentSummary?.unpaid_classes)
        ? paymentSummary.unpaid_classes
        : [];

    const completedTransactionsCount =
        paymentSummary && typeof paymentSummary.completed_count === 'number'
            ? paymentSummary.completed_count
            : payments.filter((p) => p.status === 'completed').length;

    const handlePayUnpaidClass = (cls) => {
        setSelectedClass(cls.class_id);
        setPaymentAmount(String(cls.class_fees || ''));
        setPaymentDescription(
            `${cls.class_name || cls.subject} — ${cls.target_month_label || 'Monthly'} Tuition Fee`
        );
        setClientSecret('');
        setPaymentIntentId('');
        setError('');
        setPaymentInProgress(false);
        setOpenPaymentDialog(true);
    };

    return (
        <Box sx={{ width: '100%' }}>
            <Box sx={{ width: '100%', px: { xs: 2, md: 3 }, pb: 3 }}>
                <PortalPageHeader
                    icon={PaymentIcon}
                    title="Payments"
                    subtitle="Manage your tuition fees, free cards, and payment history"
                    actions={
                        <Button
                            variant="contained"
                            startIcon={<AddIcon />}
                            onClick={() => {
                                setPaymentAmount('');
                                setPaymentDescription('');
                                setSelectedClass('');
                                setClientSecret('');
                                setPaymentIntentId('');
                                setError('');
                                setPaymentInProgress(false);
                                setOpenPaymentDialog(true);
                            }}
                            sx={{
                                borderRadius: '12px',
                                px: 2.5,
                                py: 1,
                                fontWeight: 700,
                                textTransform: 'none',
                                background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                whiteSpace: 'nowrap',
                            }}
                        >
                            Make Payment
                        </Button>
                    }
                />

                {successBanner && (
                    <Alert
                        severity="success"
                        onClose={() => setSuccessBanner('')}
                        sx={{ mb: 3, borderRadius: '12px' }}
                    >
                        {successBanner}
                    </Alert>
                )}

                {freeCards.length > 0 && (
                    <Alert severity="success" sx={{ mb: 3, borderRadius: '12px' }}>
                        <strong>Free Card</strong> – you do not need to pay for:{' '}
                        {freeCards
                            .map((c) => c.class?.class_name || c.class?.subject || c.class_id)
                            .join(', ')}
                        . This lasts while the class is active.
                    </Alert>
                )}

                {unpaidClasses.length > 0 && (
                    <Alert
                        severity="warning"
                        sx={{ mb: 3, borderRadius: '12px', alignItems: 'center' }}
                        action={
                            <Button
                                color="warning"
                                variant="contained"
                                size="small"
                                onClick={() => handlePayUnpaidClass(unpaidClasses[0])}
                                sx={{ borderRadius: '8px', fontWeight: 700, textTransform: 'none', whiteSpace: 'nowrap' }}
                            >
                                Pay Now
                            </Button>
                        }
                    >
                        <strong>Pending Class Fees ({unpaidClasses[0]?.target_month_label || 'This Month'}):</strong>{' '}
                        {unpaidClasses
                            .map((c) => `${c.class_name} (Rs. ${Number(c.class_fees || 0).toLocaleString()})`)
                            .join(', ')}
                    </Alert>
                )}

                {(bankAccountsInfo.institute_accounts.length > 0 ||
                    bankAccountsInfo.teacher_accounts.length > 0 ||
                    bankAccountsInfo.class_whatsapp_contacts.length > 0) && (
                    <Paper
                        sx={{
                            p: 3,
                            mb: 4,
                            backgroundColor: darkMode ? '#1a1a1a' : '#fff',
                            borderRadius: '16px',
                            border: `1px solid ${darkMode ? '#334155' : '#D1FAE5'}`,
                        }}
                    >
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 2 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                                <BankIcon sx={{ color: '#10B981' }} />
                                <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                    Direct Bank Transfer Accounts (0% Gateway Fee)
                                </Typography>
                            </Box>
                            <Chip label="Zero Card Fee" size="small" color="success" sx={{ fontWeight: 700 }} />
                        </Box>
                        <Grid container spacing={2}>
                            {[
                                ...bankAccountsInfo.institute_accounts.map((a) => ({
                                    ...a,
                                    badgeLabel: 'Institute Account',
                                    badgeColor: 'primary',
                                })),
                                ...bankAccountsInfo.teacher_accounts.map((a) => ({
                                    ...a,
                                    badgeLabel: `Teacher: ${a.owner_name || 'Class Teacher'}`,
                                    badgeColor: 'secondary',
                                })),
                            ].map((acc) => (
                                <Grid item xs={12} md={6} key={`${acc.owner_role}-${acc.id}`}>
                                    <Box
                                        sx={{
                                            p: 2,
                                            borderRadius: '12px',
                                            border: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}`,
                                            backgroundColor: darkMode ? '#242424' : '#F8FAFC',
                                        }}
                                    >
                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75, flexWrap: 'wrap', gap: 0.5 }}>
                                            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: darkMode ? '#fff' : '#0F172A' }}>
                                                {acc.bank_name} {acc.branch ? `— ${acc.branch}` : ''}
                                            </Typography>
                                            <Chip label={acc.badgeLabel} size="small" color={acc.badgeColor} variant="outlined" sx={{ height: 22, fontWeight: 700, fontSize: '0.7rem' }} />
                                        </Box>
                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', my: 0.75 }}>
                                            <Typography
                                                variant="h6"
                                                sx={{
                                                    fontFamily: 'monospace',
                                                    fontWeight: 800,
                                                    letterSpacing: 0.8,
                                                    color: '#059669',
                                                    fontSize: '1.05rem',
                                                }}
                                            >
                                                {acc.account_number}
                                            </Typography>
                                            <Button
                                                size="small"
                                                startIcon={<CopyIcon fontSize="small" />}
                                                onClick={async () => {
                                                    try {
                                                        await navigator.clipboard.writeText(acc.account_number);
                                                        setSuccessBanner(`Copied ${acc.bank_name} account number (${acc.account_number})`);
                                                        setTimeout(() => setSuccessBanner(''), 4000);
                                                    } catch {}
                                                }}
                                                sx={{ textTransform: 'none', fontWeight: 700 }}
                                            >
                                                Copy
                                            </Button>
                                        </Box>
                                        <Typography variant="body2" sx={{ color: darkMode ? '#CBD5E1' : '#334155', fontWeight: 600 }}>
                                            Holder: {acc.account_holder_name}
                                        </Typography>
                                        {Array.isArray(acc.classes) && acc.classes.length > 0 && (
                                            <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mt: 0.25 }}>
                                                Classes: {acc.classes.join(', ')}
                                            </Typography>
                                        )}
                                        {acc.notes && (
                                            <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mt: 0.25 }}>
                                                Note: {acc.notes}
                                            </Typography>
                                        )}
                                    </Box>
                                </Grid>
                            ))}
                        </Grid>

                        {bankAccountsInfo.class_whatsapp_contacts.length > 0 && (
                            <Box sx={{ mt: 2.5, pt: 2, borderTop: `1px solid ${darkMode ? '#334155' : '#E2E8F0'}` }}>
                                <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.25, display: 'flex', alignItems: 'center', gap: 0.75, color: '#16A34A' }}>
                                    <WhatsAppIcon fontSize="small" /> Send Bank Transfer Slip via WhatsApp
                                </Typography>
                                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.25 }}>
                                    {bankAccountsInfo.class_whatsapp_contacts.map((contact) => {
                                        const digits = String(contact.whatsapp_number || '').replace(/[^\d]/g, '');
                                        const waNumber =
                                            digits.startsWith('0') && digits.length === 10
                                                ? `94${digits.slice(1)}`
                                                : digits.length === 9 && digits.startsWith('7')
                                                    ? `94${digits}`
                                                    : digits;
                                        return (
                                            <Button
                                                key={contact.class_id}
                                                variant="contained"
                                                size="small"
                                                startIcon={<WhatsAppIcon />}
                                                onClick={() => {
                                                    const user = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}');
                                                    const monthLabel = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                                                    const msg = [
                                                        `*Bank Slip Submission — Tuition Fee*`,
                                                        `Student: ${user.name || 'Student'} (${user.id || ''})`,
                                                        `Class: ${contact.class_name}`,
                                                        `Month: ${monthLabel}`,
                                                        ``,
                                                        `Please find my bank transfer slip attached below.`,
                                                    ].join('\n');
                                                    window.open(
                                                        `https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`,
                                                        '_blank',
                                                        'noopener,noreferrer'
                                                    );
                                                }}
                                                sx={{
                                                    borderRadius: '10px',
                                                    textTransform: 'none',
                                                    fontWeight: 700,
                                                    backgroundColor: '#25D366',
                                                    '&:hover': { backgroundColor: '#16A34A' },
                                                }}
                                            >
                                                {contact.class_name} ({contact.whatsapp_number})
                                            </Button>
                                        );
                                    })}
                                </Box>
                            </Box>
                        )}
                    </Paper>
                )}

                {/* Test Cards Information Panel */}
                <Paper sx={{ 
                    p: 3, 
                    mb: 4,
                    backgroundColor: darkMode ? '#1a1a1a' : '#fff',
                    borderRadius: '16px',
                    border: `2px solid ${darkMode ? '#333' : '#e3f2fd'}`,
                    background: darkMode 
                        ? 'linear-gradient(145deg, #1e1e1e 0%, #2a2a2a 100%)'
                        : 'linear-gradient(145deg, #e3f2fd 0%, #ffffff 100%)',
                }}>
                    <Typography variant="h6" sx={{ 
                        color: darkMode ? '#ffffff' : '#1976d2', 
                        fontWeight: 600,
                        mb: 2,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1
                    }}>
                        🧪 Demo Payment Testing
                    </Typography>
                    <Typography variant="body2" sx={{ 
                        color: darkMode ? '#b0b0b0' : '#546e7a',
                        mb: 3
                    }}>
                        Use these test card numbers to try different payment scenarios safely
                    </Typography>
                    
                    <Grid container spacing={2}>
                        <Grid item xs={12} md={4}>
                            <Box sx={{ 
                                p: 2, 
                                backgroundColor: darkMode ? '#2a2a2a' : '#ffffff',
                                borderRadius: 2,
                                border: '2px solid #4caf50',
                                textAlign: 'center'
                            }}>
                                <Typography variant="subtitle2" sx={{ 
                                    color: '#4caf50',
                                    fontWeight: 600,
                                    mb: 1
                                }}>
                                    ✅ Success Payment
                                </Typography>
                                <Typography variant="h6" sx={{ 
                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                    fontFamily: 'monospace',
                                    fontSize: '1rem',
                                    letterSpacing: 1
                                }}>
                                    4242 4242 4242 4242
                                </Typography>
                                <Typography variant="caption" sx={{ 
                                    color: darkMode ? '#b0b0b0' : '#546e7a'
                                }}>
                                    Always succeeds
                                </Typography>
                            </Box>
                        </Grid>
                        
                        <Grid item xs={12} md={4}>
                            <Box sx={{ 
                                p: 2, 
                                backgroundColor: darkMode ? '#2a2a2a' : '#ffffff',
                                borderRadius: 2,
                                border: '2px solid #f44336',
                                textAlign: 'center'
                            }}>
                                <Typography variant="subtitle2" sx={{ 
                                    color: '#f44336',
                                    fontWeight: 600,
                                    mb: 1
                                }}>
                                    ❌ Decline Payment
                                </Typography>
                                <Typography variant="h6" sx={{ 
                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                    fontFamily: 'monospace',
                                    fontSize: '1rem',
                                    letterSpacing: 1
                                }}>
                                    4000 0000 0000 0002
                                </Typography>
                                <Typography variant="caption" sx={{ 
                                    color: darkMode ? '#b0b0b0' : '#546e7a'
                                }}>
                                    Generic decline
                                </Typography>
                            </Box>
                        </Grid>
                        
                        <Grid item xs={12} md={4}>
                            <Box sx={{ 
                                p: 2, 
                                backgroundColor: darkMode ? '#2a2a2a' : '#ffffff',
                                borderRadius: 2,
                                border: '2px solid #ff9800',
                                textAlign: 'center'
                            }}>
                                <Typography variant="subtitle2" sx={{ 
                                    color: '#ff9800',
                                    fontWeight: 600,
                                    mb: 1
                                }}>
                                    💳 Card Details
                                </Typography>
                                <Typography variant="body2" sx={{ 
                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                    mb: 0.5
                                }}>
                                    <strong>Expiry:</strong> 12/34
                                </Typography>
                                <Typography variant="body2" sx={{ 
                                    color: darkMode ? '#ffffff' : '#2c3e50'
                                }}>
                                    <strong>CVC:</strong> 123
                                </Typography>
                                <Typography variant="caption" sx={{ 
                                    color: darkMode ? '#b0b0b0' : '#546e7a'
                                }}>
                                    Any future date & 3 digits
                                </Typography>
                            </Box>
                        </Grid>
                    </Grid>
                    
                    <Box sx={{ 
                        mt: 3, 
                        p: 2, 
                        backgroundColor: darkMode ? '#2a2a2a' : '#f8f9fa',
                        borderRadius: 2,
                        border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`
                    }}>
                        <Typography variant="body2" sx={{ 
                            color: darkMode ? '#b0b0b0' : '#546e7a',
                            textAlign: 'center'
                        }}>
                            💡 <strong>Pro Tip:</strong> These are test cards - no real money is charged. 
                            Perfect for testing your payment flow safely!
                        </Typography>
                    </Box>
                </Paper>

                {/* Payment Summary Cards */}
                <Grid container spacing={3} sx={{ mb: 4 }}>
                    <Grid item xs={12} sm={6} md={4}>
                        <Card sx={{ 
                            backgroundColor: darkMode ? '#1a1a1a' : '#fff',
                            borderRadius: '16px',
                            border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                            borderLeft: `4px solid ${theme.palette.success.main}`,
                            height: '100%',
                        }}>
                            <CardContent>
                                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                    <Avatar sx={{ 
                                        backgroundColor: `${theme.palette.success.main}15`,
                                        mr: 2,
                                        border: `2px solid ${theme.palette.success.main}`,
                                    }}>
                                        <CheckCircleIcon sx={{ color: theme.palette.success.main }} />
                                    </Avatar>
                                    <Box>
                                        <Typography variant="h6" sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                                            Total Paid
                                        </Typography>
                                        <Typography variant="h4" sx={{ color: theme.palette.success.main, fontWeight: 'bold' }}>
                                            Rs. {Number(totalPaid || 0).toLocaleString()}
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94a3b8' : '#64748b' }}>
                                            {completedTransactionsCount} completed {completedTransactionsCount === 1 ? 'payment' : 'payments'}
                                        </Typography>
                                    </Box>
                                </Box>
                            </CardContent>
                        </Card>
                    </Grid>
                    
                    <Grid item xs={12} sm={6} md={4}>
                        <Card sx={{ 
                            backgroundColor: darkMode ? '#1a1a1a' : '#fff',
                            borderRadius: '16px',
                            border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                            borderLeft: `4px solid ${theme.palette.warning.main}`,
                            height: '100%',
                        }}>
                            <CardContent>
                                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                    <Avatar sx={{ 
                                        backgroundColor: `${theme.palette.warning.main}15`,
                                        mr: 2,
                                        border: `2px solid ${theme.palette.warning.main}`,
                                    }}>
                                        <PendingIcon sx={{ color: theme.palette.warning.main }} />
                                    </Avatar>
                                    <Box>
                                        <Typography variant="h6" sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                                            Pending
                                        </Typography>
                                        <Typography variant="h4" sx={{ color: theme.palette.warning.main, fontWeight: 'bold' }}>
                                            Rs. {Number(pendingPayments || 0).toLocaleString()}
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94a3b8' : '#64748b' }}>
                                            {unpaidClasses.length > 0
                                                ? `${unpaidClasses.length} unpaid ${unpaidClasses.length === 1 ? 'class' : 'classes'} this month`
                                                : pendingPayments > 0
                                                    ? 'Awaiting confirmation / approval'
                                                    : 'All class fees up to date'}
                                        </Typography>
                                    </Box>
                                </Box>
                            </CardContent>
                        </Card>
                    </Grid>
                    
                    <Grid item xs={12} sm={6} md={4}>
                        <Card sx={{ 
                            backgroundColor: darkMode ? '#1a1a1a' : '#fff',
                            borderRadius: '16px',
                            border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                            borderLeft: `4px solid ${theme.palette.primary.main}`,
                            height: '100%',
                        }}>
                            <CardContent>
                                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                                    <Avatar sx={{ 
                                        backgroundColor: `${theme.palette.primary.main}15`,
                                        mr: 2,
                                        border: `2px solid ${theme.palette.primary.main}`,
                                    }}>
                                        <HistoryIcon sx={{ color: theme.palette.primary.main }} />
                                    </Avatar>
                                    <Box>
                                        <Typography variant="h6" sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                                            Total Transactions
                                        </Typography>
                                        <Typography variant="h4" sx={{ color: theme.palette.primary.main, fontWeight: 'bold' }}>
                                            {totalTransactions}
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: darkMode ? '#94a3b8' : '#64748b' }}>
                                            Online, cash, bank & material payments
                                        </Typography>
                                    </Box>
                                </Box>
                            </CardContent>
                        </Card>
                    </Grid>
                </Grid>

                {/* Payment History */}
                <Paper sx={{ 
                    backgroundColor: darkMode ? '#1a1a1a' : '#fff',
                    borderRadius: '16px',
                    border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                    overflow: 'hidden'
                }}>
                    <Box sx={{ p: 3, borderBottom: `1px solid ${darkMode ? '#333' : '#e0e0e0'}` }}>
                        <Typography variant="h5" sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                            Payment History
                        </Typography>
                    </Box>
                    
                    {loading ? (
                        <Box sx={{ p: 4, textAlign: 'center' }}>
                            <CircularProgress />
                            <Typography sx={{ mt: 2, color: 'text.secondary' }}>
                                Loading payment history...
                            </Typography>
                        </Box>
                    ) : payments.length === 0 ? (
                        <Box sx={{ p: 4, textAlign: 'center' }}>
                            <PaymentIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
                            <Typography variant="h6" color="text.secondary" gutterBottom>
                                No payments found
                            </Typography>
                            <Typography color="text.secondary">
                                You haven't made any payments yet.
                                </Typography>
                        </Box>
                            ) : (
                        <TableContainer>
                                    <Table>
                                        <TableHead>
                                            <TableRow>
                                        <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                                            Date
                                        </TableCell>
                                        <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                                            Description
                                        </TableCell>
                                        <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                                            Amount
                                        </TableCell>
                                        <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                                            Method
                                        </TableCell>
                                        <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                                            Status
                                        </TableCell>
                                        <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                                            Actions
                                        </TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                    {payments.map((payment) => (
                                        <TableRow 
                                            key={payment.id}
                                            sx={{
                                                '&:hover': {
                                                    backgroundColor: darkMode ? '#333' : '#f5f5f5',
                                                }
                                            }}
                                        >
                                            <TableCell sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                                                {new Date(payment.date).toLocaleDateString()}
                                            </TableCell>
                                            <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50' }}>
                                                {payment.description}
                                            </TableCell>
                                            <TableCell sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                                                Rs. {(payment.amount / 100).toFixed(2)}
                                            </TableCell>
                                            <TableCell sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                                                {payment.method}
                                            </TableCell>
                                                    <TableCell>
                                                        <Chip
                                                    icon={getStatusIcon(payment.status)}
                                                    label={payment.status.charAt(0).toUpperCase() + payment.status.slice(1)}
                                                    color={getStatusColor(payment.status)}
                                                            size="small"
                                                    variant="filled"
                                                        />
                                                    </TableCell>
                                                    <TableCell>
                                                        <IconButton
                                                            size="small"
                                                            onClick={(event) => handleMenuOpen(event, payment)}
                                                            sx={{ 
                                                                color: theme.palette.primary.main,
                                                                '&:hover': {
                                                                    backgroundColor: darkMode ? 'rgba(25, 118, 210, 0.1)' : 'rgba(25, 118, 210, 0.04)',
                                                                }
                                                            }}
                                                        >
                                                            <MoreVertIcon />
                                                        </IconButton>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                            )}
                </Paper>

                {/* Actions Menu */}
                <Menu
                    anchorEl={menuAnchorEl}
                    open={Boolean(menuAnchorEl)}
                    onClose={handleMenuClose}
                    PaperProps={{
                        sx: {
                            backgroundColor: darkMode ? '#2d2d2d' : '#fff',
                            borderRadius: '12px',
                            boxShadow: darkMode 
                                ? '0 8px 32px rgba(0,0,0,0.4)' 
                                : '0 8px 32px rgba(0,0,0,0.1)',
                            minWidth: '160px',
                        }
                    }}
                >
                    <MenuItem 
                        onClick={handleDownloadFromMenu}
                        sx={{
                            color: darkMode ? '#ffffff' : '#1e293b',
                            '&:hover': {
                                backgroundColor: darkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.04)',
                            }
                        }}
                    >
                        <ListItemIcon sx={{ color: 'inherit' }}>
                            <DownloadIcon fontSize="small" />
                        </ListItemIcon>
                        <ListItemText>Download Receipt</ListItemText>
                    </MenuItem>
                    <MenuItem 
                        onClick={handleShareReceipt}
                        sx={{
                            color: darkMode ? '#ffffff' : '#1e293b',
                            '&:hover': {
                                backgroundColor: darkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.04)',
                            }
                        }}
                    >
                        <ListItemIcon sx={{ color: 'inherit' }}>
                            <ShareIcon fontSize="small" />
                        </ListItemIcon>
                        <ListItemText>Share Receipt</ListItemText>
                    </MenuItem>
                    {selectedPayment?.source === 'stripe' && (
                        <MenuItem 
                            onClick={handleEmailToSubAdmin}
                            sx={{
                                color: darkMode ? '#ffffff' : '#1e293b',
                                '&:hover': {
                                    backgroundColor: darkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.04)',
                                }
                            }}
                        >
                            <ListItemIcon sx={{ color: 'inherit' }}>
                                <EmailIcon fontSize="small" />
                            </ListItemIcon>
                            <ListItemText>Email to Sub-Admin</ListItemText>
                        </MenuItem>
                    )}
                </Menu>

                {/* Make Payment Dialog */}
                <Dialog 
                    open={openPaymentDialog} 
                    onClose={resetPaymentDialog}
                    maxWidth="md"
                    fullWidth
                    PaperProps={{
                        sx: {
                            backgroundColor: darkMode ? '#1a1a1a' : '#fff',
                            borderRadius: '16px',
                        }
                    }}
                >
                    <DialogTitle sx={{ 
                        background: darkMode 
                            ? 'linear-gradient(135deg, #1e293b 0%, #334155 100%)' 
                            : 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)',
                        borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.2)' : '#e2e8f0'}`,
                        px: 3,
                        py: 2.5,
                        position: 'relative',
                        overflow: 'hidden'
                    }}>
                        {/* Background decoration */}
                        <Box sx={{
                            position: 'absolute',
                            top: -28,
                            right: -28,
                            width: 96,
                            height: 96,
                            borderRadius: '50%',
                            background: 'rgba(34, 197, 94, 0.1)',
                            pointerEvents: 'none',
                            zIndex: 0
                        }} />
                        
                        <Box sx={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            gap: 2,
                            position: 'relative',
                            zIndex: 1
                        }}>
                            <Box sx={{
                                width: 48,
                                height: 48,
                                borderRadius: '12px',
                                background: darkMode 
                                    ? 'linear-gradient(45deg, #22c55e, #16a34a)' 
                                    : 'linear-gradient(45deg, #22c55e, #16a34a)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: '0 4px 12px rgba(34, 197, 94, 0.3)'
                            }}>
                                <PaymentIcon sx={{ color: 'white', fontSize: '24px' }} />
                            </Box>
                            <Box>
                                <Typography variant="h5" sx={{ 
                                    color: darkMode ? '#ffffff' : '#1e293b',
                                    fontWeight: 700,
                                    mb: 0.5
                                }}>
                                    Secure Payment
                                </Typography>
                                <Typography variant="body2" sx={{ 
                                    color: darkMode ? '#94a3b8' : '#64748b',
                                    fontWeight: 500
                                }}>
                                    {paymentGateway === 'payhere'
                                        ? `PayHere Sri Lanka • Visa / Mastercard Debit & Credit (${payhereConfig.sandbox ? 'Sandbox' : 'Live'})`
                                        : 'Powered by Stripe • SSL Encrypted'}
                                </Typography>
                            </Box>
                        </Box>
                    </DialogTitle>
                    
                    <DialogContent sx={{ px: 3, pb: 3, pt: '24px !important' }}>
                        {error && (
                            <Alert severity="error" sx={{ mb: 2.5, borderRadius: '10px' }}>
                                {error}
                            </Alert>
                        )}
                        
                        {!clientSecret ? (
                            // Payment setup form
                            <Grid container spacing={2.5}>
                                <Grid item xs={12}>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            display: 'block',
                                            mb: 1,
                                            fontWeight: 700,
                                            color: darkMode ? '#94a3b8' : '#475569',
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.04em',
                                        }}
                                    >
                                        Payment Gateway
                                    </Typography>
                                    <Grid container spacing={1.5}>
                                        <Grid item xs={12} sm={6}>
                                            <Paper
                                                variant="outlined"
                                                onClick={() => {
                                                    setPaymentGateway('payhere');
                                                    setError('');
                                                }}
                                                sx={{
                                                    p: 1.75,
                                                    borderRadius: '12px',
                                                    cursor: 'pointer',
                                                    borderWidth: 2,
                                                    borderColor:
                                                        paymentGateway === 'payhere'
                                                            ? theme.palette.primary.main
                                                            : darkMode
                                                                ? '#334155'
                                                                : '#e2e8f0',
                                                    backgroundColor:
                                                        paymentGateway === 'payhere'
                                                            ? darkMode
                                                                ? 'rgba(59, 130, 246, 0.12)'
                                                                : 'rgba(25, 118, 210, 0.06)'
                                                            : darkMode
                                                                ? '#242424'
                                                                : '#ffffff',
                                                    transition: 'all 0.15s ease',
                                                }}
                                            >
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: darkMode ? '#fff' : '#0f172a' }}>
                                                        PayHere (Sri Lanka)
                                                    </Typography>
                                                    <Chip
                                                        size="small"
                                                        label={
                                                            !payhereConfig.configured
                                                                ? 'Setup Needed'
                                                                : payhereConfig.sandbox
                                                                    ? 'Sandbox'
                                                                    : 'Live'
                                                        }
                                                        color={
                                                            !payhereConfig.configured
                                                                ? 'warning'
                                                                : payhereConfig.sandbox
                                                                    ? 'info'
                                                                    : 'success'
                                                        }
                                                        sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700 }}
                                                    />
                                                </Box>
                                                <Typography variant="caption" sx={{ color: darkMode ? '#94a3b8' : '#64748b', display: 'block' }}>
                                                    Visa, Mastercard Debit & Credit, LankaQR, Genie, FriMi (LKR)
                                                </Typography>
                                            </Paper>
                                        </Grid>
                                        <Grid item xs={12} sm={6}>
                                            <Paper
                                                variant="outlined"
                                                onClick={() => {
                                                    setPaymentGateway('stripe');
                                                    setError('');
                                                }}
                                                sx={{
                                                    p: 1.75,
                                                    borderRadius: '12px',
                                                    cursor: 'pointer',
                                                    borderWidth: 2,
                                                    borderColor:
                                                        paymentGateway === 'stripe'
                                                            ? theme.palette.primary.main
                                                            : darkMode
                                                                ? '#334155'
                                                                : '#e2e8f0',
                                                    backgroundColor:
                                                        paymentGateway === 'stripe'
                                                            ? darkMode
                                                                ? 'rgba(59, 130, 246, 0.12)'
                                                                : 'rgba(25, 118, 210, 0.06)'
                                                            : darkMode
                                                                ? '#242424'
                                                                : '#ffffff',
                                                    transition: 'all 0.15s ease',
                                                }}
                                            >
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                                                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: darkMode ? '#fff' : '#0f172a' }}>
                                                        Stripe
                                                    </Typography>
                                                    <Chip
                                                        size="small"
                                                        label="Test Mode"
                                                        color="default"
                                                        sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700 }}
                                                    />
                                                </Box>
                                                <Typography variant="caption" sx={{ color: darkMode ? '#94a3b8' : '#64748b', display: 'block' }}>
                                                    International cards & demo test cards (4242...)
                                                </Typography>
                                            </Paper>
                                        </Grid>
                                    </Grid>
                                    {paymentGateway === 'payhere' && !payhereConfig.configured && (
                                        <Alert severity="info" sx={{ mt: 1.5, borderRadius: '10px' }}>
                                            To activate PayHere Visa/Mastercard payments, add <strong>PAYHERE_MERCHANT_ID</strong> and{' '}
                                            <strong>PAYHERE_MERCHANT_SECRET</strong> to <code>backend/.env</code> (from{' '}
                                            <strong>sandbox.payhere.lk</strong> for testing or <strong>payhere.lk</strong> for live cards) and restart the backend.
                                        </Alert>
                                    )}
                                </Grid>
                                <Grid item xs={12}>
                                    <FormControl fullWidth variant="outlined">
                                        <InputLabel id="student-payment-class-label">Select Class</InputLabel>
                                        <Select
                                            labelId="student-payment-class-label"
                                            value={selectedClass}
                                            onChange={(e) => {
                                                const nextId = e.target.value;
                                                setSelectedClass(nextId);
                                                const cls = enrolledClasses.find((c) => String(c.class_id) === String(nextId));
                                                if (cls) {
                                                    if (cls.class_fees && Number(cls.class_fees) > 0) {
                                                        setPaymentAmount(String(cls.class_fees));
                                                    }
                                                    if (!paymentDescription) {
                                                        const monthLabel = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                                                        setPaymentDescription(`Monthly tuition fee for ${cls.class_name || cls.subject} (Month: ${monthLabel})`);
                                                    }
                                                }
                                            }}
                                            label="Select Class"
                                            disabled={loadingClasses}
                                            sx={{ borderRadius: '10px' }}
                                        >
                                            <MenuItem value="">
                                                <em>Select a class for this payment</em>
                                            </MenuItem>
                                            {enrolledClasses.map((classItem) => (
                                                <MenuItem
                                                    key={classItem.class_id}
                                                    value={classItem.class_id}
                                                    disabled={freeCardClassIds.has(String(classItem.class_id))}
                                                >
                                                    {classItem.class_name} - {classItem.subject} ({classItem.al_year})
                                                    {freeCardClassIds.has(String(classItem.class_id)) ? ' – Free Card' : ''}
                                                </MenuItem>
                                            ))}
                                        </Select>
                                        {loadingClasses && (
                                            <Typography variant="caption" sx={{ color: 'text.secondary', mt: 1 }}>
                                                Loading your enrolled classes...
                                            </Typography>
                                        )}
                                        {!loadingClasses && enrolledClasses.length === 0 && (
                                            <Typography variant="caption" sx={{ color: 'warning.main', mt: 1 }}>
                                                No enrolled classes found. Please contact your teacher admin.
                                            </Typography>
                                        )}
                                    </FormControl>
                                </Grid>
                                <Grid item xs={12}>
                                    <TextField
                                        fullWidth
                                        label="Amount (Rs.)"
                                        type="number"
                                        value={paymentAmount}
                                        onChange={(e) => setPaymentAmount(e.target.value)}
                                        variant="outlined"
                                        inputProps={{ min: 50, step: 0.01 }}
                                        helperText="Minimum amount is Rs. 50"
                                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                                    />
                                </Grid>
                                <Grid item xs={12}>
                                    <TextField
                                        fullWidth
                                        label="Payment Description"
                                        multiline
                                        rows={3}
                                        value={paymentDescription}
                                        onChange={(e) => setPaymentDescription(e.target.value)}
                                        variant="outlined"
                                        placeholder="e.g., Monthly tuition fee for Mathematics"
                                        required
                                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                                    />
                                </Grid>
                            </Grid>
                        ) : (
                            // Stripe payment form
                            <Box>
                                <Box sx={{ 
                                    display: 'flex', 
                                    justifyContent: 'space-between', 
                                    alignItems: 'center', 
                                    mb: 2,
                                    p: 2,
                                    backgroundColor: darkMode ? '#2a2a2a' : '#f8f9fa',
                                    borderRadius: 2,
                                    border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`
                                }}>
                                    <Box>
                                        <Typography variant="body2" sx={{ color: darkMode ? '#ffffff' : '#2c3e50', fontWeight: 600 }}>
                                            Amount: Rs. {parseFloat(paymentAmount).toFixed(2)}
                                        </Typography>
                                        <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a' }}>
                                            {paymentDescription}
                                        </Typography>
                                        {selectedClass && (
                                            <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#546e7a', mt: 0.5 }}>
                                                Class: {enrolledClasses.find(cls => cls.class_id === selectedClass)?.class_name || selectedClass}
                                            </Typography>
                                        )}
                                    </Box>
                                    <Button
                                        size="small"
                                        onClick={() => {
                                            setClientSecret('');
                                            setPaymentIntentId('');
                                            setError('');
                                        }}
                                        sx={{ color: theme.palette.primary.main }}
                                    >
                                        Edit Details
                                    </Button>
                    </Box>

                                <Elements stripe={getStripePromise()}>
                                    <StripePaymentForm
                                        clientSecret={clientSecret}
                                        amount={parseFloat(paymentAmount) * 100} // Convert to cents
                                        description={paymentDescription}
                                        onSuccess={handlePaymentSuccess}
                                        onError={handlePaymentError}
                                        darkMode={darkMode}
                                    />
                                </Elements>
                            </Box>
                        )}
                    </DialogContent>
                    
                    <DialogActions sx={{ px: 3, py: 2, borderTop: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#e2e8f0'}`, gap: 1 }}>
                        <Button 
                            onClick={resetPaymentDialog}
                            sx={{ color: darkMode ? '#94a3b8' : '#64748b', textTransform: 'none', fontWeight: 600, borderRadius: '10px' }}
                        >
                            Cancel
                        </Button>
                        
                        {!clientSecret && (
                            <Button
                                onClick={
                                    paymentGateway === 'payhere'
                                        ? handleStartPayHerePayment
                                        : handleCreatePaymentIntent
                                }
                                variant="contained"
                                disabled={
                                    !paymentAmount ||
                                    !paymentDescription ||
                                    !selectedClass ||
                                    paymentInProgress ||
                                    (paymentGateway === 'payhere' && !payhereConfig.configured)
                                }
                                sx={{
                                    borderRadius: '10px',
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    px: 3,
                                    py: 1,
                                    backgroundColor:
                                        paymentGateway === 'payhere' ? '#16a34a' : theme.palette.primary.main,
                                    '&:hover': {
                                        backgroundColor:
                                            paymentGateway === 'payhere' ? '#15803d' : theme.palette.primary.dark,
                                    },
                                }}
                            >
                                {paymentInProgress ? (
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                        <CircularProgress size={20} color="inherit" />
                                        {paymentGateway === 'payhere' ? 'Opening PayHere...' : 'Setting up...'}
                                    </Box>
                                ) : paymentGateway === 'payhere' ? (
                                    'Pay with PayHere'
                                ) : (
                                    'Continue to Payment'
                                )}
                            </Button>
                        )}
                </DialogActions>
            </Dialog>
            </Box>
        </Box>
    );
};

export default Payments; 