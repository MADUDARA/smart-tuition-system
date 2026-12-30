const { StudentClassAccess } = require('../models');
const {
    buildClassPaymentMonthSummary,
    getCurrentMonthKey,
    formatMonthLabel,
} = require('../controllers/physicalClassQRController');

/**
 * Evaluate whether a student currently has access to a specific class (LMS, materials, live sessions, MCQ papers).
 *
 * Rules:
 *  1. If Teacher's Admin / Teacher set a 'manual_revoke' override -> locked (has_access = false).
 *  2. If Teacher's Admin / Teacher set a 'manual_grant' override (matching current month or ongoing) -> unlocked (has_access = true).
 *  3. Otherwise ('auto') -> unlocked if student has an active Free Card OR paid for the current billing month; locked if unpaid.
 */
const evaluateStudentClassAccess = async (studentId, classObj, targetMonthKey = getCurrentMonthKey()) => {
    const plainClass = typeof classObj?.toJSON === 'function' ? classObj.toJSON() : classObj;
    const classId = plainClass.class_id;

    const [paymentSummary, overrideRecord] = await Promise.all([
        buildClassPaymentMonthSummary(studentId, plainClass, targetMonthKey),
        StudentClassAccess
            ? StudentClassAccess.findOne({
                where: {
                    student_id: String(studentId),
                    class_id: String(classId),
                },
                raw: true,
            })
            : null,
    ]);

    let effectiveOverride = null;
    if (overrideRecord && overrideRecord.access_mode !== 'auto') {
        const monthMatches =
            !overrideRecord.billing_month ||
            String(overrideRecord.billing_month).trim() === String(targetMonthKey).trim();
        if (monthMatches) {
            effectiveOverride = overrideRecord;
        }
    }

    let hasAccess = false;
    let accessSource = 'unpaid';
    let accessLabel = `Payment Required (${paymentSummary.target_month_label})`;

    if (effectiveOverride?.access_mode === 'manual_revoke') {
        hasAccess = false;
        accessSource = 'manual_revoke';
        accessLabel = 'Access Revoked';
    } else if (effectiveOverride?.access_mode === 'manual_grant') {
        hasAccess = true;
        accessSource = 'manual_grant';
        accessLabel = effectiveOverride.billing_month
            ? `Manual Access (${formatMonthLabel(effectiveOverride.billing_month)})`
            : 'Manual Access (Ongoing)';
    } else if (paymentSummary.payment_status === 'free_card') {
        hasAccess = true;
        accessSource = 'free_card';
        accessLabel = 'Free Card';
    } else if (paymentSummary.payment_status === 'paid') {
        hasAccess = true;
        accessSource = 'paid';
        accessLabel = `Paid (${paymentSummary.target_month_label})`;
    } else {
        hasAccess = false;
        accessSource = 'unpaid';
        accessLabel = `Unpaid (${paymentSummary.target_month_label})`;
    }

    return {
        has_access: hasAccess,
        access_source: accessSource, // 'free_card' | 'paid' | 'manual_grant' | 'manual_revoke' | 'unpaid'
        access_label: accessLabel,
        payment_status: paymentSummary.payment_status, // 'free_card' | 'paid' | 'unpaid'
        target_month: paymentSummary.target_month,
        target_month_label: paymentSummary.target_month_label,
        is_free_card: paymentSummary.is_free_card,
        last_paid_month: paymentSummary.last_paid_month,
        manual_override: effectiveOverride
            ? {
                id: effectiveOverride.id,
                access_mode: effectiveOverride.access_mode,
                billing_month: effectiveOverride.billing_month,
                reason: effectiveOverride.reason,
                updated_by: effectiveOverride.updated_by,
                updated_by_name: effectiveOverride.updated_by_name,
                updated_at: effectiveOverride.updated_at,
            }
            : null,
    };
};

module.exports = {
    evaluateStudentClassAccess,
    getCurrentMonthKey,
    formatMonthLabel,
};
