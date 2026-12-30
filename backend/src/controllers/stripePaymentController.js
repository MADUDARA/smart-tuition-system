const stripe = require('../config/stripe');
const db = require('../database/db');

const stripePaymentController = {
    // Create payment intent
    createPaymentIntent: async (req, res) => {
        try {
            const { amount, currency = 'lkr', description, metadata = {} } = req.body;
            const userId = req.user.id;

            // Validate amount (minimum Rs. 50)
            if (!amount || amount < 5000) { // 5000 cents = Rs. 50
                return res.status(400).json({ 
                    error: 'Amount must be at least Rs. 50' 
                });
            }

            // Students with a free card do not pay for that class
            if (metadata.class_id) {
                const { findActiveFreeCard } = require('./freeCardController');
                const freeCard = await findActiveFreeCard(userId, metadata.class_id);
                if (freeCard) {
                    return res.status(403).json({
                        error: 'You have a free card for this class. No payment is needed.',
                        free_card: true
                    });
                }
            }

            // Create payment intent
            const paymentIntent = await stripe.paymentIntents.create({
                amount: Math.round(amount), // Amount in cents
                currency: currency,
                description: description || 'Tuition Payment',
                metadata: {
                    userId: userId.toString(),
                    ...metadata
                },
                automatic_payment_methods: {
                    enabled: true,
                },
            });

            // Store payment intent in database (persist metadata so class_id is always tracked)
            const fullMetadata = {
                userId: userId.toString(),
                ...metadata
            };
            const query = `
                INSERT INTO payment_intents 
                (stripe_payment_intent_id, user_id, amount, currency, description, status, metadata, created_at)
                VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
            `;
            
            await db.query(query, [
                paymentIntent.id,
                userId,
                amount,
                currency,
                description || 'Tuition Payment',
                paymentIntent.status,
                JSON.stringify(fullMetadata)
            ]);

            res.json({
                clientSecret: paymentIntent.client_secret,
                paymentIntentId: paymentIntent.id
            });

        } catch (error) {
            console.error('Error creating payment intent:', error);
            res.status(500).json({ 
                error: 'Failed to create payment intent',
                details: error.message 
            });
        }
    },

    // Handle Stripe webhooks
    handleWebhook: async (req, res) => {
        const sig = req.headers['stripe-signature'];
        const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

        let event;

        try {
            event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
        } catch (err) {
            console.error('Webhook signature verification failed:', err.message);
            return res.status(400).send(`Webhook Error: ${err.message}`);
        }

        // Handle the event
        switch (event.type) {
            case 'payment_intent.succeeded':
                const paymentIntent = event.data.object;
                console.log('🎉 Payment succeeded:', paymentIntent.id);
                
                // Update payment status
                await updatePaymentStatus(paymentIntent.id, 'succeeded', paymentIntent);
                await ensureFinancialTransactionForStripePayment(null, paymentIntent);
                
                // Automatically create payment approval
                try {
                    await createPaymentApproval(paymentIntent);
                    console.log('✅ Payment approval created for:', paymentIntent.id);
                } catch (approvalError) {
                    console.error('❌ Error creating payment approval:', approvalError);
                }
                break;

            case 'payment_intent.payment_failed':
                const failedPayment = event.data.object;
                console.log('❌ Payment failed:', failedPayment.id);
                await updatePaymentStatus(failedPayment.id, 'failed', failedPayment);
                break;

            case 'payment_intent.canceled':
                const canceledPayment = event.data.object;
                console.log('🚫 Payment canceled:', canceledPayment.id);
                await updatePaymentStatus(canceledPayment.id, 'canceled', canceledPayment);
                break;

            default:
                console.log(`Unhandled event type: ${event.type}`);
        }

        res.json({ received: true });
    },

    // Get unified payment history & summary (Stripe, Cash/Bank/Card FinancialTransactions, PaymentRequests, MaterialPurchases, & unpaid class dues)
    getPaymentHistory: async (req, res) => {
        try {
            const userId = String(req.user.id);
            const page = Math.max(1, parseInt(req.query.page, 10) || 1);
            const limit = Math.max(1, Math.min(200, parseInt(req.query.limit, 10) || 20));
            const offset = (page - 1) * limit;

            const {
                FinancialTransaction,
                PaymentRequest,
                MaterialPurchase,
                StudentEnrollment,
                Classes,
                StudentDetail,
            } = require('../models');
            const {
                buildClassPaymentMonthSummary,
                getCurrentMonthKey,
            } = require('./physicalClassQRController');
            const { Op } = require('sequelize');

            // 1. Fetch Stripe payment_intents (safe if table doesn't exist)
            let stripeRows = [];
            try {
                const piRes = await db.query(
                    `
                    SELECT pi.*
                    FROM payment_intents pi
                    WHERE pi.user_id = $1
                    ORDER BY pi.created_at DESC
                    `,
                    [userId]
                );
                stripeRows = piRes.rows || [];

                // Sync up to 10 recent unfinalized Stripe intents with Stripe API so local dev
                // without webhooks immediately reflects succeeded / failed / declined payments
                const unfinalized = stripeRows
                    .filter((r) =>
                        ['requires_payment_method', 'requires_confirmation', 'processing'].includes(
                            String(r.status || '').toLowerCase()
                        )
                    )
                    .slice(0, 10);

                await Promise.all(
                    unfinalized.map(async (row) => {
                        try {
                            const livePi = await stripe.paymentIntents.retrieve(row.stripe_payment_intent_id);
                            if (!livePi) return;

                            const statusChanged = livePi.status !== row.status;
                            const needsDataSync =
                                statusChanged ||
                                (!row.stripe_data && (livePi.last_payment_error || livePi.status === 'succeeded')) ||
                                (!row.metadata && livePi.metadata && Object.keys(livePi.metadata).length > 0);

                            if (needsDataSync) {
                                await updatePaymentStatus(row.stripe_payment_intent_id, livePi.status, livePi);
                                row.status = livePi.status;
                                row.stripe_data = livePi;
                                row.metadata = livePi.metadata || row.metadata;
                            }

                            if (livePi.status === 'succeeded') {
                                await ensureFinancialTransactionForStripePayment(row, livePi);
                            }
                        } catch (syncErr) {
                            // Ignore transient Stripe retrieve errors (e.g., offline or expired test key)
                        }
                    })
                );
            } catch (piErr) {
                console.warn('Note querying payment_intents in getPaymentHistory:', piErr.message);
            }

            // 1b. Fetch PayHere payments (safe if table doesn't exist yet)
            let payhereRows = [];
            try {
                const phRes = await db.query(
                    `
                    SELECT *
                    FROM payhere_payments
                    WHERE user_id = $1
                    ORDER BY created_at DESC
                    `,
                    [userId]
                );
                payhereRows = phRes.rows || [];
            } catch (phErr) {
                // Table may not exist yet before first PayHere boot
            }

            // 2. Fetch FinancialTransactions (cash / bank transfer / card / material purchases recorded for student)
            const [finTxs, payRequests, matPurchases, enrollments, studentDetail] = await Promise.all([
                FinancialTransaction
                    ? FinancialTransaction.findAll({
                          where: {
                              student_id: userId,
                              transaction_type: 'revenue',
                          },
                          order: [['date', 'DESC'], ['created_at', 'DESC']],
                          raw: true,
                      }).catch(() => [])
                    : [],
                PaymentRequest
                    ? PaymentRequest.findAll({
                          where: { student_id: userId },
                          order: [['created_at', 'DESC']],
                          raw: true,
                      }).catch(() => [])
                    : [],
                MaterialPurchase
                    ? MaterialPurchase.findAll({
                          where: { student_id: userId },
                          order: [['purchased_at', 'DESC']],
                          raw: true,
                      }).catch(() => [])
                    : [],
                StudentEnrollment
                    ? StudentEnrollment.findAll({
                          where: { student_id: userId, enrollment_status: 'active' },
                          attributes: ['class_id'],
                          raw: true,
                      }).catch(() => [])
                    : [],
                StudentDetail
                    ? StudentDetail.findOne({
                          where: { user_id: userId },
                          attributes: ['class_name'],
                          raw: true,
                      }).catch(() => null)
                    : null,
            ]);

            // Resolve class names for display
            const allClassIds = new Set();
            enrollments.forEach((e) => e.class_id && allClassIds.add(String(e.class_id)));
            finTxs.forEach((tx) => tx.class_id && allClassIds.add(String(tx.class_id)));
            payRequests.forEach((pr) => pr.class_id && allClassIds.add(String(pr.class_id)));
            matPurchases.forEach((mp) => mp.class_id && allClassIds.add(String(mp.class_id)));

            let classRows = [];
            if (Classes) {
                const classOr = [];
                if (allClassIds.size > 0) {
                    classOr.push({ class_id: { [Op.in]: Array.from(allClassIds) } });
                }
                if (studentDetail?.class_name) {
                    classOr.push({ class_name: studentDetail.class_name });
                    classOr.push({ class_id: studentDetail.class_name });
                }
                if (classOr.length > 0) {
                    classRows = await Classes.findAll({
                        where: { [Op.or]: classOr },
                        raw: true,
                    }).catch(() => []);
                }
            }
            const classById = new Map(classRows.map((c) => [String(c.class_id), c]));

            const formatMethodLabel = (rawMethod) => {
                const m = String(rawMethod || '').trim().toLowerCase();
                if (!m) return 'Online';
                if (m === 'cash') return 'Cash';
                if (m === 'bank_transfer' || m === 'bank') return 'Bank Transfer';
                if (m === 'card' || m === 'online_card') return 'Card';
                if (m === 'stripe') return 'Stripe';
                return m.charAt(0).toUpperCase() + m.slice(1).replace(/_/g, ' ');
            };

            const unified = [];
            const seenRefs = new Set();

            // Merge Stripe payment_intents (already stored in cents)
            // Skip unsubmitted checkout drafts (requires_payment_method with no last_payment_error)
            for (const p of stripeRows) {
                let parsedData = null;
                try {
                    parsedData =
                        typeof p.stripe_data === 'string' ? JSON.parse(p.stripe_data) : p.stripe_data;
                } catch (_) {
                    parsedData = null;
                }
                let parsedMeta = null;
                try {
                    parsedMeta =
                        typeof p.metadata === 'string' ? JSON.parse(p.metadata) : p.metadata;
                } catch (_) {
                    parsedMeta = null;
                }

                const rawStatus = String(p.status || '').toLowerCase();
                const hasPaymentError = Boolean(parsedData?.last_payment_error);

                // Abandoned checkout drafts (student opened card form and closed without submitting)
                // should NOT inflate Pending or Total Transactions
                if (rawStatus === 'requires_payment_method' && !hasPaymentError) {
                    continue;
                }

                let displayStatus = rawStatus || 'pending';
                if (rawStatus === 'succeeded') {
                    displayStatus = 'completed';
                } else if (rawStatus === 'processing' || rawStatus === 'requires_confirmation') {
                    displayStatus = 'pending';
                } else if (rawStatus === 'requires_payment_method' && hasPaymentError) {
                    displayStatus = 'failed';
                } else if (rawStatus === 'failed' || rawStatus === 'canceled') {
                    displayStatus = rawStatus;
                }

                const ref = p.stripe_payment_intent_id || `PI-${p.id}`;
                seenRefs.add(String(ref));
                const stripeClassId =
                    parsedData?.metadata?.class_id || parsedMeta?.class_id || null;

                unified.push({
                    id: p.stripe_payment_intent_id || `pi_${p.id}`,
                    amount: Math.round(Number(p.amount) || 0), // cents
                    currency: p.currency || 'lkr',
                    description: p.description || 'Online Tuition Payment',
                    status: displayStatus,
                    date: p.created_at,
                    method: 'Stripe',
                    reference: ref,
                    class_id: stripeClassId,
                    source: 'stripe',
                });
            }

            // Merge PayHere payments (skip unsubmitted/dismissed drafts)
            for (const ph of payhereRows) {
                const phStatus = String(ph.status || '').toLowerCase();
                if (phStatus === 'pending' && !ph.status_code) {
                    // Student opened PayHere popup and hasn't completed or received webhook yet
                    continue;
                }
                if (phStatus === 'canceled') continue;

                const ref = ph.order_id || `PH-${ph.id}`;
                seenRefs.add(String(ref));

                const mappedStatus =
                    phStatus === 'completed'
                        ? 'completed'
                        : phStatus === 'failed' || phStatus === 'chargedback'
                            ? 'failed'
                            : 'pending';

                const methodText = ph.payment_method
                    ? `PayHere (${ph.payment_method})`
                    : 'PayHere (Visa/Master)';

                unified.push({
                    id: ref,
                    amount: Math.round((parseFloat(ph.amount) || 0) * 100), // cents
                    currency: String(ph.currency || 'lkr').toLowerCase(),
                    description: ph.description || 'PayHere Tuition Payment',
                    status: mappedStatus,
                    date: ph.updated_at || ph.created_at,
                    method: methodText,
                    reference: ref,
                    class_id: ph.class_id || null,
                    source: 'payhere',
                });
            }

            // Merge FinancialTransactions (stored in Rupees -> convert to cents for consistent UI format)
            for (const tx of finTxs) {
                const ref = tx.transaction_id || `TX-${tx.id}`;
                if (seenRefs.has(String(ref))) continue;
                seenRefs.add(String(ref));

                const cls = tx.class_id ? classById.get(String(tx.class_id)) : null;
                const defaultDesc = cls
                    ? `Tuition Fee — ${cls.class_name || cls.subject}`
                    : 'Tuition Fee Payment';
                const statusLower = String(tx.status || 'completed').toLowerCase();
                const mappedStatus =
                    statusLower === 'completed' || statusLower === 'approved' || statusLower === 'succeeded'
                        ? 'completed'
                        : statusLower === 'pending'
                            ? 'pending'
                            : statusLower === 'refunded' || statusLower === 'failed' || statusLower === 'rejected'
                                ? 'failed'
                                : 'completed';

                unified.push({
                    id: `tx_${tx.id}`,
                    amount: Math.round((parseFloat(tx.amount) || 0) * 100), // cents
                    currency: 'lkr',
                    description: tx.description || defaultDesc,
                    status: mappedStatus,
                    date: tx.date || tx.created_at,
                    method: formatMethodLabel(tx.payment_method),
                    reference: ref,
                    class_id: tx.class_id || null,
                    source: tx.source || 'financial_transaction',
                });
            }

            // Merge PaymentRequests (avoiding duplicates if already linked to a reference)
            for (const pr of payRequests) {
                const ref = pr.reference || pr.payment_reference || `PR-${pr.id}`;
                if (seenRefs.has(String(ref))) continue;
                seenRefs.add(String(ref));

                const cls = pr.class_id ? classById.get(String(pr.class_id)) : null;
                const st = String(pr.status || 'pending').toLowerCase();
                const mappedStatus =
                    st === 'approved' || st === 'completed'
                        ? 'completed'
                        : st === 'rejected' || st === 'failed'
                            ? 'failed'
                            : 'awaiting_approval';

                unified.push({
                    id: `pr_${pr.id}`,
                    amount: Math.round((parseFloat(pr.amount) || 0) * 100), // cents
                    currency: 'lkr',
                    description:
                        pr.description ||
                        (cls ? `Payment Request — ${cls.class_name || cls.subject}` : 'Class Payment Request'),
                    status: mappedStatus,
                    date: pr.payment_date || pr.created_at,
                    method: formatMethodLabel(pr.payment_method || 'online'),
                    reference: ref,
                    class_id: pr.class_id || null,
                    source: 'payment_request',
                });
            }

            // Merge MaterialPurchases (if amount > 0 and not already recorded in FinancialTransactions)
            for (const mp of matPurchases) {
                const amtRupees = parseFloat(mp.amount) || 0;
                if (amtRupees <= 0) continue;
                const ref = mp.payment_reference || `MAT-${mp.id}`;
                if (seenRefs.has(String(ref))) continue;
                seenRefs.add(String(ref));

                const appr = String(mp.approval_status || 'pending').toLowerCase();
                const mpStatus =
                    appr === 'approved'
                        ? 'completed'
                        : appr === 'rejected'
                            ? 'failed'
                            : 'awaiting_approval';

                unified.push({
                    id: `mat_${mp.id}`,
                    amount: Math.round(amtRupees * 100),
                    currency: 'lkr',
                    description:
                        mp.item_scope === 'section'
                            ? (mp.purchase_type === 'printed_tute'
                                ? 'Section Bundle Purchase (Printed Tute Pack)'
                                : 'Section Bundle Purchase (Digital)')
                            : (mp.purchase_type === 'printed_tute'
                                ? 'Material Purchase (Printed Tute)'
                                : 'Material Purchase (Softcopy)'),
                    status: mpStatus,
                    date: mp.purchased_at || mp.created_at,
                    method: formatMethodLabel(mp.payment_method),
                    reference: ref,
                    class_id: mp.class_id || null,
                    source: 'material_purchase',
                });
            }

            // Sort newest first
            unified.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());

            // Calculate authoritative totals across ALL transactions
            const completedPayments = unified.filter((p) => p.status === 'completed');
            const pendingOrAwaiting = unified.filter(
                (p) => p.status === 'pending' || p.status === 'awaiting_approval'
            );

            const totalPaidRupees = completedPayments.reduce((sum, p) => sum + (p.amount || 0) / 100, 0);
            const pendingTxRupees = pendingOrAwaiting.reduce((sum, p) => sum + (p.amount || 0) / 100, 0);

            // Compute unpaid monthly class fees for currently active enrolled classes
            const targetMonth = getCurrentMonthKey();
            const enrolledActiveClasses = classRows.filter((c) => {
                const isActive = String(c.status || 'active').toLowerCase() === 'active';
                const isEnrolled =
                    enrollments.some((e) => String(e.class_id) === String(c.class_id)) ||
                    (studentDetail?.class_name &&
                        (c.class_name === studentDetail.class_name || c.class_id === studentDetail.class_name));
                return isActive && isEnrolled;
            });

            const pendingClassIds = new Set(
                pendingOrAwaiting.map((p) => p.class_id).filter(Boolean).map(String)
            );
            const paidThisMonthStripeClassIds = new Set(
                completedPayments
                    .filter((p) => {
                        if (p.source !== 'stripe' || !p.class_id || !p.date) return false;
                        const d = new Date(p.date);
                        if (Number.isNaN(d.getTime())) return false;
                        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                        return ym === targetMonth;
                    })
                    .map((p) => String(p.class_id))
            );
            const unpaidClasses = [];
            for (const cls of enrolledActiveClasses) {
                if (paidThisMonthStripeClassIds.has(String(cls.class_id))) continue;
                const monthSummary = await buildClassPaymentMonthSummary(userId, cls, targetMonth);
                if (
                    monthSummary.payment_status === 'unpaid' &&
                    !pendingClassIds.has(String(cls.class_id)) &&
                    Number(cls.class_fees || 0) > 0
                ) {
                    unpaidClasses.push({
                        class_id: cls.class_id,
                        class_name: cls.class_name || cls.subject || cls.class_id,
                        subject: cls.subject || '',
                        class_fees: parseFloat(cls.class_fees) || 0,
                        target_month: monthSummary.target_month,
                        target_month_label: monthSummary.target_month_label,
                    });
                }
            }

            const unpaidClassesDue = unpaidClasses.reduce((sum, c) => sum + (c.class_fees || 0), 0);
            const totalPendingRupees = pendingTxRupees + unpaidClassesDue;
            const totalPayments = unified.length;
            const pagedPayments = unified.slice(offset, offset + limit);

            res.json({
                payments: pagedPayments,
                summary: {
                    total_paid: totalPaidRupees,
                    pending_transactions: pendingTxRupees,
                    unpaid_classes_due: unpaidClassesDue,
                    total_pending: totalPendingRupees,
                    total_transactions: totalPayments,
                    completed_count: completedPayments.length,
                    unpaid_classes: unpaidClasses,
                },
                pagination: {
                    page,
                    limit,
                    total: totalPayments,
                    totalPages: Math.max(1, Math.ceil(totalPayments / limit)),
                },
            });
        } catch (error) {
            console.error('Error fetching payment history:', error);
            res.status(500).json({ 
                error: 'Failed to fetch payment history',
                details: error.message 
            });
        }
    },

    // Confirm payment (optional - for additional verification)
    confirmPayment: async (req, res) => {
        try {
            const { paymentIntentId } = req.body;
            const userId = req.user.id;

            // Verify the payment intent belongs to the user
            const query = `
                SELECT * FROM payment_intents 
                WHERE stripe_payment_intent_id = $1 AND user_id = $2
            `;
            const paymentResult = await db.query(query, [paymentIntentId, userId]);
            const payment = paymentResult.rows;

            if (payment.length === 0) {
                return res.status(404).json({ error: 'Payment not found' });
            }

            // Retrieve the payment intent from Stripe
            const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

            // Update local database with latest status
            await updatePaymentStatus(paymentIntentId, paymentIntent.status, paymentIntent);

            if (paymentIntent.status === 'succeeded') {
                await ensureFinancialTransactionForStripePayment(payment[0], paymentIntent);
            }

            res.json({
                status: paymentIntent.status,
                payment: payment[0]
            });

        } catch (error) {
            console.error('Error confirming payment:', error);
            res.status(500).json({ 
                error: 'Failed to confirm payment',
                details: error.message 
            });
        }
    },

    // Get payment details
    getPaymentDetails: async (req, res) => {
        try {
            const { paymentIntentId } = req.params;
            const userId = req.user.id;

            // Get payment from database
            const query = `
                SELECT * FROM payment_intents 
                WHERE stripe_payment_intent_id = $1 AND user_id = $2
            `;
            const paymentResult = await db.query(query, [paymentIntentId, userId]);
            const payment = paymentResult.rows;

            if (payment.length === 0) {
                return res.status(404).json({ error: 'Payment not found' });
            }

            // Get latest status from Stripe
            const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

            res.json({
                ...payment[0],
                stripeStatus: paymentIntent.status,
                stripeDetails: {
                    amount: paymentIntent.amount,
                    currency: paymentIntent.currency,
                    status: paymentIntent.status,
                    created: paymentIntent.created,
                    charges: paymentIntent.charges
                }
            });

        } catch (error) {
            console.error('Error fetching payment details:', error);
            res.status(500).json({ 
                error: 'Failed to fetch payment details',
                details: error.message 
            });
        }
    },

    // Send receipt to Sub-Admin for approval
    sendReceiptToSubAdmin: async (req, res) => {
        try {
            const { paymentId, paymentDetails } = req.body;
            const userId = req.user.id;

            // Get payment details from database
            const paymentQuery = `
                SELECT pi.*, u.email as user_email, u.name as user_name 
                FROM payment_intents pi
                JOIN users u ON pi.user_id = u.id
                WHERE pi.stripe_payment_intent_id = $1 AND pi.user_id = $2
            `;
            const paymentResult = await db.query(paymentQuery, [paymentId, userId]);

            if (paymentResult.rows.length === 0) {
                return res.status(404).json({ error: 'Payment not found' });
            }

            const payment = paymentResult.rows[0];

            // Get Sub-Admin email (you might want to make this configurable)
            const subAdminQuery = `
                SELECT email, name FROM users 
                WHERE role IN ('sub_admin', 'subAdmin') 
                ORDER BY created_at ASC 
                LIMIT 1
            `;
            const subAdminResult = await db.query(subAdminQuery);

            if (subAdminResult.rows.length === 0) {
                return res.status(404).json({ error: 'No Sub-Admin found' });
            }

            const subAdmin = subAdminResult.rows[0];

            // Get Super Admin email for notification
            const superAdminQuery = `
                SELECT email, name FROM users 
                WHERE role IN ('superAdmin', 'super_admin') 
                ORDER BY created_at ASC 
                LIMIT 1
            `;
            const superAdminResult = await db.query(superAdminQuery);

            // Get student's related teacher (if any)
            const teacherQuery = `
                SELECT DISTINCT u.email, u.name 
                FROM users u
                JOIN student_enrollments se ON u.id = se.teacher_id
                WHERE se.student_id = $1 AND u.role IN ('teacher', 'teachersAdmin', 'teachers_admin')
                ORDER BY se.created_at DESC
                LIMIT 1
            `;
            const teacherResult = await db.query(teacherQuery, [userId]);

            // Store the approval request
            const approvalQuery = `
                INSERT INTO payment_approvals 
                (payment_intent_id, student_id, subadmin_email, status, requested_at, payment_details)
                VALUES ($1, $2, $3, 'pending', CURRENT_TIMESTAMP, $4)
                ON CONFLICT (payment_intent_id) 
                DO UPDATE SET 
                    status = 'pending', 
                    requested_at = CURRENT_TIMESTAMP,
                    payment_details = $4
            `;
            
            await db.query(approvalQuery, [
                paymentId,
                userId,
                subAdmin.email,
                JSON.stringify(paymentDetails)
            ]);

            // Send notifications to all relevant parties
            const emailService = require('../services/emailService');
            const emailResults = [];

            // 1. Send email to Sub-Admin (Primary approval handler)
            try {
                const subAdminEmailHtml = generateReceiptEmailHtml(paymentDetails, payment, subAdmin.name, 'subadmin');
                await emailService.sendEmail({
                    to: subAdmin.email,
                    subject: '🔔 Payment Receipt - Approval Required',
                    html: subAdminEmailHtml
                });
                console.log('✅ Email sent successfully to Sub-Admin:', subAdmin.email);
                emailResults.push({ recipient: 'Sub-Admin', status: 'success' });
            } catch (emailError) {
                console.error('❌ Failed to send email to Sub-Admin:', emailError);
                emailResults.push({ recipient: 'Sub-Admin', status: 'failed', error: emailError.message });
            }

            // 2. Send notification email to Super Admin
            if (superAdminResult.rows.length > 0) {
                try {
                    const superAdmin = superAdminResult.rows[0];
                    const superAdminEmailHtml = generateReceiptEmailHtml(paymentDetails, payment, superAdmin.name, 'superadmin');
                    await emailService.sendEmail({
                        to: superAdmin.email,
                        subject: '📊 Payment Receipt Submitted - FYI',
                        html: superAdminEmailHtml
                    });
                    console.log('✅ Notification sent successfully to Super Admin:', superAdmin.email);
                    emailResults.push({ recipient: 'Super Admin', status: 'success' });
                } catch (emailError) {
                    console.error('❌ Failed to send notification to Super Admin:', emailError);
                    emailResults.push({ recipient: 'Super Admin', status: 'failed', error: emailError.message });
                }
            }

            // 3. Send notification email to Related Teacher
            if (teacherResult.rows.length > 0) {
                try {
                    const teacher = teacherResult.rows[0];
                    const teacherEmailHtml = generateReceiptEmailHtml(paymentDetails, payment, teacher.name, 'teacher');
                    await emailService.sendEmail({
                        to: teacher.email,
                        subject: '👨‍🏫 Student Payment Receipt - FYI',
                        html: teacherEmailHtml
                    });
                    console.log('✅ Notification sent successfully to Teacher:', teacher.email);
                    emailResults.push({ recipient: 'Teacher', status: 'success' });
                } catch (emailError) {
                    console.error('❌ Failed to send notification to Teacher:', emailError);
                    emailResults.push({ recipient: 'Teacher', status: 'failed', error: emailError.message });
                }
            }

            // Update payment status to indicate it's awaiting approval
            await updatePaymentStatus(paymentId, 'awaiting_approval');

            // Create in-app notifications for all relevant parties
            const NotificationService = require('../services/notificationService');
            let inAppNotifications = [];
            
            try {
                inAppNotifications = await NotificationService.createPaymentApprovalNotifications(
                    paymentDetails, 
                    paymentId, 
                    userId
                );
                console.log(`✅ Created ${inAppNotifications.length} in-app notifications`);
            } catch (notificationError) {
                console.error('❌ Failed to create in-app notifications:', notificationError);
                // Continue without failing - in-app notifications are nice-to-have
            }

            res.json({ 
                success: true, 
                message: 'Receipt sent for approval and notifications dispatched',
                notifications: {
                    email: {
                        subAdminEmail: subAdmin.email,
                        superAdminEmail: superAdminResult.rows.length > 0 ? superAdminResult.rows[0].email : null,
                        teacherEmail: teacherResult.rows.length > 0 ? teacherResult.rows[0].email : null,
                        emailResults: emailResults
                    },
                    inApp: inAppNotifications,
                    summary: {
                        emailsSent: emailResults.filter(r => r.status === 'success').length,
                        notificationsCreated: inAppNotifications.length,
                        totalRecipients: emailResults.length
                    }
                }
            });

        } catch (error) {
            console.error('Error sending receipt to Sub-Admin:', error);
            res.status(500).json({ 
                error: 'Failed to send receipt to Sub-Admin',
                details: error.message 
            });
        }
    },

    // Get pending approvals (Sub-Admin only)
    getPendingApprovals: async (req, res) => {
        try {
            const userRole = req.user.role;
            console.log('🔍 getPendingApprovals - User role:', userRole);

            // Check if user is Sub-Admin (accept both formats)
            if (userRole !== 'sub_admin' && userRole !== 'subAdmin') {
                console.log('❌ Access denied for role:', userRole);
                return res.status(403).json({ error: 'Access denied. Sub-Admin role required.' });
            }

            console.log('✅ Sub-Admin access granted for:', userRole);

            // Get all pending approvals
            const approvalsQuery = `
                SELECT pa.*, u.name as student_name, u.email as student_email
                FROM payment_approvals pa
                JOIN users u ON pa.student_id = u.id
                WHERE pa.status = 'pending'
                ORDER BY pa.requested_at DESC
            `;
            
            const result = await db.query(approvalsQuery);

            res.json({ 
                success: true, 
                approvals: result.rows,
                count: result.rows.length
            });

        } catch (error) {
            console.error('Error fetching pending approvals:', error);
            res.status(500).json({ 
                error: 'Failed to fetch pending approvals',
                details: error.message 
            });
        }
    },

    // Approve payment (Sub-Admin only)
    approvePayment: async (req, res) => {
        try {
            const { paymentId } = req.params;
            const { comments } = req.body;
            const userRole = req.user.role;

            // Check if user is Sub-Admin (accept both formats)
            if (userRole !== 'sub_admin' && userRole !== 'subAdmin') {
                return res.status(403).json({ error: 'Access denied. Sub-Admin role required.' });
            }

            // Update approval status
            const updateQuery = `
                UPDATE payment_approvals 
                SET status = 'approved', 
                    approved_at = CURRENT_TIMESTAMP,
                    comments = $2
                WHERE payment_intent_id = $1
            `;
            
            await db.query(updateQuery, [paymentId, comments || 'Approved']);

            // Update payment status
            await updatePaymentStatus(paymentId, 'succeeded');

            // Get student ID from the approval record
            const studentQuery = await db.query(`
                SELECT student_id FROM payment_approvals 
                WHERE payment_intent_id = $1
            `, [paymentId]);

            // Create notification for student about approval
            if (studentQuery.rows.length > 0) {
                try {
                    const NotificationService = require('../services/notificationService');
                    await NotificationService.createApprovalStatusNotification(
                        paymentId, 
                        studentQuery.rows[0].student_id, 
                        'approved', 
                        comments
                    );
                    console.log('✅ Approval notification sent to student');
                } catch (notificationError) {
                    console.error('❌ Failed to create student notification:', notificationError);
                }
            }

            // Generate physical class QR code automatically after approval
            try {
                const PhysicalClassQR = require('../models/PhysicalClassQR');
                const crypto = require('crypto');
                
                // Get payment approval details with class information
                const approvalDetailsQuery = `
                    SELECT pa.payment_details, pa.student_id
                    FROM payment_approvals pa
                    WHERE pa.payment_intent_id = $1
                `;
                
                const approvalDetailsResult = await db.query(approvalDetailsQuery, [paymentId]);
                
                if (approvalDetailsResult.rows.length > 0) {
                    const approval = approvalDetailsResult.rows[0];
                    
                    // Extract class information from payment details
                    let classInfo = {};
                    try {
                        let paymentDetails = {};
                        if (typeof approval.payment_details === 'string') {
                            paymentDetails = JSON.parse(approval.payment_details);
                        } else {
                            paymentDetails = approval.payment_details;
                        }
                        
                        if (paymentDetails.classInfo && paymentDetails.classInfo.class_id && paymentDetails.classInfo.class_id !== 'Not specified') {
                            classInfo = paymentDetails.classInfo;
                            console.log('✅ Class information found for QR generation:', classInfo);
                        }
                    } catch (e) {
                        console.log('❌ Error parsing payment details for QR generation:', e.message);
                    }

                    if (classInfo.class_id) {
                        // Calculate month start and end dates
                        const now = new Date();
                        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
                        const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);

                        // Generate QR code data
                        const qrData = {
                            type: 'physical_class_access',
                            student_id: approval.student_id,
                            class_id: classInfo.class_id,
                            class_name: classInfo.class_name,
                            subject: classInfo.subject,
                            al_year: classInfo.al_year,
                            payment_intent_id: paymentId,
                            month_start: monthStart.toISOString().split('T')[0],
                            month_end: monthEnd.toISOString().split('T')[0],
                            generated_at: new Date().toISOString()
                        };

                        // Generate unique hash
                        const qrHash = crypto.createHash('sha256')
                            .update(JSON.stringify(qrData) + Date.now().toString())
                            .digest('hex');

                        // Create QR code record
                        await PhysicalClassQR.create({
                            student_id: approval.student_id,
                            class_id: classInfo.class_id,
                            payment_intent_id: paymentId,
                            qr_data: JSON.stringify(qrData),
                            qr_hash: qrHash,
                            month_start: monthStart,
                            month_end: monthEnd,
                            is_active: true
                        });

                        console.log('✅ Physical class QR code generated automatically after payment approval');
                        console.log(`   Student ID: ${approval.student_id}`);
                        console.log(`   Class: ${classInfo.class_name} (${classInfo.subject})`);
                        console.log(`   QR Hash: ${qrHash.substring(0, 20)}...`);
                    } else {
                        console.log('❌ No valid class information found for QR generation');
                    }
                }
            } catch (qrError) {
                console.error('❌ Failed to generate physical class QR code:', qrError);
                // Don't fail the approval if QR generation fails
            }

            res.json({ 
                success: true, 
                message: 'Payment approved successfully and student notified' 
            });

        } catch (error) {
            console.error('Error approving payment:', error);
            res.status(500).json({ 
                error: 'Failed to approve payment',
                details: error.message 
            });
        }
    },

    // Reject payment (Sub-Admin only)
    rejectPayment: async (req, res) => {
        try {
            const { paymentId } = req.params;
            const { comments } = req.body;
            const userRole = req.user.role;

            // Check if user is Sub-Admin (accept both formats)
            if (userRole !== 'sub_admin' && userRole !== 'subAdmin') {
                return res.status(403).json({ error: 'Access denied. Sub-Admin role required.' });
            }

            // Update approval status
            const updateQuery = `
                UPDATE payment_approvals 
                SET status = 'rejected', 
                    rejected_at = CURRENT_TIMESTAMP,
                    comments = $2
                WHERE payment_intent_id = $1
            `;
            
            await db.query(updateQuery, [paymentId, comments || 'Rejected']);

            // Update payment status
            await updatePaymentStatus(paymentId, 'requires_payment_method');

            // Get student ID from the approval record
            const studentQuery = await db.query(`
                SELECT student_id FROM payment_approvals 
                WHERE payment_intent_id = $1
            `, [paymentId]);

            // Create notification for student about rejection
            if (studentQuery.rows.length > 0) {
                try {
                    const NotificationService = require('../services/notificationService');
                    await NotificationService.createApprovalStatusNotification(
                        paymentId, 
                        studentQuery.rows[0].student_id, 
                        'rejected', 
                        comments
                    );
                    console.log('✅ Rejection notification sent to student');
                } catch (notificationError) {
                    console.error('❌ Failed to create student notification:', notificationError);
                }
            }

            res.json({ 
                success: true, 
                message: 'Payment rejected successfully and student notified' 
            });

        } catch (error) {
            console.error('Error rejecting payment:', error);
            res.status(500).json({ 
                error: 'Failed to reject payment',
                details: error.message 
            });
        }
    }
};

