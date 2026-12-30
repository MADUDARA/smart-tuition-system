const { Op } = require('sequelize');

const normalizeLabel = (value) =>
  String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

/**
 * Get active teacher IDs assigned to a Teacher's Admin via AdminTeacherRelationship.
 */
const getAssignedTeacherIds = async (teacherAdminId) => {
  if (!teacherAdminId) return [];
  const { AdminTeacherRelationship } = require('../models');
  const assignments = await AdminTeacherRelationship.findAll({
    where: {
      admin_id: teacherAdminId,
      status: 'active',
    },
    attributes: ['teacher_id'],
  });
  return [...new Set(assignments.map((a) => a.teacher_id).filter(Boolean))];
};

/**
 * Get all Classes managed by a Teacher's Admin (via their assigned teachers).
 */
const getManagedClassesForTeacherAdmin = async (teacherAdminId, options = {}) => {
  const assignedTeacherIds = await getAssignedTeacherIds(teacherAdminId);
  if (assignedTeacherIds.length === 0) return [];

  const { Classes } = require('../models');
  const { where: extraWhere = {}, ...restOptions } = options;

  return Classes.findAll({
    where: {
      ...extraWhere,
      teacher_id: { [Op.in]: assignedTeacherIds },
    },
    ...restOptions,
  });
};

/**
 * Check whether the current user (superAdmin, subAdmin, teacher, or teachersAdmin)
 * has access to a given class_id.
 */
const hasAccessToClass = async (user, classId) => {
  if (!user || !classId) return null;
  const { Classes } = require('../models');

  if (['superAdmin', 'super_admin', 'subAdmin', 'sub_admin'].includes(user.role)) {
    return Classes.findOne({ where: { class_id: classId } });
  }

  if (user.role === 'teacher') {
    return Classes.findOne({ where: { class_id: classId, teacher_id: user.id } });
  }

  if (user.role === 'teachersAdmin' || user.role === 'teacher_admin') {
    const assignedTeacherIds = await getAssignedTeacherIds(user.id);
    if (assignedTeacherIds.length === 0) return null;
    return Classes.findOne({
      where: {
        class_id: classId,
        teacher_id: { [Op.in]: assignedTeacherIds },
      },
    });
  }

  return null;
};

/**
 * Resolve all active students related to a set of managed classes.
 * Checks StudentEnrollment first, and also includes students linked via
 * StudentDetail.class_name, active FreeCard, or completed FinancialTransaction
 * (auto-deduplicated by student_id + class_id).
 */
