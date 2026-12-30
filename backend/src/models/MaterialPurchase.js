module.exports = (sequelize, DataTypes) => {
    const MaterialPurchase = sequelize.define(
        'MaterialPurchase',
        {
            id: {
                type: DataTypes.INTEGER,
                primaryKey: true,
                autoIncrement: true,
            },
            student_id: {
                type: DataTypes.STRING(50),
                allowNull: false,
                references: {
                    model: 'users',
                    key: 'id',
                },
            },
            material_id: {
                type: DataTypes.INTEGER,
                allowNull: true,
                references: {
                    model: 'class_materials',
                    key: 'id',
                },
            },
            section_id: {
                type: DataTypes.INTEGER,
                allowNull: true,
                references: {
                    model: 'class_lms_sections',
                    key: 'id',
                },
            },
            item_scope: {
                type: DataTypes.STRING(20),
                allowNull: false,
                defaultValue: 'material', // 'material' | 'section'
            },
            class_id: {
                type: DataTypes.STRING(255),
                allowNull: false,
                references: {
                    model: 'classes',
                    key: 'class_id',
                },
            },
            purchase_type: {
                type: DataTypes.STRING(30),
                allowNull: false,
                defaultValue: 'softcopy', // 'softcopy' | 'printed_tute'
            },
            amount: {
                type: DataTypes.DECIMAL(10, 2),
                allowNull: false,
                defaultValue: 0.0,
            },
            payment_method: {
                type: DataTypes.STRING(40),
                allowNull: false,
                defaultValue: 'online_card',
            },
            payment_reference: {
                type: DataTypes.STRING(120),
                allowNull: true,
            },
            bank_slip_path: {
                type: DataTypes.STRING(500),
                allowNull: true,
            },
            bank_slip_name: {
                type: DataTypes.STRING(255),
                allowNull: true,
            },
            delivery_address: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            contact_phone: {
                type: DataTypes.STRING(30),
                allowNull: true,
            },
            status: {
                type: DataTypes.STRING(30),
                allowNull: false,
                defaultValue: 'pending_approval', // 'pending_approval' | 'completed' | 'ordered' | 'packed' | 'dispatched' | 'delivered' | 'rejected'
            },
            approval_status: {
                type: DataTypes.STRING(20),
                allowNull: false,
                defaultValue: 'pending', // 'pending' | 'approved' | 'rejected'
            },
            granted_access: {
                type: DataTypes.STRING(20),
                allowNull: true, // null (follow class/material setting) | 'view' | 'download'
            },
            approved_by: {
                type: DataTypes.STRING(255),
                allowNull: true,
            },
            approved_by_name: {
                type: DataTypes.STRING(150),
                allowNull: true,
            },
            approved_at: {
                type: DataTypes.DATE,
                allowNull: true,
            },
            rejection_reason: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            courier_name: {
                type: DataTypes.STRING(120),
                allowNull: true,
            },
            tracking_number: {
                type: DataTypes.STRING(120),
                allowNull: true,
            },
            tracking_note: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            packed_at: {
                type: DataTypes.DATE,
                allowNull: true,
            },
            dispatched_at: {
                type: DataTypes.DATE,
                allowNull: true,
            },
            delivered_at: {
                type: DataTypes.DATE,
                allowNull: true,
            },
            notes: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            purchased_at: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
            },
            created_at: {
                type: DataTypes.DATE,
                defaultValue: DataTypes.NOW,
            },
            updated_at: {
                type: DataTypes.DATE,
                defaultValue: DataTypes.NOW,
            },
        },
        {
            tableName: 'material_purchases',
            timestamps: true,
            createdAt: 'created_at',
            updatedAt: 'updated_at',
            indexes: [
                { fields: ['student_id'] },
                { fields: ['material_id'] },
                { fields: ['class_id'] },
                { fields: ['student_id', 'material_id'] },
            ],
        }
    );

    MaterialPurchase.associate = (models) => {
        MaterialPurchase.belongsTo(models.User, {
            foreignKey: 'student_id',
            as: 'student',
        });
        MaterialPurchase.belongsTo(models.ClassMaterial, {
            foreignKey: 'material_id',
            as: 'material',
        });
        if (models.ClassLmsSection) {
            MaterialPurchase.belongsTo(models.ClassLmsSection, {
                foreignKey: 'section_id',
                as: 'section',
            });
        }
        MaterialPurchase.belongsTo(models.Classes, {
            foreignKey: 'class_id',
            as: 'class',
        });
    };

    return MaterialPurchase;
};
