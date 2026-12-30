import React, { useState, useEffect } from 'react';
import {
  Box,
  Stepper,
  Step,
  StepLabel,
  Button,
  Typography,
  TextField,
  Grid,
  Card,
  CardContent,
  Alert,
  CircularProgress,
  Chip,
  Divider,
  Paper,
  FormControl,
  InputLabel,
  Select,
  MenuItem
} from '@mui/material';
import { styled } from '@mui/material/styles';
import {
  AccountBalance as BankIcon,
  Person as PersonIcon,
  Email as EmailIcon,
  Payment as PaymentIcon,
  CheckCircle as CheckIcon,
  Error as ErrorIcon,
  Download as DownloadIcon
} from '@mui/icons-material';

const StyledCard = styled(Card)(({ theme }) => ({
  marginBottom: theme.spacing(2),
  '& .MuiCardContent-root': {
    padding: theme.spacing(3)
  }
}));

const ConfirmationField = styled(Box)(({ theme }) => ({
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: theme.spacing(2),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
  marginBottom: theme.spacing(2),
  backgroundColor: theme.palette.grey[50]
}));

const DemoBanner = styled(Alert)(({ theme }) => ({
  marginBottom: theme.spacing(3),
  backgroundColor: '#e3f2fd',
  border: '1px solid #2196f3',
  '& .MuiAlert-icon': {
    color: 'var(--org-primary, #1976D2)'
  }
}));

