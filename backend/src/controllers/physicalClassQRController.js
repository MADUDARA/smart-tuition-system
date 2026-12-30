const {
    PhysicalClassQR,
    QRCode,
    User,
    StudentDetail,
    StudentEnrollment,
    Classes,
    Attendance,
    FinancialTransaction,
    PaymentRequest,
    FreeCard,
} = require('../models');
const sequelize = require('../config/database');
const { Op } = require('sequelize');
const crypto = require('crypto');
const {
    hasAccessToClass,
    getManagedClassesForTeacherAdmin,
} = require('../utils/teacherAdminScope');

const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

const SHORT_MONTH_NAMES = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const DAYS_OF_WEEK = [
    'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
];

const SHORT_DAY_ALIASES = {
    sun: 'Sunday',
    mon: 'Monday',
    tue: 'Tuesday',
    tues: 'Tuesday',
    wed: 'Wednesday',
    thu: 'Thursday',
    thur: 'Thursday',
    thurs: 'Thursday',
    fri: 'Friday',
    sat: 'Saturday',
};

const QR_SCAN_WINDOW_HOURS = 2;
const QR_SCAN_WINDOW_MINUTES = QR_SCAN_WINDOW_HOURS * 60;

const normalizeDayName = (dayStr) => {
    const raw = String(dayStr || '').trim();
    if (!raw) return '';
    const lower = raw.toLowerCase();
    const exact = DAYS_OF_WEEK.find((d) => d.toLowerCase() === lower);
    if (exact) return exact;
    if (SHORT_DAY_ALIASES[lower]) return SHORT_DAY_ALIASES[lower];
    const prefix = DAYS_OF_WEEK.find((d) => d.toLowerCase().startsWith(lower.slice(0, 3)));
    return prefix || raw;
};

const parseTimeToMinutes = (timeStr) => {
    const raw = String(timeStr || '').trim();
    if (!raw) return null;

    // 12-hour format e.g. "08:30 AM" or "2:15 PM"
    const ampmMatch = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i.exec(raw);
    if (ampmMatch) {
        let hours = Number(ampmMatch[1]);
        const minutes = Number(ampmMatch[2]);
        const meridiem = ampmMatch[3].toUpperCase();
        if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) return null;
        if (meridiem === 'AM' && hours === 12) hours = 0;
        if (meridiem === 'PM' && hours !== 12) hours += 12;
        return hours * 60 + minutes;
    }

    // 24-hour format e.g. "08:30", "14:00", "14:00:00"
    const h24Match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(raw);
    if (h24Match) {
        const hours = Number(h24Match[1]);
        const minutes = Number(h24Match[2]);
        if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
        return hours * 60 + minutes;
    }

    return null;
};

