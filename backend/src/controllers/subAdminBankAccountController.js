const { User, SubAdminBankAccount, SubAdminDetail } = require('../models');
const sequelize = require('../config/database');
const ActivityService = require('../services/activityService');

// Get all sub admin bank accounts
const getAllSubAdminBankAccounts = async (req, res) => {
    try {
        console.log('Fetching all sub admin bank accounts...');
        
        const bankAccounts = await SubAdminBankAccount.findAll({
            include: [{
                model: User,
                as: 'user',
                attributes: ['id', 'name', 'email', 'phone', 'role'],
                include: [{
                    model: SubAdminDetail,
                    as: 'subAdminDetail',
                    attributes: ['address', 'profile_picture_path']
                }]
            }],
            order: [['created_at', 'DESC']]
        });

        console.log(`Found ${bankAccounts.length} sub admin bank accounts`);

        const formattedAccounts = bankAccounts.map(account => {
            const accountData = account.toJSON();
            return {
                id: accountData.id,
                user_id: accountData.user_id,
                sub_admin_name: accountData.user?.name || 'Unknown',
                sub_admin_email: accountData.user?.email || 'Unknown',
                sub_admin_phone: accountData.user?.phone || 'Unknown',
                bank_name: accountData.bank_name,
                account_number: accountData.account_number,
                account_type: accountData.account_type,
                branch: accountData.branch,
                account_holder_name: accountData.account_holder_name,
                nic: accountData.nic,
                email: accountData.email,
                phone: accountData.phone,
                balance: parseFloat(accountData.balance),
                currency: accountData.currency,
                status: accountData.status,
                is_verified: accountData.is_verified,
                verification_date: accountData.verification_date,
                created_at: accountData.created_at,
                updated_at: accountData.updated_at
            };
        });

        res.json({
            success: true,
            data: formattedAccounts,
            total: formattedAccounts.length
        });

    } catch (error) {
        console.error('Error fetching sub admin bank accounts:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching sub admin bank accounts',
            error: error.message
        });
    }
};

// Get sub admin bank account by ID
const getSubAdminBankAccountById = async (req, res) => {
    try {
        const { id } = req.params;
        console.log('Fetching sub admin bank account:', id);

        const bankAccount = await SubAdminBankAccount.findByPk(id, {
            include: [{
                model: User,
                as: 'user',
                attributes: ['id', 'name', 'email', 'phone', 'role'],
                include: [{
                    model: SubAdminDetail,
                    as: 'subAdminDetail',
                    attributes: ['address', 'profile_picture_path']
                }]
            }]
        });

        if (!bankAccount) {
            return res.status(404).json({
                success: false,
                message: 'Sub admin bank account not found'
            });
        }

        const accountData = bankAccount.toJSON();
        const formattedAccount = {
            id: accountData.id,
            user_id: accountData.user_id,
            sub_admin_name: accountData.user?.name || 'Unknown',
            sub_admin_email: accountData.user?.email || 'Unknown',
            sub_admin_phone: accountData.user?.phone || 'Unknown',
            bank_name: accountData.bank_name,
            account_number: accountData.account_number,
            account_type: accountData.account_type,
            branch: accountData.branch,
            account_holder_name: accountData.account_holder_name,
            nic: accountData.nic,
            email: accountData.email,
            phone: accountData.phone,
            balance: parseFloat(accountData.balance),
            currency: accountData.currency,
            status: accountData.status,
            is_verified: accountData.is_verified,
            verification_date: accountData.verification_date,
            created_at: accountData.created_at,
            updated_at: accountData.updated_at
        };

        res.json({
            success: true,
            data: formattedAccount
        });

    } catch (error) {
        console.error('Error fetching sub admin bank account:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching sub admin bank account',
            error: error.message
        });
    }
};