const PaymentForm = ({ onPaymentSuccess, onClose }) => {
  const [activeStep, setActiveStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [shouldClose, setShouldClose] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [classes, setClasses] = useState([]);
  const [classesLoading, setClassesLoading] = useState(true);

  // Get current logged-in user details and Super Admin email
  useEffect(() => {
    const getUserDetails = async () => {
      try {
        const token = localStorage.getItem('token');
        const userData = localStorage.getItem('user');
        
        if (userData) {
          const user = JSON.parse(userData);
          setCurrentUser(user);
          
          // Set Super Admin details (you can update these as needed)
          const superAdminEmail = 'superadmin@example.com'; // Super Admin email
          const superAdminName = 'Smart Tuition System - Admin'; // Super Admin name
          
          // Initialize form data with current user details and Super Admin info
          setFormData(prev => ({
            ...prev,
            senderEmail: user.email || '',
            senderName: user.name || '',
            paypalEmail: user.email || '',
            receiverEmail: superAdminEmail,
            receiverName: superAdminName,
            description: `Tuition Payment - ${user.name || 'Student'}`
          }));
        }

        // Fetch student's classes
        if (token) {
          try {
            const response = await fetch('http://localhost:5000/api/classes/student', {
              headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.ok) {
              const classesData = await response.json();
              setClasses(classesData);
            }
          } catch (error) {
            console.error('Error fetching classes:', error);
          } finally {
            setClassesLoading(false);
          }
        }
      } catch (error) {
        console.error('Error getting user details:', error);
      }
    };

    getUserDetails();
  }, []);

  // Prevent auto-closing when payment is successful
  useEffect(() => {
    if (shouldClose && onClose) {
      onClose();
    }
  }, [shouldClose, onClose]);

  const [formData, setFormData] = useState({
    // Payment Details
    amount: '5000',
    class_id: '', // Add class selection
    receiverEmail: 'superadmin@example.com', // Super Admin email
    receiverName: 'Smart Tuition System - Admin',
    senderEmail: '',
    senderName: '',
    description: 'Tuition Payment',
    payment_method: 'card', // Default to card payment
    
    // PayPal Demo Data
    paypalEmail: '',
    paypalPassword: 'demo123',
    
    // Card Payment Details
    cardNumber: '',
    cardHolderName: '',
    expiryDate: '',
    cvv: '',
    cardType: 'credit' // credit or debit
  });

  const steps = [
    'Payment Details',
    'Card Information',
    'Confirm Payment',
    'Processing',
    'Success'
  ];

  const handleNext = () => {
    setActiveStep((prevActiveStep) => prevActiveStep + 1);
  };

  const handleBack = () => {
    setActiveStep((prevActiveStep) => prevActiveStep - 1);
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const validateStep = (step) => {
    switch (step) {
      case 0:
        return formData.amount && formData.receiverEmail && formData.description && formData.class_id;
      case 1:
        // Card information validation
        if (formData.payment_method === 'card') {
          return formData.cardNumber && 
                 formData.cardHolderName && 
                 formData.expiryDate && 
                 formData.cvv &&
                 formData.cardNumber.replace(/\s/g, '').length >= 13 &&
                 formData.cvv.length >= 3;
        }
        return true;
      case 2:
        return true; // Confirmation step is always valid
      default:
        return true;
    }
  };

  const processStudentPayment = async () => {
    setLoading(true);
    setError('');
    
    try {
      const token = localStorage.getItem('token');
      
      if (!token) {
        throw new Error('Authentication required. Please login again.');
      }

      // Validate required fields before sending
      if (!formData.amount || !formData.class_id || !currentUser?.id) {
        const missingFields = [];
        if (!formData.amount) missingFields.push('Amount');
        if (!formData.class_id) missingFields.push('Class selection');
        if (!currentUser?.id) missingFields.push('Student ID');
        
        throw new Error(`${missingFields.join(', ')} are required. Please complete all required fields.`);
      }

      // Call the student payment API
      const response = await fetch('http://localhost:5000/api/student-payments/process', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          amount: parseFloat(formData.amount),
          student_id: currentUser.id, // Use current user ID
          class_id: formData.class_id, // Use selected class ID
          payment_method: formData.payment_method, // Use selected payment method
          description: formData.description,
          receiver_account_id: 1, // Default organization account
          // Add card details for card payments (in real implementation, these would be encrypted)
          card_details: formData.payment_method === 'card' ? {
            card_type: formData.cardType,
            last_four: formData.cardNumber.slice(-4),
            card_holder: formData.cardHolderName
          } : undefined
        })
      });

      const result = await response.json();

      if (result.success) {
        setTransactionId(result.data.transaction_id);
        setSuccess('Payment processed successfully!');
        
        // Move to success step
        setActiveStep(4);
        
        // Call onPaymentSuccess callback but don't auto-close
        onPaymentSuccess && onPaymentSuccess({
          transactionId: result.data.transaction_id,
          amount: formData.amount,
          currency: 'LKR',
          status: 'completed',
          receiver: formData.receiverName,
          sender: formData.senderName
        });
        // Don't close the dialog - let user download receipt first
        // setShouldClose(true);
        // onClose && onClose();
      } else {
        throw new Error(result.message || 'Payment failed');
      }
    } catch (error) {
      console.error('Payment error:', error);
      setError(error.message || 'Payment failed. Please try again.');
      // Go back to confirmation step on error
      setActiveStep(2);
    } finally {
      setLoading(false);
    }
  };

  const downloadReceipt = () => {
    const selectedClass = classes.find(c => c.class_id === formData.class_id);
    
    const receiptData = {
      transactionId: transactionId,
      amount: parseFloat(formData.amount).toLocaleString(),
      date: new Date().toLocaleDateString(),
      time: new Date().toLocaleTimeString(),
      paymentMethod: formData.payment_method === 'card' ? 'Credit/Debit Card' : 'Bank Transfer',
      description: formData.description,
      class: selectedClass ? `${selectedClass.class_name || selectedClass.subject} - ${selectedClass.teacher_name || 'Teacher'}` : 'Not selected',
      student: currentUser?.name || 'N/A',
      studentEmail: currentUser?.email || 'N/A'
    };

    // Create receipt content
    const receiptContent = `
SMART TUITION SYSTEM
Payment Receipt

Transaction ID: ${receiptData.transactionId}
Date: ${receiptData.date}
Time: ${receiptData.time}

PAYMENT DETAILS:
Amount: Rs. ${receiptData.amount}
Payment Method: ${receiptData.paymentMethod}
Description: ${receiptData.description}
Class: ${receiptData.class}

STUDENT DETAILS:
Name: ${receiptData.student}
Email: ${receiptData.studentEmail}

STATUS: Payment Successful ✅

Thank you for your payment!
This is a computer-generated receipt.
    `.trim();

    // Create and download file
    const blob = new Blob([receiptContent], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `receipt_${transactionId}_${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  };

  const renderPaymentDetails = () => (
    <StyledCard>
      <CardContent>
        <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <PaymentIcon color="primary" />
          Payment Details
        </Typography>
        
        <Alert severity="info" sx={{ mb: 3 }}>
          <Typography variant="body2">
            Please fill in all required fields marked with * to proceed with your payment.
          </Typography>
        </Alert>
        
        <Grid container spacing={3}>
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              label="Amount (LKR)"
              type="number"
              value={formData.amount}
              onChange={(e) => handleInputChange('amount', e.target.value)}
              InputProps={{
                startAdornment: <Typography variant="body2" sx={{ mr: 1 }}>Rs.</Typography>,
              }}
              required
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              label="Receiver Email"
              type="email"
              value={formData.receiverEmail}
              onChange={(e) => handleInputChange('receiverEmail', e.target.value)}
              required
            />
          </Grid>
          <Grid item xs={12}>
            <TextField
              fullWidth
              label="Payment Description"
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              placeholder="e.g., Monthly Tuition Payment, Exam Fee, etc."
              required
            />
          </Grid>
          <Grid item xs={12}>
            <FormControl fullWidth required error={!formData.class_id && activeStep > 0}>
              <InputLabel>Select Class *</InputLabel>
              <Select
                value={formData.class_id}
                onChange={(e) => {
                  handleInputChange('class_id', e.target.value);
                }}
                label="Select Class *"
                disabled={classesLoading}
              >
                {classesLoading ? (
                  <MenuItem disabled>Loading classes...</MenuItem>
                ) : classes.length > 0 ? (
                  classes.map((cls) => (
                    <MenuItem key={cls.class_id} value={cls.class_id}>
                      {cls.class_name || cls.subject} - {cls.teacher_name || 'Teacher'}
                    </MenuItem>
                  ))
                ) : (
                  <MenuItem disabled>No classes available</MenuItem>
                )}
              </Select>
              {!formData.class_id && activeStep > 0 && (
                <Typography variant="caption" color="error" sx={{ mt: 0.5 }}>
                  Please select a class to continue
                </Typography>
              )}
            </FormControl>
          </Grid>
          <Grid item xs={12}>
            <FormControl fullWidth>
              <InputLabel>Payment Method</InputLabel>
              <Select
                value={formData.payment_method}
                onChange={(e) => handleInputChange('payment_method', e.target.value)}
                label="Payment Method"
              >
                <MenuItem value="card">Credit/Debit Card</MenuItem>
                <MenuItem value="bank_transfer">Bank Transfer</MenuItem>
              </Select>
            </FormControl>
          </Grid>
        </Grid>
      </CardContent>
    </StyledCard>
  );

  const renderConfirmation = () => (
    <StyledCard>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Confirm Payment Details
        </Typography>
        <ConfirmationField>
          <Typography>Amount:</Typography>
          <Typography variant="h6" color="primary">
            LKR {parseFloat(formData.amount).toLocaleString()}
          </Typography>
        </ConfirmationField>
        <ConfirmationField>
          <Typography>Receiver:</Typography>
          <Typography>{formData.receiverName}</Typography>
        </ConfirmationField>
        <ConfirmationField>
          <Typography>Description:</Typography>
          <Typography>{formData.description}</Typography>
        </ConfirmationField>
        <ConfirmationField>
          <Typography>Class:</Typography>
          <Typography>
            {(() => {
              const selectedClass = classes.find(c => c.class_id === formData.class_id);
              return selectedClass ? `${selectedClass.class_name || selectedClass.subject} - ${selectedClass.teacher_name || 'Teacher'}` : 'Not selected';
            })()}
          </Typography>
        </ConfirmationField>
        <ConfirmationField>
          <Typography>Payment Method:</Typography>
          <Typography>{formData.payment_method === 'card' ? 'Credit/Debit Card' : 'Bank Transfer'}</Typography>
        </ConfirmationField>
        {formData.payment_method === 'card' && (
          <ConfirmationField>
            <Typography>Card Type:</Typography>
            <Typography>{formData.cardType === 'credit' ? 'Credit Card' : 'Debit Card'}</Typography>
          </ConfirmationField>
        )}
      </CardContent>
    </StyledCard>
  );

  const renderCardInformation = () => (
    <StyledCard>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Card Payment Information
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={12}>
            <TextField
              fullWidth
              label="Card Number"
              value={formData.cardNumber}
              onChange={(e) => handleInputChange('cardNumber', e.target.value)}
              placeholder="1234 5678 9012 3456"
              inputProps={{ maxLength: 19 }}
            />
          </Grid>
          <Grid item xs={12}>
            <TextField
              fullWidth
              label="Card Holder Name"
              value={formData.cardHolderName}
              onChange={(e) => handleInputChange('cardHolderName', e.target.value)}
              placeholder="JOHN DOE"
            />
          </Grid>
          <Grid item xs={6}>
            <TextField
              fullWidth
              label="Expiry Date"
              value={formData.expiryDate}
              onChange={(e) => handleInputChange('expiryDate', e.target.value)}
              placeholder="MM/YY"
              inputProps={{ maxLength: 5 }}
            />
          </Grid>
          <Grid item xs={6}>
            <TextField
              fullWidth
              label="CVV"
              value={formData.cvv}
              onChange={(e) => handleInputChange('cvv', e.target.value)}
              placeholder="123"
              inputProps={{ maxLength: 4 }}
              type="password"
            />
          </Grid>
          <Grid item xs={12}>
            <FormControl fullWidth>
              <InputLabel>Card Type</InputLabel>
              <Select
                value={formData.cardType}
                onChange={(e) => handleInputChange('cardType', e.target.value)}
                label="Card Type"
              >
                <MenuItem value="credit">Credit Card</MenuItem>
                <MenuItem value="debit">Debit Card</MenuItem>
              </Select>
            </FormControl>
          </Grid>
        </Grid>
        <Alert severity="info" sx={{ mt: 2 }}>
          This is a demo payment system. No real card information will be processed.
        </Alert>
      </CardContent>
    </StyledCard>
  );

  const renderPayPalLogin = () => (
    <StyledCard>
      <CardContent>
        <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <PaymentIcon color="primary" />
          PayPal Login
        </Typography>
        
        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <img 
            src="https://www.paypalobjects.com/webstatic/mktg/logo/pp_cc_mark_37x23.jpg" 
            alt="PayPal" 
            style={{ height: 40, marginBottom: 16 }}
          />
          <Typography variant="body2" color="text.secondary">
            Please login to your PayPal account to complete the payment
          </Typography>
        </Box>
        
        <Grid container spacing={3}>
          <Grid item xs={12}>
            <TextField
              fullWidth
              label="PayPal Email"
              type="email"
              value={formData.paypalEmail}
              onChange={(e) => handleInputChange('paypalEmail', e.target.value)}
              placeholder="Enter your PayPal email"
              required
            />
          </Grid>
          <Grid item xs={12}>
            <TextField
              fullWidth
              label="PayPal Password"
              type="password"
              value={formData.paypalPassword}
              onChange={(e) => handleInputChange('paypalPassword', e.target.value)}
              placeholder="Enter your PayPal password"
              required
            />
          </Grid>
        </Grid>
        
        <Box sx={{ mt: 3, p: 2, bgcolor: '#fff3cd', borderRadius: 1, border: '1px solid #ffeaa7' }}>
          <Typography variant="body2" sx={{ color: '#856404' }}>
            <strong>Payment Details:</strong>
            <br/>
            Student: {currentUser?.name || 'Loading...'}
            <br/>
            Email: {currentUser?.email || 'Loading...'}
            <br/>
            Password: demo123
          </Typography>
        </Box>
      </CardContent>
    </StyledCard>
  );

  const renderProcessing = () => (
    <StyledCard>
      <CardContent>
        <Box sx={{ textAlign: 'center', py: 4 }}>
          <CircularProgress size={60} sx={{ mb: 2 }} />
          <Typography variant="h6" gutterBottom>
            Processing Payment...
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Please wait while we process your payment through PayPal
          </Typography>
        </Box>
      </CardContent>
    </StyledCard>
  );

  const renderSuccess = () => (
    <StyledCard>
      <CardContent>
        <Box sx={{ textAlign: 'center', py: 4 }}>
          <CheckIcon sx={{ fontSize: 60, color: '#4caf50', mb: 2 }} />
          <Typography variant="h5" gutterBottom sx={{ color: '#4caf50' }}>
            Payment Successful!
          </Typography>
          <Typography variant="body1" sx={{ mb: 2 }}>
            Your payment of Rs. {formData.amount} has been processed successfully.
          </Typography>
          <Chip 
            label={`Transaction ID: ${transactionId}`} 
            variant="outlined" 
            sx={{ mb: 2 }}
          />
          
          {/* Payment Details */}
          <Box sx={{ 
            bgcolor: '#f5f5f5', 
            p: 2, 
            borderRadius: 2, 
            mb: 3,
            textAlign: 'left'
          }}>
            <Typography variant="h6" gutterBottom>Payment Details:</Typography>
            <Typography variant="body2" sx={{ mb: 1 }}>
              <strong>Amount:</strong> Rs. {parseFloat(formData.amount).toLocaleString()}
            </Typography>
            <Typography variant="body2" sx={{ mb: 1 }}>
              <strong>Date:</strong> {new Date().toLocaleDateString()}
            </Typography>
            <Typography variant="body2" sx={{ mb: 1 }}>
              <strong>Time:</strong> {new Date().toLocaleTimeString()}
            </Typography>
            <Typography variant="body2" sx={{ mb: 1 }}>
              <strong>Payment Method:</strong> {formData.payment_method === 'card' ? 'Credit/Debit Card' : 'Bank Transfer'}
            </Typography>
            <Typography variant="body2" sx={{ mb: 1 }}>
              <strong>Description:</strong> {formData.description}
            </Typography>
            {(() => {
              const selectedClass = classes.find(c => c.class_id === formData.class_id);
              return (
                <Typography variant="body2" sx={{ mb: 1 }}>
                  <strong>Class:</strong> {selectedClass ? `${selectedClass.class_name || selectedClass.subject} - ${selectedClass.teacher_name || 'Teacher'}` : 'Not selected'}
                </Typography>
              );
            })()}
            <Typography variant="body2">
              <strong>Student:</strong> {currentUser?.name || 'N/A'}
            </Typography>
          </Box>
          
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            You will receive a confirmation email shortly.
          </Typography>
        </Box>
      </CardContent>
    </StyledCard>
  );

  const getStepContent = (step) => {
    switch (step) {
      case 0:
        return renderPaymentDetails();
      case 1:
        return renderCardInformation();
      case 2:
        return renderConfirmation();
      case 3:
        return renderProcessing();
      case 4:
        return renderSuccess();
      default:
        return 'Unknown step';
    }
  };

  const renderStepButtons = () => {
    if (activeStep === 3) {
      // Processing step - no buttons
      return null;
    }

    if (activeStep === 4) {
      // Success step - download receipt and close buttons
      return (
        <Box sx={{ display: 'flex', justifyContent: 'center', gap: 2, mt: 3 }}>
          <Button
            variant="contained"
            onClick={downloadReceipt}
            startIcon={<DownloadIcon />}
            sx={{ 
              backgroundColor: '#2196f3',
              '&:hover': { backgroundColor: 'var(--org-primary, #1976D2)' }
            }}
          >
            Download Receipt
          </Button>
          <Button
            variant="outlined"
            onClick={() => {
              setShouldClose(true);
              onClose && onClose();
            }}
            sx={{ 
              borderColor: '#4caf50',
              color: '#4caf50',
              '&:hover': { 
                borderColor: '#45a049',
                backgroundColor: '#f0f8f0'
              }
            }}
          >
            Close
          </Button>
        </Box>
      );
    }

    if (activeStep === 2) {
      // Confirmation step - proceed to payment
      return (
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 3 }}>
          <Button
            variant="outlined"
            onClick={handleBack}
          >
            Back
          </Button>
          <Button
            variant="contained"
            onClick={() => {
              handleNext();
              processStudentPayment();
            }}
            disabled={!validateStep(activeStep)}
            sx={{ 
              backgroundColor: '#0070ba',
              '&:hover': { backgroundColor: '#005ea6' }
            }}
          >
            Confirm & Pay
          </Button>
        </Box>
      );
    }

    // Other steps
    return (
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 3 }}>
        <Button
          variant="outlined"
          disabled={activeStep === 0}
          onClick={handleBack}
        >
          Back
        </Button>
        <Button
          variant="contained"
          onClick={handleNext}
          disabled={!validateStep(activeStep)}
          sx={{ 
            backgroundColor: '#0070ba',
            '&:hover': { backgroundColor: '#005ea6' }
          }}
        >
          {activeStep === 1 ? 'Next' : 'Next'}
        </Button>
      </Box>
    );
  };

  return (
    <Box sx={{ maxWidth: 600, mx: 'auto', p: 2 }}>
      <DemoBanner severity="info">
        <Typography variant="body2">
          🧪 <strong>Card Payment Demo Mode</strong>
          <br/>
          This is a demonstration of card payment processing.
          <br/>
          All transactions are simulated and no real money is transferred.
        </Typography>
      </DemoBanner>

      {activeStep < 5 && (
        <>
          <Typography variant="h4" gutterBottom align="center">
            Card Payment Demo
          </Typography>
          <Typography variant="body1" color="text.secondary" align="center" sx={{ mb: 3 }}>
            Complete your payment in {steps.length} easy steps
          </Typography>

          <Stepper activeStep={activeStep} sx={{ mb: 4 }}>
            {steps.map((label) => (
              <Step key={label}>
                <StepLabel>{label}</StepLabel>
              </Step>
            ))}
          </Stepper>
        </>
      )}

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {success}
        </Alert>
      )}

      {getStepContent(activeStep)}

      {renderStepButtons()}
    </Box>
  );
};

export default PaymentForm; 