// Helper function to update payment status
async function updatePaymentStatus(stripePaymentIntentId, status, paymentIntentData = null) {
    try {
        // Add additional data if available
        if (paymentIntentData) {
            const metaJson =
                paymentIntentData.metadata && Object.keys(paymentIntentData.metadata).length > 0
                    ? JSON.stringify(paymentIntentData.metadata)
                    : null;

            const query = metaJson
                ? `
                    UPDATE payment_intents 
                    SET status = $1, stripe_data = $2, metadata = COALESCE($3::jsonb, metadata), updated_at = CURRENT_TIMESTAMP
                    WHERE stripe_payment_intent_id = $4
                `
                : `
                    UPDATE payment_intents 
                    SET status = $1, stripe_data = $2, updated_at = CURRENT_TIMESTAMP
                    WHERE stripe_payment_intent_id = $3
                `;

            const values = metaJson
                ? [status, JSON.stringify(paymentIntentData), metaJson, stripePaymentIntentId]
                : [status, JSON.stringify(paymentIntentData), stripePaymentIntentId];

            await db.query(query, values);
        } else {
            const query = `
                UPDATE payment_intents 
                SET status = $1, updated_at = CURRENT_TIMESTAMP
                WHERE stripe_payment_intent_id = $2
            `;
            
            await db.query(query, [status, stripePaymentIntentId]);
        }

        console.log(`Payment ${stripePaymentIntentId} status updated to ${status}`);

    } catch (error) {
        console.error('Error updating payment status:', error);
    }
}

