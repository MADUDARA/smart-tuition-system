const { Op } = require('sequelize');
const { User } = require('../models');
const { findCustomTypeDefinition, isCustomRole } = require('../utils/customRoles');

const resolveRoleAndKey = (category, typeKey) => {
    const role = category === 'admin' ? 'customAdmin' : category === 'user' ? 'customUser' : null;
    const cleanKey = String(typeKey || '').trim().toLowerCase();
    if (!role || !/^[a-z0-9_]{2,40}$/.test(cleanKey)) return null;
    return { role, cleanKey };
};

const generateCustomUserId = async (category, typeKey) => {
    const prefix = `${category === 'admin' ? 'ADM' : 'USR'}_${typeKey
        .replace(/[^a-z0-9]/gi, '')
        .toUpperCase()
        .slice(0, 4)}`;
    const existing = await User.findAll({
        where: { id: { [Op.like]: `${prefix}_%` } },
        attributes: ['id'],
    });
    let maxNum = 0;
    existing.forEach((u) => {
        const parts = String(u.id).split('_');
        const num = parseInt(parts[parts.length - 1], 10);
        if (!Number.isNaN(num) && num > maxNum) maxNum = num;
    });
    return `${prefix}_${String(maxNum + 1).padStart(3, '0')}`;
};

// List all accounts belonging to a custom admin or user type
const listCustomAccounts = async (req, res) => {
    try {
        const { category, typeKey } = req.params;
        const resolved = resolveRoleAndKey(category, typeKey);
        if (!resolved) {
            return res.status(400).json({ success: false, message: 'Invalid type category or key' });
        }

        const typeDef = await findCustomTypeDefinition(resolved.role, resolved.cleanKey);
        if (!typeDef) {
            return res.status(404).json({ success: false, message: 'Custom type not found in organization settings' });
        }

        const users = await User.findAll({
            where: { role: resolved.role, custom_type_key: resolved.cleanKey },
            attributes: ['id', 'name', 'email', 'phone', 'role', 'custom_type_key', 'status', 'created_at', 'updated_at'],
            order: [['created_at', 'DESC']],
        });

        return res.json({
            success: true,
            type: typeDef,
            data: users,
        });
    } catch (error) {
        console.error('Error listing custom accounts:', error);
        return res.status(500).json({ success: false, message: 'Failed to load accounts' });
    }
};

// Create a new account under a custom admin or user type
const createCustomAccount = async (req, res) => {
    try {
        const { category, typeKey } = req.params;
        const resolved = resolveRoleAndKey(category, typeKey);
        if (!resolved) {
            return res.status(400).json({ success: false, message: 'Invalid type category or key' });
        }

        const typeDef = await findCustomTypeDefinition(resolved.role, resolved.cleanKey);
        if (!typeDef) {
            return res.status(404).json({ success: false, message: 'Custom type not found in organization settings' });
        }

        const { name, email, phone, password } = req.body || {};
        const cleanName = String(name || '').trim();
        const cleanEmail = String(email || '').trim().toLowerCase();
        const cleanPassword = String(password || '').trim();

        if (!cleanName || !cleanEmail || !cleanPassword) {
            return res.status(400).json({
                success: false,
                message: 'Name, email, and password are required',
            });
        }

        if (cleanPassword.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 6 characters',
            });
        }

        const existingEmail = await User.findOne({ where: { email: cleanEmail } });
        if (existingEmail) {
            return res.status(409).json({
                success: false,
                message: 'An account with this email already exists',
            });
        }

        const id = await generateCustomUserId(category, resolved.cleanKey);
        const created = await User.create({
            id,
            name: cleanName,
            email: cleanEmail,
            phone: phone ? String(phone).trim() : null,
            password: cleanPassword,
            role: resolved.role,
            custom_type_key: resolved.cleanKey,
            status: 'active',
        });

        return res.status(201).json({
            success: true,
            message: `${typeDef.label} account created successfully`,
            data: {
                id: created.id,
                name: created.name,
                email: created.email,
                phone: created.phone,
                role: created.role,
                custom_type_key: created.custom_type_key,
                status: created.status,
                created_at: created.created_at,
            },
        });
    } catch (error) {
        console.error('Error creating custom account:', error);
        return res.status(400).json({
            success: false,
            message: error.message || 'Failed to create account',
        });
    }
};

// Update an existing custom account
const updateCustomAccount = async (req, res) => {
    try {
        const { id } = req.params;
        const user = await User.findByPk(id);
        if (!user || !isCustomRole(user.role)) {
            return res.status(404).json({ success: false, message: 'Account not found' });
        }

        const { name, email, phone, password } = req.body || {};
        const updates = {};

        if (name !== undefined) {
            const cleanName = String(name).trim();
            if (!cleanName) {
                return res.status(400).json({ success: false, message: 'Name cannot be empty' });
            }
            updates.name = cleanName;
        }

        if (email !== undefined) {
            const cleanEmail = String(email).trim().toLowerCase();
            if (!cleanEmail) {
                return res.status(400).json({ success: false, message: 'Email cannot be empty' });
            }
            const conflict = await User.findOne({
                where: { email: cleanEmail, id: { [Op.ne]: id } },
            });
            if (conflict) {
                return res.status(409).json({ success: false, message: 'Email is already in use' });
            }
            updates.email = cleanEmail;
        }

        if (phone !== undefined) {
            updates.phone = String(phone || '').trim() || null;
        }

        if (password && String(password).trim()) {
            const cleanPass = String(password).trim();
            if (cleanPass.length < 6) {
                return res.status(400).json({
                    success: false,
                    message: 'Password must be at least 6 characters',
                });
            }
            updates.password = cleanPass;
        }

        await user.update(updates);

        return res.json({
            success: true,
            message: 'Account updated successfully',
            data: {
                id: user.id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                role: user.role,
                custom_type_key: user.custom_type_key,
                status: user.status,
            },
        });
    } catch (error) {
        console.error('Error updating custom account:', error);
        return res.status(400).json({
            success: false,
            message: error.message || 'Failed to update account',
        });
    }
};

// Block or unblock a custom account
const toggleCustomAccountStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const user = await User.findByPk(id);
        if (!user || !isCustomRole(user.role)) {
            return res.status(404).json({ success: false, message: 'Account not found' });
        }

        const nextStatus =
            req.body?.status === 'active' || req.body?.status === 'blocked'
                ? req.body.status
                : user.status === 'blocked'
                    ? 'active'
                    : 'blocked';

        await user.update({ status: nextStatus });

        return res.json({
            success: true,
            message: nextStatus === 'blocked' ? 'Account blocked' : 'Account unblocked',
            data: { id: user.id, status: user.status },
        });
    } catch (error) {
        console.error('Error toggling custom account status:', error);
        return res.status(500).json({ success: false, message: 'Failed to update status' });
    }
};

// Delete a custom account
const deleteCustomAccount = async (req, res) => {
    try {
        const { id } = req.params;
        const user = await User.findByPk(id);
        if (!user || !isCustomRole(user.role)) {
            return res.status(404).json({ success: false, message: 'Account not found' });
        }

        await user.destroy();
        return res.json({ success: true, message: 'Account deleted successfully' });
    } catch (error) {
        console.error('Error deleting custom account:', error);
        return res.status(500).json({ success: false, message: 'Failed to delete account' });
    }
};

module.exports = {
    listCustomAccounts,
    createCustomAccount,
    updateCustomAccount,
    toggleCustomAccountStatus,
    deleteCustomAccount,
};
