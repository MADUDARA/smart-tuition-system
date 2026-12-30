import React, { useState } from 'react';
import {
    Box,
    Typography,
    Card,
    CardContent,
    Grid,
    Button,
    Alert,
    Chip,
    Divider,
    List,
    ListItem,
    ListItemText,
    ListItemIcon
} from '@mui/material';
import {
    Payment as PaymentIcon,
    CreditCard as CreditCardIcon,
    CheckCircle as CheckCircleIcon,
    Error as ErrorIcon,
    Info as InfoIcon,
    Star as StarIcon
} from '@mui/icons-material';
import { useTheme as useThemeContext } from '../context/ThemeContext';
import PaymentForm from '../components/PaymentForm';

const DemoPayment = () => {
    const { darkMode } = useThemeContext();
    const [selectedAmount, setSelectedAmount] = useState(19.99);
    const [paymentResult, setPaymentResult] = useState(null);

    const demoAmounts = [
        { amount: 19.99, label: 'Basic Plan', description: 'Monthly tuition fee' },
        { amount: 49.99, label: 'Premium Plan', description: 'Quarterly tuition fee' },
        { amount: 99.99, label: 'Annual Plan', description: 'Yearly tuition fee' }
    ];

    const demoFeatures = [
        'Real-time card validation',
        'Demo card numbers for testing',
        'Multiple payment scenarios',
        'Secure payment processing',
        'Payment history tracking',
        'QR code generation after payment'
    ];

    const handlePaymentSuccess = (result) => {
        setPaymentResult({
            type: 'success',
            message: 'Payment processed successfully!',
            data: result
        });
    };

    const handlePaymentError = (error) => {
        setPaymentResult({
            type: 'error',
            message: error.message || 'Payment failed',
            data: null
        });
    };

    return (
        <Box sx={{ p: 3, backgroundColor: darkMode ? '#121212' : '#f5f5f5', minHeight: '100vh' }}>
            <Typography variant="h4" sx={{ 
                color: darkMode ? '#fff' : '#2c3e50', 
                mb: 3, 
                fontWeight: 600,
                textAlign: 'center'
            }}>
                Demo Payment System
            </Typography>

            <Grid container spacing={3}>
                {/* Left Side - Payment Form */}
                <Grid item xs={12} md={8}>
                    <Card sx={{ 
                        backgroundColor: darkMode ? '#1e1e1e' : '#ffffff',
                        border: darkMode ? '1px solid #333' : '1px solid #e0e0e0'
                    }}>
                        <CardContent sx={{ p: 3 }}>
                            <Typography variant="h5" sx={{ 
                                color: darkMode ? '#fff' : '#2c3e50',
                                mb: 2,
                                fontWeight: 600
                            }}>
                                Payment Form
                            </Typography>

                            {/* Amount Selection */}
                            <Box sx={{ mb: 3 }}>
                                <Typography variant="subtitle1" sx={{ 
                                    color: darkMode ? '#ccc' : '#666',
                                    mb: 2
                                }}>
                                    Select Payment Amount:
                                </Typography>
                                <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                                    {demoAmounts.map((item, index) => (
                                        <Chip
                                            key={index}
                                            label={`$${item.amount} - ${item.label}`}
                                            onClick={() => setSelectedAmount(item.amount)}
                                            color={selectedAmount === item.amount ? 'primary' : 'default'}
                                            variant={selectedAmount === item.amount ? 'filled' : 'outlined'}
                                            sx={{ 
                                                cursor: 'pointer',
                                                '&:hover': {
                                                    backgroundColor: darkMode ? '#444' : '#e0e0e0'
                                                }
                                            }}
                                        />
                                    ))}
                                </Box>
                            </Box>

                            {/* Payment Result */}
                            {paymentResult && (
                                <Alert 
                                    severity={paymentResult.type} 
                                    sx={{ mb: 3 }}
                                    icon={paymentResult.type === 'success' ? <CheckCircleIcon /> : <ErrorIcon />}
                                >
                                    <Typography variant="body1" sx={{ fontWeight: 600 }}>
                                        {paymentResult.message}
                                    </Typography>
                                    {paymentResult.data && (
                                        <Box sx={{ mt: 1 }}>
                                            <Typography variant="caption" display="block">
                                                Transaction ID: {paymentResult.data.transactionId}
                                            </Typography>
                                            <Typography variant="caption" display="block">
                                                Amount: ${paymentResult.data.amount}
                                            </Typography>
                                            <Typography variant="caption" display="block">
                                                Status: {paymentResult.data.status}
                                            </Typography>
                                        </Box>
                                    )}
                                </Alert>
                            )}

                            {/* Payment Form Component */}
                            <PaymentForm
                                amount={selectedAmount}
                                onPaymentSuccess={handlePaymentSuccess}
                                onPaymentError={handlePaymentError}
                            />
                        </CardContent>
                    </Card>
                </Grid>

                {/* Right Side - Information */}
                <Grid item xs={12} md={4}>
                    <Card sx={{ 
                        backgroundColor: darkMode ? '#1e1e1e' : '#ffffff',
                        border: darkMode ? '1px solid #333' : '1px solid #e0e0e0',
                        mb: 3
                    }}>
                        <CardContent sx={{ p: 3 }}>
                            <Typography variant="h6" sx={{ 
                                color: darkMode ? '#fff' : '#2c3e50',
                                mb: 2,
                                fontWeight: 600,
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1
                            }}>
                                <StarIcon color="primary" />
                                Demo Features
                            </Typography>

                            <List dense>
                                {demoFeatures.map((feature, index) => (
                                    <ListItem key={index} sx={{ px: 0 }}>
                                        <ListItemIcon sx={{ minWidth: 30 }}>
                                            <CheckCircleIcon color="success" fontSize="small" />
                                        </ListItemIcon>
                                        <ListItemText 
                                            primary={feature}
                                            primaryTypographyProps={{
                                                variant: 'body2',
                                                color: darkMode ? '#ccc' : '#666'
                                            }}
                                        />
                                    </ListItem>
                                ))}
                            </List>
                        </CardContent>
                    </Card>

                    <Card sx={{ 
                        backgroundColor: darkMode ? '#1e1e1e' : '#ffffff',
                        border: darkMode ? '1px solid #333' : '1px solid #e0e0e0',
                        mb: 3
                    }}>
                        <CardContent sx={{ p: 3 }}>
                            <Typography variant="h6" sx={{ 
                                color: darkMode ? '#fff' : '#2c3e50',
                                mb: 2,
                                fontWeight: 600,
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1
                            }}>
                                <CreditCardIcon color="primary" />
                                Demo Cards
                            </Typography>

                            <Typography variant="body2" sx={{ 
                                color: darkMode ? '#ccc' : '#666',
                                mb: 2
                            }}>
                                Use these demo card numbers to test different payment scenarios:
                            </Typography>

                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Chip 
                                    label="4242 4242 4242 4242 - Success" 
                                    size="small" 
                                    color="success" 
                                    variant="outlined"
                                />
                                <Chip 
                                    label="4000 0000 0000 0002 - Declined" 
                                    size="small" 
                                    color="error" 
                                    variant="outlined"
                                />
                                <Chip 
                                    label="5555 5555 5555 4444 - Success" 
                                    size="small" 
                                    color="success" 
                                    variant="outlined"
                                />
                                <Chip 
                                    label="3782 822463 10005 - Success" 
                                    size="small" 
                                    color="success" 
                                    variant="outlined"
                                />
                            </Box>
                        </CardContent>
                    </Card>

                    <Card sx={{ 
                        backgroundColor: darkMode ? '#1e1e1e' : '#ffffff',
                        border: darkMode ? '1px solid #333' : '1px solid #e0e0e0'
                    }}>
                        <CardContent sx={{ p: 3 }}>
                            <Typography variant="h6" sx={{ 
                                color: darkMode ? '#fff' : '#2c3e50',
                                mb: 2,
                                fontWeight: 600,
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1
                            }}>
                                <InfoIcon color="primary" />
                                How It Works
                            </Typography>

                            <Typography variant="body2" sx={{ 
                                color: darkMode ? '#ccc' : '#666',
                                mb: 2
                            }}>
                                1. Select a payment amount from the options above
                            </Typography>
                            <Typography variant="body2" sx={{ 
                                color: darkMode ? '#ccc' : '#666',
                                mb: 2
                            }}>
                                2. Use one of the demo card numbers to test
                            </Typography>
                            <Typography variant="body2" sx={{ 
                                color: darkMode ? '#ccc' : '#666',
                                mb: 2
                            }}>
                                3. Fill in any email and other required fields
                            </Typography>
                            <Typography variant="body2" sx={{ 
                                color: darkMode ? '#ccc' : '#666'
                            }}>
                                4. Click "Pay" to process the payment
                            </Typography>

                            <Divider sx={{ my: 2 }} />

                            <Alert severity="info" sx={{ fontSize: '0.875rem' }}>
                                This is a demo payment system. No real charges will be made.
                            </Alert>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>
        </Box>
    );
};

export default DemoPayment; 