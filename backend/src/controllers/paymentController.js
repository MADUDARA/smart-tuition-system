const paymentService = require('../services/paymentService');
const { PaymentRequest, QRCode, User, Classes } = require('../models');
const { Op } = require('sequelize');

// Process payment
const processPayment = async (req, res) => {
    try {
        const {
            cardNumber,
            expiration,
            cvc,
            amount,
            currency = 'USD',
            email,
            payment_request_id,
            description
        } = req.body;

        const student_id = req.user.id;

        // Validate payment request if provided
        if (payment_request_id) {
            const paymentRequest = await PaymentRequest.findOne({
                where: {
                    id: payment_request_id,
                    student_id,
                    status: 'approved'
                }
            });

            if (!paymentRequest) {
                return res.status(404).json({
                    success: false,
                    message: 'Payment request not found or not approved'
                });
            }
        }

        // Process payment
        const paymentResult = await paymentService.processPayment({
            cardNumber,
            expiration,
            cvc,
            amount,
            currency,
            email,
            description: description || `Tuition payment - ${amount} ${currency}`
        });

        // If payment request exists, update its status
        if (payment_request_id) {
            await PaymentRequest.update(
                { 
                    status: 'paid',
                    payment_date: new Date(),
                    transaction_id: paymentResult.transactionId
                },
                { where: { id: payment_request_id } }
            );
        }

        res.json({
            success: true,
            message: 'Payment processed successfully',
            data: paymentResult
        });

    } catch (error) {
        console.error('Payment processing error:', error);
        res.status(400).json({
            success: false,
            message: error.message || 'Payment processing failed',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get demo cards for testing
const getDemoCards = async (req, res) => {
    try {
        const demoCards = paymentService.getDemoCards();
        
        res.json({
            success: true,
            data: demoCards
        });
    } catch (error) {
        console.error('Error fetching demo cards:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching demo cards'
        });
    }
};

// Create payment intent
const createPaymentIntent = async (req, res) => {
    try {
        const { amount, currency = 'USD', metadata = {} } = req.body;

        if (!amount || amount <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid amount'
            });
        }

        const paymentIntent = await paymentService.createPaymentIntent(amount, currency, metadata);

        res.json({
            success: true,
            data: paymentIntent
        });

    } catch (error) {
        console.error('Error creating payment intent:', error);
        res.status(500).json({
            success: false,
            message: 'Error creating payment intent'
        });
    }
};

// Confirm payment intent
const confirmPaymentIntent = async (req, res) => {
    try {
        const { intentId, paymentMethod } = req.body;

        if (!intentId || !paymentMethod) {
            return res.status(400).json({
                success: false,
                message: 'Payment intent ID and payment method are required'
            });
        }

        const result = await paymentService.confirmPaymentIntent(intentId, paymentMethod);

        res.json({
            success: true,
            data: result
        });

    } catch (error) {
        console.error('Error confirming payment intent:', error);
        res.status(500).json({
            success: false,
            message: 'Error confirming payment intent'
        });
    }
};

// Get payment history for student
const getPaymentHistory = async (req, res) => {
    try {
        const student_id = req.user.id;

        const payments = await PaymentRequest.findAll({
            where: { student_id },
            include: [
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name']
                }
            ],
            order: [['created_at', 'DESC']]
        });

        res.json({
            success: true,
            data: payments
        });

    } catch (error) {
        console.error('Error fetching payment history:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching payment history'
        });
    }
};

// Validate card details
const validateCard = async (req, res) => {
    try {
        const { cardNumber, expiration, cvc } = req.body;

        const cardType = paymentService.getCardType(cardNumber);
        const isValidCard = paymentService.validateCardNumber(cardNumber);
        const isValidExpiration = paymentService.validateExpiration(expiration);
        const isValidCVC = paymentService.validateCVC(cvc, cardType);

        res.json({
            success: true,
            data: {
                cardType,
                isValidCard,
                isValidExpiration,
                isValidCVC,
                isValid: isValidCard && isValidExpiration && isValidCVC
            }
        });

    } catch (error) {
        console.error('Error validating card:', error);
        res.status(500).json({
            success: false,
            message: 'Error validating card'
        });
    }
};

// Get payment statistics
const getPaymentStats = async (req, res) => {
    try {
        const student_id = req.user.id;

        const totalPayments = await PaymentRequest.count({
            where: { 
                student_id,
                status: 'paid'
            }
        });

        const totalAmount = await PaymentRequest.sum('amount', {
            where: { 
                student_id,
                status: 'paid'
            }
        });

        const pendingPayments = await PaymentRequest.count({
            where: { 
                student_id,
                status: 'pending'
            }
        });

        res.json({
            success: true,
            data: {
                totalPayments,
                totalAmount: totalAmount || 0,
                pendingPayments
            }
        });

    } catch (error) {
        console.error('Error fetching payment stats:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching payment statistics'
        });
    }
};

// Get student's payment requests (for the original payments page)
const getStudentPaymentRequests = async (req, res) => {
    try {
        const student_id = req.user.id;

        const paymentRequests = await PaymentRequest.findAll({
            where: { student_id },
            include: [
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name']
                },
                {
                    model: User,
                    as: 'approver',
                    attributes: ['id', 'name']
                }
            ],
            order: [['created_at', 'DESC']]
        });

        res.json({
            success: true,
            data: paymentRequests
        });

    } catch (error) {
        console.error('Error fetching student payment requests:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching payment requests',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

module.exports = {
    processPayment,
    getDemoCards,
    createPaymentIntent,
    confirmPaymentIntent,
    getPaymentHistory,
    validateCard,
    getPaymentStats,
    getStudentPaymentRequests
}; 