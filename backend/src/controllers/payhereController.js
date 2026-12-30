const crypto = require('crypto');
const db = require('../database/db');
const {
    User,
    StudentDetail,
    Classes,
    FinancialTransaction,
    TransactionCategory,
} = require('../models');
const { findActiveFreeCard } = require('./freeCardController');

const getPayHereConfig = () => {
    const merchantId = (process.env.PAYHERE_MERCHANT_ID || '').trim();
    const merchantSecret = (process.env.PAYHERE_MERCHANT_SECRET || '').trim();
    const sandbox = String(process.env.PAYHERE_SANDBOX || 'true').toLowerCase() !== 'false';
    const frontendBase = (process.env.FRONTEND_URL || 'https://localhost:3001').replace(/\/+$/, '');
    const backendBase = (process.env.BACKEND_PUBLIC_URL || 'http://localhost:5000').replace(/\/+$/, '');

    return {
        merchantId,
        merchantSecret,
        sandbox,
        configured: Boolean(merchantId && merchantSecret),
        returnUrl: (process.env.PAYHERE_RETURN_URL || `${frontendBase}/student/payments?gateway=payhere&status=return`).trim(),
        cancelUrl: (process.env.PAYHERE_CANCEL_URL || `${frontendBase}/student/payments?gateway=payhere&status=cancel`).trim(),
        notifyUrl: (process.env.PAYHERE_NOTIFY_URL || `${backendBase}/api/payhere/notify`).trim(),
    };
};

// Official PayHere MD5 initiation hash:
// UPPER(MD5(merchant_id + order_id + amount.toFixed(2) + currency + UPPER(MD5(merchant_secret))))
const generatePayHereHash = (merchantId, orderId, amount, currency, merchantSecret) => {
    const hashedSecret = crypto
        .createHash('md5')
        .update(String(merchantSecret))
        .digest('hex')
        .toUpperCase();

    const formattedAmount = Number(amount).toFixed(2);
    const payload = `${merchantId}${orderId}${formattedAmount}${currency}${hashedSecret}`;

    return crypto
        .createHash('md5')
        .update(payload)
        .digest('hex')
        .toUpperCase();
};

// Official PayHere server-to-server notify_url signature:
// UPPER(MD5(merchant_id + order_id + payhere_amount + payhere_currency + status_code + UPPER(MD5(merchant_secret))))
const verifyPayHereNotifySignature = ({
    merchant_id,
    order_id,
    payhere_amount,
    payhere_currency,
    status_code,
    md5sig,
    merchantSecret,
}) => {
    if (!merchantSecret || !md5sig) return false;
    const hashedSecret = crypto
        .createHash('md5')
        .update(String(merchantSecret))
        .digest('hex')
        .toUpperCase();

    const localPayload = `${merchant_id}${order_id}${payhere_amount}${payhere_currency}${status_code}${hashedSecret}`;
    const localSig = crypto
        .createHash('md5')
        .update(localPayload)
        .digest('hex')
        .toUpperCase();

    return localSig === String(md5sig).toUpperCase();
};

const ensurePayHereTable = async () => {
    await db.query(`
        CREATE TABLE IF NOT EXISTS payhere_payments (
            id SERIAL PRIMARY KEY,
            order_id VARCHAR(120) UNIQUE NOT NULL,
            user_id VARCHAR(255) NOT NULL,
            class_id VARCHAR(255),
            amount DECIMAL(12, 2) NOT NULL,
            currency VARCHAR(10) NOT NULL DEFAULT 'LKR',
            description TEXT,
            status VARCHAR(30) NOT NULL DEFAULT 'pending',
            payhere_payment_id VARCHAR(120),
            payment_method VARCHAR(60),
            status_code VARCHAR(20),
            status_message TEXT,
            sandbox BOOLEAN NOT NULL DEFAULT TRUE,
            metadata JSONB,
            raw_notify_payload JSONB,
            created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
    `);
};