// Idempotently record a completed FinancialTransaction when a Stripe payment succeeds
// so monthly class status (Student Payments, Physical Class QR, Admin Reports) stays in sync
async function ensureFinancialTransactionForStripePayment(paymentRow, paymentIntent) {
    try {
        if (!paymentIntent || paymentIntent.status !== 'succeeded') return;
        const { FinancialTransaction, TransactionCategory } = require('../models');
        if (!FinancialTransaction || !TransactionCategory) return;

        const txId = String(paymentIntent.id);
        const existing = await FinancialTransaction.findOne({
            where: { transaction_id: txId },
            raw: true,
        });
        if (existing) return;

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

        const meta = paymentIntent.metadata || paymentRow?.metadata || {};
        const studentId = String(paymentRow?.user_id || meta.userId || '');
        if (!studentId) return;

        const paidDate = paymentIntent.created
            ? new Date(paymentIntent.created * 1000)
            : paymentRow?.created_at
                ? new Date(paymentRow.created_at)
                : new Date();
        const monthKey = `${paidDate.getFullYear()}-${String(paidDate.getMonth() + 1).padStart(2, '0')}`;
        const baseDesc = paymentIntent.description || paymentRow?.description || 'Online Tuition Payment';
        const description = baseDesc.includes('Month:') ? baseDesc : `Month: ${monthKey} | ${baseDesc}`;

        await FinancialTransaction.create({
            category_id: category.id,
            amount: Number(((paymentIntent.amount || paymentRow?.amount || 0) / 100).toFixed(2)),
            transaction_type: 'revenue',
            payment_method: 'card',
            description,
            status: 'completed',
            source: 'stripe_payment',
            student_id: studentId,
            class_id: meta.class_id || null,
            transaction_id: txId,
            date: paidDate,
        });
    } catch (err) {
        console.warn('Could not sync FinancialTransaction for Stripe payment:', err.message);
    }
}

