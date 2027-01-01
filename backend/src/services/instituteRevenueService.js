const { sequelize, OrganizationSetting } = require('../models');

const round2 = (val) => Math.round((Number(val) || 0) * 100) / 100;

const toMonthKey = (rawDate) => {
  if (!rawDate) return null;
  const d = rawDate instanceof Date ? rawDate : new Date(rawDate);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const normalizeTeacherShareConfig = (teacher = {}, defaultSharePercentage = 20) => {
  const isSuperAdminOwner = String(teacher.role || '').trim() === 'superAdmin';
  const rawType = isSuperAdminOwner
    ? 'owner'
    : String(teacher.institute_share_type || 'percentage').trim().toLowerCase();
  const shareType = ['percentage', 'rental', 'both', 'owner'].includes(rawType) ? rawType : 'percentage';

  if (shareType === 'owner') {
    return {
      institute_share_type: 'owner',
      institute_share_percentage: 100,
      monthly_rental: 0,
    };
  }

  const rawPct = teacher.institute_share_percentage;
  const parsedPct = rawPct !== undefined && rawPct !== null && rawPct !== ''
    ? parseFloat(rawPct)
    : (shareType === 'rental' ? 0 : defaultSharePercentage);
  const safePct = Number.isFinite(parsedPct) ? Math.min(100, Math.max(0, parsedPct)) : defaultSharePercentage;

  const rawRental = teacher.monthly_rental;
  const parsedRental = rawRental !== undefined && rawRental !== null && rawRental !== ''
    ? parseFloat(rawRental)
    : 0;
  const safeRental = Number.isFinite(parsedRental) ? Math.max(0, parsedRental) : 0;

  return {
    institute_share_type: shareType,
    institute_share_percentage: shareType === 'rental' ? 0 : round2(safePct),
    monthly_rental: shareType === 'percentage' ? 0 : round2(safeRental),
  };
};

const getDefaultInstituteShare = async () => {
  try {
    if (OrganizationSetting) {
      const row = await OrganizationSetting.findOne({ order: [['id', 'ASC']] });
      const raw = row?.settings?.defaultInstituteShare ?? row?.default_institute_share;
      const parsed = parseFloat(raw);
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Could not load defaultInstituteShare from OrganizationSetting:', err.message);
  }
  return 20;
};

/**
 * Pure computation engine for Super Admin Institute Share revenue.
 * Super Admin revenue = sum of all teachers' institute shares:
 *  - 'percentage': gross student fees * (institute_share_percentage / 100)
 *  - 'rental': fixed monthly_rental per active month
 *  - 'both': percentage share of student fees + fixed monthly_rental per active month
 *  - plus any direct non-class institute revenue transactions (class_id IS NULL)
 */
const computeInstituteRevenueFromRecords = ({
  teachers = [],
  classes = [],
  payments = [],
  months = 6,
  defaultSharePercentage = 20,
  now = new Date(),
  yearFilter = null,
}) => {
  const currentMonthKey = toMonthKey(now);
  const monthsCount = Math.min(Math.max(parseInt(months, 10) || 6, 1), 24);

  // Build maps
  const teacherMap = new Map();
  const teacherNameToId = new Map();
  teachers.forEach((t) => {
    const shareCfg = normalizeTeacherShareConfig(t, defaultSharePercentage);
    const createdMonthKey = toMonthKey(t.created_at) || currentMonthKey;
    const entry = {
      id: t.id,
      name: t.name || t.id,
      email: t.email || '',
      role: t.role || 'teacher',
      is_super_admin_teacher: t.role === 'superAdmin' || shareCfg.institute_share_type === 'owner',
      status: t.status || 'active',
      subjects: t.subjects || '',
      createdMonthKey,
      ...shareCfg,
      grossStudentFees: 0,
      currentMonthGrossFees: 0,
      ownerShare: 0,
      currentMonthOwnerShare: 0,
      percentageShare: 0,
      currentMonthPercentageShare: 0,
      rentalShare: 0,
      currentMonthRentalShare: 0,
      paymentCount: 0,
      currentMonthPaymentCount: 0,
      activeMonths: new Set(),
      monthlyGross: new Map(),
      monthlyPercentageShare: new Map(),
    };
    teacherMap.set(String(t.id), entry);
    if (t.name) {
      teacherNameToId.set(String(t.name).trim().toLowerCase(), String(t.id));
    }
  });

  const classToTeacherId = new Map();
  classes.forEach((c) => {
    if (!c.class_id) return;
    let tid = c.teacher_id ? String(c.teacher_id) : null;
    if (!tid && c.teacher_name) {
      tid = teacherNameToId.get(String(c.teacher_name).trim().toLowerCase()) || null;
    }
    if (tid) {
      classToTeacherId.set(String(c.class_id), tid);
    }
  });

  // Collect month keys
  const monthKeys = new Set();
  if (yearFilter) {
    const yr = Number(yearFilter);
    const maxMonth = yr === now.getFullYear() ? now.getMonth() + 1 : 12;
    for (let m = 1; m <= maxMonth; m += 1) {
      monthKeys.add(`${yr}-${String(m).padStart(2, '0')}`);
    }
  } else {
    for (let i = monthsCount - 1; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      monthKeys.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }
  }

  const monthBuckets = new Map();
  const ensureBucket = (key) => {
    if (!monthBuckets.has(key)) {
      monthBuckets.set(key, {
        monthKey: key,
        grossStudentFees: 0,
        ownerShare: 0,
        percentageShare: 0,
        rentalShare: 0,
        otherInstituteRevenue: 0,
        count: 0,
      });
    }
    return monthBuckets.get(key);
  };

  for (const key of monthKeys) {
    ensureBucket(key);
  }

  let totalGrossStudentFees = 0;
  let totalOwnerShare = 0;
  let totalPercentageShare = 0;
  let totalOtherInstituteRevenue = 0;
  let totalTransactionCount = 0;

  // Process every payment / revenue transaction
  for (const p of payments) {
    const amount = parseFloat(p.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const mKey = toMonthKey(p.tx_date);
    if (!mKey) continue;
    if (yearFilter && !mKey.startsWith(`${Number(yearFilter)}-`)) continue;

    monthKeys.add(mKey);
    const bucket = ensureBucket(mKey);
    bucket.count += 1;
    totalTransactionCount += 1;

    const classId = p.class_id ? String(p.class_id) : null;
    const teacherId = classId ? classToTeacherId.get(classId) : null;
    const isStudentClassFee = Boolean(
      classId ||
      ['student_payment', 'payhere_payment', 'stripe_payment', 'payment_request'].includes(String(p.source || '').toLowerCase())
    );

    if (teacherId && teacherMap.has(teacherId)) {
      const teacher = teacherMap.get(teacherId);
      bucket.grossStudentFees += amount;
      totalGrossStudentFees += amount;

      teacher.grossStudentFees += amount;
      teacher.paymentCount += 1;
      teacher.activeMonths.add(mKey);
      teacher.monthlyGross.set(mKey, (teacher.monthlyGross.get(mKey) || 0) + amount);

      let ownerShareAmt = 0;
      let pctShare = 0;
      if (teacher.institute_share_type === 'owner') {
        ownerShareAmt = round2(amount);
      } else if (teacher.institute_share_type === 'percentage' || teacher.institute_share_type === 'both') {
        pctShare = round2(amount * (teacher.institute_share_percentage / 100));
      }

      bucket.ownerShare += ownerShareAmt;
      totalOwnerShare += ownerShareAmt;
      teacher.ownerShare += ownerShareAmt;

      bucket.percentageShare += pctShare;
      totalPercentageShare += pctShare;
      teacher.percentageShare += pctShare;
      teacher.monthlyPercentageShare.set(mKey, (teacher.monthlyPercentageShare.get(mKey) || 0) + pctShare);

      if (mKey === currentMonthKey) {
        teacher.currentMonthGrossFees += amount;
        teacher.currentMonthOwnerShare += ownerShareAmt;
        teacher.currentMonthPercentageShare += pctShare;
        teacher.currentMonthPaymentCount += 1;
      }
    } else if (isStudentClassFee) {
      // Class fee where teacher was deleted or unassigned: apply default institute share %
      bucket.grossStudentFees += amount;
      totalGrossStudentFees += amount;
      const pctShare = round2(amount * (defaultSharePercentage / 100));
      bucket.percentageShare += pctShare;
      totalPercentageShare += pctShare;
    } else {
      // Direct non-class institute revenue (e.g., manual institute income, registration fee)
      bucket.otherInstituteRevenue += amount;
      totalOtherInstituteRevenue += amount;
    }
  }

  // Apply fixed monthly rentals for 'rental' and 'both' teachers
  const sortedMonthKeys = Array.from(monthKeys).sort();
  let totalRentalShare = 0;

  for (const teacher of teacherMap.values()) {
    if (
      (teacher.institute_share_type === 'rental' || teacher.institute_share_type === 'both') &&
      teacher.monthly_rental > 0
    ) {
      const isActiveTeacher = String(teacher.status || 'active').toLowerCase() === 'active';
      const rentalMonths = new Set();

      for (const mKey of sortedMonthKeys) {
        const hadPaymentsInMonth = teacher.activeMonths.has(mKey);
        const withinActiveRange =
          isActiveTeacher &&
          mKey >= teacher.createdMonthKey &&
          mKey <= currentMonthKey;

        if (hadPaymentsInMonth || withinActiveRange) {
          rentalMonths.add(mKey);
        }
      }

      // Ensure current month is included for active rental teachers when within filter
      if (isActiveTeacher && (!yearFilter || currentMonthKey.startsWith(`${Number(yearFilter)}-`))) {
        rentalMonths.add(currentMonthKey);
        ensureBucket(currentMonthKey);
        monthKeys.add(currentMonthKey);
      }

      for (const mKey of rentalMonths) {
        const bucket = ensureBucket(mKey);
        bucket.rentalShare += teacher.monthly_rental;
        totalRentalShare += teacher.monthly_rental;
        teacher.rentalShare += teacher.monthly_rental;
        if (mKey === currentMonthKey) {
          teacher.currentMonthRentalShare += teacher.monthly_rental;
        }
      }
    }
  }

  const finalSortedKeys = Array.from(monthKeys).sort();
  const monthFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' });

  const monthly = finalSortedKeys.map((key) => {
    const [yearStr, monthStr] = key.split('-');
    const labelDate = new Date(Number(yearStr), Number(monthStr) - 1, 1);
    const b = ensureBucket(key);
    const ownerShare = round2(b.ownerShare);
    const percentageShare = round2(b.percentageShare);
    const rentalShare = round2(b.rentalShare);
    const otherInstituteRevenue = round2(b.otherInstituteRevenue);
    const instituteRevenue = round2(ownerShare + percentageShare + rentalShare + otherInstituteRevenue);
    const grossStudentFees = round2(b.grossStudentFees);
    const teacherPayout = round2(Math.max(0, grossStudentFees - ownerShare - percentageShare - rentalShare));

    return {
      monthKey: key,
      month: monthFormatter.format(labelDate),
      revenue: instituteRevenue,
      instituteRevenue,
      grossStudentFees,
      ownerShare,
      percentageShare,
      rentalShare,
      otherInstituteRevenue,
      teacherPayout,
      count: b.count,
    };
  });

  const currentMonthEntry = monthly.find((m) => m.monthKey === currentMonthKey) || {
    revenue: 0,
    grossStudentFees: 0,
    ownerShare: 0,
    percentageShare: 0,
    rentalShare: 0,
    otherInstituteRevenue: 0,
    teacherPayout: 0,
    count: 0,
  };

  const totalInstituteRevenue = round2(
    totalOwnerShare + totalPercentageShare + totalRentalShare + totalOtherInstituteRevenue
  );
  const totalTeacherPayout = round2(
    Math.max(0, totalGrossStudentFees - totalOwnerShare - totalPercentageShare - totalRentalShare)
  );

  const teacherBreakdown = Array.from(teacherMap.values())
    .map((t) => {
      const instituteShare = round2(t.ownerShare + t.percentageShare + t.rentalShare);
      const currentMonthInstituteShare = round2(
        t.currentMonthOwnerShare + t.currentMonthPercentageShare + t.currentMonthRentalShare
      );
      return {
        id: t.id,
        name: t.name,
        email: t.email,
        role: t.role,
        is_super_admin_teacher: t.is_super_admin_teacher,
        subjects: t.subjects,
        status: t.status,
        institute_share_type: t.institute_share_type,
        institute_share_percentage: t.institute_share_percentage,
        monthly_rental: t.monthly_rental,
        grossStudentFees: round2(t.grossStudentFees),
        currentMonthGrossFees: round2(t.currentMonthGrossFees),
        ownerShare: round2(t.ownerShare),
        percentageShare: round2(t.percentageShare),
        rentalShare: round2(t.rentalShare),
        instituteShare,
        currentMonthInstituteShare,
        teacherNetPayout: round2(Math.max(0, t.grossStudentFees - instituteShare)),
        currentMonthTeacherPayout: round2(
          Math.max(0, t.currentMonthGrossFees - currentMonthInstituteShare)
        ),
        paymentCount: t.paymentCount,
        currentMonthPaymentCount: t.currentMonthPaymentCount,
      };
    })
    .sort((a, b) => b.instituteShare - a.instituteShare || a.name.localeCompare(b.name));

  return {
    monthly,
    summary: {
      totalRevenue: totalInstituteRevenue,
      totalInstituteRevenue,
      currentMonthRevenue: currentMonthEntry.revenue,
      currentMonthInstituteRevenue: currentMonthEntry.revenue,
      grossStudentFees: round2(totalGrossStudentFees),
      currentMonthGrossFees: currentMonthEntry.grossStudentFees,
      ownerShareTotal: round2(totalOwnerShare),
      currentMonthOwnerShare: currentMonthEntry.ownerShare,
      percentageShareTotal: round2(totalPercentageShare),
      currentMonthPercentageShare: currentMonthEntry.percentageShare,
      rentalShareTotal: round2(totalRentalShare),
      currentMonthRentalShare: currentMonthEntry.rentalShare,
      otherInstituteRevenue: round2(totalOtherInstituteRevenue),
      totalTeacherPayout,
      currentMonthTeacherPayout: currentMonthEntry.teacherPayout,
      transactionCount: totalTransactionCount,
      defaultInstituteShare: defaultSharePercentage,
    },
    teacherBreakdown,
  };
};

const fetchLiveInstituteRevenue = async ({ months = 6, year = null } = {}) => {
  const defaultSharePercentage = await getDefaultInstituteShare();

  const [teacherRows] = await sequelize.query(`
    SELECT
      u.id,
      u.name,
      u.email,
      u.role,
      u.status,
      u.created_at,
      td.subjects,
      CASE
        WHEN u.role = 'superAdmin' THEN 'owner'
        ELSE COALESCE(td.institute_share_type, 'percentage')
      END AS institute_share_type,
      CASE
        WHEN u.role = 'superAdmin' THEN 100
        ELSE COALESCE(td.institute_share_percentage, :defaultShare)
      END AS institute_share_percentage,
      CASE
        WHEN u.role = 'superAdmin' THEN 0
        ELSE COALESCE(td.monthly_rental, 0)
      END AS monthly_rental
    FROM users u
    LEFT JOIN teacher_details td ON td.user_id = u.id
    WHERE u.role = 'teacher'
       OR (u.role = 'superAdmin' AND td.id IS NOT NULL)
  `, { replacements: { defaultShare: defaultSharePercentage } });

  const [classRows] = await sequelize.query(`
    SELECT class_id, class_name, subject, teacher_id, teacher_name
    FROM classes
  `);

  const [paymentRows] = await sequelize.query(`
    SELECT
      COALESCE(ft.date, ft.created_at) AS tx_date,
      CAST(ft.amount AS NUMERIC) AS amount,
      ft.class_id,
      COALESCE(ft.source, 'manual') AS source
    FROM financial_transactions ft
    WHERE LOWER(COALESCE(ft.transaction_type, '')) IN ('revenue', 'income', 'payment', 'credit')
      AND COALESCE(ft.status, 'completed') = 'completed'
      AND ft.amount IS NOT NULL
      AND ft.amount > 0
    UNION ALL
    SELECT
      COALESCE(pr.payment_date::timestamp, pr.approved_at, pr.created_at) AS tx_date,
      CAST(pr.amount AS NUMERIC) AS amount,
      pr.class_id,
      'payment_request' AS source
    FROM payment_requests pr
    WHERE pr.status = 'approved'
      AND pr.amount IS NOT NULL
      AND pr.amount > 0
      AND NOT EXISTS (
        SELECT 1
        FROM financial_transactions ft2
        WHERE LOWER(COALESCE(ft2.transaction_type, '')) IN ('revenue', 'income', 'payment', 'credit')
          AND COALESCE(ft2.status, 'completed') = 'completed'
          AND ft2.student_id = pr.student_id
          AND ft2.class_id = pr.class_id
          AND CAST(ft2.amount AS NUMERIC) = CAST(pr.amount AS NUMERIC)
          AND DATE_TRUNC('month', COALESCE(ft2.date, ft2.created_at)) =
              DATE_TRUNC('month', COALESCE(pr.payment_date::timestamp, pr.approved_at, pr.created_at))
      )
  `);

  return computeInstituteRevenueFromRecords({
    teachers: teacherRows || [],
    classes: classRows || [],
    payments: paymentRows || [],
    months,
    defaultSharePercentage,
    yearFilter: year,
  });
};

module.exports = {
  round2,
  normalizeTeacherShareConfig,
  getDefaultInstituteShare,
  computeInstituteRevenueFromRecords,
  fetchLiveInstituteRevenue,
};
