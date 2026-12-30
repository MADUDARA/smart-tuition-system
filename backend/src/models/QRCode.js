const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    const QRCode = sequelize.define('QRCode', {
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
        payment_request_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
                model: 'payment_requests',
                key: 'id'
            }
        },
        qr_data: {
            type: DataTypes.TEXT,
            allowNull: false
        },
        qr_hash: {
            type: DataTypes.STRING(255),
            allowNull: false,
            unique: true
        },
        expires_at: {
            type: DataTypes.DATE,
            allowNull: false
        },
        is_used: {
            type: DataTypes.BOOLEAN,
            defaultValue: false
        },
        used_at: {
            type: DataTypes.DATE,
            allowNull: true
        },
        used_by: {
            type: DataTypes.STRING(255),
            allowNull: true,
            references: {
                model: 'users',
                key: 'id'
            }
        },
        created_at: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW
        }
    }, {
        tableName: 'qr_codes',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: false,
        indexes: [
            {
                fields: ['student_id']
            },
            {
                fields: ['class_id']
            },
            {
                fields: ['payment_request_id']
            },
            {
                unique: true,
                fields: ['qr_hash']
            },
            {
                fields: ['expires_at']
            },
            {
                fields: ['is_used']
            }
        ]
    });

    QRCode.associate = (models) => {
        QRCode.belongsTo(models.User, {
            foreignKey: 'student_id',
            as: 'student'
        });
        QRCode.belongsTo(models.Classes, {
            foreignKey: 'class_id',
            as: 'class'
        });
        QRCode.belongsTo(models.PaymentRequest, {
            foreignKey: 'payment_request_id',
            as: 'paymentRequest'
        });
        QRCode.belongsTo(models.User, {
            foreignKey: 'used_by',
            as: 'scanner'
        });
    };

    return QRCode;
}; 