// Helper function to automatically create payment approval when payment succeeds
async function createPaymentApproval(paymentIntent) {
    try {
        console.log('🔧 Creating payment approval for:', paymentIntent.id);
        
        // Get payment details from database
        const paymentQuery = `
            SELECT pi.*, u.email as user_email, u.name as user_name 
            FROM payment_intents pi
            JOIN users u ON pi.user_id = u.id
            WHERE pi.stripe_payment_intent_id = $1
        `;
        const paymentResult = await db.query(paymentQuery, [paymentIntent.id]);

        if (paymentResult.rows.length === 0) {
            throw new Error('Payment not found in database');
        }

        const payment = paymentResult.rows[0];
        const userId = payment.user_id;

        // Get Sub-Admin email
        const subAdminQuery = `
            SELECT email, name FROM users 
            WHERE role IN ('sub_admin', 'subAdmin') 
            ORDER BY created_at ASC 
            LIMIT 1
        `;
        const subAdminResult = await db.query(subAdminQuery);

        if (subAdminResult.rows.length === 0) {
            throw new Error('No Sub-Admin found');
        }

        const subAdmin = subAdminResult.rows[0];

        // Extract class information from payment metadata
        let classInfo = {};
        if (payment.metadata && typeof payment.metadata === 'string') {
            try {
                const metadata = JSON.parse(payment.metadata);
                classInfo = {
                    class_id: metadata.class_id || 'Not specified',
                    class_name: metadata.class_name || 'Not specified',
                    subject: metadata.subject || 'Not specified',
                    al_year: metadata.al_year || 'Not specified'
                };
            } catch (e) {
                console.log('No class metadata found in payment');
            }
        }

        // Prepare payment details with class information
        const paymentDetails = {
            studentName: payment.user_name,
            amount: payment.amount,
            description: payment.description,
            date: payment.created_at,
            reference: payment.stripe_payment_intent_id,
            classInfo: classInfo
        };

        // Check if approval already exists
        const existingApprovalQuery = `
            SELECT id FROM payment_approvals 
            WHERE payment_intent_id = $1
        `;
        const existingApproval = await db.query(existingApprovalQuery, [paymentIntent.id]);

        if (existingApproval.rows.length > 0) {
            console.log('⚠️ Payment approval already exists for:', paymentIntent.id);
            return;
        }

        // Store the approval request
        const approvalQuery = `
            INSERT INTO payment_approvals 
            (payment_intent_id, student_id, subadmin_email, status, requested_at, payment_details)
            VALUES ($1, $2, $3, 'pending', CURRENT_TIMESTAMP, $4)
        `;
        
        await db.query(approvalQuery, [
            paymentIntent.id,
            userId,
            subAdmin.email,
            JSON.stringify(paymentDetails)
        ]);

        console.log('✅ Payment approval created successfully');

        // Send email notifications
        try {
            const emailService = require('../services/emailService');
            
            // Send email to Sub-Admin
            const subAdminEmailHtml = generateReceiptEmailHtml(paymentDetails, payment, subAdmin.name, 'subadmin');
            await emailService.sendEmail({
                to: subAdmin.email,
                subject: '🔔 Payment Receipt - Approval Required',
                html: subAdminEmailHtml
            });
            console.log('✅ Email sent to Sub-Admin:', subAdmin.email);

            // Send email to student
            const studentEmailHtml = generateReceiptEmailHtml(paymentDetails, payment, payment.user_name, 'student');
            await emailService.sendEmail({
                to: payment.user_email,
                subject: '📧 Payment Receipt Submitted for Approval',
                html: studentEmailHtml
            });
            console.log('✅ Email sent to student:', payment.user_email);

        } catch (emailError) {
            console.error('❌ Error sending emails:', emailError);
            // Don't fail the approval creation if email fails
        }

        // Create in-app notifications
        try {
            const NotificationService = require('../services/notificationService');
            await NotificationService.createPaymentApprovalNotifications(
                paymentDetails, 
                paymentIntent.id, 
                userId
            );
            console.log('✅ In-app notifications created');
        } catch (notificationError) {
            console.error('❌ Error creating in-app notifications:', notificationError);
            // Don't fail the approval creation if notifications fail
        }

    } catch (error) {
        console.error('❌ Error creating payment approval:', error);
        throw error;
    }
}

