const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    const SubAdminBankAccount = sequelize.define('SubAdminBankAccount', {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        user_id: {
            type: DataTypes.STRING,
            allowNull: false,
            references: {
                model: 'users',
                key: 'id'
            }
        },
        bank_name: {
            type: DataTypes.STRING(100),
            allowNull: false
        },
        account_number: {
            type: DataTypes.STRING(50),
            allowNull: false,
            unique: true
        },
        account_type: {
            type: DataTypes.ENUM('checking', 'savings', 'business'),
            allowNull: false,
            defaultValue: 'checking'
        },
        branch: {
            type: DataTypes.STRING(100),
            allowNull: false
        },
        account_holder_name: {
            type: DataTypes.STRING(100),
            allowNull: false
        },
        nic: {
            type: DataTypes.STRING(20),
            allowNull: false
        },
        email: {
            type: DataTypes.STRING(100),
            allowNull: false
        },
        phone: {
            type: DataTypes.STRING(20),
            allowNull: false
        },
        balance: {
            type: DataTypes.DECIMAL(15, 2),
            allowNull: false,
            defaultValue: 0.00
        },
        currency: {
            type: DataTypes.STRING(3),
            allowNull: false,
            defaultValue: 'LKR'
        },
        status: {
            type: DataTypes.ENUM('active', 'inactive', 'suspended'),
            allowNull: false,
            defaultValue: 'active'
        },
        is_verified: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false
        },
        verification_date: {
            type: DataTypes.DATE,
            allowNull: true
        },
        plaid_access_token: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        plaid_account_id: {
            type: DataTypes.STRING(100),
            allowNull: true
        }
    }, {
        tableName: 'sub_admin_bank_accounts',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at'
    });

    SubAdminBankAccount.associate = (models) => {
        SubAdminBankAccount.belongsTo(models.User, {
            foreignKey: 'user_id',
            as: 'user'
        });
    };

    return SubAdminBankAccount;
}; 