const getRelatedStudentsForClasses = async (managedClasses = []) => {
  if (!Array.isArray(managedClasses) || managedClasses.length === 0) {
    return [];
  }

  const {
    User,
    StudentDetail,
    StudentEnrollment,
    FreeCard,
    FinancialTransaction,
  } = require('../models');

  const classMap = new Map();
  const classNameToClass = new Map();

  for (const cls of managedClasses) {
    const plain = typeof cls.toJSON === 'function' ? cls.toJSON() : cls;
    classMap.set(plain.class_id, plain);
    if (plain.class_name) {
      classNameToClass.set(normalizeLabel(plain.class_name), plain);
    }
    classNameToClass.set(normalizeLabel(plain.class_id), plain);
  }

  const classIds = Array.from(classMap.keys());

  // 1. Primary source: StudentEnrollment
  const enrollments = await StudentEnrollment.findAll({
    where: {
      class_id: { [Op.in]: classIds },
      enrollment_status: 'active',
    },
    include: [
      {
        model: User,
        as: 'student',
        attributes: ['id', 'name', 'email', 'status'],
        where: { status: 'active' },
        required: true,
      },
    ],
  });

  // Pair map keyed by `${studentId}::${classId}`
  const pairMap = new Map();

  for (const enr of enrollments) {
    const key = `${enr.student.id}::${enr.class_id}`;
    pairMap.set(key, {
      studentId: enr.student.id,
      classId: enr.class_id,
      enrollment_id: enr.id,
      enrollment_date: enr.enrollment_date,
      enrollment_type: enr.enrollment_type,
      user: enr.student,
    });
  }

  // 2. Fallback: FreeCard (active) for managed classes
  if (FreeCard) {
    const freeCards = await FreeCard.findAll({
      where: {
        class_id: { [Op.in]: classIds },
        status: 'active',
      },
      raw: true,
    });
    for (const fc of freeCards) {
      if (!fc.student_id || !fc.class_id) continue;
      const key = `${fc.student_id}::${fc.class_id}`;
      if (!pairMap.has(key)) {
        pairMap.set(key, {
          studentId: fc.student_id,
          classId: fc.class_id,
          enrollment_id: null,
          enrollment_date: fc.created_at,
          enrollment_type: 'free_card',
          user: null,
        });
      }
    }
  }

  // 3. Fallback: Completed payments for managed classes
  if (FinancialTransaction) {
    const payments = await FinancialTransaction.findAll({
      where: {
        class_id: { [Op.in]: classIds },
        student_id: { [Op.ne]: null },
        status: 'completed',
      },
      attributes: ['student_id', 'class_id', 'date', 'created_at'],
      raw: true,
    });
    for (const tx of payments) {
      if (!tx.student_id || !tx.class_id) continue;
      const key = `${tx.student_id}::${tx.class_id}`;
      if (!pairMap.has(key)) {
        pairMap.set(key, {
          studentId: tx.student_id,
          classId: tx.class_id,
          enrollment_id: null,
          enrollment_date: tx.date || tx.created_at,
          enrollment_type: 'regular',
          user: null,
        });
      }
    }
  }

  // 4. Fallback: StudentDetail.class_name matching managed classes
  const allStudentDetails = await StudentDetail.findAll({ raw: true });
  const detailByUserId = new Map();
  for (const detail of allStudentDetails) {
    detailByUserId.set(detail.user_id, detail);
    if (detail.class_name) {
      const matchedCls = classNameToClass.get(normalizeLabel(detail.class_name));
      if (matchedCls) {
        const key = `${detail.user_id}::${matchedCls.class_id}`;
        if (!pairMap.has(key)) {
          pairMap.set(key, {
            studentId: detail.user_id,
            classId: matchedCls.class_id,
            enrollment_id: null,
            enrollment_date: detail.created_at,
            enrollment_type: 'regular',
            user: null,
          });
        }
      }
    }
  }

  if (pairMap.size === 0) return [];

  // Load any missing User records (must be active students)
  const missingUserIds = [
    ...new Set(
      Array.from(pairMap.values())
        .filter((item) => !item.user)
        .map((item) => item.studentId)
    ),
  ];

  const userById = new Map();
  if (missingUserIds.length > 0) {
    const users = await User.findAll({
      where: {
        id: { [Op.in]: missingUserIds },
        role: 'student',
        status: 'active',
      },
      attributes: ['id', 'name', 'email', 'status'],
      raw: true,
    });
    for (const u of users) {
      userById.set(u.id, u);
    }
  }

  const results = [];
  for (const item of pairMap.values()) {
    const userObj = item.user
      ? typeof item.user.toJSON === 'function'
        ? item.user.toJSON()
        : item.user
      : userById.get(item.studentId);

    if (!userObj || userObj.status !== 'active') continue;

    const cls = classMap.get(item.classId);
    const studentDetail = detailByUserId.get(item.studentId);

    results.push({
      id: userObj.id,
      name: userObj.name,
      email: userObj.email,
      status: userObj.status,
      phone: studentDetail?.phone || '',
      address: [
        studentDetail?.street,
        studentDetail?.city,
        studentDetail?.district,
        studentDetail?.country,
      ]
        .filter(Boolean)
        .join(', '),
      birthday: studentDetail?.birthday || null,
      shy_attempt: studentDetail?.shy_attempt || '',
      school_name: studentDetail?.school_name || '',
      al_exam_year: studentDetail?.al_exam_year || '',
      subjects: studentDetail?.subjects || '',
      parentName: studentDetail?.parent_name || '',
      parentPhone: studentDetail?.parent_phone || '',
      parentEmail: studentDetail?.parent_email || '',
      class_id: cls?.class_id || item.classId,
      class_name: cls?.class_name || cls?.subject || '',
      id_card_path: studentDetail?.id_card_path || null,
      registered_device_id: studentDetail?.registered_device_id || null,
      registered_device_name: studentDetail?.registered_device_name || null,
      device_registered_at: studentDetail?.device_registered_at || null,
      enrollment_id: item.enrollment_id,
      enrollment_date: item.enrollment_date,
      enrollment_type: item.enrollment_type,
    });
  }

  results.sort((a, b) => {
    const classCmp = String(a.class_name || '').localeCompare(String(b.class_name || ''));
    if (classCmp !== 0) return classCmp;
    return String(a.name || '').localeCompare(String(b.name || ''));
  });

  // Enrich each student-class row with live payment & manual class access status
  try {
    const { evaluateStudentClassAccess } = require('./studentClassAccessHelper');
    await Promise.all(
      results.map(async (row) => {
        const clsObj = classMap.get(row.class_id);
        if (!clsObj) return;
        const accessInfo = await evaluateStudentClassAccess(row.id, clsObj);
        row.has_access = accessInfo.has_access;
        row.access_source = accessInfo.access_source;
        row.access_label = accessInfo.access_label;
        row.payment_status = accessInfo.payment_status;
        row.target_month = accessInfo.target_month;
        row.target_month_label = accessInfo.target_month_label;
        row.manual_override = accessInfo.manual_override;
      })
    );
  } catch (accErr) {
    console.warn('Could not enrich related students with class access info:', accErr.message);
  }

  return results;
};

module.exports = {
  getAssignedTeacherIds,
  getManagedClassesForTeacherAdmin,
  hasAccessToClass,
  getRelatedStudentsForClasses,
};
