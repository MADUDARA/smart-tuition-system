const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    const PaymentRequest = sequelize.define('PaymentRequest', {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        student_id: {
            type: DataTypes.STRING(255),
            allowNull: false,
            references: {
                model: 'users',
                key: 'id'
            }
        },
        class_id: {
            type: DataTypes.STRING(255),
            allowNull: false,
            references: {
                model: 'classes',
                key: 'class_id'
            }
        },
        amount: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: false
        },
        payment_method: {
            type: DataTypes.STRING(50),
            allowNull: true
        },
        status: {
            type: DataTypes.ENUM('pending', 'approved', 'rejected', 'expired'),
            defaultValue: 'pending'
        },
        payment_date: {
            type: DataTypes.DATEONLY,
            allowNull: true
        },
        approved_by: {
            type: DataTypes.STRING(255),
            allowNull: true,
            references: {
                model: 'users',
                key: 'id'
            }
        },
        approved_at: {
            type: DataTypes.DATE,
            allowNull: true
        },
        rejection_reason: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        created_at: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW
        },
        updated_at: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW
        }
    }, {
        tableName: 'payment_requests',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at',
        indexes: [
            {
                fields: ['student_id']
            },
            {
                fields: ['class_id']
            },
            {
                fields: ['status']
            },
            {
                fields: ['created_at']
            }
        ]
    });

    PaymentRequest.associate = (models) => {
        PaymentRequest.belongsTo(models.User, {
            foreignKey: 'student_id',
            as: 'student'
        });
        PaymentRequest.belongsTo(models.Classes, {
            foreignKey: 'class_id',
            as: 'class'
        });
        PaymentRequest.belongsTo(models.User, {
            foreignKey: 'approved_by',
            as: 'approver'
        });
        PaymentRequest.hasMany(models.QRCode, {
            foreignKey: 'payment_request_id',
            as: 'qrCodes'
        });
    };

    return PaymentRequest;
}; 