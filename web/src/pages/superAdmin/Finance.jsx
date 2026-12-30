import React, { useState, useEffect, useMemo } from 'react';
import {
    Box,
    Paper,
    Typography,
    Grid,
    useTheme,
    Button,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Chip,
    IconButton,
    CircularProgress,
    FormHelperText,
    Alert,
    Snackbar,
    TablePagination,
    InputAdornment
} from '@mui/material';
import {
    TrendingUp as TrendingUpIcon,
    AccountBalance as AccountBalanceIcon,
    Payment as PaymentIcon,
    Add as AddIcon,
    Edit as EditIcon,
    Delete as DeleteIcon,
    Search as SearchIcon,
    FileDownload as FileDownloadIcon,
    CalendarToday as CalendarTodayIcon,
    People as PeopleIcon,
    Business as BusinessIcon
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import { DatePicker, LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs from 'dayjs';
import { usePlaidLink } from 'react-plaid-link';
import axios from 'axios';
import { useTheme as muiUseTheme } from '@mui/material/styles';
import OrganizationBankAccounts from '../../components/OrganizationBankAccounts';

// Configure axios base URL
axios.defaults.baseURL = 'http://localhost:5000';

// Add authentication interceptor
axios.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Dummy role check (replace with your real auth logic)
const getUserRole = () => {
    // e.g., return localStorage.getItem('role')
    return localStorage.getItem('role') || 'superAdmin';
};

const StatCard = ({ title, value, icon: Icon, color }) => {
    const theme = useTheme();
    const { darkMode } = useThemeContext();

    return (
        <Paper
            elevation={3}
            sx={{
                p: 3,
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: darkMode ? '#1E293B' : '#ffffff',
                transition: 'all 0.3s ease',
                '&:hover': {
                    transform: 'translateY(-5px)',
                    boxShadow: darkMode ? '0 8px 16px rgba(0, 0, 0, 0.3)' : '0 8px 16px rgba(0, 0, 0, 0.1)',
                },
                border: darkMode ? '1px solid #333' : 'none',
            }}
        >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                <Icon sx={{ fontSize: 40, color }} />
            </Box>
            <Typography
                variant="h4"
                component="div"
                gutterBottom
                sx={{
                    color: darkMode ? '#fff' : '#2c3e50',
                }}
            >
                {value}
            </Typography>
            <Typography
                variant="body1"
                sx={{
                    color: darkMode ? '#b0b0b0' : 'text.secondary',
                }}
            >
                {title}
            </Typography>
        </Paper>
    );
};

const defaultFilters = { search: '', category: '', type: '', status: '', startDate: '', endDate: '' };

const Finance = () => {
    const theme = useTheme();
    const { darkMode } = useThemeContext();
    const [transactions, setTransactions] = useState([]);
    const [categories, setCategories] = useState([]);
    const [summary, setSummary] = useState(null);
    const [loading, setLoading] = useState(true);
    const [categoriesLoading, setCategoriesLoading] = useState(true);
    const [transactionsLoading, setTransactionsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [showError, setShowError] = useState(false);
    const [openDialog, setOpenDialog] = useState(false);
    const [openEditDialog, setOpenEditDialog] = useState(false);
    const [editingTransaction, setEditingTransaction] = useState(null);
    const [newTransaction, setNewTransaction] = useState({
        category_id: '',
        amount: '',
        transaction_type: 'payment',
        payment_method: '',
        description: ''
    });
    const [filters, setFilters] = useState(defaultFilters);
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [successMsg, setSuccessMsg] = useState('');
    const userRole = useMemo(getUserRole, []);
    const [linkToken, setLinkToken] = useState(null);
    const [plaidReady, setPlaidReady] = useState(false);
    const [accessToken, setAccessToken] = useState(localStorage.getItem('plaid_access_token'));
    const [connectedAccounts, setConnectedAccounts] = useState([]);
    const [autoRefresh, setAutoRefresh] = useState(true);
    const [payDialogOpen, setPayDialogOpen] = useState(false);
    const [payType, setPayType] = useState('bill');
    const [payBillType, setPayBillType] = useState('water');
    const [payAccount, setPayAccount] = useState('');
    const [payAmount, setPayAmount] = useState('');
    const [payDescription, setPayDescription] = useState('');
    const [payAccountNumber, setPayAccountNumber] = useState('');
    const [selectedAccount, setSelectedAccount] = useState(null);
    const [isPlaidConfigured, setIsPlaidConfigured] = useState(false);

    const transactionTypes = ['payment', 'refund', 'adjustment', 'expense'];
    const paymentMethods = ['cash', 'bank_transfer', 'card', 'other'];
    const statusOptions = ['pending', 'completed', 'failed', 'refunded'];

    const billTypes = [
        { value: 'water', label: 'Water Bill' },
        { value: 'light', label: 'Light Bill' },
        { value: 'internet', label: 'Internet Bill' }
    ];

    useEffect(() => {
        console.log('🔍 Finance component mounted');
        console.log('Current localStorage token:', localStorage.getItem('token') ? 'Present' : 'Missing');
        console.log('Current localStorage user:', localStorage.getItem('user'));
        
        fetchData();
        checkSystemStatus();
    }, []);

    // Ensure summary is calculated when page loads with existing transactions
    useEffect(() => {
        if (transactions.length === 0) {
            // If we have no transactions, set a default summary
            setSummary({
                totalRevenue: 0,
                totalExpenses: 0,
                netIncome: 0,
                pendingPayments: 0
            });
        } else {
            // If we have transactions, update summary
            updateSummary(transactions);
        }
    }, [transactions]);

    // Auto-refresh database transactions every 5 minutes
    useEffect(() => {
        const interval = setInterval(() => {
            fetchDatabaseTransactions();
        }, 5 * 60 * 1000); // 5 minutes

        return () => clearInterval(interval);
    }, []);

    // Auto-refresh database transactions every 2 minutes
    useEffect(() => {
        const interval = setInterval(() => {
            fetchDatabaseTransactions();
        }, 2 * 60 * 1000); // 2 minutes

        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (connectedAccounts.length > 0 && !selectedAccount) {
            setSelectedAccount(connectedAccounts[0]);
        }
    }, [connectedAccounts]);

    // Update summary when transactions change
    useEffect(() => {
        if (transactions.length > 0) {
            console.log('Transactions changed, updating summary...');
            updateSummary(transactions);
        } else if (transactions.length === 0 && summary && (summary.totalRevenue > 0 || summary.totalExpenses > 0)) {
            // Reset summary when transactions are cleared
            console.log('Transactions cleared, resetting summary...');
            setSummary({
                totalRevenue: 0,
                totalExpenses: 0,
                netIncome: 0,
                pendingPayments: 0
            });
        }
    }, [transactions]);

    const fetchData = async () => {
        try {
            setLoading(true);
            setError(null);
            console.log('Starting to fetch data...');

            // Check if user is authenticated
            const token = localStorage.getItem('token');
            if (!token) {
                console.error('No authentication token found');
                setError('Please login to view financial data');
                setShowError(true);
                setLoading(false);
                return;
            }

            // Fetch categories from database
            try {
                const categoriesResponse = await axios.get('/api/financial/categories');
                setCategories(categoriesResponse.data);
            } catch (error) {
                console.log('Using default categories due to error:', error.message);
                setCategories([
                    { id: 1, name: 'Tuition Fees' },
                    { id: 2, name: 'Books & Materials' },
                    { id: 3, name: 'Transportation' },
                    { id: 4, name: 'Other Expenses' }
                ]);
            }
            setCategoriesLoading(false);

            // Fetch financial transactions from database only
            await fetchDatabaseTransactions();

            // Set default summary
            setSummary({
                totalRevenue: 0,
                totalExpenses: 0,
                netIncome: 0,
                pendingPayments: 0
            });
        } catch (error) {
            console.error('Error in fetchData:', error);
            setError(error.message || 'Failed to fetch data');
            setShowError(true);
        } finally {
            setLoading(false);
        }
    };

    const fetchDatabaseTransactions = async () => {
        try {
            console.log('Fetching database transactions...');
            
            // Check if user is authenticated
            const token = localStorage.getItem('token');
            if (!token) {
                console.error('No authentication token found');
                setError('Please login to view transactions');
                setShowError(true);
                return;
            }

            const response = await axios.get('/api/financial/transactions');
            
            console.log('Database transactions response:', response.data);
            
            // Transform database transactions to match the format
            const dbTransactions = response.data.map(tx => ({
                id: tx.id,
                amount: parseFloat(tx.amount),
                description: tx.description,
                transaction_type: tx.transaction_type,
                payment_method: tx.payment_method,
                category_name: tx.category?.name || 'Other',
                date: tx.date || tx.created_at,
                created_at: tx.created_at,
                status: tx.status,
                source: tx.source || 'database',
                account_id: tx.account_id,
                account_number: tx.account_number,
                student_id: tx.student_id,
                class_id: tx.class_id,
                transaction_id: tx.transaction_id,
                class_name: tx.class?.name, // Added for enhanced display
                teacher_name: tx.class?.teacher?.name, // Added for enhanced display
                student_name: tx.student?.name, // Added for enhanced display
                student_email: tx.student?.email // Added for enhanced display
            }));

            console.log('Transformed database transactions:', dbTransactions);

            // Replace all transactions with database transactions (since we removed Plaid)
            setTransactions(dbTransactions);

            // Update summary with new transactions
            updateSummary(dbTransactions);

            console.log('Database transactions fetched:', dbTransactions.length);
        } catch (error) {
            console.error('Error fetching database transactions:', error);
            if (error.response?.status === 401) {
                setError('Authentication failed. Please login again.');
                setShowError(true);
            } else if (error.response?.status === 403) {
                setError('Access denied. You do not have permission to view transactions.');
                setShowError(true);
            } else {
                setError('Failed to fetch transactions: ' + (error.response?.data?.error || error.message));
                setShowError(true);
            }
        }
    };

    // Function to refresh organization bank accounts
    const refreshOrganizationAccounts = async () => {
        try {
            console.log('Refreshing organization bank accounts...');
            
            // Trigger a refresh of the OrganizationBankAccounts component
            // We'll use a custom event to communicate with the component
            window.dispatchEvent(new CustomEvent('refreshBankAccounts'));
            
            // Also update the summary based on latest transactions
            if (transactions.length > 0) {
                updateSummary(transactions);
            }
        } catch (error) {
            console.error('Error refreshing organization accounts:', error);
        }
    };

    const updateSummary = (newTransactions) => {
        console.log('Updating summary with transactions:', newTransactions.length);
        
        const totalRevenue = newTransactions
            .filter(tx => tx.transaction_type === 'revenue' || tx.source === 'student_payment')
            .reduce((sum, tx) => sum + (tx.amount || 0), 0);
        
        const totalExpenses = newTransactions
            .filter(tx => tx.transaction_type === 'expense')
            .reduce((sum, tx) => sum + (tx.amount || 0), 0);

        const netIncome = totalRevenue - totalExpenses;

        const newSummary = {
            totalRevenue,
            totalExpenses,
            netIncome,
            pendingPayments: newTransactions.filter(tx => tx.status === 'pending').length,
            totalBalance: totalRevenue // This represents the total balance from student payments
        };

        console.log('New summary:', newSummary);
        setSummary(newSummary);
    };

    // Filtering logic
    const filteredTransactions = useMemo(() => {
        console.log('Filtering transactions. Total transactions:', transactions.length);
        console.log('Transactions:', transactions);
        // Always show all transactions for all accounts
        return transactions;
    }, [transactions]);

    // Pagination
    const paginatedTransactions = useMemo(() => {
        const start = page * rowsPerPage;
        return filteredTransactions.slice(start, start + rowsPerPage);
    }, [filteredTransactions, page, rowsPerPage]);

    // Calculate revenue and expenses for all accounts - use summary state for consistency
    const totalRevenue = summary?.totalRevenue || 0;
    const totalExpenses = summary?.totalExpenses || 0;
    const adjustedBalance = (connectedAccounts.reduce((sum, acc) => sum + (acc.balances?.current || 0), 0)) - filteredTransactions.filter(tx => tx.source === 'user_payment').reduce((sum, tx) => sum + (tx.amount || 0), 0);

    // Export to CSV
    const handleExportCSV = () => {
        const headers = ['Date', 'Description', 'Type', 'Amount', 'Account Number'];
        const rows = filteredTransactions.map(tx => [
            tx.date || tx.created_at || '',
            tx.description || '',
            tx.transaction_type || '',
            tx.amount || '',
            tx.account_number || ''
        ]);
        const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', 'transactions.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleAddTransaction = async () => {
        if (!newTransaction.category_id || !newTransaction.amount || !newTransaction.payment_method) {
            return;
        }

        try {
            // For now, just add to local state (you can replace with Plaid API calls)
            const newTx = {
                id: Date.now(),
                ...newTransaction,
                created_at: new Date().toISOString(),
                status: 'completed'
            };
            setTransactions(prev => [newTx, ...prev]);
            setOpenDialog(false);
            setNewTransaction({
                category_id: '',
                amount: '',
                transaction_type: 'payment',
                payment_method: '',
                description: ''
            });
            setSuccessMsg('Transaction added successfully!');
        } catch (error) {
            console.error('Error adding transaction:', error);
        }
    };

    const handleEditTransaction = (transaction) => {
        setEditingTransaction(transaction);
        setOpenEditDialog(true);
    };

    const handleUpdateTransaction = async () => {
        if (!editingTransaction.category_id || !editingTransaction.amount || !editingTransaction.payment_method) {
            return;
        }

        try {
            // For now, just update local state (you can replace with Plaid API calls)
            setTransactions(prev => 
                prev.map(tx => 
                    tx.id === editingTransaction.id 
                        ? { ...tx, ...editingTransaction, updated_at: new Date().toISOString() }
                        : tx
                )
            );
            setOpenEditDialog(false);
            setEditingTransaction(null);
            setSuccessMsg('Transaction updated successfully!');
        } catch (error) {
            console.error('Error updating transaction:', error);
        }
    };

    const handleDeleteTransaction = async (transactionId) => {
        try {
            // For now, just remove from local state (you can replace with Plaid API calls)
            setTransactions(prev => prev.filter(tx => tx.id !== transactionId));
            setSuccessMsg('Transaction deleted successfully!');
        } catch (error) {
            console.error('Error deleting transaction:', error);
        }
    };

    const handleCloseError = () => {
        setShowError(false);
    };

    const handleCloseSuccess = () => {
        setSuccessMsg('');
    };

    const handleChangePage = (event, newPage) => {
        setPage(newPage);
    };

    const handleChangeRowsPerPage = (event) => {
        setRowsPerPage(parseInt(event.target.value, 10));
        setPage(0);
    };

    const handleFilterChange = (field, value) => {
        setFilters(prev => ({ ...prev, [field]: value }));
        setPage(0);
    };

    const handleResetFilters = () => {
        setFilters(defaultFilters);
    };

    // Create Link Token
    const createLinkToken = async () => {
        try {
            console.log('Creating link token...');
            const res = await axios.post('/api/bank/create-link-token');
            console.log('Link token response:', res.data);
            setLinkToken(res.data.link_token);
            setPlaidReady(true);
        } catch (error) {
            console.error('Error creating link token:', error);
            console.error('Error response:', error.response);
            setError('Failed to create link token: ' + (error.response?.data?.error || error.message));
            setShowError(true);
        }
    };

    // Plaid Link hook
    const { open, ready } = usePlaidLink({
        token: linkToken,
        onSuccess: async (public_token) => {
            try {
                console.log('Exchanging public token...');
                const response = await axios.post('/api/bank/exchange-public-token', { public_token });
                console.log('Public token exchanged successfully');
                
                // Store access token
                const newAccessToken = response.data.access_token;
                setAccessToken(newAccessToken);
                localStorage.setItem('plaid_access_token', newAccessToken);
                
                // Fetch connected accounts
                await fetchConnectedAccounts(newAccessToken);
                
                // Fetch initial transactions
                await fetchDatabaseTransactions(); // Changed to fetchDatabaseTransactions
                
                setSuccessMsg('Bank account connected successfully!');
            } catch (error) {
                console.error('Error exchanging public token:', error);
                setError('Failed to exchange public token: ' + (error.response?.data?.error || error.message));
                setShowError(true);
            }
        },
        onExit: () => {
            console.log('Plaid Link exited');
        },
        onEvent: (eventName, metadata) => {
            console.log('Plaid Link event:', eventName, metadata);
        },
    });

    const fetchConnectedAccounts = async (token) => {
        try {
            console.log('Fetching connected accounts with token:', token);
            const response = await axios.get(`/api/bank/accounts?access_token=${token}`);
            console.log('Accounts response:', response.data);
            setConnectedAccounts(response.data.accounts);
        } catch (error) {
            console.error('Error fetching accounts:', error);
            // For sandbox mode, set default accounts if API fails
            if (token.includes('sandbox') || token.includes('mock')) {
                const defaultAccounts = [
                    {
                        account_id: 'sandbox_checking_001',
                        name: 'Sandbox Checking Account',
                        subtype: 'checking',
                        balances: {
                            current: 45000,
                            available: 45000,
                            iso_currency_code: 'LKR'
                        },
                        mask: '1234'
                    },
                    {
                        account_id: 'sandbox_savings_001',
                        name: 'Sandbox Savings Account',
                        subtype: 'savings',
                        balances: {
                            current: 125000,
                            available: 125000,
                            iso_currency_code: 'LKR'
                        },
                        mask: '5678'
                    }
                ];
                setConnectedAccounts(defaultAccounts);
            }
        }
    };

    const checkSystemStatus = async () => {
        try {
            const response = await axios.get('/api/bank/system-status');
            setIsPlaidConfigured(response.data.plaid_configured);
        } catch (error) {
            console.error('Error checking system status:', error);
            setIsPlaidConfigured(false); // Default to sandbox mode if check fails
        }
    };

    // Open dialog
    const handleOpenPayDialog = () => {
        setPayDialogOpen(true);
        setPayType('bill');
        setPayBillType('water');
        setPayAccount(selectedAccount?.name || '');
        setPayAmount('');
        setPayDescription('');
        setPayAccountNumber('');
    };

    // Handle payment
    const handleConfirmPay = () => {
        if (!payAccount || !payAmount || !payAccountNumber) return;
        const uniqueId = (prefix) => `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
        let name = '';
        if (payType === 'bill') {
            const billLabel = billTypes.find(b => b.value === payBillType)?.label || payBillType;
            name = billLabel;
        } else {
            name = 'Bank-to-Bank Transfer';
        }
        const transaction = {
            id: uniqueId('pay_tx'),
            date: dayjs().format('YYYY-MM-DD'),
            name,
            amount: Number(payAmount),
            category_id: 4, // Other Expenses
            transaction_type: 'expense',
            payment_method: 'bank_transfer',
            description: payDescription || (payType === 'bill' ? `Payment for ${name}` : 'Bank-to-bank transfer'),
            status: 'completed',
            source: 'user_payment',
            account: payAccount,
            account_number: payAccountNumber,
            account_id: selectedAccount?.account_id
        };
        setTransactions(prev => [transaction, ...prev]);
        setSuccessMsg(`${name} payment added!`);
        setPayDialogOpen(false);
    };

    if (userRole === 'sub_admin') {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
                <Paper elevation={3} sx={{ p: 4, backgroundColor: darkMode ? '#1E293B' : '#fff' }}>
                    <Typography variant="h5" color="error">Access Denied</Typography>
                    <Typography variant="body1">You do not have permission to view financial data.</Typography>
                </Paper>
            </Box>
        );
    }

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <CircularProgress />
            </Box>
        );
    }

    return (
        <Box
            sx={{
                backgroundColor: darkMode ? '#0B1120' : '#f5f5f5',
                minHeight: '100vh',
                p: { xs: 1, sm: 2, md: 3, lg: 4, xl: 5 },
                maxWidth: '100%',
                overflow: 'hidden',
                mx: 'auto',
                width: { xl: '95%', '2xl': '90%' },
            }}
        >
            <Snackbar
                open={showError}
                autoHideDuration={6000}
                onClose={handleCloseError}
                anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
                sx={{
                    zIndex: 9999, // Ensure it appears above navigation bar
                    mt: 8, // Add top margin to account for navigation bar height
                }}
            >
                <Alert onClose={handleCloseError} severity="error" sx={{ width: '100%' }}>
                    {error}
                </Alert>
            </Snackbar>
            <Snackbar
                open={!!successMsg}
                autoHideDuration={4000}
                onClose={handleCloseSuccess}
                anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
                sx={{
                    zIndex: 9999, // Ensure it appears above navigation bar
                    mt: 8, // Add top margin to account for navigation bar height
                }}
            >
                <Alert onClose={handleCloseSuccess} severity="success" sx={{ width: '100%' }}>
                    {successMsg}
                </Alert>
            </Snackbar>

            {/* Enhanced Header */}
            <Box sx={{ 
                display: 'flex', 
                flexDirection: { xs: 'column', sm: 'column', md: 'row' },
                justifyContent: 'space-between', 
                alignItems: { xs: 'stretch', md: 'center' }, 
                mb: { xs: 2, sm: 3, md: 4 },
                p: { xs: 1.5, sm: 2, md: 3 },
                background: darkMode 
                  ? 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)'
                  : 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
                borderRadius: { xs: '12px', sm: '16px', md: '20px' },
                border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
                boxShadow: darkMode 
                  ? '0 8px 32px rgba(0,0,0,0.3)'
                  : '0 8px 32px rgba(0,0,0,0.1)',
            }}>
                <Box sx={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: { xs: 1.5, sm: 2 }, 
                    mb: { xs: 2, sm: 2, md: 0 },
                    width: { xs: '100%', md: 'auto' },
                }}>
                    <Box
                        sx={{
                            backgroundColor: 'var(--org-primary-soft, #4F46E515)',
                            width: { xs: 40, sm: 48, md: 56, lg: 64 },
                            height: { xs: 40, sm: 48, md: 56, lg: 64 },
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            border: `3px solid var(--org-primary, #4F46E5)`,
                            fontSize: { xs: '1.2rem', sm: '1.5rem', md: '1.8rem' },
                        }}
                    >
                        💰
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography
                            variant="h3"
                            sx={{
                                color: darkMode ? '#ffffff' : '#2c3e50',
                                fontWeight: 'bold',
                                mb: 0.5,
                                fontSize: { 
                                    xs: '1.2rem', 
                                    sm: '1.5rem', 
                                    md: '2rem', 
                                    lg: '2.5rem',
                                    xl: '3rem' 
                                },
                                background: darkMode 
                                  ? 'linear-gradient(135deg, #ffffff 0%, #b0b0b0 100%)'
                                  : 'linear-gradient(135deg, #2c3e50 0%, #546e7a 100%)',
                                backgroundClip: 'text',
                                textFillColor: 'transparent',
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                                lineHeight: 1.2,
                                wordBreak: 'break-word',
                            }}
                        >
                            Financial Overview
                        </Typography>
                        <Typography
                            variant="h6"
                            sx={{
                                color: darkMode ? '#b0b0b0' : '#546e7a',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1,
                                fontSize: { 
                                    xs: '0.8rem', 
                                    sm: '0.9rem', 
                                    md: '1rem', 
                                    lg: '1.1rem' 
                                },
                                flexWrap: 'wrap',
                                lineHeight: 1.3,
                            }}
                        >
                            📊 Complete financial management and analytics
                        </Typography>
                    </Box>
                </Box>
                <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                    <Button
                        variant="outlined"
                        onClick={() => {
                            fetchDatabaseTransactions();
                            refreshOrganizationAccounts();
                        }}
                        disabled={transactionsLoading}
                        startIcon={transactionsLoading ? <CircularProgress size={16} /> : <SearchIcon />}
                        sx={{
                            borderRadius: { xs: '8px', sm: '10px', md: '12px' },
                            px: { xs: 2, sm: 2.5, md: 3 },
                            py: { xs: 1, sm: 1.2, md: 1.5 },
                            fontWeight: 600,
                            textTransform: 'none',
                            fontSize: { xs: '0.85rem', sm: '0.9rem', md: '1rem' },
                            minHeight: { xs: '36px', sm: '40px', md: '44px' },
                        }}
                    >
                        Refresh All
                    </Button>
                    {!isPlaidConfigured && (
                        <Chip
                            label="SANDBOX MODE"
                            color="warning"
                            variant="outlined"
                            sx={{ 
                                fontWeight: 600,
                                borderWidth: 2,
                                '& .MuiChip-label': { px: 2 }
                            }}
                        />
                    )}
                </Box>
            </Box>

            {/* Stats Cards */}
            <Grid container spacing={3} sx={{ mb: { xs: 2, sm: 3, md: 4 } }}>
                <Grid item xs={12} md={4}>
                    <StatCard
                        title="Total Revenue"
                        value={`LKR ${Number(totalRevenue).toLocaleString()}`}
                        icon={TrendingUpIcon}
                        color="#4caf50"
                    />
                </Grid>
                <Grid item xs={12} md={4}>
                    <StatCard
                        title="Total Expenses"
                        value={`LKR ${Number(totalExpenses).toLocaleString()}`}
                        icon={PaymentIcon}
                        color="#f44336"
                    />
                </Grid>
                <Grid item xs={12} md={4}>
                    <StatCard
                        title="Net Balance"
                        value={`LKR ${Number(summary?.totalBalance || 0).toLocaleString()}`}
                        icon={AccountBalanceIcon}
                        color={summary?.totalBalance >= 0 ? "#4caf50" : "#f44336"}
                    />
                </Grid>
            </Grid>

            {/* Organization Bank Accounts Section */}
            <Paper elevation={2} sx={{ mb: 4, background: darkMode ? '#181c24' : '#f9f9f9' }}>
                <Box sx={{ p: 3 }}>
                    <Typography variant="h6" sx={{ mb: 2, fontWeight: 500, color: darkMode ? '#fff' : '#2c3e50' }}>
                        Organization Bank Accounts
                    </Typography>
                    <OrganizationBankAccounts />
                </Box>
            </Paper>

            {/* Transactions Section */}

            <Paper elevation={2} sx={{ p: 3, background: darkMode ? '#181c24' : '#fff' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography variant="h6" sx={{ fontWeight: 500, color: darkMode ? '#fff' : '#2c3e50' }}>
                        Transactions
                    </Typography>
                    <Typography variant="body2" sx={{ color: darkMode ? '#b0b0b0' : '#666' }}>
                        Total: {transactions.length} | Filtered: {filteredTransactions.length} | Revenue: LKR {summary?.totalRevenue?.toLocaleString() || 0} | Expenses: LKR {summary?.totalExpenses?.toLocaleString() || 0}
                    </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
                    <TextField
                        label="Search Description"
                        value={filters.search}
                        onChange={e => handleFilterChange('search', e.target.value)}
                        InputProps={{
                            startAdornment: <InputAdornment position="start"><SearchIcon sx={{ color: darkMode ? '#fff' : undefined }} /></InputAdornment>,
                            style: darkMode ? { color: '#fff', background: '#232323' } : {}
                        }}
                        InputLabelProps={{ style: darkMode ? { color: '#fff' } : {} }}
                        size="small"
                        sx={{ minWidth: 200, ...(darkMode && { background: '#232323', color: '#fff', '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: '#555' }, '&:hover fieldset': { borderColor: '#888' }, '&.Mui-focused fieldset': { borderColor: 'var(--org-primary, #4F46E5)' } } }) }}
                    />
                    <FormControl size="small" sx={{ minWidth: 150, ...(darkMode && { background: '#232323' }) }}>
                        <InputLabel sx={{ color: darkMode ? '#fff' : undefined }}>Type</InputLabel>
                        <Select
                            value={filters.type}
                            onChange={e => handleFilterChange('type', e.target.value)}
                            label="Type"
                            sx={{ color: darkMode ? '#fff' : undefined, '& .MuiSvgIcon-root': { color: darkMode ? '#fff' : undefined } }}
                            MenuProps={{ PaperProps: { sx: { background: darkMode ? '#232323' : '#fff', color: darkMode ? '#fff' : '#2c3e50' } } }}
                        >
                            <MenuItem value="" sx={{ color: darkMode ? '#fff' : undefined }}>All</MenuItem>
                            {transactionTypes.map(type => <MenuItem key={type} value={type} sx={{ color: darkMode ? '#fff' : undefined }}>{type.charAt(0).toUpperCase() + type.slice(1)}</MenuItem>)}
                        </Select>
                    </FormControl>
                    <LocalizationProvider dateAdapter={AdapterDayjs}>
                        <DatePicker
                            label="Start Date"
                            value={filters.startDate ? dayjs(filters.startDate) : null}
                            onChange={date => handleFilterChange('startDate', date ? date.format('YYYY-MM-DD') : '')}
                            slotProps={{
                                textField: {
                                    size: 'small',
                                    InputLabelProps: { shrink: true },
                                    sx: darkMode ? {
                                        background: '#232323',
                                        color: '#fff',
                                        '& .MuiOutlinedInput-root': {
                                            '& fieldset': { borderColor: '#555' },
                                            '&:hover fieldset': { borderColor: '#888' },
                                            '&.Mui-focused fieldset': { borderColor: 'var(--org-primary, #4F46E5)' }
                                        },
                                        '& .MuiInputBase-input': { color: '#fff' },
                                        '& .MuiSvgIcon-root': { color: '#fff' },
                                        '& label, & .MuiInputLabel-root, & .MuiFormLabel-root': { color: '#fff !important' }
                                    } : {}
                                }
                            }}
                        />
                        <DatePicker
                            label="End Date"
                            value={filters.endDate ? dayjs(filters.endDate) : null}
                            onChange={date => handleFilterChange('endDate', date ? date.format('YYYY-MM-DD') : '')}
                            slotProps={{
                                textField: {
                                    size: 'small',
                                    InputLabelProps: { shrink: true },
                                    sx: darkMode ? {
                                        background: '#232323',
                                        color: '#fff',
                                        '& .MuiOutlinedInput-root': {
                                            '& fieldset': { borderColor: '#555' },
                                            '&:hover fieldset': { borderColor: '#888' },
                                            '&.Mui-focused fieldset': { borderColor: 'var(--org-primary, #4F46E5)' }
                                        },
                                        '& .MuiInputBase-input': { color: '#fff' },
                                        '& .MuiSvgIcon-root': { color: '#fff' },
                                        '& label, & .MuiInputLabel-root, & .MuiFormLabel-root': { color: '#fff !important' }
                                    } : {}
                                }
                            }}
                        />
                    </LocalizationProvider>
                    <Button onClick={handleResetFilters} size="small" variant="outlined">Reset</Button>
                </Box>
                <TableContainer component={Paper} sx={{ backgroundColor: darkMode ? '#1E293B' : '#fff' }}>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell sx={{ color: darkMode ? '#fff' : '#2c3e50' }}>Date</TableCell>
                                <TableCell sx={{ color: darkMode ? '#fff' : '#2c3e50' }}>Description</TableCell>
                                <TableCell sx={{ color: darkMode ? '#fff' : '#2c3e50' }}>Class</TableCell>
                                <TableCell sx={{ color: darkMode ? '#fff' : '#2c3e50' }}>Student</TableCell>
                                <TableCell sx={{ color: darkMode ? '#fff' : '#2c3e50' }}>Type</TableCell>
                                <TableCell sx={{ color: darkMode ? '#fff' : '#2c3e50' }}>Amount</TableCell>
                                <TableCell sx={{ color: darkMode ? '#fff' : '#2c3e50' }}>Account Number</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {transactionsLoading ? (
                                <TableRow>
                                    <TableCell colSpan={5} align="center" sx={{ color: darkMode ? '#b0b0b0' : '#888', fontStyle: 'italic', background: darkMode ? '#232323' : '#f5f5f5' }}>
                                        <CircularProgress size={20} sx={{ mr: 1 }} />
                                        Loading transactions...
                                    </TableCell>
                                </TableRow>
                            ) : filteredTransactions.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={5} align="center" sx={{ color: darkMode ? '#b0b0b0' : '#888', fontStyle: 'italic', background: darkMode ? '#232323' : '#f5f5f5' }}>
                                        No transactions for this account yet.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredTransactions.map((transaction, idx) => (
                                    <TableRow key={transaction.id} sx={{ background: idx % 2 === 0 ? (darkMode ? '#181c24' : '#fff') : (darkMode ? '#232323' : '#f9f9f9') }}>
                                        <TableCell sx={{ color: darkMode ? '#fff' : '#2c3e50' }}>{String(transaction.date ? new Date(transaction.date).toLocaleDateString() : transaction.created_at ? new Date(transaction.created_at).toLocaleDateString() : 'N/A')}</TableCell>
                                        <TableCell sx={{ color: darkMode ? '#fff' : '#2c3e50' }}>{String(transaction.description || '')}</TableCell>
                                        <TableCell sx={{ color: darkMode ? '#fff' : '#2c3e50' }}>
                                            {transaction.class_name ? (
                                                <Box>
                                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                        {String(transaction.class_name || '')}
                                                    </Typography>
                                                    {transaction.teacher_name && (
                                                        <Typography variant="caption" sx={{ color: darkMode ? '#b0b0b0' : '#666' }}>
                                                            {String(transaction.teacher_name)}
                                                        </Typography>
                                                    )}
                                                </Box>
                                            ) : (
                                                <Typography>{String('N/A')}</Typography>
                                            )}
                                        </TableCell>
                                        <TableCell sx={{ color: darkMode ? '#fff' : '#2c3e50' }}>
                                            {transaction.student_name ? (
                                                <Box>
                                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                        {String(transaction.student_name || '')}
                                                    </Typography>
                                                    {transaction.student_email && (
                                                        <Typography variant="caption" sx={{ color: darkMode ? '#b0b0b0' : '#666' }}>
                                                            {String(transaction.student_email)}
                                                        </Typography>
                                                    )}
                                                </Box>
                                            ) : (
                                                <Typography>{String('N/A')}</Typography>
                                            )}
                                        </TableCell>
                                        <TableCell sx={{ color: darkMode ? '#fff' : '#2c3e50' }}>{String(transaction.transaction_type || '')}</TableCell>
                                        <TableCell>
                                            <Typography sx={{ color: transaction.transaction_type === 'revenue' ? (darkMode ? '#4caf50' : 'success.main') : (darkMode ? '#f44336' : 'error.main') }}>
                                                {transaction.transaction_type === 'revenue' ? '+' : '-'} LKR {String(transaction.amount ? parseFloat(transaction.amount).toLocaleString() : '0.00')}
                                            </Typography>
                                        </TableCell>
                                        <TableCell sx={{ color: darkMode ? '#fff' : '#2c3e50' }}>{String(transaction.account_number || '')}</TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
                <TablePagination
                    component="div"
                    count={filteredTransactions.length}
                    page={page}
                    onPageChange={handleChangePage}
                    rowsPerPage={rowsPerPage}
                    onRowsPerPageChange={handleChangeRowsPerPage}
                    rowsPerPageOptions={[5, 10, 25, 50]}
                />
            </Paper>

            {/* Add Transaction Dialog */}
            <Dialog open={openDialog} onClose={() => setOpenDialog(false)}
                PaperProps={{
                    sx: {
                        width: 500,
                        maxWidth: '95vw',
                        borderRadius: 3,
                        p: 0,
                    }
                }}
            >
                <DialogTitle sx={{ fontWeight: 600, fontSize: 22, pb: 0.5 }}>Add New Transaction</DialogTitle>
                <DialogContent sx={{ pt: 2, pb: 1, px: 3 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
                        <FormControl fullWidth>
                            <InputLabel>Category</InputLabel>
                            <Select
                                value={newTransaction.category_id}
                                onChange={(e) => setNewTransaction({ ...newTransaction, category_id: e.target.value })}
                                label="Category"
                                disabled={categoriesLoading}
                            >
                                {categoriesLoading ? (
                                    <MenuItem disabled>Loading categories...</MenuItem>
                                ) : categories && categories.length > 0 ? (
                                    categories.map((category) => (
                                        <MenuItem key={category.id} value={category.id}>
                                            {category.name} ({category.type})
                                        </MenuItem>
                                    ))
                                ) : (
                                    <MenuItem disabled>No categories available</MenuItem>
                                )}
                            </Select>
                        </FormControl>
                        <TextField
                            label="Amount"
                            type="number"
                            value={newTransaction.amount}
                            onChange={(e) => setNewTransaction({ ...newTransaction, amount: e.target.value })}
                            fullWidth
                        />
                        <FormControl fullWidth>
                            <InputLabel>Transaction Type</InputLabel>
                            <Select
                                value={newTransaction.transaction_type}
                                onChange={(e) => setNewTransaction({ ...newTransaction, transaction_type: e.target.value })}
                                label="Transaction Type"
                            >
                                {transactionTypes.map((type) => (
                                    <MenuItem key={type} value={type}>
                                        {type.charAt(0).toUpperCase() + type.slice(1)}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                        <FormControl fullWidth>
                            <InputLabel>Payment Method</InputLabel>
                            <Select
                                value={newTransaction.payment_method}
                                onChange={(e) => setNewTransaction({ ...newTransaction, payment_method: e.target.value })}
                                label="Payment Method"
                            >
                                {paymentMethods.map((method) => (
                                    <MenuItem key={method} value={method}>
                                        {method.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                        <TextField
                            label="Description"
                            value={newTransaction.description}
                            onChange={(e) => setNewTransaction({ ...newTransaction, description: e.target.value })}
                            fullWidth
                            multiline
                            rows={3}
                        />
                    </Box>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2, pt: 1 }}>
                    <Button onClick={() => setOpenDialog(false)} variant="outlined">Cancel</Button>
                    <Button
                        onClick={handleAddTransaction}
                        variant="contained"
                        disabled={!newTransaction.category_id || !newTransaction.amount || !newTransaction.payment_method || categoriesLoading}
                    >
                        Add Transaction
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Edit Transaction Dialog */}
            <Dialog open={openEditDialog} onClose={() => setOpenEditDialog(false)}>
                <DialogTitle>Edit Transaction</DialogTitle>
                <DialogContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
                        <FormControl fullWidth>
                            <InputLabel>Category</InputLabel>
                            <Select
                                value={editingTransaction?.category_id || ''}
                                onChange={(e) => setEditingTransaction({ ...editingTransaction, category_id: e.target.value })}
                                label="Category"
                            >
                                {categories.map((category) => (
                                    <MenuItem key={category.id} value={category.id}>
                                        {category.name} ({category.type})
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                        <TextField
                            label="Amount"
                            type="number"
                            value={editingTransaction?.amount || ''}
                            onChange={(e) => setEditingTransaction({ ...editingTransaction, amount: e.target.value })}
                            fullWidth
                        />
                        <FormControl fullWidth>
                            <InputLabel>Transaction Type</InputLabel>
                            <Select
                                value={editingTransaction?.transaction_type || 'payment'}
                                onChange={(e) => setEditingTransaction({ ...editingTransaction, transaction_type: e.target.value })}
                                label="Transaction Type"
                            >
                                {transactionTypes.map((type) => (
                                    <MenuItem key={type} value={type}>
                                        {type.charAt(0).toUpperCase() + type.slice(1)}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                        <FormControl fullWidth>
                            <InputLabel>Payment Method</InputLabel>
                            <Select
                                value={editingTransaction?.payment_method || ''}
                                onChange={(e) => setEditingTransaction({ ...editingTransaction, payment_method: e.target.value })}
                                label="Payment Method"
                            >
                                {paymentMethods.map((method) => (
                                    <MenuItem key={method} value={method}>
                                        {method.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                        <TextField
                            label="Description"
                            value={editingTransaction?.description || ''}
                            onChange={(e) => setEditingTransaction({ ...editingTransaction, description: e.target.value })}
                            fullWidth
                            multiline
                            rows={3}
                        />
                        <FormControl fullWidth>
                            <InputLabel>Status</InputLabel>
                            <Select
                                value={editingTransaction?.status || 'completed'}
                                onChange={(e) => setEditingTransaction({ ...editingTransaction, status: e.target.value })}
                                label="Status"
                            >
                                <MenuItem value="pending">Pending</MenuItem>
                                <MenuItem value="completed">Completed</MenuItem>
                                <MenuItem value="failed">Failed</MenuItem>
                                <MenuItem value="refunded">Refunded</MenuItem>
                            </Select>
                        </FormControl>
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpenEditDialog(false)}>Cancel</Button>
                    <Button onClick={handleUpdateTransaction} variant="contained">Update Transaction</Button>
                </DialogActions>
            </Dialog>

            {/* Pay Dialog */}
            <Dialog open={payDialogOpen} onClose={() => setPayDialogOpen(false)}>
                <DialogTitle>Make a Payment</DialogTitle>
                <DialogContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1, minWidth: 300 }}>
                        <FormControl fullWidth>
                            <InputLabel>Payment Type</InputLabel>
                            <Select value={payType} onChange={e => setPayType(e.target.value)} label="Payment Type">
                                <MenuItem value="bill">Bill Payment</MenuItem>
                                <MenuItem value="transfer">Bank-to-Bank Transfer</MenuItem>
                            </Select>
                        </FormControl>
                        {payType === 'bill' && (
                            <FormControl fullWidth>
                                <InputLabel>Bill Type</InputLabel>
                                <Select value={payBillType} onChange={e => setPayBillType(e.target.value)} label="Bill Type">
                                    {billTypes.map(bill => (
                                        <MenuItem key={bill.value} value={bill.value}>{bill.label}</MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        )}
                        <FormControl fullWidth>
                            <InputLabel>Pay From Account</InputLabel>
                            <Select value={payAccount} onChange={e => setPayAccount(e.target.value)} label="Pay From Account">
                                {connectedAccounts.map(acc => (
                                    <MenuItem key={acc.name} value={acc.name}>{acc.name} ({acc.subtype})</MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                        <TextField
                            label="Amount"
                            type="number"
                            value={payAmount}
                            onChange={e => setPayAmount(e.target.value)}
                            fullWidth
                        />
                        <TextField
                            label="Account Number"
                            value={payAccountNumber}
                            onChange={e => setPayAccountNumber(e.target.value)}
                            fullWidth
                            required
                            sx={{ mt: 1 }}
                        />
                        <TextField
                            label="Description / Note (optional)"
                            value={payDescription}
                            onChange={e => setPayDescription(e.target.value)}
                            fullWidth
                            multiline
                            rows={2}
                        />
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setPayDialogOpen(false)} variant="outlined">Cancel</Button>
                    <Button onClick={handleConfirmPay} variant="contained" disabled={!payAccount || !payAmount || !payAccountNumber}>Pay</Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default Finance; 