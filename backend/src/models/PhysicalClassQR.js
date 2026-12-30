const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    const PhysicalClassQR = sequelize.define('PhysicalClassQR', {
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
        payment_intent_id: {
            type: DataTypes.STRING(255),
            allowNull: false,
            references: {
                model: 'payment_intents',
                key: 'stripe_payment_intent_id'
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
        month_start: {
            type: DataTypes.DATEONLY,
            allowNull: false
        },
        month_end: {
            type: DataTypes.DATEONLY,
            allowNull: false
        },
        is_active: {
            type: DataTypes.BOOLEAN,
            defaultValue: true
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
        attendance_marked: {
            type: DataTypes.BOOLEAN,
            defaultValue: false
        },
        attendance_id: {
            type: DataTypes.INTEGER,
            allowNull: true,
            references: {
                model: 'attendance',
                key: 'id'
            }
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
        tableName: 'physical_class_qr_codes',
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
                fields: ['payment_intent_id']
            },
            {
                unique: true,
                fields: ['qr_hash']
            },
            {
                fields: ['month_start']
            },
            {
                fields: ['month_end']
            },
            {
                fields: ['is_active']
            },
            {
                fields: ['is_used']
            },
            {
                fields: ['attendance_marked']
            }
        ]
    });

    PhysicalClassQR.associate = (models) => {
        PhysicalClassQR.belongsTo(models.User, {
            foreignKey: 'student_id',
            as: 'student'
        });
        PhysicalClassQR.belongsTo(models.Classes, {
            foreignKey: 'class_id',
            as: 'class'
        });
        PhysicalClassQR.belongsTo(models.Attendance, {
            foreignKey: 'attendance_id',
            as: 'attendance'
        });
        PhysicalClassQR.belongsTo(models.User, {
            foreignKey: 'used_by',
            as: 'scannedBy'
        });
    };

    return PhysicalClassQR;
}; 