const recordFinancialTransactionForPayHere = async (paymentRow, extra = {}) => {
    try {
        if (!paymentRow || !FinancialTransaction || !TransactionCategory) return null;

        const txId = String(paymentRow.order_id);
        const existing = await FinancialTransaction.findOne({
            where: { transaction_id: txId },
            raw: true,
        });
        if (existing) return existing;

        let category = await TransactionCategory.findOne({
            where: { type: 'revenue' },
            order: [['id', 'ASC']],
            raw: true,
        });
        if (!category) {
            category = await TransactionCategory.create({
                name: 'Tuition Fees',
                type: 'revenue',
                description: 'Student tuition fee payments',
            });
        }

        const paidDate = new Date();
        const monthKey = `${paidDate.getFullYear()}-${String(paidDate.getMonth() + 1).padStart(2, '0')}`;
        const baseDesc = paymentRow.description || 'PayHere Tuition Payment';
        const description = baseDesc.includes('Month:') ? baseDesc : `Month: ${monthKey} | ${baseDesc}`;

        const rawMethod = String(extra.method || paymentRow.payment_method || 'VISA/MASTER').toLowerCase();
        const methodNormalized = rawMethod.includes('bank') ? 'bank_transfer' : 'card';

        return await FinancialTransaction.create({
            category_id: category.id,
            amount: Number(parseFloat(paymentRow.amount || 0).toFixed(2)),
            transaction_type: 'revenue',
            payment_method: methodNormalized,
            description,
            status: 'completed',
            source: 'payhere_payment',
            student_id: String(paymentRow.user_id),
            class_id: paymentRow.class_id || null,
            transaction_id: txId,
            date: paidDate,
        });
    } catch (err) {
        console.warn('Could not sync FinancialTransaction for PayHere payment:', err.message);
        return null;
    }
};