const formatMinutesToHHMM = (totalMinutes) => {
    const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
    const h = Math.floor(clamped / 60);
    const m = clamped % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const extractScheduleSlots = (rawSchedule) => {
    let parsed = rawSchedule;
    if (typeof rawSchedule === 'string') {
        try {
            parsed = JSON.parse(rawSchedule);
        } catch {
            return [];
        }
    }
    if (!parsed || typeof parsed !== 'object') return [];

    const rawSlots = Array.isArray(parsed.slots)
        ? parsed.slots
        : Array.isArray(parsed)
            ? parsed
            : parsed.day
                ? [parsed]
                : [];

    return rawSlots
        .filter((slot) => slot && typeof slot === 'object' && slot.day)
        .map((slot) => {
            const day = normalizeDayName(slot.day);
            const startTime = String(slot.startTime || slot.start_time || slot.time || '').trim();
            const endTime = String(slot.endTime || slot.end_time || '').trim();
            return {
                day,
                startTime,
                endTime,
                startMinutes: parseTimeToMinutes(startTime),
                endMinutes: parseTimeToMinutes(endTime),
            };
        });
};

/**
 * Evaluate whether a class is scheduled for today and within the valid 2-hour scan window.
 * Valid window for a scheduled slot today: [startTime - 2 hours, startTime + 2 hours].
 * If not scheduled today or scan happens after 2 hours (or outside the 2-hour window), flags as wrong QR.
 */
const evaluateClassScheduleForScan = (classObj, now = new Date()) => {
    const className = classObj?.class_name || classObj?.subject || classObj?.class_id || 'this class';
    const todayName = DAYS_OF_WEEK[now.getDay()];
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const currentTimeStr = formatMinutesToHHMM(nowMinutes);
    const slots = extractScheduleSlots(classObj?.schedule);

    if (slots.length === 0) {
        return {
            valid: false,
            reason: 'no_schedule',
            today: todayName,
            current_time: currentTimeStr,
            slots: [],
            today_slots: [],
            message: `Wrong QR Code: "${className}" has no class schedule set for today (${todayName}).`,
        };
    }

    const todaySlots = slots.filter((s) => s.day.toLowerCase() === todayName.toLowerCase());
    if (todaySlots.length === 0) {
        const scheduledText = slots
            .map((s) => `${s.day}${s.startTime ? ` (${s.startTime}${s.endTime ? ` - ${s.endTime}` : ''})` : ''}`)
            .join(', ');
        return {
            valid: false,
            reason: 'not_scheduled_today',
            today: todayName,
            current_time: currentTimeStr,
            slots: slots.map(({ day, startTime, endTime }) => ({ day, startTime, endTime })),
            today_slots: [],
            message: `Wrong QR Code: "${className}" is not scheduled for today (${todayName}). Scheduled on: ${scheduledText}.`,
        };
    }

    // Check if any today slot is currently within the valid 2-hour window
    const evaluatedTodaySlots = todaySlots.map((slot) => {
        if (slot.startMinutes === null) {
            return {
                day: slot.day,
                startTime: slot.startTime,
                endTime: slot.endTime,
                windowStart: null,
                windowEnd: null,
                status: 'valid',
            };
        }
        const windowStartMin = Math.max(0, slot.startMinutes - QR_SCAN_WINDOW_MINUTES);
        const windowEndMin = Math.min(23 * 60 + 59, slot.startMinutes + QR_SCAN_WINDOW_MINUTES);

        let status = 'valid';
        if (nowMinutes > windowEndMin) {
            status = 'after_2_hours';
        } else if (nowMinutes < windowStartMin) {
            status = 'too_early';
        }

        return {
            day: slot.day,
            startTime: slot.startTime,
            endTime: slot.endTime,
            windowStart: formatMinutesToHHMM(windowStartMin),
            windowEnd: formatMinutesToHHMM(windowEndMin),
            status,
        };
    });

    const activeSlot = evaluatedTodaySlots.find((s) => s.status === 'valid');
    if (activeSlot) {
        return {
            valid: true,
            reason: 'valid',
            today: todayName,
            current_time: currentTimeStr,
            active_slot: activeSlot,
            slots: slots.map(({ day, startTime, endTime }) => ({ day, startTime, endTime })),
            today_slots: evaluatedTodaySlots,
            message: `Scheduled today (${activeSlot.startTime}${activeSlot.endTime ? ` - ${activeSlot.endTime}` : ''}).`,
        };
    }

    const expiredSlot = evaluatedTodaySlots.find((s) => s.status === 'after_2_hours');
    if (expiredSlot) {
        return {
            valid: false,
            reason: 'after_2_hours',
            today: todayName,
            current_time: currentTimeStr,
            slots: slots.map(({ day, startTime, endTime }) => ({ day, startTime, endTime })),
            today_slots: evaluatedTodaySlots,
            message: `Wrong QR Code: Scanning closed for "${className}" — scheduled today at ${expiredSlot.startTime}${expiredSlot.endTime ? ` - ${expiredSlot.endTime}` : ''}, and more than ${QR_SCAN_WINDOW_HOURS} hours have passed (cutoff: ${expiredSlot.windowEnd}, current time: ${currentTimeStr}).`,
        };
    }

    const earlySlot = evaluatedTodaySlots[0];
    return {
        valid: false,
        reason: 'too_early',
        today: todayName,
        current_time: currentTimeStr,
        slots: slots.map(({ day, startTime, endTime }) => ({ day, startTime, endTime })),
        today_slots: evaluatedTodaySlots,
        message: `Wrong QR Code: "${className}" is scheduled later today (${earlySlot.startTime}${earlySlot.endTime ? ` - ${earlySlot.endTime}` : ''}). QR scanning opens ${QR_SCAN_WINDOW_HOURS} hours before class start (at ${earlySlot.windowStart}, current time: ${currentTimeStr}).`,
    };
};

const buildClassQRPayload = (user, classObj) =>
    JSON.stringify({
        type: 'student_class_pass',
        id: user.id,
        student_id: user.id,
        name: user.name,
        class_id: classObj.class_id,
        class_name: classObj.class_name || classObj.subject || classObj.class_id,
    });

const getCurrentMonthKey = (dateObj = new Date()) => {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
};

const formatMonthLabel = (monthKey) => {
    const match = /^(\d{4})-(\d{2})$/.exec(String(monthKey || '').trim());
    if (!match) return String(monthKey || '');
    const year = Number(match[1]);
    const monthIdx = Number(match[2]) - 1;
    if (monthIdx < 0 || monthIdx > 11) return String(monthKey);
    return `${MONTH_NAMES[monthIdx]} ${year}`;
};

const formatShortMonthLabel = (monthKey) => {
    const match = /^(\d{4})-(\d{2})$/.exec(String(monthKey || '').trim());
    if (!match) return String(monthKey || '');
    const year = String(match[1]).slice(-2);
    const monthIdx = Number(match[2]) - 1;
    if (monthIdx < 0 || monthIdx > 11) return String(monthKey);
    return `${SHORT_MONTH_NAMES[monthIdx]} '${year}`;
};

const extractBillingMonthKey = (description, fallbackDate) => {
    const desc = String(description || '');

    // 1. Match "Month: 2026-12" or "Month: 2026-1"
    const numericMatch = /Month:\s*(\d{4})-(\d{1,2})/i.exec(desc);
    if (numericMatch) {
        return `${numericMatch[1]}-${String(Number(numericMatch[2])).padStart(2, '0')}`;
    }

    // 2. Match "Month: December 2026" or "Month: Dec 2026"
    const namedMatch = /Month:\s*([A-Za-z]+)\s+(\d{4})/i.exec(desc);
    if (namedMatch) {
        const mToken = namedMatch[1].toLowerCase();
        const idx = MONTH_NAMES.findIndex(
            (name, i) => name.toLowerCase() === mToken || SHORT_MONTH_NAMES[i].toLowerCase() === mToken
        );
        if (idx >= 0) {
            return `${namedMatch[2]}-${String(idx + 1).padStart(2, '0')}`;
        }
    }

    // 3. Match any standalone YYYY-MM in description
    const isoMonthMatch = /\b(20\d{2})-(0[1-9]|1[0-2])\b/.exec(desc);
    if (isoMonthMatch) {
        return `${isoMonthMatch[1]}-${isoMonthMatch[2]}`;
    }

    // 4. Fallback to transaction/payment date
    if (fallbackDate) {
        const d = new Date(fallbackDate);
        if (!Number.isNaN(d.getTime())) {
            return getCurrentMonthKey(d);
        }
    }
    return getCurrentMonthKey();
};

const buildRecentMonthsList = (targetMonthKey, count = 6) => {
    const match = /^(\d{4})-(\d{2})$/.exec(String(targetMonthKey || ''));
    const baseYear = match ? Number(match[1]) : new Date().getFullYear();
    const baseMonth = match ? Number(match[2]) - 1 : new Date().getMonth();
    const list = [];
    for (let i = count - 1; i >= 0; i--) {
        const d = new Date(baseYear, baseMonth - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        list.push({
            month: key,
            label: formatMonthLabel(key),
            short_label: formatShortMonthLabel(key),
        });
    }
    return list;
};

/**
 * Shared helper: compute complete payment-month summary for a student in a specific class.
 */
const buildClassPaymentMonthSummary = async (studentId, classObj, targetMonthKey = getCurrentMonthKey()) => {
    const classId = classObj.class_id;
    const isClassActive = String(classObj.status || 'active').toLowerCase() === 'active';

    const [freeCard, transactions, approvedRequests] = await Promise.all([
        FreeCard
            ? FreeCard.findOne({
                where: {
                    student_id: studentId,
                    class_id: classId,
                    status: 'active',
                },
                order: [['created_at', 'DESC']],
                raw: true,
            })
            : null,
        FinancialTransaction
            ? FinancialTransaction.findAll({
                where: {
                    student_id: studentId,
                    class_id: classId,
                    status: 'completed',
                    transaction_type: 'revenue',
                },
                order: [['date', 'DESC'], ['created_at', 'DESC']],
                raw: true,
            })
            : [],
        PaymentRequest
            ? PaymentRequest.findAll({
                where: {
                    student_id: studentId,
                    class_id: classId,
                    status: 'approved',
                },
                order: [['payment_date', 'DESC'], ['approved_at', 'DESC'], ['created_at', 'DESC']],
                raw: true,
            })
            : [],
    ]);

    const isFreeCard = Boolean(freeCard && isClassActive);
    const paidMonthMap = new Map();

    for (const tx of transactions) {
        const monthKey = extractBillingMonthKey(tx.description, tx.date || tx.created_at);
        if (!paidMonthMap.has(monthKey)) {
            paidMonthMap.set(monthKey, {
                month: monthKey,
                label: formatMonthLabel(monthKey),
                short_label: formatShortMonthLabel(monthKey),
                amount: parseFloat(tx.amount) || 0,
                payment_method: tx.payment_method || 'cash',
                date: tx.date || tx.created_at,
                receipt_id: tx.transaction_id || `TX-${tx.id}`,
                description: tx.description || '',
                source: tx.source || 'student_payment',
            });
        }
    }

    for (const pr of approvedRequests) {
        const monthKey = extractBillingMonthKey('', pr.payment_date || pr.approved_at || pr.created_at);
        if (!paidMonthMap.has(monthKey)) {
            paidMonthMap.set(monthKey, {
                month: monthKey,
                label: formatMonthLabel(monthKey),
                short_label: formatShortMonthLabel(monthKey),
                amount: parseFloat(pr.amount) || 0,
                payment_method: pr.payment_method || 'online',
                date: pr.payment_date || pr.approved_at || pr.created_at,
                receipt_id: `PR-${pr.id}`,
                description: 'Approved payment request',
                source: 'payment_request',
            });
        }
    }

    const paidMonths = Array.from(paidMonthMap.values()).sort((a, b) => b.month.localeCompare(a.month));
    const currentMonthPayment = paidMonthMap.get(targetMonthKey) || null;
    const isTargetMonthPaid = Boolean(currentMonthPayment);
    const paymentStatus = isFreeCard ? 'free_card' : isTargetMonthPaid ? 'paid' : 'unpaid';
    const lastPaidMonth = paidMonths.length > 0 ? paidMonths[0] : null;

    const recentMonths = buildRecentMonthsList(targetMonthKey, 6).map((m) => ({
        ...m,
        status: isFreeCard ? 'free_card' : paidMonthMap.has(m.month) ? 'paid' : 'unpaid',
        payment: paidMonthMap.get(m.month) || null,
    }));

    return {
        class_id: classObj.class_id,
        class_name: classObj.class_name || classObj.subject || classObj.class_id,
        class_type: classObj.class_type || 'Regular',
        subject: classObj.subject || '',
        al_year: classObj.al_year || '',
        class_fees: parseFloat(classObj.class_fees) || 0,
        target_month: targetMonthKey,
        target_month_label: formatMonthLabel(targetMonthKey),
        payment_status: paymentStatus, // 'free_card' | 'paid' | 'unpaid'
        is_free_card: isFreeCard,
        free_card: isFreeCard
            ? {
                id: freeCard.id,
                reason: freeCard.reason || 'Approved Free Card',
                granted_by_name: freeCard.granted_by_name || 'Admin',
                created_at: freeCard.created_at,
            }
            : null,
        is_current_month_paid: isTargetMonthPaid,
        current_month_payment: currentMonthPayment,
        last_paid_month: lastPaidMonth,
        paid_months: paidMonths,
        recent_months: recentMonths,
    };
};

/**
 * Helper: resolve all classes a student is linked to (enrollments, free cards, payments, StudentDetail.class_name).
 */
const resolveStudentClasses = async (studentId, studentDetail) => {
    const classIdSet = new Set();

    const [enrollments, freeCards, txs] = await Promise.all([
        StudentEnrollment.findAll({
            where: { student_id: studentId, enrollment_status: 'active' },
            attributes: ['class_id'],
            raw: true,
        }),
        FreeCard
            ? FreeCard.findAll({
                where: { student_id: studentId, status: 'active' },
                attributes: ['class_id'],
                raw: true,
            })
            : [],
        FinancialTransaction
            ? FinancialTransaction.findAll({
                where: { student_id: studentId, class_id: { [Op.ne]: null }, status: 'completed' },
                attributes: ['class_id'],
                raw: true,
            })
            : [],
    ]);

    enrollments.forEach((e) => e.class_id && classIdSet.add(String(e.class_id)));
    freeCards.forEach((f) => f.class_id && classIdSet.add(String(f.class_id)));
    txs.forEach((t) => t.class_id && classIdSet.add(String(t.class_id)));

    if (studentDetail?.class_name) {
        const matched = await Classes.findOne({
            where: {
                [Op.or]: [
                    { class_name: studentDetail.class_name },
                    { class_id: studentDetail.class_name },
                ],
            },
            attributes: ['class_id'],
            raw: true,
        });
        if (matched?.class_id) classIdSet.add(String(matched.class_id));
    }

    if (classIdSet.size === 0) return [];

    return Classes.findAll({
        where: { class_id: { [Op.in]: Array.from(classIdSet) } },
        order: [['class_name', 'ASC']],
        raw: true,
    });
};

/**
 * Extract student_id and optional class_id from any QR payload (per-class Student QR pass, Student ID Card QR, plain ID, or legacy QR hash).
 */
const resolveStudentFromQRPayload = async (rawPayload) => {
    const trimmed = String(rawPayload || '').trim();
    if (!trimmed) return { studentId: null, embeddedClassId: null, embeddedClassName: null, qrType: null };

    // 1. Try JSON payload (per-class Student QR pass, legacy permanent pass, or printed Student ID Card QR)
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        try {
            const parsed = JSON.parse(trimmed);
            const studentId = parsed.student_id || parsed.id || parsed.user_id || null;
            const embeddedClassId = parsed.class_id || null;
            const embeddedClassName = parsed.class_name || null;
            const qrType = parsed.type || null;
            if (studentId) {
                return {
                    studentId: String(studentId).trim(),
                    embeddedClassId: embeddedClassId ? String(embeddedClassId).trim() : null,
                    embeddedClassName: embeddedClassName ? String(embeddedClassName).trim() : null,
                    qrType,
                };
            }
        } catch {
            // Fall through
        }
    }

    // 2. Check if it matches a direct student User ID (case-insensitive)
    const directUser = await User.findOne({
        where: {
            role: 'student',
            [Op.or]: [
                { id: trimmed },
                User.sequelize.where(
                    User.sequelize.fn('UPPER', User.sequelize.col('User.id')),
                    trimmed.toUpperCase()
                ),
            ],
        },
        attributes: ['id'],
        raw: true,
    });
    if (directUser) {
        return { studentId: directUser.id, embeddedClassId: null, embeddedClassName: null, qrType: 'manual_id' };
    }

    // 3. Fallback: legacy PhysicalClassQR hash
    const legacyPhysical = await PhysicalClassQR.findOne({
        where: { qr_hash: trimmed },
        attributes: ['student_id', 'class_id'],
        raw: true,
    });
    if (legacyPhysical?.student_id) {
        return {
            studentId: legacyPhysical.student_id,
            embeddedClassId: legacyPhysical.class_id || null,
            embeddedClassName: null,
            qrType: 'legacy_physical_qr',
        };
    }

    // 4. Fallback: legacy QRCode hash
    if (QRCode) {
        const legacyQr = await QRCode.findOne({
            where: { qr_hash: trimmed },
            attributes: ['student_id', 'class_id'],
            raw: true,
        });
        if (legacyQr?.student_id) {
            return {
                studentId: legacyQr.student_id,
                embeddedClassId: legacyQr.class_id || null,
                embeddedClassName: null,
                qrType: 'legacy_qr',
            };
        }
    }

    return { studentId: null, embeddedClassId: null, embeddedClassName: null, qrType: null };
};

/**
 * GET /api/physical-class-qr/student
 * Returns ONE dedicated permanent QR code per enrolled class for the student,
 * together with live payment-month status and schedule details for each class.
 */
const getStudentPhysicalQRCodes = async (req, res) => {
    try {
        const studentId = req.user.id;
        const targetMonth = getCurrentMonthKey();

        const [user, studentDetail] = await Promise.all([
            User.findByPk(studentId, {
                attributes: ['id', 'name', 'email', 'status'],
                raw: true,
            }),
            StudentDetail.findOne({
                where: { user_id: studentId },
                attributes: ['phone', 'nic', 'gender', 'school_name', 'al_exam_year', 'class_name', 'id_card_path'],
                raw: true,
            }),
        ]);

        if (!user) {
            return res.status(404).json({ success: false, message: 'Student not found' });
        }

        const studentClasses = await resolveStudentClasses(studentId, studentDetail);
        const now = new Date();
        const classSummaries = await Promise.all(
            studentClasses.map(async (cls) => {
                const summary = await buildClassPaymentMonthSummary(studentId, cls, targetMonth);
                const classQrPayload = buildClassQRPayload(user, cls);
                const scheduleStatus = evaluateClassScheduleForScan(cls, now);
                return {
                    ...summary,
                    qr_payload: classQrPayload,
                    schedule: cls.schedule || { slots: [] },
                    schedule_slots: scheduleStatus.slots || [],
                    schedule_status: scheduleStatus,
                };
            })
        );

        return res.json({
            success: true,
            permanent_pass: {
                student_id: user.id,
                student_name: user.name,
                student_email: user.email,
                nic: studentDetail?.nic || null,
                al_exam_year: studentDetail?.al_exam_year || null,
                id_card_path: studentDetail?.id_card_path || null,
                qr_mode: 'per_class',
                current_month: targetMonth,
                current_month_label: formatMonthLabel(targetMonth),
                classes: classSummaries,
            },
            // Backwards-compatible array field with per-class QR payload
            data: classSummaries.map((c) => ({
                id: c.class_id,
                qr_hash: c.qr_payload,
                qr_payload: c.qr_payload,
                class_id: c.class_id,
                class_name: c.class_name,
                class_type: c.class_type,
                subject: c.subject,
                al_year: c.al_year,
                schedule: c.schedule,
                schedule_slots: c.schedule_slots,
                schedule_status: c.schedule_status,
                payment_status: c.payment_status,
                is_free_card: c.is_free_card,
                paid_months: c.paid_months,
                recent_months: c.recent_months,
            })),
        });
    } catch (error) {
        console.error('Error fetching student per-class QR passes:', error);
        return res.status(500).json({
            success: false,
            message: 'Error loading student QR passes',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
        });
    }
};

/**
 * POST /api/physical-class-qr/verify-scan
 * Scans a student's permanent QR code (or Student ID Card QR / Student ID) and immediately identifies:
 *  - Student identity & status (blocks if account is blocked)
 *  - Payment status for the target month (PAID / FREE CARD / UNPAID)
 *  - Exact paid months history + recent 6-month strip + last paid month
 *  - Optionally marks attendance automatically for today
 */
const verifyAndScanStudentQR = async (req, res) => {
    try {
        const {
            qr_payload,
            class_id,
            target_month,
            attendance_date,
            auto_mark_attendance = true,
            mark_even_if_unpaid = false,
            attendance_status = 'present',
        } = req.body || {};

        if (!qr_payload || !String(qr_payload).trim()) {
            return res.status(400).json({
                success: false,
                message: 'QR code data or Student ID is required.',
            });
        }

        const { studentId, embeddedClassId, embeddedClassName, qrType } = await resolveStudentFromQRPayload(qr_payload);
        if (!studentId) {
            return res.status(404).json({
                success: false,
                wrong_qr: true,
                wrong_qr_reason: 'unrecognized_qr',
                message: 'Wrong QR Code: Unrecognized QR code. Please scan a valid Student Class QR pass or enter a valid Student ID (e.g., STU000007).',
            });
        }

        const [student, studentDetail] = await Promise.all([
            User.findOne({
                where: { id: studentId, role: 'student' },
                attributes: ['id', 'name', 'email', 'status'],
                raw: true,
            }),
            StudentDetail.findOne({
                where: { user_id: studentId },
                attributes: ['phone', 'nic', 'gender', 'school_name', 'al_exam_year', 'shy_attempt', 'class_name', 'parent_name', 'parent_phone'],
                raw: true,
            }),
        ]);

        if (!student) {
            return res.status(404).json({
                success: false,
                wrong_qr: true,
                wrong_qr_reason: 'student_not_found',
                message: `Wrong QR Code: Student (${studentId}) was not found.`,
            });
        }

        if (student.status === 'blocked' || student.status === 'inactive') {
            return res.status(403).json({
                success: false,
                blocked: true,
                student,
                message: `Access denied: ${student.name} (${student.id}) is blocked or inactive and cannot enter this class.`,
            });
        }

        const resolvedClassId = class_id || embeddedClassId || null;
        let selectedClass = null;

        if (resolvedClassId) {
            selectedClass = await hasAccessToClass(req.user, resolvedClassId);
            if (!selectedClass) {
                return res.status(403).json({
                    success: false,
                    message: 'You do not have permission to scan attendance for this class.',
                });
            }
        }

        // 1. Detect WRONG QR CODE when student shows a QR belonging to a different class
        if (class_id && embeddedClassId && String(embeddedClassId) !== String(class_id)) {
            const scannedClassRow = await Classes.findOne({
                where: { class_id: embeddedClassId },
                attributes: ['class_id', 'class_name', 'subject', 'class_type', 'schedule'],
                raw: true,
            });
            const scannedClassName = scannedClassRow?.class_name || embeddedClassName || embeddedClassId;
            const selectedClassName = selectedClass?.class_name || class_id;
            const scannedScheduleStatus = scannedClassRow
                ? evaluateClassScheduleForScan(scannedClassRow, new Date())
                : null;

            return res.status(400).json({
                success: false,
                wrong_qr: true,
                wrong_qr_reason: 'different_class',
                student: {
                    id: student.id,
                    name: student.name,
                    email: student.email,
                },
                scanned_class: {
                    class_id: embeddedClassId,
                    class_name: scannedClassName,
                    class_type: scannedClassRow?.class_type || '',
                    schedule_status: scannedScheduleStatus,
                },
                selected_class: {
                    class_id: selectedClass?.class_id || class_id,
                    class_name: selectedClassName,
                },
                message: `Wrong QR Code: This QR belongs to "${scannedClassName}", not "${selectedClassName}".`,
            });
        }

        const checkMonth =
            target_month && /^\d{4}-\d{2}$/.test(String(target_month).trim())
                ? String(target_month).trim()
                : getCurrentMonthKey();

        // Determine student's classes and check enrollment in selected class
        const studentClasses = await resolveStudentClasses(student.id, studentDetail);
        const enrolledClassIds = new Set(studentClasses.map((c) => String(c.class_id)));

        let primaryClassPayment = null;
        let isEnrolledInSelectedClass = false;
        let scheduleCheck = null;

        if (selectedClass) {
            const plainCls = typeof selectedClass.toJSON === 'function' ? selectedClass.toJSON() : selectedClass;
            primaryClassPayment = await buildClassPaymentMonthSummary(student.id, plainCls, checkMonth);
            isEnrolledInSelectedClass =
                enrolledClassIds.has(String(plainCls.class_id)) ||
                primaryClassPayment.is_free_card ||
                primaryClassPayment.paid_months.length > 0;

            // 2. Detect WRONG QR CODE when student is not enrolled in the selected class
            if (!isEnrolledInSelectedClass) {
                return res.status(400).json({
                    success: false,
                    wrong_qr: true,
                    wrong_qr_reason: 'not_enrolled',
                    student: {
                        id: student.id,
                        name: student.name,
                        email: student.email,
                    },
                    selected_class: {
                        class_id: plainCls.class_id,
                        class_name: plainCls.class_name || plainCls.subject || plainCls.class_id,
                    },
                    enrolled_classes: studentClasses.map((c) => ({
                        class_id: c.class_id,
                        class_name: c.class_name || c.subject || c.class_id,
                        class_type: c.class_type || 'Regular',
                    })),
                    message: `Wrong QR Code: ${student.name} (${student.id}) is not enrolled in "${plainCls.class_name || plainCls.class_id}".`,
                });
            }

            // 3. Detect WRONG QR CODE when class is NOT scheduled today OR scan is after 2 hours (outside 2-hour schedule window)
            scheduleCheck = evaluateClassScheduleForScan(plainCls, new Date());
            if (!scheduleCheck.valid) {
                return res.status(400).json({
                    success: false,
                    wrong_qr: true,
                    wrong_qr_reason: scheduleCheck.reason,
                    student: {
                        id: student.id,
                        name: student.name,
                        email: student.email,
                    },
                    selected_class: {
                        class_id: plainCls.class_id,
                        class_name: plainCls.class_name || plainCls.subject || plainCls.class_id,
                    },
                    schedule_check: scheduleCheck,
                    message: scheduleCheck.message,
                });
            }
        }

        // Also compute payment-month summaries for all of the student's classes visible to this scanner
        let managedClassIds = null;
        if (req.user.role === 'teachersAdmin' || req.user.role === 'teacher_admin') {
            const managed = await getManagedClassesForTeacherAdmin(req.user.id, { attributes: ['class_id'], raw: true });
            managedClassIds = new Set(managed.map((c) => String(c.class_id)));
        } else if (req.user.role === 'teacher') {
            const managed = await Classes.findAll({ where: { teacher_id: req.user.id }, attributes: ['class_id'], raw: true });
            managedClassIds = new Set(managed.map((c) => String(c.class_id)));
        }

        const visibleStudentClasses = studentClasses.filter(
            (cls) => !managedClassIds || managedClassIds.has(String(cls.class_id))
        );
        const allClassPayments = await Promise.all(
            visibleStudentClasses.map((cls) => buildClassPaymentMonthSummary(student.id, cls, checkMonth))
        );

        // If no class was selected, use first visible class as primary summary
        if (!primaryClassPayment && allClassPayments.length > 0) {
            primaryClassPayment = allClassPayments[0];
            isEnrolledInSelectedClass = true;
        }

        // Handle attendance marking if a class is selected
        let attendanceResult = null;
        const attDate = attendance_date || new Date().toISOString().split('T')[0];

        if (selectedClass && primaryClassPayment) {
            const canAutoMark =
                auto_mark_attendance &&
                (primaryClassPayment.payment_status === 'paid' ||
                    primaryClassPayment.payment_status === 'free_card' ||
                    mark_even_if_unpaid);

            const existingAtt = await Attendance.findOne({
                where: {
                    class_id: selectedClass.class_id,
                    student_id: student.id,
                    attendance_date: attDate,
                },
            });

            if (canAutoMark) {
                const now = new Date();
                const payTag =
                    primaryClassPayment.payment_status === 'free_card'
                        ? 'Free Card'
                        : primaryClassPayment.payment_status === 'paid'
                            ? `Paid (${primaryClassPayment.target_month_label})`
                            : `Unpaid (${primaryClassPayment.target_month_label})`;

                if (existingAtt) {
                    if (attendance_status && existingAtt.status !== attendance_status) {
                        await existingAtt.update({
                            status: attendance_status,
                            notes: `QR Scan • ${payTag}`,
                            updated_at: now,
                        });
                    }
                    attendanceResult = {
                        marked: true,
                        already_marked: true,
                        id: existingAtt.id,
                        status: existingAtt.status,
                        check_in_time: existingAtt.check_in_time,
                        attendance_date: existingAtt.attendance_date,
                    };
                } else {
                    const createdAtt = await Attendance.create({
                        class_id: selectedClass.class_id,
                        student_id: student.id,
                        teacher_admin_id: req.user.id,
                        attendance_date: attDate,
                        status: attendance_status || 'present',
                        check_in_time: now,
                        notes: `QR Scan • ${payTag}`,
                    });
                    attendanceResult = {
                        marked: true,
                        already_marked: false,
                        id: createdAtt.id,
                        status: createdAtt.status,
                        check_in_time: createdAtt.check_in_time,
                        attendance_date: createdAtt.attendance_date,
                    };
                }
            } else if (existingAtt) {
                attendanceResult = {
                    marked: true,
                    already_marked: true,
                    id: existingAtt.id,
                    status: existingAtt.status,
                    check_in_time: existingAtt.check_in_time,
                    attendance_date: existingAtt.attendance_date,
                };
            } else {
                attendanceResult = {
                    marked: false,
                    already_marked: false,
                    reason:
                        primaryClassPayment.payment_status === 'unpaid'
                            ? `Student has not paid for ${primaryClassPayment.target_month_label}. Click "Mark Present" to allow entry manually.`
                            : 'Auto-mark attendance is disabled.',
                };
            }
        }

        return res.json({
            success: true,
            scanned_at: new Date().toISOString(),
            student: {
                id: student.id,
                name: student.name,
                email: student.email,
                status: student.status,
                phone: studentDetail?.phone || '',
                nic: studentDetail?.nic || '',
                gender: studentDetail?.gender || '',
                school_name: studentDetail?.school_name || '',
                al_exam_year: studentDetail?.al_exam_year || '',
                shy_attempt: studentDetail?.shy_attempt || '',
                parent_name: studentDetail?.parent_name || '',
                parent_phone: studentDetail?.parent_phone || '',
            },
            is_enrolled_in_selected_class: isEnrolledInSelectedClass,
            schedule_check: scheduleCheck,
            qr_type: qrType,
            payment_summary: primaryClassPayment,
            all_class_payments: allClassPayments,
            attendance: attendanceResult,
        });
    } catch (error) {
        console.error('Error verifying student QR scan:', error);
        return res.status(500).json({
            success: false,
            message: 'Error verifying student QR code',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
        });
    }
};

// Legacy: Generate QR code for physical class access after payment approval (kept for backwards compatibility)
const generatePhysicalClassQR = async (req, res) => {
    try {
        const { payment_intent_id } = req.params;
        const student_id = req.user.id;
        const user = await User.findByPk(student_id, { attributes: ['id', 'name', 'email'] });
        const qrData = {
            type: 'student_pass',
            id: student_id,
            student_id,
            student_name: user?.name || req.user.name,
            payment_intent_id,
        };
        const qrString = JSON.stringify(qrData);
        return res.json({
            success: true,
            message: 'Student permanent QR pass ready',
            data: {
                qr_data: qrString,
                qr_hash: qrString,
            },
        });
    } catch (error) {
        console.error('Error generating physical class QR code:', error);
        return res.status(500).json({
            success: false,
            message: 'Error generating QR code',
        });
    }
};

// Legacy scan endpoint redirected cleanly to unified permanent QR verification
const scanPhysicalClassQR = async (req, res) => {
    req.body = {
        ...(req.body || {}),
        qr_payload: req.params.qr_hash,
    };
    return verifyAndScanStudentQR(req, res);
};

// Get QR code history for teacher admin (from recent attendance marked via QR scan)
const getQRCodeHistory = async (req, res) => {
    try {
        const teacher_admin_id = req.user.id;
        const records = await Attendance.findAll({
            where: { teacher_admin_id },
            include: [
                {
                    model: User,
                    as: 'student',
                    attributes: ['id', 'name', 'email'],
                },
                {
                    model: Classes,
                    as: 'class',
                    attributes: ['class_id', 'class_name', 'subject', 'al_year'],
                },
            ],
            order: [['check_in_time', 'DESC']],
            limit: 50,
        });

        const formattedHistory = records.map((rec) => ({
            id: rec.id,
            student_id: rec.student?.id || rec.student_id,
            student_name: rec.student?.name || 'Unknown',
            student_email: rec.student?.email || '',
            class_name: rec.class?.class_name || rec.class_id,
            subject: rec.class?.subject || '',
            al_year: rec.class?.al_year || '',
            used_at: rec.check_in_time,
            attendance_marked: true,
            attendance_date: rec.attendance_date,
            attendance_status: rec.status,
            notes: rec.notes || '',
        }));

        return res.json({
            success: true,
            data: formattedHistory,
        });
    } catch (error) {
        console.error('Error fetching QR code history:', error);
        return res.status(500).json({
            success: false,
            message: 'Error fetching QR code history',
        });
    }
};

// Clean up old payment data (kept for backwards compatibility)
const cleanupOldPaymentData = async (req, res) => {
    try {
        if (req.user.role !== 'superAdmin') {
            return res.status(403).json({
                success: false,
                message: 'Access denied. Super Admin role required.',
            });
        }
        return res.json({
            success: true,
            message: 'Cleanup completed successfully',
        });
    } catch (error) {
        console.error('Error during cleanup:', error);
        return res.status(500).json({
            success: false,
            message: 'Error during cleanup',
        });
    }
};

module.exports = {
    generatePhysicalClassQR,
    getStudentPhysicalQRCodes,
    scanPhysicalClassQR,
    verifyAndScanStudentQR,
    getQRCodeHistory,
    cleanupOldPaymentData,
    buildClassPaymentMonthSummary,
    getCurrentMonthKey,
    formatMonthLabel,
    evaluateClassScheduleForScan,
    buildClassQRPayload,
};