// Create sub admin bank account
const createSubAdminBankAccount = async (req, res) => {
    const transaction = await sequelize.transaction();

    try {
        console.log('Creating sub admin bank account...');
        console.log('Request body:', req.body);

        const {
            user_id,
            bank_name,
            account_number,
            account_type,
            branch,
            account_holder_name,
            nic,
            email,
            phone,
            balance = 0,
            currency = 'LKR'
        } = req.body;

        // Validate required fields
        if (!user_id || !bank_name || !account_number || !account_type || !branch || 
            !account_holder_name || !nic || !email || !phone) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'All required fields must be provided'
            });
        }

        // Check if user exists and is a sub admin
        const user = await User.findOne({
            where: { id: user_id, role: 'subAdmin' },
            transaction
        });

        if (!user) {
            await transaction.rollback();
            return res.status(404).json({
                success: false,
                message: 'Sub admin user not found'
            });
        }

        // Check if account number already exists
        const existingAccount = await SubAdminBankAccount.findOne({
            where: { account_number },
            transaction
        });

        if (existingAccount) {
            await transaction.rollback();
            return res.status(400).json({
                success: false,
                message: 'Bank account number already exists'
            });
        }

        // Create bank account
        const bankAccount = await SubAdminBankAccount.create({
            user_id,
            bank_name,
            account_number,
            account_type,
            branch,
            account_holder_name,
            nic,
            email,
            phone,
            balance,
            currency,
            status: 'active',
            is_verified: false
        }, { transaction });

        await transaction.commit();

        // Log activity
        await ActivityService.logActivity(
            req.user?.id || 'system',
            req.user?.name || 'System',
            req.user?.role || 'system',
            'CREATE',
            'sub_admin_bank_account',
            bankAccount.id,
            `Created bank account for sub admin ${user.name}`,
            req.ip
        );

        console.log('Sub admin bank account created successfully:', bankAccount.id);

        res.status(201).json({
            success: true,
            message: 'Sub admin bank account created successfully',
            data: {
                id: bankAccount.id,
                user_id: bankAccount.user_id,
                bank_name: bankAccount.bank_name,
                account_number: bankAccount.account_number,
                account_type: bankAccount.account_type,
                status: bankAccount.status,
                is_verified: bankAccount.is_verified
            }
        });

    } catch (error) {
        await transaction.rollback();
        console.error('Error creating sub admin bank account:', error);
        res.status(500).json({
            success: false,
            message: 'Error creating sub admin bank account',
            error: error.message
        });
    }
};

// Update sub admin bank account
const updateSubAdminBankAccount = async (req, res) => {
    const transaction = await sequelize.transaction();

    try {
        const { id } = req.params;
        console.log('Updating sub admin bank account:', id);
        console.log('Request body:', req.body);

        const bankAccount = await SubAdminBankAccount.findByPk(id, { transaction });

        if (!bankAccount) {
            await transaction.rollback();
            return res.status(404).json({
                success: false,
                message: 'Sub admin bank account not found'
            });
        }

        const updateData = { ...req.body };
        delete updateData.id; // Prevent ID from being updated

        // If account number is being changed, check for duplicates
        if (updateData.account_number && updateData.account_number !== bankAccount.account_number) {
            const existingAccount = await SubAdminBankAccount.findOne({
                where: { account_number: updateData.account_number },
                transaction
            });

            if (existingAccount) {
                await transaction.rollback();
                return res.status(400).json({
                    success: false,
                    message: 'Bank account number already exists'
                });
            }
        }

        // Update bank account
        await bankAccount.update(updateData, { transaction });

        await transaction.commit();

        // Log activity
        await ActivityService.logActivity(
            req.user?.id || 'system',
            req.user?.name || 'System',
            req.user?.role || 'system',
            'UPDATE',
            'sub_admin_bank_account',
            bankAccount.id,
            `Updated bank account for sub admin`,
            req.ip
        );

        console.log('Sub admin bank account updated successfully:', id);

        res.json({
            success: true,
            message: 'Sub admin bank account updated successfully',
            data: {
                id: bankAccount.id,
                user_id: bankAccount.user_id,
                bank_name: bankAccount.bank_name,
                account_number: bankAccount.account_number,
                account_type: bankAccount.account_type,
                status: bankAccount.status,
                is_verified: bankAccount.is_verified
            }
        });

    } catch (error) {
        await transaction.rollback();
        console.error('Error updating sub admin bank account:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating sub admin bank account',
            error: error.message
        });
    }
};