const payhereController = {
    // Public-safe configuration status for the authenticated Student Portal
    getConfig: async (req, res) => {
        const cfg = getPayHereConfig();
        res.json({
            configured: cfg.configured,
            sandbox: cfg.sandbox,
            currency: 'LKR',
            supported_methods: ['Visa', 'Mastercard', 'Debit Card', 'Credit Card', 'LankaQR', 'Genie', 'FriMi'],
        });
    },

    // Initiate a PayHere Onsite Checkout session (returns hash & payment object for payhere.startPayment)
    initiatePayment: async (req, res) => {
        try {
            const cfg = getPayHereConfig();
            if (!cfg.configured) {
                return res.status(503).json({
                    error: 'PayHere is not configured yet. Add PAYHERE_MERCHANT_ID and PAYHERE_MERCHANT_SECRET in backend/.env and restart the backend server.',
                    code: 'PAYHERE_NOT_CONFIGURED',
                });
            }

            await ensurePayHereTable();

            const userId = String(req.user.id);
            const { amount, description, class_id, currency = 'LKR' } = req.body || {};
            const numericAmount = Number(amount);

            if (!Number.isFinite(numericAmount) || numericAmount < 50) {
                return res.status(400).json({ error: 'Amount must be at least Rs. 50' });
            }

            if (!description || !String(description).trim()) {
                return res.status(400).json({ error: 'Payment description is required' });
            }

            if (!class_id) {
                return res.status(400).json({ error: 'Please select a class for this payment' });
            }

            // Free card guard
            const freeCard = await findActiveFreeCard(userId, class_id);
            if (freeCard) {
                return res.status(403).json({
                    error: 'You have a free card for this class. No payment is needed.',
                    free_card: true,
                });
            }

            const [user, studentDetail, classObj] = await Promise.all([
                User ? User.findByPk(userId, { raw: true }) : null,
                StudentDetail ? StudentDetail.findOne({ where: { user_id: userId }, raw: true }) : null,
                Classes ? Classes.findOne({ where: { class_id: String(class_id) }, raw: true }) : null,
            ]);

            const fullName = String(user?.name || 'Student User').trim();
            const nameParts = fullName.split(/\s+/);
            const firstName = nameParts[0] || 'Student';
            const lastName = nameParts.slice(1).join(' ') || 'User';

            const addressParts = [studentDetail?.street, studentDetail?.city, studentDetail?.district].filter(Boolean);
            const address = addressParts.length > 0 ? addressParts.join(', ') : 'Colombo, Sri Lanka';
            const city = studentDetail?.city || studentDetail?.district || 'Colombo';
            const phone = user?.phone || studentDetail?.parent_phone || '0770000000';
            const email = user?.email || 'student@smarttuition.lk';

            const orderId = `PH-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
            const formattedAmount = numericAmount.toFixed(2);
            const normalizedCurrency = String(currency || 'LKR').toUpperCase();

            const hash = generatePayHereHash(
                cfg.merchantId,
                orderId,
                formattedAmount,
                normalizedCurrency,
                cfg.merchantSecret
            );

            const metadata = {
                type: 'tuition_payment',
                class_id: String(class_id),
                class_name: classObj?.class_name || '',
                subject: classObj?.subject || '',
                al_year: classObj?.al_year || '',
            };

            await db.query(
                `
                INSERT INTO payhere_payments
                    (order_id, user_id, class_id, amount, currency, description, status, sandbox, metadata, created_at, updated_at)
                VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7, $8, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                `,
                [
                    orderId,
                    userId,
                    String(class_id),
                    formattedAmount,
                    normalizedCurrency,
                    String(description).trim(),
                    cfg.sandbox,
                    JSON.stringify(metadata),
                ]
            );

            res.json({
                order_id: orderId,
                sandbox: cfg.sandbox,
                payment: {
                    sandbox: cfg.sandbox,
                    merchant_id: cfg.merchantId,
                    return_url: cfg.returnUrl,
                    cancel_url: cfg.cancelUrl,
                    notify_url: cfg.notifyUrl,
                    order_id: orderId,
                    items: String(description).trim().slice(0, 250),
                    amount: formattedAmount,
                    currency: normalizedCurrency,
                    hash,
                    first_name: firstName,
                    last_name: lastName,
                    email,
                    phone,
                    address,
                    city,
                    country: 'Sri Lanka',
                    custom_1: userId,
                    custom_2: String(class_id),
                },
            });
        } catch (error) {
            console.error('Error initiating PayHere payment:', error);
            res.status(500).json({
                error: 'Failed to initiate PayHere payment',
                details: error.message,
            });
        }
    },

    // Server-to-server PayHere notify_url webhook (authoritative in Live & public Sandbox)
    handleNotify: async (req, res) => {
        try {
            const cfg = getPayHereConfig();
            await ensurePayHereTable();

            const {
                merchant_id,
                order_id,
                payment_id,
                payhere_amount,
                payhere_currency,
                status_code,
                md5sig,
                method,
                status_message,
            } = req.body || {};

            if (!order_id || !merchant_id || !md5sig) {
                return res.status(400).send('Missing required PayHere fields');
            }

            if (String(merchant_id) !== String(cfg.merchantId)) {
                console.warn('PayHere notify merchant_id mismatch:', merchant_id);
                return res.status(400).send('Invalid merchant');
            }

            const validSig = verifyPayHereNotifySignature({
                merchant_id,
                order_id,
                payhere_amount,
                payhere_currency,
                status_code,
                md5sig,
                merchantSecret: cfg.merchantSecret,
            });

            if (!validSig) {
                console.warn('PayHere notify invalid md5sig for order:', order_id);
                return res.status(400).send('Invalid signature');
            }

            const codeNum = Number(status_code);
            let mappedStatus = 'pending';
            if (codeNum === 2) mappedStatus = 'completed';
            else if (codeNum === 0) mappedStatus = 'pending';
            else if (codeNum === -1) mappedStatus = 'canceled';
            else if (codeNum === -2) mappedStatus = 'failed';
            else if (codeNum === -3) mappedStatus = 'chargedback';

            const updateRes = await db.query(
                `
                UPDATE payhere_payments
                SET status = $1,
                    payhere_payment_id = COALESCE($2, payhere_payment_id),
                    payment_method = COALESCE($3, payment_method),
                    status_code = $4,
                    status_message = COALESCE($5, status_message),
                    raw_notify_payload = $6,
                    updated_at = CURRENT_TIMESTAMP
                WHERE order_id = $7
                RETURNING *
                `,
                [
                    mappedStatus,
                    payment_id || null,
                    method || null,
                    String(status_code),
                    status_message || null,
                    JSON.stringify(req.body || {}),
                    String(order_id),
                ]
            );

            const updatedRow = updateRes.rows?.[0];
            if (updatedRow && mappedStatus === 'completed') {
                await recordFinancialTransactionForPayHere(updatedRow, { method });
            }

            return res.status(200).send('OK');
        } catch (error) {
            console.error('Error handling PayHere notify webhook:', error);
            return res.status(500).send('Internal error');
        }
    },

    // Localhost Sandbox fallback confirmation when PayHere popup fires onCompleted(orderId)
    // Strictly disabled in Live Mode (PAYHERE_SANDBOX=false), where only verified notify_url confirms payments
    confirmSandboxPayment: async (req, res) => {
        try {
            const cfg = getPayHereConfig();
            if (!cfg.sandbox) {
                return res.status(403).json({
                    error: 'Direct client confirmation is disabled in Live Mode. Payments are verified via PayHere server webhook.',
                });
            }

            await ensurePayHereTable();

            const userId = String(req.user.id);
            const { order_id } = req.body || {};
            if (!order_id) {
                return res.status(400).json({ error: 'order_id is required' });
            }

            const existingRes = await db.query(
                `SELECT * FROM payhere_payments WHERE order_id = $1 AND user_id = $2`,
                [String(order_id), userId]
            );
            const row = existingRes.rows?.[0];
            if (!row) {
                return res.status(404).json({ error: 'PayHere order not found' });
            }

            if (row.status !== 'completed') {
                const updatedRes = await db.query(
                    `
                    UPDATE payhere_payments
                    SET status = 'completed',
                        status_code = '2',
                        payment_method = COALESCE(payment_method, 'VISA/MASTER'),
                        status_message = 'Sandbox checkout completed',
                        updated_at = CURRENT_TIMESTAMP
                    WHERE order_id = $1
                    RETURNING *
                    `,
                    [String(order_id)]
                );
                const updated = updatedRes.rows?.[0] || row;
                await recordFinancialTransactionForPayHere(updated, { method: 'VISA/MASTER' });
                return res.json({ success: true, status: 'completed', payment: updated });
            }

            await recordFinancialTransactionForPayHere(row, { method: row.payment_method || 'VISA/MASTER' });
            return res.json({ success: true, status: 'completed', payment: row });
        } catch (error) {
            console.error('Error confirming PayHere sandbox payment:', error);
            return res.status(500).json({ error: 'Failed to confirm sandbox payment', details: error.message });
        }
    },

    // Mark an order canceled/failed if student closes popup or card fails
    cancelOrFailPayment: async (req, res) => {
        try {
            await ensurePayHereTable();
            const userId = String(req.user.id);
            const { order_id, status = 'canceled', reason = '' } = req.body || {};
            if (!order_id) {
                return res.status(400).json({ error: 'order_id is required' });
            }

            const allowedStatus = status === 'failed' ? 'failed' : 'canceled';
            await db.query(
                `
                UPDATE payhere_payments
                SET status = $1,
                    status_message = COALESCE($2, status_message),
                    updated_at = CURRENT_TIMESTAMP
                WHERE order_id = $3 AND user_id = $4 AND status = 'pending'
                `,
                [allowedStatus, reason || null, String(order_id), userId]
            );

            res.json({ success: true, status: allowedStatus });
        } catch (error) {
            console.error('Error updating PayHere canceled/failed status:', error);
            res.status(500).json({ error: 'Failed to update PayHere payment status' });
        }
    },
};

module.exports = {
    payhereController,
    generatePayHereHash,
    verifyPayHereNotifySignature,
    ensurePayHereTable,
};
