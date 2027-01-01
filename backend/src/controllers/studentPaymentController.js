const { FinancialTransaction, TransactionCategory, User, Classes, OrganizationSetting, sequelize } = require('../models');
const { Op } = require('sequelize');
const { notifySubAdminAction } = require('../services/subAdminAuditNotificationService');
const {
    round2,
    normalizeTeacherShareConfig,
    getDefaultInstituteShare,
    fetchLiveInstituteRevenue,
} = require('../services/instituteRevenueService');

const generateReceiptNumber = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `RCP-${y}${m}${d}-${rand}`;
};

// Process student payment and record as organization transaction
const processStudentPayment = async (req, res) => {
    try {
        const {
            amount,
            student_id,
            class_id,
            payment_method = 'cash',
            payment_date,
            billing_month = '',
            reference_number = '',
            description,
            receiver_account_id = 1, // Default to first organization account
            currency = 'LKR'
        } = req.body;

        // Validate required fields
        const numericAmount = parseFloat(amount);
        if (!student_id || !class_id || isNaN(numericAmount) || numericAmount <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Valid amount (> 0), student, and class are required'
            });
        }

        // Get student and class details
        const student = await User.findByPk(student_id, {
            attributes: ['id', 'name', 'email', 'phone', 'status', 'role']
        });
        const classDetails = await Classes.findByPk(class_id.toString());

        if (!student) {
            return res.status(404).json({
                success: false,
                message: 'Student not found'
            });
        }

        if (student.status === 'blocked' || student.status === 'inactive') {
            return res.status(403).json({
                success: false,
                blocked: true,
                message: `Cannot process payment: ${student.name} is blocked from the system.`
            });
        }

        if (!classDetails) {
            return res.status(404).json({
                success: false,
                message: 'Class not found'
            });
        }

        // Students with a free card do not pay for this class (while the class is active)
        const { findActiveFreeCard } = require('./freeCardController');
        const freeCard = await findActiveFreeCard(student_id, class_id);
        if (freeCard) {
            return res.status(403).json({
                success: false,
                free_card: true,
                message: `${student.name} has a free card for ${classDetails.class_name || classDetails.subject}. No payment is needed.`
            });
        }

        // Get or create tuition fees category
        let tuitionCategory = await TransactionCategory.findOne({
            where: { name: 'Tuition Fees' }
        });

        if (!tuitionCategory) {
            tuitionCategory = await TransactionCategory.create({
                name: 'Tuition Fees',
                type: 'revenue',
                description: 'Student tuition payments'
            });
        }

        // Generate clean unique receipt / transaction ID
        const transactionId = generateReceiptNumber();

        const descParts = [];
        if (billing_month) {
            descParts.push(`Month: ${billing_month}`);
        }
        if (reference_number && String(reference_number).trim()) {
            descParts.push(`Ref: ${String(reference_number).trim()}`);
        }
        if (description && String(description).trim()) {
            descParts.push(String(description).trim());
        } else {
            descParts.push(`Tuition fee - ${classDetails.class_name || classDetails.subject} - ${student.name}`);
        }
        const finalDescription = descParts.join(' | ');
        const txDate = payment_date ? new Date(payment_date) : new Date();

        // Create financial transaction record
        const transaction = await FinancialTransaction.create({
            amount: numericAmount,
            category_id: tuitionCategory.id,
            transaction_type: 'revenue',
            payment_method: payment_method,
            description: finalDescription,
            status: 'completed',
            source: 'student_payment',
            account_id: receiver_account_id,
            account_number: 'ORG_ACCOUNT_' + receiver_account_id,
            student_id: student_id,
            class_id: class_id.toString(),
            transaction_id: transactionId,
            date: txDate
        });

        // Automatically ensure the student has an active enrollment in this class
        try {
            const { StudentEnrollment } = require('../models');
            if (StudentEnrollment) {
                await StudentEnrollment.findOrCreate({
                    where: {
                        student_id: String(student_id),
                        class_id: class_id.toString(),
                        enrollment_status: 'active'
                    },
                    defaults: {
                        enrollment_date: txDate,
                        enrollment_type: 'regular'
                    }
                });
            }
        } catch (enrErr) {
            console.warn('Could not auto-enroll student after payment:', enrErr.message);
        }

        // Log activity safely
        try {
            const ActivityService = require('../services/activityService');
            if (req.user && ActivityService?.logActivity) {
                await ActivityService.logActivity({
                    userId: req.user.id,
                    userName: req.user.name || 'Admin',
                    userRole: req.user.role,
                    actionType: 'create',
                    entityType: 'payment',
                    entityId: transactionId,
                    entityName: `${student.name} - ${classDetails.class_name || classDetails.subject}`,
                    description: `Recorded ${payment_method} payment of ${currency} ${numericAmount.toFixed(2)} for ${student.name} (${transactionId})`,
                    details: {
                        transaction_id: transactionId,
                        student_id,
                        class_id: class_id.toString(),
                        amount: numericAmount,
                        payment_method,
                        billing_month,
                        reference_number
                    },
                    ipAddress: req.ip,
                    userAgent: req.get('User-Agent')
                });
            }
        } catch (actErr) {
            console.warn('Could not log payment activity:', actErr.message);
        }

        console.log(`Student payment processed: ${transactionId} - ${student.name} paid ${currency} ${numericAmount} for ${classDetails.class_name || classDetails.subject}`);

        await notifySubAdminAction(req, {
            action: 'recorded payment for',
            entityType: 'Payment',
            entityName: `${student.name} — ${classDetails.class_name || classDetails.subject}`,
            details: `${currency} ${numericAmount.toFixed(2)} (${payment_method}), Receipt: ${transactionId}`,
            classId: classDetails.class_id,
            teacherIds: classDetails.teacher_id ? [classDetails.teacher_id] : [],
            teacherNames: classDetails.teacher_name ? [classDetails.teacher_name] : [],
            notifyTeacherAdmins: true,
            notifyOnSuperAdmin: true,
        });

        res.status(201).json({
            success: true,
            message: 'Payment recorded successfully',
            data: {
                id: transaction.id,
                transaction_id: transactionId,
                amount: numericAmount,
                currency: currency,
                status: 'completed',
                student_id: student.id,
                student_name: student.name,
                class_id: classDetails.class_id,
                class_name: classDetails.class_name || classDetails.subject,
                payment_method: payment_method,
                billing_month: billing_month || null,
                reference_number: reference_number || null,
                date: transaction.date,
                created_at: transaction.created_at,
                description: transaction.description,
                student: {
                    id: student.id,
                    name: student.name,
                    email: student.email,
                    phone: student.phone
                },
                class: {
                    class_id: classDetails.class_id,
                    class_name: classDetails.class_name || classDetails.subject,
                    subject: classDetails.subject,
                    al_year: classDetails.al_year,
                    teacher_name: classDetails.teacher_name,
                    class_fees: classDetails.class_fees
                },
                recorded_by: req.user ? {
                    id: req.user.id,
                    name: req.user.name,
                    role: req.user.role
                } : null
            }
        });

    } catch (error) {
        console.error('Student payment processing error:', error);
        res.status(500).json({
            success: false,
            message: 'Payment processing failed',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get student payment history
const getStudentPaymentHistory = async (req, res) => {
    try {
        const { student_id } = req.params;

        const payments = await FinancialTransaction.findAll({
            where: { 
                student_id: student_id,
                source: 'student_payment'
            },
            include: [
                {
                    model: TransactionCategory,
                    as: 'category',
                    attributes: ['name', 'type']
                },
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_name', 'class_id']
                }
            ],
            order: [['created_at', 'DESC']]
        });

        res.json({
            success: true,
            data: payments
        });

    } catch (error) {
        console.error('Error fetching student payment history:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching payment history'
        });
    }
};

// Get all student payments (for admin view)
const getAllStudentPayments = async (req, res) => {
    try {
        const {
            page = 1,
            limit = 500,
            search = '',
            class_id = '',
            payment_method = '',
            status = ''
        } = req.query;
        const offset = (parseInt(page) - 1) * parseInt(limit);

        let whereClause = {
            source: 'student_payment'
        };

        if (class_id && class_id !== 'all') {
            whereClause.class_id = class_id;
        }

        if (payment_method && payment_method !== 'all') {
            whereClause.payment_method = payment_method;
        }

        if (status && status !== 'all') {
            whereClause.status = status;
        }

        if (search && search.trim()) {
            const q = `%${search.trim()}%`;
            whereClause[Op.or] = [
                { transaction_id: { [Op.iLike]: q } },
                { description: { [Op.iLike]: q } },
                { student_id: { [Op.iLike]: q } },
                { '$student.name$': { [Op.iLike]: q } },
                { '$student.email$': { [Op.iLike]: q } },
                { '$class.class_name$': { [Op.iLike]: q } },
                { '$class.subject$': { [Op.iLike]: q } }
            ];
        }

        const payments = await FinancialTransaction.findAndCountAll({
            where: whereClause,
            include: [
                {
                    model: TransactionCategory,
                    as: 'category',
                    attributes: ['name', 'type']
                },
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name', 'subject', 'al_year', 'teacher_name', 'class_fees']
                },
                {
                    model: User,
                    as: 'student',
                    attributes: ['id', 'name', 'email', 'phone', 'status']
                }
            ],
            order: [['created_at', 'DESC']],
            limit: parseInt(limit),
            offset: offset,
            subQuery: false
        });

        // Summary metrics across all completed student payments
        const [summaryRows] = await FinancialTransaction.sequelize.query(`
            SELECT
                COUNT(*) FILTER (WHERE status = 'completed') AS completed_count,
                COALESCE(SUM(amount) FILTER (WHERE status = 'completed'), 0) AS total_collected,
                COALESCE(SUM(amount) FILTER (WHERE status = 'completed' AND DATE(COALESCE(date, created_at)) = CURRENT_DATE), 0) AS today_collected,
                COALESCE(SUM(amount) FILTER (WHERE status = 'completed' AND DATE_TRUNC('month', COALESCE(date, created_at)) = DATE_TRUNC('month', CURRENT_DATE)), 0) AS month_collected,
                COALESCE(SUM(amount) FILTER (WHERE status = 'completed' AND LOWER(COALESCE(payment_method, '')) LIKE '%cash%'), 0) AS cash_total,
                COALESCE(SUM(amount) FILTER (WHERE status = 'completed' AND LOWER(COALESCE(payment_method, '')) LIKE '%bank%'), 0) AS bank_total,
                COALESCE(SUM(amount) FILTER (WHERE status = 'completed' AND (LOWER(COALESCE(payment_method, '')) LIKE '%card%' OR LOWER(COALESCE(payment_method, '')) IN ('visa', 'master', 'mastercard', 'payhere', 'stripe'))), 0) AS card_total
            FROM financial_transactions
            WHERE source = 'student_payment'
        `);

        const s = summaryRows[0] || {};

        // Compute Super Admin / Institute Revenue (sum of all teachers' institute shares)
        let instituteSummary = {
            totalInstituteRevenue: 0,
            currentMonthInstituteRevenue: 0,
            ownerShareTotal: 0,
            percentageShareTotal: 0,
            rentalShareTotal: 0,
        };
        try {
            const instData = await fetchLiveInstituteRevenue({ months: 12 });
            if (instData?.summary) {
                instituteSummary = instData.summary;
            }
        } catch (instErr) {
            console.warn('Could not compute institute revenue for payments summary:', instErr.message);
        }

        // Batch-enrich each payment row with its teacher's institute share metadata
        const plainPayments = payments.rows.map((p) => (typeof p.toJSON === 'function' ? p.toJSON() : p));
        const classIds = [...new Set(plainPayments.map((p) => p.class_id).filter(Boolean))];
        const defaultShare = await getDefaultInstituteShare();
        const classShareMap = new Map();

        if (classIds.length > 0) {
            try {
                const [classShareRows] = await sequelize.query(
                    `SELECT
                        c.class_id,
                        c.teacher_id,
                        tu.role AS teacher_role,
                        CASE
                            WHEN tu.role = 'superAdmin' THEN 'owner'
                            ELSE COALESCE(td.institute_share_type, 'percentage')
                        END AS institute_share_type,
                        CASE
                            WHEN tu.role = 'superAdmin' THEN 100
                            ELSE COALESCE(td.institute_share_percentage, :defaultShare)
                        END AS institute_share_percentage,
                        CASE
                            WHEN tu.role = 'superAdmin' THEN 0
                            ELSE COALESCE(td.monthly_rental, 0)
                        END AS monthly_rental
                     FROM classes c
                     LEFT JOIN users tu ON tu.id = c.teacher_id
                     LEFT JOIN teacher_details td ON td.user_id = c.teacher_id
                     WHERE c.class_id IN (:classIds)`,
                    { replacements: { classIds, defaultShare } }
                );
                for (const row of classShareRows || []) {
                    classShareMap.set(
                        String(row.class_id),
                        normalizeTeacherShareConfig({ ...row, role: row.teacher_role }, defaultShare)
                    );
                }
            } catch (shareErr) {
                console.warn('Could not batch-enrich payment rows with institute share:', shareErr.message);
            }
        }

        const enrichedPayments = plainPayments.map((p) => {
            const gross = round2(Math.abs(parseFloat(p.amount) || 0));
            const shareCfg = p.class_id && classShareMap.has(String(p.class_id))
                ? classShareMap.get(String(p.class_id))
                : { institute_share_type: 'percentage', institute_share_percentage: defaultShare, monthly_rental: 0 };
            const isCompleted = String(p.status || '').toLowerCase() === 'completed';
            const instShare = !isCompleted
                ? 0
                : shareCfg.institute_share_type === 'owner'
                    ? gross
                    : shareCfg.institute_share_type === 'rental'
                        ? 0
                        : round2(gross * (shareCfg.institute_share_percentage / 100));
            return {
                ...p,
                institute_share_type: shareCfg.institute_share_type,
                institute_share_percentage: shareCfg.institute_share_percentage,
                monthly_rental: shareCfg.monthly_rental,
                institute_share_amount: instShare,
                teacher_payout_amount: isCompleted ? round2(Math.max(0, gross - instShare)) : 0,
            };
        });

        res.json({
            success: true,
            data: {
                payments: enrichedPayments,
                total: payments.count,
                current_page: parseInt(page),
                total_pages: Math.ceil(payments.count / parseInt(limit)),
                summary: {
                    completedCount: parseInt(s.completed_count || 0, 10),
                    totalCollected: parseFloat(s.total_collected || 0),
                    todayCollected: parseFloat(s.today_collected || 0),
                    monthCollected: parseFloat(s.month_collected || 0),
                    instituteRevenue: round2(instituteSummary.totalInstituteRevenue || 0),
                    instituteRevenueThisMonth: round2(instituteSummary.currentMonthInstituteRevenue || 0),
                    instituteShareBreakdown: {
                        ownerShare: round2(instituteSummary.ownerShareTotal || 0),
                        percentageShare: round2(instituteSummary.percentageShareTotal || 0),
                        rentalShare: round2(instituteSummary.rentalShareTotal || 0),
                    },
                    methodBreakdown: {
                        cash: parseFloat(s.cash_total || 0),
                        bank_transfer: parseFloat(s.bank_total || 0),
                        card: parseFloat(s.card_total || 0)
                    }
                }
            }
        });

    } catch (error) {
        console.error('Error fetching all student payments:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching payments'
        });
    }
};

