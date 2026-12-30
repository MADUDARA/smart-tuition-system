import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api/stripe';

// Get auth token from localStorage
const getAuthToken = () => {
    return localStorage.getItem('token');
};

// Create axios instance with default config
const stripeAPI = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Add auth token to requests
stripeAPI.interceptors.request.use((config) => {
    const token = getAuthToken();
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

export const stripeService = {
    // Create payment intent
    createPaymentIntent: async (amount, description, metadata = {}) => {
        try {
            const response = await stripeAPI.post('/create-payment-intent', {
                amount: Math.round(amount * 100), // Convert to cents
                description,
                metadata
            });
            return response.data;
        } catch (error) {
            console.error('Error creating payment intent:', error);
            throw error.response?.data || error.message;
        }
    },

    // Get payment history
    getPaymentHistory: async (page = 1, limit = 10) => {
        try {
            const response = await stripeAPI.get('/payment-history', {
                params: { page, limit }
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching payment history:', error);
            throw error.response?.data || error.message;
        }
    },

    // Confirm payment
    confirmPayment: async (paymentIntentId) => {
        try {
            const response = await stripeAPI.post('/confirm-payment', {
                paymentIntentId
            });
            return response.data;
        } catch (error) {
            console.error('Error confirming payment:', error);
            throw error.response?.data || error.message;
        }
    },

    // Get payment details
    getPaymentDetails: async (paymentIntentId) => {
        try {
            const response = await stripeAPI.get(`/payment-details/${paymentIntentId}`);
            return response.data;
        } catch (error) {
            console.error('Error fetching payment details:', error);
            throw error.response?.data || error.message;
        }
    },

    // Send receipt to Sub-Admin for approval
    sendReceiptToSubAdmin: async (paymentId, paymentDetails) => {
        try {
            const response = await stripeAPI.post('/send-receipt-to-subadmin', {
                paymentId,
                paymentDetails
            });
            return response.data;
        } catch (error) {
            console.error('Error sending receipt to Sub-Admin:', error);
            throw error.response?.data || error.message;
        }
    },

    // Get pending approvals (Sub-Admin only)
    getPendingApprovals: async () => {
        try {
            const response = await stripeAPI.get('/pending-approvals');
            return response.data;
        } catch (error) {
            console.error('Error fetching pending approvals:', error);
            throw error.response?.data || error.message;
        }
    },

    // Approve payment (Sub-Admin only)
    approvePayment: async (paymentId, comments = '') => {
        try {
            const response = await stripeAPI.post(`/approve-payment/${paymentId}`, {
                comments
            });
            return response.data;
        } catch (error) {
            console.error('Error approving payment:', error);
            throw error.response?.data || error.message;
        }
    },

    // Reject payment (Sub-Admin only)
    rejectPayment: async (paymentId, comments = '') => {
        try {
            const response = await stripeAPI.post(`/reject-payment/${paymentId}`, {
                comments
            });
            return response.data;
        } catch (error) {
            console.error('Error rejecting payment:', error);
            throw error.response?.data || error.message;
        }
    }
};

export default stripeService; 