// Helper function to generate email HTML for receipt approval/notification
function generateReceiptEmailHtml(paymentDetails, payment, recipientName, role = 'subadmin') {
    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const approveUrl = `${baseUrl}/subadmin/approve-payment/${payment.stripe_payment_intent_id}`;
    const rejectUrl = `${baseUrl}/subadmin/reject-payment/${payment.stripe_payment_intent_id}`;
    const dashboardUrl = role === 'superadmin' ? `${baseUrl}/super-admin/dashboard` : 
                        role === 'teacher' ? `${baseUrl}/teacher/dashboard` : 
                        `${baseUrl}/subadmin/payment-approvals`;
    
    // Customize content based on recipient role
    const roleConfig = {
        subadmin: {
            title: 'Payment Receipt - Approval Required',
            greeting: `Dear ${recipientName},`,
            message: 'A new payment receipt requires your approval:',
            actionRequired: true,
            actionText: 'Please review and approve or reject this payment.',
            priority: 'HIGH PRIORITY',
            icon: '🔔',
            color: '#ff6b35'
        },
        superadmin: {
            title: 'Payment Receipt Submitted - Notification',
            greeting: `Dear ${recipientName},`,
            message: 'A student has submitted a payment receipt for approval:',
            actionRequired: false,
            actionText: 'This is for your information. The Sub-Admin will handle the approval process.',
            priority: 'INFORMATION',
            icon: '📊',
            color: '#1976d2'
        },
        teacher: {
            title: 'Student Payment Receipt - Notification',
            greeting: `Dear ${recipientName},`,
            message: 'Your student has submitted a payment receipt:',
            actionRequired: false,
            actionText: 'This is for your information. The payment is being processed by administration.',
            priority: 'STUDENT UPDATE',
            icon: '👨‍🏫',
            color: '#2e7d32'
        }
    };

    const config = roleConfig[role] || roleConfig.subadmin;
    
    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>${config.title}</title>
            <style>
                body { 
                    font-family: Arial, sans-serif; 
                    max-width: 600px; 
                    margin: 0 auto; 
                    padding: 20px;
                    background: #f8f9fa;
                }
                .email-container {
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
                .title { 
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
                .actions {
                    text-align: center;
                    margin: 30px 0;
                }
                .btn {
                    display: inline-block;
                    padding: 12px 24px;
                    margin: 0 10px;
                    text-decoration: none;
                    border-radius: 6px;
                    font-weight: 600;
                    text-align: center;
                }
                .btn-approve {
                    background: #22c55e;
                    color: white;
                }
                .btn-reject {
                    background: #ef4444;
                    color: white;
                }
                .footer {
                    margin-top: 30px;
                    padding-top: 20px;
                    border-top: 1px solid #e2e8f0;
                    text-align: center;
                    color: #64748b;
                    font-size: 12px;
                }
            </style>
        </head>
        <body>
            <div class="email-container">
                <div class="header">
                    <div class="logo">${config.icon} Genesis Class</div>
                    <div>${config.title}</div>
                </div>
                
                <div style="background: ${config.color}15; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid ${config.color};">
                    <strong style="color: ${config.color};">${config.priority}</strong>
                </div>
                
                ${config.greeting}
                <p>${config.message}</p>
                
                <div class="title">Payment Receipt Details</div>
                
                <div class="info-row">
                    <span class="label">Student Name:</span>
                    <span class="value">${paymentDetails.studentName}</span>
                </div>
                
                <div class="info-row">
                    <span class="label">Receipt Number:</span>
                    <span class="value">#${paymentDetails.reference}</span>
                </div>
                
                <div class="info-row">
                    <span class="label">Date:</span>
                    <span class="value">${new Date(paymentDetails.date).toLocaleDateString()}</span>
                </div>
                
                <div class="info-row">
                    <span class="label">Description:</span>
                    <span class="value">${paymentDetails.description}</span>
                </div>
                
                ${paymentDetails.classInfo && paymentDetails.classInfo.class_id !== 'Not specified' ? `
                <div style="background: #f0f9ff; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #0ea5e9;">
                    <strong style="color: #0ea5e9;">📚 Class Information:</strong>
                    <div class="info-row" style="border: none; margin: 8px 0;">
                        <span class="label">Class ID:</span>
                        <span class="value">${paymentDetails.classInfo.class_id}</span>
                    </div>
                    <div class="info-row" style="border: none; margin: 8px 0;">
                        <span class="label">Class Name:</span>
                        <span class="value">${paymentDetails.classInfo.class_name}</span>
                    </div>
                    <div class="info-row" style="border: none; margin: 8px 0;">
                        <span class="label">Subject:</span>
                        <span class="value">${paymentDetails.classInfo.subject}</span>
                    </div>
                    <div class="info-row" style="border: none; margin: 8px 0;">
                        <span class="label">Year:</span>
                        <span class="value">${paymentDetails.classInfo.al_year}</span>
                    </div>
                </div>
                ` : ''}
                
                <div class="info-row" style="border-bottom: 2px solid #22c55e; margin-top: 20px; padding-bottom: 15px;">
                    <span class="label" style="font-size: 18px;">Total Amount:</span>
                    <span class="amount">Rs. ${(paymentDetails.amount / 100).toFixed(2)}</span>
                </div>
                
                ${config.actionRequired ? `
                <div class="actions">
                    <a href="${approveUrl}" class="btn btn-approve">✅ Approve Payment</a>
                    <a href="${rejectUrl}" class="btn btn-reject">❌ Reject Payment</a>
                </div>
                
                <div style="background: #f0f9ff; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #0ea5e9;">
                    <strong>⚡ Quick Actions:</strong><br/>
                    • Click the buttons above to approve or reject<br/>
                    • You can also login to the admin panel for more details<br/>
                    • Comments can be added during approval/rejection
                </div>
                ` : `
                <div class="actions">
                    <a href="${dashboardUrl}" class="btn" style="background: ${config.color}; color: white; text-decoration: none;">
                        📊 View Dashboard
                    </a>
                </div>
                
                <div style="background: ${config.color}15; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid ${config.color};">
                    <strong>ℹ️ Information:</strong><br/>
                    ${config.actionText}<br/>
                    • This is an automated notification<br/>
                    • Click the dashboard button above to view details
                </div>
                `}
                
                <div class="footer">
                    <p>© 2024 Genesis Class. All rights reserved.</p>
                    <p>This is an automated email. Please do not reply directly to this message.</p>
                </div>
            </div>
        </body>
        </html>
    `;
}

module.exports = stripePaymentController;