// Get a single payment receipt by numeric id or transaction_id
const getPaymentReceipt = async (req, res) => {
    try {
        const { id } = req.params;
        const whereCondition = /^\d+$/.test(String(id))
            ? { id: parseInt(id, 10) }
            : { transaction_id: id };

        const payment = await FinancialTransaction.findOne({
            where: whereCondition,
            include: [
                {
                    model: TransactionCategory,
                    as: 'category',
                    attributes: ['name', 'type']
                },
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name', 'subject', 'al_year', 'teacher_name', 'class_fees']
                },
                {
                    model: User,
                    as: 'student',
                    attributes: ['id', 'name', 'email', 'phone', 'status']
                }
            ]
        });

        if (!payment) {
            return res.status(404).json({
                success: false,
                message: 'Payment receipt not found'
            });
        }

        // Students can only view their own receipts
        if (req.user.role === 'student' && payment.student_id !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: 'Access denied'
            });
        }

        const orgSettings = OrganizationSetting
            ? await OrganizationSetting.findOne({ order: [['id', 'ASC']] })
            : null;

        res.json({
            success: true,
            data: {
                payment,
                organization: orgSettings ? {
                    name: orgSettings.organization_name,
                    tagline: orgSettings.organization_tagline,
                    email: orgSettings.contact_email,
                    phone: orgSettings.contact_phone,
                    address: orgSettings.address
                } : null
            }
        });
    } catch (error) {
        console.error('Error fetching payment receipt:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching payment receipt'
        });
    }
};