// Delete sub admin bank account
const deleteSubAdminBankAccount = async (req, res) => {
    const transaction = await sequelize.transaction();

    try {
        const { id } = req.params;
        console.log('Deleting sub admin bank account:', id);

        const bankAccount = await SubAdminBankAccount.findByPk(id, { transaction });

        if (!bankAccount) {
            await transaction.rollback();
            return res.status(404).json({
                success: false,
                message: 'Sub admin bank account not found'
            });
        }

        await bankAccount.destroy({ transaction });

        await transaction.commit();

        // Log activity
        await ActivityService.logActivity(
            req.user?.id || 'system',
            req.user?.name || 'System',
            req.user?.role || 'system',
            'DELETE',
            'sub_admin_bank_account',
            id,
            `Deleted bank account for sub admin`,
            req.ip
        );

        console.log('Sub admin bank account deleted successfully:', id);

        res.json({
            success: true,
            message: 'Sub admin bank account deleted successfully'
        });

    } catch (error) {
        await transaction.rollback();
        console.error('Error deleting sub admin bank account:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting sub admin bank account',
            error: error.message
        });
    }
};

// Verify sub admin bank account
const verifySubAdminBankAccount = async (req, res) => {
    const transaction = await sequelize.transaction();

    try {
        const { id } = req.params;
        console.log('Verifying sub admin bank account:', id);

        const bankAccount = await SubAdminBankAccount.findByPk(id, { transaction });

        if (!bankAccount) {
            await transaction.rollback();
            return res.status(404).json({
                success: false,
                message: 'Sub admin bank account not found'
            });
        }

        // Update verification status
        await bankAccount.update({
            is_verified: true,
            verification_date: new Date(),
            status: 'active'
        }, { transaction });

        await transaction.commit();

        // Log activity
        await ActivityService.logActivity(
            req.user?.id || 'system',
            req.user?.name || 'System',
            req.user?.role || 'system',
            'VERIFY',
            'sub_admin_bank_account',
            bankAccount.id,
            `Verified bank account for sub admin`,
            req.ip
        );

        console.log('Sub admin bank account verified successfully:', id);

        res.json({
            success: true,
            message: 'Sub admin bank account verified successfully',
            data: {
                id: bankAccount.id,
                is_verified: true,
                verification_date: new Date()
            }
        });

    } catch (error) {
        await transaction.rollback();
        console.error('Error verifying sub admin bank account:', error);
        res.status(500).json({
            success: false,
            message: 'Error verifying sub admin bank account',
            error: error.message
        });
    }
};

// Get sub admin bank account statistics
const getSubAdminBankAccountStats = async (req, res) => {
    try {
        console.log('Fetching sub admin bank account statistics...');

        const totalAccounts = await SubAdminBankAccount.count();
        const verifiedAccounts = await SubAdminBankAccount.count({ where: { is_verified: true } });
        const activeAccounts = await SubAdminBankAccount.count({ where: { status: 'active' } });
        const totalBalance = await SubAdminBankAccount.sum('balance');

        const stats = {
            total_accounts: totalAccounts,
            verified_accounts: verifiedAccounts,
            active_accounts: activeAccounts,
            total_balance: parseFloat(totalBalance || 0),
            verification_rate: totalAccounts > 0 ? (verifiedAccounts / totalAccounts * 100).toFixed(2) : 0
        };

        console.log('Sub admin bank account statistics:', stats);

        res.json({
            success: true,
            data: stats
        });

    } catch (error) {
        console.error('Error fetching sub admin bank account statistics:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching sub admin bank account statistics',
            error: error.message
        });
    }
};

module.exports = {
    getAllSubAdminBankAccounts,
    getSubAdminBankAccountById,
    createSubAdminBankAccount,
    updateSubAdminBankAccount,
    deleteSubAdminBankAccount,
    verifySubAdminBankAccount,
    getSubAdminBankAccountStats
}; 