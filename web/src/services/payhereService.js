import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api/payhere';

const payhereAPI = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

payhereAPI.interceptors.request.use((config) => {
    const token = sessionStorage.getItem('token') || localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

let sdkLoadPromise = null;

export const ensurePayHereSdkLoaded = () => {
    if (typeof window !== 'undefined' && window.payhere && typeof window.payhere.startPayment === 'function') {
        return Promise.resolve(window.payhere);
    }

    if (sdkLoadPromise) return sdkLoadPromise;

    sdkLoadPromise = new Promise((resolve, reject) => {
        if (typeof document === 'undefined') {
            reject(new Error('Browser environment required for PayHere'));
            return;
        }

        const existing = document.querySelector('script[src*="payhere.lk/lib/payhere.js"]');
        if (existing) {
            const checkInterval = setInterval(() => {
                if (window.payhere && typeof window.payhere.startPayment === 'function') {
                    clearInterval(checkInterval);
                    resolve(window.payhere);
                }
            }, 150);
            setTimeout(() => {
                clearInterval(checkInterval);
                if (window.payhere && typeof window.payhere.startPayment === 'function') {
                    resolve(window.payhere);
                } else {
                    sdkLoadPromise = null;
                    reject(new Error('PayHere SDK failed to initialize. Check your internet connection.'));
                }
            }, 8000);
            return;
        }

        const script = document.createElement('script');
        script.type = 'text/javascript';
        script.src = 'https://www.payhere.lk/lib/payhere.js';
        script.async = true;
        script.onload = () => {
            if (window.payhere && typeof window.payhere.startPayment === 'function') {
                resolve(window.payhere);
            } else {
                sdkLoadPromise = null;
                reject(new Error('PayHere SDK loaded but window.payhere is unavailable.'));
            }
        };
        script.onerror = () => {
            sdkLoadPromise = null;
            reject(new Error('Failed to load PayHere SDK (https://www.payhere.lk/lib/payhere.js).'));
        };
        document.head.appendChild(script);
    });

    return sdkLoadPromise;
};

export const payhereService = {
    getConfig: async () => {
        try {
            const response = await payhereAPI.get('/config');
            return response.data;
        } catch (error) {
            console.error('Error fetching PayHere config:', error);
            return { configured: false, sandbox: true };
        }
    },

    initiatePayment: async ({ amount, description, class_id, currency = 'LKR' }) => {
        try {
            const response = await payhereAPI.post('/initiate', {
                amount: Number(amount),
                description,
                class_id,
                currency,
            });
            return response.data;
        } catch (error) {
            console.error('Error initiating PayHere payment:', error);
            throw error.response?.data || { error: error.message || 'Failed to initiate PayHere payment' };
        }
    },

    confirmSandboxPayment: async (orderId) => {
        try {
            const response = await payhereAPI.post('/confirm-sandbox', { order_id: orderId });
            return response.data;
        } catch (error) {
            console.error('Error confirming PayHere sandbox payment:', error);
            throw error.response?.data || { error: error.message || 'Failed to confirm payment' };
        }
    },

    cancelOrFailPayment: async (orderId, status = 'canceled', reason = '') => {
        try {
            const response = await payhereAPI.post('/cancel', {
                order_id: orderId,
                status,
                reason,
            });
            return response.data;
        } catch (error) {
            console.warn('Error updating canceled PayHere status:', error);
            return null;
        }
    },
};

export default payhereService;