// Email a payment receipt (with optional PDF attachment) to the student
const escapeHtml = (value) =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

const emailPaymentReceipt = async (req, res) => {
    try {
        const { id } = req.params;
        const { email, pdfBase64 } = req.body || {};
        const whereCondition = /^\d+$/.test(String(id))
            ? { id: parseInt(id, 10) }
            : { transaction_id: id };

        const payment = await FinancialTransaction.findOne({
            where: whereCondition,
            include: [
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name', 'subject', 'al_year', 'teacher_name']
                },
                {
                    model: User,
                    as: 'student',
                    attributes: ['id', 'name', 'email']
                }
            ]
        });

        if (!payment) {
            return res.status(404).json({ success: false, message: 'Payment receipt not found' });
        }

        const recipient = String(email || payment.student?.email || '').trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
            return res.status(400).json({
                success: false,
                message: 'A valid recipient email address is required.'
            });
        }

        const orgSettings = OrganizationSetting
            ? await OrganizationSetting.findOne({ order: [['id', 'ASC']] })
            : null;
        const orgName = orgSettings?.organization_name || 'Genesis';
        const orgTagline = orgSettings?.organization_tagline || 'Smart Tuition Management System';

        const receiptNo = payment.transaction_id || `#${payment.id}`;
        const amount = `LKR ${Number(payment.amount || 0).toLocaleString('en-LK', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
        const dateValue = new Date(payment.date || payment.created_at);
        const dateText = Number.isNaN(dateValue.getTime())
            ? '-'
            : dateValue.toLocaleDateString('en-GB', { year: 'numeric', month: 'short', day: '2-digit' });
        const methodLabels = { cash: 'Cash', bank_transfer: 'Bank Transfer', card: 'Card' };
        const method = methodLabels[String(payment.payment_method || '').toLowerCase()] || payment.payment_method || 'Other';
        const isRefunded = String(payment.status || '').toLowerCase() === 'refunded';
        const className = payment.class?.class_name || payment.class?.subject || '-';

        const row = (label, value) => `
            <tr>
                <td style="padding: 6px 0; color: #64748B; width: 140px; vertical-align: top;">${label}</td>
                <td style="padding: 6px 0; font-weight: 600; color: #0F172A;">${value}</td>
            </tr>`;

        const subject = `Payment Receipt ${receiptNo} - ${orgName}`;
        const htmlContent = `
            <div style="font-family: 'Segoe UI', Arial, sans-serif; background-color: #F8FAFC; padding: 32px 16px; color: #0F172A;">
                <div style="max-width: 560px; margin: 0 auto; background: #FFFFFF; border-radius: 16px; overflow: hidden; border: 1px solid #E2E8F0;">
                    <div style="background: linear-gradient(90deg, #1E40AF 0%, #0D9488 100%); padding: 24px 28px; color: #FFFFFF;">
                        <div style="font-size: 20px; font-weight: 800;">${escapeHtml(orgName)}</div>
                        <div style="font-size: 12px; color: #E0E7FF;">${escapeHtml(orgTagline)}</div>
                        <div style="margin-top: 14px; font-size: 15px; font-weight: 700; letter-spacing: 1px;">PAYMENT RECEIPT</div>
                    </div>
                    <div style="padding: 28px;">
                        <p style="margin: 0 0 16px; font-size: 15px;">Hello <strong>${escapeHtml(payment.student?.name || 'Student')}</strong>,</p>
                        <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #334155;">
                            ${isRefunded
                                ? 'This payment has been refunded. The receipt details are below for your records.'
                                : 'Thank you for your payment. Your receipt details are below.'}
                            ${pdfBase64 ? ' A PDF copy is attached to this email.' : ''}
                        </p>
                        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 16px 20px; margin-bottom: 20px;">
                            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                                ${row('Receipt No', escapeHtml(receiptNo))}
                                ${row('Date', escapeHtml(dateText))}
                                ${row('Student ID', escapeHtml(payment.student?.id || payment.student_id || '-'))}
                                ${row('Class', escapeHtml(className))}
                                ${row('Payment Method', escapeHtml(method))}
                                ${row('Description', escapeHtml(payment.description || 'Tuition Class Fee Payment'))}
                                ${row('Status', isRefunded ? '<span style="color:#B91C1C;">REFUNDED</span>' : '<span style="color:#047857;">PAID IN FULL</span>')}
                            </table>
                        </div>
                        <div style="text-align: right; font-size: 18px; font-weight: 800; color: #1E40AF;">Total Paid: ${escapeHtml(amount)}</div>
                    </div>
                    <div style="background: #0F172A; padding: 14px 28px; text-align: center; font-size: 12px; color: #94A3B8;">
                        This is a computer-generated receipt issued by ${escapeHtml(orgName)}.
                    </div>
                </div>
            </div>`;

        const attachments = [];
        if (pdfBase64 && typeof pdfBase64 === 'string') {
            const content = pdfBase64.replace(/^data:application\/pdf[^,]*,/, '').trim();
            if (content) {
                attachments.push({
                    name: `Receipt_${String(receiptNo).replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`,
                    content,
                    contentType: 'application/pdf'
                });
            }
        }

        const { sendEmail } = require('../services/emailService');
        const result = await sendEmail(recipient, subject, htmlContent, attachments);

        if (!result?.success) {
            return res.status(502).json({
                success: false,
                message: result?.error || 'Failed to send receipt email'
            });
        }

        res.json({
            success: true,
            message: `Receipt emailed to ${recipient}`,
            data: { recipient, provider: result.provider }
        });
    } catch (error) {
        console.error('Error emailing payment receipt:', error);
        res.status(500).json({
            success: false,
            message: 'Error sending receipt email'
        });
    }
};

// Get student payment statistics
const getStudentPaymentStats = async (req, res) => {
    try {
        const { period = 'month' } = req.query;
        
        let dateFilter = '';
        switch (period) {
            case 'week':
                dateFilter = "AND created_at >= NOW() - INTERVAL '7 days'";
                break;
            case 'month':
                dateFilter = "AND created_at >= NOW() - INTERVAL '30 days'";
                break;
            case 'year':
                dateFilter = "AND created_at >= NOW() - INTERVAL '1 year'";
                break;
            default:
                dateFilter = "AND created_at >= NOW() - INTERVAL '30 days'";
        }

        const [results] = await FinancialTransaction.sequelize.query(`
            SELECT 
                COUNT(*) as total_payments,
                SUM(amount) as total_amount,
                AVG(amount) as average_amount,
                COUNT(DISTINCT student_id) as unique_students,
                COUNT(DISTINCT class_id) as unique_classes
            FROM financial_transactions 
            WHERE source = 'student_payment' 
            AND status = 'completed'
            ${dateFilter}
        `);

        const [classStats] = await FinancialTransaction.sequelize.query(`
            SELECT 
                c.class_name,
                COUNT(*) as payment_count,
                SUM(ft.amount) as total_amount
            FROM financial_transactions ft
            JOIN classes c ON ft.class_id = c.class_id
            WHERE ft.source = 'student_payment' 
            AND ft.status = 'completed'
            ${dateFilter}
            GROUP BY c.class_id, c.class_name
            ORDER BY total_amount DESC
            LIMIT 10
        `);

        const [dailyStats] = await FinancialTransaction.sequelize.query(`
            SELECT 
                DATE(created_at) as date,
                COUNT(*) as payment_count,
                SUM(amount) as total_amount
            FROM financial_transactions 
            WHERE source = 'student_payment' 
            AND status = 'completed'
            ${dateFilter}
            GROUP BY DATE(created_at)
            ORDER BY date DESC
            LIMIT 30
        `);

        res.json({
            success: true,
            data: {
                summary: results[0],
                top_classes: classStats,
                daily_stats: dailyStats
            }
        });

    } catch (error) {
        console.error('Error fetching student payment stats:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching payment statistics'
        });
    }
};

// Refund student payment
const refundStudentPayment = async (req, res) => {
    try {
        const { transaction_id, refund_amount, reason } = req.body;

        if (!transaction_id || !refund_amount) {
            return res.status(400).json({
                success: false,
                message: 'Transaction ID and refund amount are required'
            });
        }

        // Find original transaction
        const originalTransaction = await FinancialTransaction.findOne({
            where: { 
                transaction_id: transaction_id,
                source: 'student_payment',
                status: 'completed'
            }
        });

        if (!originalTransaction) {
            return res.status(404).json({
                success: false,
                message: 'Original transaction not found'
            });
        }

        if (parseFloat(refund_amount) > parseFloat(originalTransaction.amount)) {
            return res.status(400).json({
                success: false,
                message: 'Refund amount cannot exceed original payment amount'
            });
        }

        // Get or create refund category
        let refundCategory = await TransactionCategory.findOne({
            where: { name: 'Refunds' }
        });

        if (!refundCategory) {
            refundCategory = await TransactionCategory.create({
                name: 'Refunds',
                type: 'expense',
                description: 'Payment refunds to students'
            });
        }

        // Create refund transaction
        const refundTransaction = await FinancialTransaction.create({
            amount: parseFloat(refund_amount),
            category_id: refundCategory.id,
            transaction_type: 'expense',
            payment_method: originalTransaction.payment_method,
            description: `Refund: ${reason || 'Student payment refund'} - Original: ${originalTransaction.transaction_id}`,
            status: 'completed',
            source: 'student_refund',
            account_id: originalTransaction.account_id,
            account_number: originalTransaction.account_number,
            student_id: originalTransaction.student_id,
            class_id: originalTransaction.class_id,
            transaction_id: 'REF_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5).toUpperCase(),
            date: new Date()
        });

        // Mark original transaction as refunded
        await originalTransaction.update({
            status: 'refunded',
            updated_at: new Date()
        });

        await notifySubAdminAction(req, {
            action: 'refunded',
            entityType: 'Payment',
            entityName: `Receipt ${originalTransaction.transaction_id}`,
            details: `Refunded LKR ${parseFloat(refund_amount).toFixed(2)}${reason ? ` (Reason: ${reason})` : ''}`,
            classId: originalTransaction.class_id || null,
            studentId: originalTransaction.student_id || null,
            notifyTeacherAdmins: true,
            notifyOnSuperAdmin: true,
        });

        res.json({
            success: true,
            message: 'Refund processed successfully',
            data: {
                refund_id: refundTransaction.transaction_id,
                original_transaction: originalTransaction.transaction_id,
                refund_amount: refund_amount,
                reason: reason
            }
        });

    } catch (error) {
        console.error('Refund processing error:', error);
        res.status(500).json({
            success: false,
            message: 'Refund processing failed',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

module.exports = {
    processStudentPayment,
    getStudentPaymentHistory,
    getAllStudentPayments,
    getPaymentReceipt,
    emailPaymentReceipt,
    getStudentPaymentStats,
    refundStudentPayment
}; 