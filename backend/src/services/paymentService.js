const crypto = require('crypto');

class PaymentService {
    constructor() {
        this.demoCards = {
            '4242424242424242': { type: 'visa', status: 'success' },
            '4000000000000002': { type: 'visa', status: 'declined', reason: 'Your card was declined.' },
            '5555555555554444': { type: 'mastercard', status: 'success' },
            '378282246310005': { type: 'amex', status: 'success' },
            '4000000000009995': { type: 'visa', status: 'declined', reason: 'Your card was declined.' },
            '4000000000009987': { type: 'visa', status: 'declined', reason: 'Your card was declined.' },
            '4000000000009979': { type: 'visa', status: 'declined', reason: 'Your card was declined.' },
            '4000000000000069': { type: 'visa', status: 'declined', reason: 'Your card was declined.' },
            '4000000000000127': { type: 'visa', status: 'declined', reason: 'Your card was declined.' },
            '4000000000000119': { type: 'visa', status: 'declined', reason: 'Your card was declined.' }
        };
    }

    // Validate card number using Luhn algorithm
    validateCardNumber(cardNumber) {
        const cleanNumber = cardNumber.replace(/\s/g, '');
        
        if (!/^\d{13,19}$/.test(cleanNumber)) {
            return false;
        }

        let sum = 0;
        let isEven = false;

        for (let i = cleanNumber.length - 1; i >= 0; i--) {
            let digit = parseInt(cleanNumber[i]);

            if (isEven) {
                digit *= 2;
                if (digit > 9) {
                    digit -= 9;
                }
            }

            sum += digit;
            isEven = !isEven;
        }

        return sum % 10 === 0;
    }

    // Validate expiration date
    validateExpiration(expiration) {
        const [month, year] = expiration.split('/').map(s => s.trim());
        const currentDate = new Date();
        const currentYear = currentDate.getFullYear() % 100;
        const currentMonth = currentDate.getMonth() + 1;

        const expMonth = parseInt(month);
        const expYear = parseInt(year);

        if (expMonth < 1 || expMonth > 12) {
            return false;
        }

        if (expYear < currentYear || (expYear === currentYear && expMonth < currentMonth)) {
            return false;
        }

        return true;
    }

    // Validate CVC
    validateCVC(cvc, cardType = 'visa') {
        const cvcLength = cardType === 'amex' ? 4 : 3;
        return /^\d{3,4}$/.test(cvc) && cvc.length === cvcLength;
    }

    // Process payment
    async processPayment(paymentData) {
        const {
            cardNumber,
            expiration,
            cvc,
            amount,
            currency = 'USD',
            email,
            description
        } = paymentData;

        // Clean card number
        const cleanCardNumber = cardNumber.replace(/\s/g, '');

        // Validate card number
        if (!this.validateCardNumber(cleanCardNumber)) {
            throw new Error('Invalid card number');
        }

        // Validate expiration
        if (!this.validateExpiration(expiration)) {
            throw new Error('Invalid or expired card');
        }

        // Validate CVC
        const cardType = this.getCardType(cleanCardNumber);
        if (!this.validateCVC(cvc, cardType)) {
            throw new Error('Invalid CVC');
        }

        // Validate email
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            throw new Error('Invalid email address');
        }

        // Validate amount
        if (!amount || amount <= 0) {
            throw new Error('Invalid amount');
        }

        // Check if it's a demo card
        const demoCard = this.demoCards[cleanCardNumber];
        
        if (demoCard) {
            if (demoCard.status === 'declined') {
                throw new Error(demoCard.reason || 'Your card was declined');
            }
        }

        // Simulate processing delay
        await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));

        // Generate transaction ID
        const transactionId = 'txn_' + crypto.randomBytes(8).toString('hex');

        // Simulate random failures (1% chance)
        if (Math.random() < 0.01) {
            throw new Error('Payment processing failed. Please try again.');
        }

        // Return successful payment result
        return {
            success: true,
            transactionId,
            amount,
            currency,
            status: 'succeeded',
            cardType,
            maskedCardNumber: `**** **** **** ${cleanCardNumber.slice(-4)}`,
            processedAt: new Date().toISOString(),
            description
        };
    }

    // Get card type based on number
    getCardType(cardNumber) {
        const cleanNumber = cardNumber.replace(/\s/g, '');
        
        if (/^4/.test(cleanNumber)) {
            return 'visa';
        } else if (/^5[1-5]/.test(cleanNumber)) {
            return 'mastercard';
        } else if (/^3[47]/.test(cleanNumber)) {
            return 'amex';
        } else if (/^6/.test(cleanNumber)) {
            return 'discover';
        } else {
            return 'unknown';
        }
    }

    // Get demo cards for testing
    getDemoCards() {
        return Object.entries(this.demoCards).map(([number, details]) => ({
            number: this.formatCardNumber(number),
            type: details.type,
            status: details.status,
            description: details.reason || 'Successful payment'
        }));
    }

    // Format card number with spaces
    formatCardNumber(number) {
        const clean = number.replace(/\s/g, '');
        const parts = [];
        for (let i = 0; i < clean.length; i += 4) {
            parts.push(clean.substring(i, i + 4));
        }
        return parts.join(' ');
    }

    // Create payment intent (similar to Stripe)
    async createPaymentIntent(amount, currency = 'USD', metadata = {}) {
        const intentId = 'pi_' + crypto.randomBytes(8).toString('hex');
        
        return {
            id: intentId,
            amount,
            currency,
            status: 'requires_payment_method',
            metadata,
            created: Math.floor(Date.now() / 1000)
        };
    }

    // Confirm payment intent
    async confirmPaymentIntent(intentId, paymentMethod) {
        // Simulate processing
        await new Promise(resolve => setTimeout(resolve, 1500));

        const transactionId = 'txn_' + crypto.randomBytes(8).toString('hex');

        return {
            id: intentId,
            status: 'succeeded',
            amount: paymentMethod.amount,
            currency: paymentMethod.currency,
            transactionId,
            processedAt: new Date().toISOString()
        };
    }
}

module.exports = new PaymentService(); 