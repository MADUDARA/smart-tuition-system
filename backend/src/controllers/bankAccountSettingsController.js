const db = require('../database/db');
const { User, Classes, StudentEnrollment, StudentDetail } = require('../models');
const { Op } = require('sequelize');

const ALLOWED_MANAGE_ROLES = new Set(['superAdmin', 'super_admin', 'teacher']);

const normalizeRole = (role) => {
    const r = String(role || '').trim();
    if (r === 'super_admin') return 'superAdmin';
    return r;
};

const ensureUserBankAccountsTable = async () => {
    await db.query(`
        CREATE TABLE IF NOT EXISTS user_bank_accounts (
            id SERIAL PRIMARY KEY,
            user_id VARCHAR(255) NOT NULL,
            owner_role VARCHAR(40) NOT NULL,
            bank_name VARCHAR(120) NOT NULL,
            account_holder_name VARCHAR(150) NOT NULL,
            account_number VARCHAR(60) NOT NULL,
            branch VARCHAR(120) DEFAULT '',
            account_type VARCHAR(30) NOT NULL DEFAULT 'savings',
            is_primary BOOLEAN NOT NULL DEFAULT TRUE,
            notes TEXT DEFAULT '',
            status VARCHAR(20) NOT NULL DEFAULT 'active',
            created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
    `);
};

