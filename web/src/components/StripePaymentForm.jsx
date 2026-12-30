import React, { useState } from 'react';
import {
    Box,
    Button,
    Typography,
    Alert,
    CircularProgress,
    Paper,
    Grid,
} from '@mui/material';
import {
    CardElement,
    useStripe,
    useElements
} from '@stripe/react-stripe-js';
import {
    CheckCircle as CheckCircleIcon,
    Error as ErrorIcon,
} from '@mui/icons-material';

const CARD_ELEMENT_OPTIONS = {
    style: {
        base: {
            fontSize: '16px',
            color: '#2c3e50',
            fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
            '::placeholder': {
                color: '#9ca3af',
            },
            padding: '12px 16px',
        },
        invalid: {
            color: '#ef4444',
            iconColor: '#ef4444'
        },
        complete: {
            color: '#059669',
            iconColor: '#059669'
        }
    },
};

const StripePaymentForm = ({ 
    clientSecret, 
    amount, 
    description, 
    onSuccess, 
    onError, 
    darkMode 
}) => {
    const stripe = useStripe();
    const elements = useElements();
    const [isProcessing, setIsProcessing] = useState(false);
    const [paymentStatus, setPaymentStatus] = useState(null);
    const [errorMessage, setErrorMessage] = useState('');

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!stripe || !elements) {
            return;
        }

        setIsProcessing(true);
        setErrorMessage('');
        setPaymentStatus(null);

        const cardElement = elements.getElement(CardElement);

        try {
            const { error, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
                payment_method: {
                    card: cardElement,
                }
            });

            if (error) {
                setErrorMessage(error.message);
                setPaymentStatus('error');
                if (onError) onError(error);
            } else if (paymentIntent.status === 'succeeded') {
                setPaymentStatus('success');
                if (onSuccess) onSuccess(paymentIntent);
            } else {
                setPaymentStatus('processing');
            }
        } catch (err) {
            setErrorMessage('An unexpected error occurred.');
            setPaymentStatus('error');
            if (onError) onError(err);
        } finally {
            setIsProcessing(false);
        }
    };

    if (paymentStatus === 'success') {
        return (
            <Paper sx={{ 
                p: 4, 
                textAlign: 'center',
                backgroundColor: darkMode ? '#1a1a1a' : '#fff',
                borderRadius: '16px',
                border: `1px solid ${darkMode ? '#333' : '#e0e0e0'}`,
            }}>
                <CheckCircleIcon sx={{ 
                    fontSize: 64, 
                    color: '#4caf50', 
                    mb: 2 
                }} />
                <Typography variant="h5" sx={{ 
                    color: darkMode ? '#ffffff' : '#2c3e50',
                    mb: 2,
                    fontWeight: 600
                }}>
                    Payment Successful!
                </Typography>
                <Typography variant="body1" sx={{ 
                    color: darkMode ? '#b0b0b0' : '#546e7a',
                    mb: 1
                }}>
                    Your payment of Rs. {(amount / 100).toFixed(2)} has been processed successfully.
                </Typography>
                <Typography variant="body2" sx={{ 
                    color: darkMode ? '#b0b0b0' : '#546e7a'
                }}>
                    {description}
                </Typography>
            </Paper>
        );
    }

    return (
        <Box component="form" onSubmit={handleSubmit}>
            {/* Payment Summary */}
            <Paper sx={{ 
                p: 3,
                mb: 3,
                backgroundColor: darkMode ? 'linear-gradient(135deg, #1e293b 0%, #334155 100%)' : 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)',
                borderRadius: '20px',
                border: `2px solid ${darkMode ? '#475569' : '#cbd5e1'}`,
                position: 'relative',
                overflow: 'hidden'
            }}>
                {/* Decorative background */}
                <Box sx={{
                    position: 'absolute',
                    top: -20,
                    right: -20,
                    width: 100,
                    height: 100,
                    borderRadius: '50%',
                    background: darkMode ? 'rgba(34, 197, 94, 0.1)' : 'rgba(34, 197, 94, 0.1)',
                    zIndex: 0
                }} />
                
                <Box sx={{ position: 'relative', zIndex: 1 }}>
                    <Typography variant="h6" sx={{ 
                        mb: 3, 
                        color: darkMode ? '#ffffff' : '#1e293b',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1
                    }}>
                        💳 Payment Details
                    </Typography>
                    
                    <Box sx={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center',
                        p: 2,
                        backgroundColor: darkMode ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.8)',
                        borderRadius: 2,
                        backdropFilter: 'blur(10px)',
                        mb: 3
                    }}>
                        <Box>
                            <Typography variant="h5" sx={{ 
                                color: darkMode ? '#22c55e' : '#059669',
                                fontWeight: 700,
                                mb: 0.5
                            }}>
                                Rs. {(amount / 100).toFixed(2)}
                            </Typography>
                            <Typography variant="body2" sx={{ 
                                color: darkMode ? '#cbd5e1' : '#64748b',
                                fontStyle: 'italic'
                            }}>
                                {description}
                            </Typography>
                        </Box>
                        <Box sx={{
                            width: 60,
                            height: 60,
                            borderRadius: '50%',
                            background: darkMode 
                                ? 'linear-gradient(45deg, #22c55e, #16a34a)' 
                                : 'linear-gradient(45deg, #22c55e, #16a34a)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '24px'
                        }}>
                            💰
                        </Box>
                    </Box>
                </Box>
            </Paper>

            {/* Card Input Section */}
            <Paper sx={{ 
                p: 3,
                mb: 3,
                backgroundColor: darkMode ? '#1e293b' : '#ffffff',
                borderRadius: '20px',
                border: `2px solid ${darkMode ? '#334155' : '#e2e8f0'}`,
                boxShadow: darkMode 
                    ? '0 10px 25px rgba(0,0,0,0.3)' 
                    : '0 10px 25px rgba(0,0,0,0.08)',
            }}>
                <Typography variant="h6" sx={{ 
                    mb: 3, 
                    color: darkMode ? '#ffffff' : '#1e293b',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1
                }}>
                    🔒 Secure Card Details
                </Typography>

                <Box sx={{ 
                    p: 3, 
                    border: `2px solid ${darkMode ? '#475569' : '#e2e8f0'}`, 
                    borderRadius: 3,
                    backgroundColor: darkMode ? '#0f172a' : '#f8fafc',
                    mb: 3,
                    transition: 'all 0.3s ease',
                    '&:focus-within': {
                        borderColor: darkMode ? '#22c55e' : '#059669',
                        boxShadow: `0 0 0 3px ${darkMode ? 'rgba(34, 197, 94, 0.1)' : 'rgba(5, 150, 105, 0.1)'}`,
                    }
                }}>
                    <CardElement 
                        options={{
                            ...CARD_ELEMENT_OPTIONS,
                            style: {
                                ...CARD_ELEMENT_OPTIONS.style,
                                base: {
                                    ...CARD_ELEMENT_OPTIONS.style.base,
                                    color: darkMode ? '#ffffff' : '#2c3e50',
                                    '::placeholder': {
                                        color: darkMode ? '#64748b' : '#9ca3af',
                                    },
                                }
                            }
                        }} 
                    />
                </Box>

                {errorMessage && (
                    <Alert 
                        severity="error" 
                        sx={{ 
                            mb: 3,
                            borderRadius: 2,
                            '& .MuiAlert-icon': {
                                fontSize: '1.5rem'
                            }
                        }}
                        icon={<ErrorIcon />}
                    >
                        {errorMessage}
                    </Alert>
                )}

                {paymentStatus === 'processing' && (
                    <Alert 
                        severity="info" 
                        sx={{ 
                            mb: 3,
                            borderRadius: 2,
                            backgroundColor: darkMode ? 'rgba(59, 130, 246, 0.1)' : 'rgba(59, 130, 246, 0.1)',
                        }}
                    >
                        🔄 Your payment is being processed securely...
                    </Alert>
                )}
                
                <Button
                    type="submit"
                    variant="contained"
                    fullWidth
                    disabled={!stripe || isProcessing}
                    sx={{
                        py: 2,
                        fontSize: '1.1rem',
                        fontWeight: 700,
                        borderRadius: 3,
                        background: darkMode 
                            ? 'linear-gradient(45deg, #22c55e, #16a34a)' 
                            : 'linear-gradient(45deg, #22c55e, #16a34a)',
                        boxShadow: '0 8px 25px rgba(34, 197, 94, 0.3)',
                        textTransform: 'none',
                        transition: 'all 0.3s ease',
                        '&:hover': {
                            transform: 'translateY(-2px)',
                            boxShadow: '0 12px 30px rgba(34, 197, 94, 0.4)',
                            background: darkMode 
                                ? 'linear-gradient(45deg, #16a34a, #15803d)' 
                                : 'linear-gradient(45deg, #16a34a, #15803d)',
                        },
                        '&:disabled': {
                            background: darkMode ? '#374151' : '#d1d5db',
                            transform: 'none',
                            boxShadow: 'none',
                        }
                    }}
                >
                    {isProcessing ? (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                            <CircularProgress size={24} color="inherit" />
                            <span>Processing Payment...</span>
                        </Box>
                    ) : (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <span>🚀</span>
                            <span>Pay Rs. {(amount / 100).toFixed(2)}</span>
                        </Box>
                    )}
                </Button>

                {/* Security Badge */}
                <Box sx={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    gap: 1,
                    mt: 2,
                    p: 1,
                    borderRadius: 2,
                    backgroundColor: darkMode ? 'rgba(34, 197, 94, 0.1)' : 'rgba(34, 197, 94, 0.1)',
                }}>
                    <Typography variant="caption" sx={{ 
                        color: darkMode ? '#22c55e' : '#059669',
                        fontWeight: 600
                    }}>
                        🔐 Secured by Stripe • SSL Encrypted • PCI Compliant
                    </Typography>
                </Box>
            </Paper>

            {/* Test Cards Section */}
            <Paper sx={{ 
                p: 3,
                backgroundColor: darkMode ? 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)' : 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)',
                borderRadius: '20px',
                border: `2px dashed ${darkMode ? '#3b82f6' : '#60a5fa'}`,
                position: 'relative',
                overflow: 'hidden'
            }}>
                {/* Background decoration */}
                <Box sx={{
                    position: 'absolute',
                    top: -30,
                    left: -30,
                    width: 80,
                    height: 80,
                    borderRadius: '50%',
                    background: darkMode ? 'rgba(59, 130, 246, 0.1)' : 'rgba(59, 130, 246, 0.1)',
                    zIndex: 0
                }} />
                
                <Box sx={{ position: 'relative', zIndex: 1 }}>
                    <Typography variant="h6" sx={{ 
                        color: darkMode ? '#60a5fa' : '#3b82f6',
                        fontWeight: 700,
                        mb: 1,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1
                    }}>
                        🧪 Test Cards for Demo
                    </Typography>
                    
                    <Typography variant="body2" sx={{ 
                        color: darkMode ? '#94a3b8' : '#64748b',
                        mb: 3,
                        fontStyle: 'italic'
                    }}>
                        Use these test card numbers to safely try different payment scenarios
                    </Typography>
                    
                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
                        {/* Success Card */}
                        <Box sx={{ 
                            p: 3, 
                            backgroundColor: darkMode ? 'rgba(34, 197, 94, 0.1)' : 'rgba(34, 197, 94, 0.05)',
                            borderRadius: 3,
                            border: `2px solid ${darkMode ? '#22c55e' : '#16a34a'}`,
                            position: 'relative',
                            overflow: 'hidden',
                            transition: 'all 0.3s ease',
                            cursor: 'pointer',
                            '&:hover': {
                                transform: 'translateY(-2px)',
                                boxShadow: `0 8px 25px ${darkMode ? 'rgba(34, 197, 94, 0.2)' : 'rgba(34, 197, 94, 0.15)'}`,
                            }
                        }}>
                            <Box sx={{
                                position: 'absolute',
                                top: -10,
                                right: -10,
                                width: 40,
                                height: 40,
                                borderRadius: '50%',
                                background: 'rgba(34, 197, 94, 0.2)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '18px'
                            }}>
                                ✅
                            </Box>
                            
                            <Typography variant="subtitle1" sx={{ 
                                color: darkMode ? '#22c55e' : '#059669',
                                fontWeight: 700,
                                mb: 1
                            }}>
                                Success Payment
                            </Typography>
                            <Typography variant="h6" sx={{ 
                                color: darkMode ? '#ffffff' : '#1e293b',
                                fontFamily: 'monospace',
                                letterSpacing: 1,
                                fontSize: '1rem'
                            }}>
                                4242 4242 4242 4242
                            </Typography>
                            <Typography variant="caption" sx={{ 
                                color: darkMode ? '#a3e635' : '#16a34a',
                                fontWeight: 600
                            }}>
                                Always succeeds
                            </Typography>
                        </Box>
                        
                        {/* Decline Card */}
                        <Box sx={{ 
                            p: 3, 
                            backgroundColor: darkMode ? 'rgba(239, 68, 68, 0.1)' : 'rgba(239, 68, 68, 0.05)',
                            borderRadius: 3,
                            border: `2px solid ${darkMode ? '#ef4444' : '#dc2626'}`,
                            position: 'relative',
                            overflow: 'hidden',
                            transition: 'all 0.3s ease',
                            cursor: 'pointer',
                            '&:hover': {
                                transform: 'translateY(-2px)',
                                boxShadow: `0 8px 25px ${darkMode ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.15)'}`,
                            }
                        }}>
                            <Box sx={{
                                position: 'absolute',
                                top: -10,
                                right: -10,
                                width: 40,
                                height: 40,
                                borderRadius: '50%',
                                background: 'rgba(239, 68, 68, 0.2)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '18px'
                            }}>
                                ❌
                            </Box>
                            
                            <Typography variant="subtitle1" sx={{ 
                                color: darkMode ? '#ef4444' : '#dc2626',
                                fontWeight: 700,
                                mb: 1
                            }}>
                                Decline Payment
                            </Typography>
                            <Typography variant="h6" sx={{ 
                                color: darkMode ? '#ffffff' : '#1e293b',
                                fontFamily: 'monospace',
                                letterSpacing: 1,
                                fontSize: '1rem'
                            }}>
                                4000 0000 0000 0002
                            </Typography>
                            <Typography variant="caption" sx={{ 
                                color: darkMode ? '#fca5a5' : '#dc2626',
                                fontWeight: 600
                            }}>
                                Always declines
                            </Typography>
                        </Box>
                    </Box>
                    
                    {/* Card Details Info */}
                    <Box sx={{ 
                        mt: 3,
                        p: 2.5, 
                        backgroundColor: darkMode ? 'rgba(251, 146, 60, 0.1)' : 'rgba(251, 146, 60, 0.05)',
                        borderRadius: 3,
                        border: `2px solid ${darkMode ? '#f59e0b' : '#d97706'}`,
                        textAlign: 'center'
                    }}>
                        <Typography variant="subtitle2" sx={{ 
                            color: darkMode ? '#fbbf24' : '#d97706',
                            fontWeight: 700,
                            mb: 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 1
                        }}>
                            💳 Additional Card Details
                        </Typography>
                        <Box sx={{ display: 'flex', justifyContent: 'center', gap: 4, flexWrap: 'wrap' }}>
                            <Box>
                                <Typography variant="caption" sx={{ 
                                    color: darkMode ? '#fcd34d' : '#d97706',
                                    fontWeight: 600,
                                    display: 'block'
                                }}>
                                    Expiry Date
                                </Typography>
                                <Typography variant="body2" sx={{ 
                                    color: darkMode ? '#ffffff' : '#1e293b',
                                    fontFamily: 'monospace',
                                    fontWeight: 600
                                }}>
                                    12/34
                                </Typography>
                            </Box>
                            <Box>
                                <Typography variant="caption" sx={{ 
                                    color: darkMode ? '#fcd34d' : '#d97706',
                                    fontWeight: 600,
                                    display: 'block'
                                }}>
                                    CVC Code
                                </Typography>
                                <Typography variant="body2" sx={{ 
                                    color: darkMode ? '#ffffff' : '#1e293b',
                                    fontFamily: 'monospace',
                                    fontWeight: 600
                                }}>
                                    123
                                </Typography>
                            </Box>
                        </Box>
                        <Typography variant="caption" sx={{ 
                            color: darkMode ? '#a3a3a3' : '#6b7280',
                            display: 'block',
                            mt: 1,
                            fontStyle: 'italic'
                        }}>
                            Any future date for expiry • Any 3 digits for CVC
                        </Typography>
                    </Box>
                </Box>
            </Paper>
        </Box>
    );
};

export default StripePaymentForm; 