const bankAccountSettingsController = {
    // Get logged-in Super Admin's or Teacher's own bank accounts
    // Super Admin also receives active teacher bank accounts for payouts visibility
    getMyBankAccounts: async (req, res) => {
        try {
            const role = normalizeRole(req.user?.role);
            if (!ALLOWED_MANAGE_ROLES.has(role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Only Super Admin and Teachers can manage bank account settings.',
                });
            }

            await ensureUserBankAccountsTable();
            const userId = String(req.user.id);

            const myRes = await db.query(
                `
                SELECT *
                FROM user_bank_accounts
                WHERE user_id = $1 AND status = 'active'
                ORDER BY is_primary DESC, updated_at DESC, id DESC
                `,
                [userId]
            );

            let teacherAccounts = [];
            if (role === 'superAdmin') {
                const teacherRes = await db.query(
                    `
                    SELECT uba.*, u.name AS owner_name, u.email AS owner_email, u.phone AS owner_phone
                    FROM user_bank_accounts uba
                    LEFT JOIN users u ON u.id = uba.user_id
                    WHERE uba.owner_role = 'teacher' AND uba.status = 'active'
                    ORDER BY u.name ASC NULLS LAST, uba.is_primary DESC, uba.updated_at DESC
                    `
                );
                teacherAccounts = teacherRes.rows || [];
            }

            res.json({
                success: true,
                accounts: myRes.rows || [],
                teacher_accounts: teacherAccounts,
            });
        } catch (error) {
            console.error('Error fetching bank accounts:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to load bank accounts',
                error: error.message,
            });
        }
    },

    // Create a new bank account for the logged-in Super Admin or Teacher
    createBankAccount: async (req, res) => {
        try {
            const role = normalizeRole(req.user?.role);
            if (!ALLOWED_MANAGE_ROLES.has(role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Only Super Admin and Teachers can add bank accounts.',
                });
            }

            await ensureUserBankAccountsTable();
            const userId = String(req.user.id);
            const {
                bank_name,
                account_holder_name,
                account_number,
                branch = '',
                account_type = 'savings',
                is_primary = true,
                notes = '',
            } = req.body || {};

            const cleanBank = String(bank_name || '').trim();
            const cleanHolder = String(account_holder_name || '').trim();
            const cleanNumber = String(account_number || '').trim();
            const cleanBranch = String(branch || '').trim();
            const cleanType = ['savings', 'current', 'business'].includes(String(account_type).toLowerCase())
                ? String(account_type).toLowerCase()
                : 'savings';
            const cleanNotes = String(notes || '').trim();

            if (!cleanBank || !cleanHolder || !cleanNumber) {
                return res.status(400).json({
                    success: false,
                    message: 'Bank name, account holder name, and account number are required.',
                });
            }

            if (cleanNumber.length < 5) {
                return res.status(400).json({
                    success: false,
                    message: 'Please enter a valid bank account number.',
                });
            }

            // Check existing count for this user so first account is always primary
            const countRes = await db.query(
                `SELECT COUNT(*)::int AS cnt FROM user_bank_accounts WHERE user_id = $1 AND status = 'active'`,
                [userId]
            );
            const makePrimary = Boolean(is_primary) || (countRes.rows?.[0]?.cnt || 0) === 0;

            if (makePrimary) {
                await db.query(
                    `UPDATE user_bank_accounts SET is_primary = FALSE, updated_at = CURRENT_TIMESTAMP WHERE user_id = $1`,
                    [userId]
                );
            }

            const insertRes = await db.query(
                `
                INSERT INTO user_bank_accounts
                    (user_id, owner_role, bank_name, account_holder_name, account_number, branch, account_type, is_primary, notes, status, created_at, updated_at)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'active', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                RETURNING *
                `,
                [userId, role, cleanBank, cleanHolder, cleanNumber, cleanBranch, cleanType, makePrimary, cleanNotes]
            );

            res.status(201).json({
                success: true,
                message: 'Bank account saved successfully.',
                account: insertRes.rows[0],
            });
        } catch (error) {
            console.error('Error creating bank account:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to save bank account',
                error: error.message,
            });
        }
    },

    // Update an existing bank account (owner only, or Super Admin)
    updateBankAccount: async (req, res) => {
        try {
            const role = normalizeRole(req.user?.role);
            if (!ALLOWED_MANAGE_ROLES.has(role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Only Super Admin and Teachers can update bank accounts.',
                });
            }

            await ensureUserBankAccountsTable();
            const userId = String(req.user.id);
            const accountId = parseInt(req.params.id, 10);
            if (!accountId) {
                return res.status(400).json({ success: false, message: 'Invalid bank account ID.' });
            }

            const existingRes = await db.query(`SELECT * FROM user_bank_accounts WHERE id = $1`, [accountId]);
            const existing = existingRes.rows?.[0];
            if (!existing) {
                return res.status(404).json({ success: false, message: 'Bank account not found.' });
            }

            if (String(existing.user_id) !== userId && role !== 'superAdmin') {
                return res.status(403).json({ success: false, message: 'You can only edit your own bank accounts.' });
            }

            const {
                bank_name = existing.bank_name,
                account_holder_name = existing.account_holder_name,
                account_number = existing.account_number,
                branch = existing.branch,
                account_type = existing.account_type,
                is_primary = existing.is_primary,
                notes = existing.notes,
            } = req.body || {};

            const cleanBank = String(bank_name || '').trim();
            const cleanHolder = String(account_holder_name || '').trim();
            const cleanNumber = String(account_number || '').trim();
            const cleanBranch = String(branch || '').trim();
            const cleanType = ['savings', 'current', 'business'].includes(String(account_type).toLowerCase())
                ? String(account_type).toLowerCase()
                : 'savings';
            const cleanNotes = String(notes || '').trim();

            if (!cleanBank || !cleanHolder || !cleanNumber) {
                return res.status(400).json({
                    success: false,
                    message: 'Bank name, account holder name, and account number are required.',
                });
            }

            if (Boolean(is_primary)) {
                await db.query(
                    `UPDATE user_bank_accounts SET is_primary = FALSE, updated_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND id <> $2`,
                    [String(existing.user_id), accountId]
                );
            }

            const updateRes = await db.query(
                `
                UPDATE user_bank_accounts
                SET bank_name = $1,
                    account_holder_name = $2,
                    account_number = $3,
                    branch = $4,
                    account_type = $5,
                    is_primary = $6,
                    notes = $7,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = $8
                RETURNING *
                `,
                [cleanBank, cleanHolder, cleanNumber, cleanBranch, cleanType, Boolean(is_primary), cleanNotes, accountId]
            );

            res.json({
                success: true,
                message: 'Bank account updated successfully.',
                account: updateRes.rows[0],
            });
        } catch (error) {
            console.error('Error updating bank account:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to update bank account',
                error: error.message,
            });
        }
    },

    // Delete a bank account (owner only, or Super Admin)
    deleteBankAccount: async (req, res) => {
        try {
            const role = normalizeRole(req.user?.role);
            if (!ALLOWED_MANAGE_ROLES.has(role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Only Super Admin and Teachers can delete bank accounts.',
                });
            }

            await ensureUserBankAccountsTable();
            const userId = String(req.user.id);
            const accountId = parseInt(req.params.id, 10);
            if (!accountId) {
                return res.status(400).json({ success: false, message: 'Invalid bank account ID.' });
            }

            const existingRes = await db.query(`SELECT * FROM user_bank_accounts WHERE id = $1`, [accountId]);
            const existing = existingRes.rows?.[0];
            if (!existing) {
                return res.status(404).json({ success: false, message: 'Bank account not found.' });
            }

            if (String(existing.user_id) !== userId && role !== 'superAdmin') {
                return res.status(403).json({ success: false, message: 'You can only delete your own bank accounts.' });
            }

            await db.query(`DELETE FROM user_bank_accounts WHERE id = $1`, [accountId]);

            // If primary was deleted, promote the newest remaining account for that owner
            if (existing.is_primary) {
                await db.query(
                    `
                    UPDATE user_bank_accounts
                    SET is_primary = TRUE, updated_at = CURRENT_TIMESTAMP
                    WHERE id = (
                        SELECT id FROM user_bank_accounts
                        WHERE user_id = $1 AND status = 'active'
                        ORDER BY updated_at DESC, id DESC
                        LIMIT 1
                    )
                    `,
                    [String(existing.user_id)]
                );
            }

            res.json({ success: true, message: 'Bank account removed successfully.' });
        } catch (error) {
            console.error('Error deleting bank account:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to delete bank account',
                error: error.message,
            });
        }
    },

    // Student-facing endpoint: returns active Institute (Super Admin) bank accounts
    // plus Teacher bank accounts for the student's enrolled classes
    getBankAccountsForStudent: async (req, res) => {
        try {
            await ensureUserBankAccountsTable();
            const userId = String(req.user.id);
            const filterClassId = req.query.class_id ? String(req.query.class_id) : null;

            const [enrollments, studentDetail] = await Promise.all([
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

            const classIds = new Set(enrollments.map((e) => String(e.class_id)).filter(Boolean));
            if (filterClassId) classIds.add(filterClassId);

            let classRows = [];
            if (Classes) {
                const orConds = [];
                if (classIds.size > 0) {
                    orConds.push({ class_id: { [Op.in]: Array.from(classIds) } });
                }
                if (studentDetail?.class_name) {
                    orConds.push({ class_name: studentDetail.class_name });
                    orConds.push({ class_id: studentDetail.class_name });
                }
                if (orConds.length > 0) {
                    classRows = await Classes.findAll({
                        where: { [Op.or]: orConds },
                        attributes: ['class_id', 'class_name', 'subject', 'teacher_id', 'teacher_name', 'whatsapp_number'],
                        raw: true,
                    }).catch(() => []);
                }
            }

            const targetClasses = filterClassId
                ? classRows.filter((c) => String(c.class_id) === filterClassId)
                : classRows;
            const teacherIds = Array.from(
                new Set(targetClasses.map((c) => c.teacher_id).filter(Boolean).map(String))
            );

            const instituteRes = await db.query(
                `
                SELECT uba.id, uba.owner_role, uba.bank_name, uba.account_holder_name,
                       uba.account_number, uba.branch, uba.account_type, uba.is_primary, uba.notes,
                       u.name AS owner_name
                FROM user_bank_accounts uba
                LEFT JOIN users u ON u.id = uba.user_id
                WHERE uba.owner_role = 'superAdmin' AND uba.status = 'active'
                ORDER BY uba.is_primary DESC, uba.updated_at DESC
                `
            );

            let teacherAccounts = [];
            if (teacherIds.length > 0) {
                const teacherRes = await db.query(
                    `
                    SELECT uba.id, uba.user_id, uba.owner_role, uba.bank_name, uba.account_holder_name,
                           uba.account_number, uba.branch, uba.account_type, uba.is_primary, uba.notes,
                           u.name AS owner_name
                    FROM user_bank_accounts uba
                    LEFT JOIN users u ON u.id = uba.user_id
                    WHERE uba.owner_role = 'teacher'
                      AND uba.status = 'active'
                      AND uba.user_id = ANY($1::text[])
                    ORDER BY uba.is_primary DESC, uba.updated_at DESC
                    `,
                    [teacherIds]
                );
                teacherAccounts = (teacherRes.rows || []).map((acc) => {
                    const matchedClasses = targetClasses
                        .filter((c) => String(c.teacher_id) === String(acc.user_id))
                        .map((c) => c.class_name || c.subject);
                    return {
                        ...acc,
                        classes: matchedClasses,
                    };
                });
            }

            const classWhatsAppContacts = targetClasses
                .filter((c) => c.whatsapp_number && String(c.whatsapp_number).trim() !== '')
                .map((c) => ({
                    class_id: c.class_id,
                    class_name: c.class_name || c.subject || c.class_id,
                    subject: c.subject || '',
                    teacher_name: c.teacher_name || '',
                    whatsapp_number: String(c.whatsapp_number).trim(),
                }));

            res.json({
                success: true,
                institute_accounts: instituteRes.rows || [],
                teacher_accounts: teacherAccounts,
                class_whatsapp_contacts: classWhatsAppContacts,
                selected_class_whatsapp: classWhatsAppContacts[0] || null,
            });
        } catch (error) {
            console.error('Error fetching student bank transfer accounts:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to load bank transfer accounts',
                error: error.message,
            });
        }
    },
};

module.exports = {
    bankAccountSettingsController,
    ensureUserBankAccountsTable,
};
