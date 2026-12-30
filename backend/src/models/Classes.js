const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    const Classes = sequelize.define('Classes', {
        class_id: {
            type: DataTypes.STRING(255),
            primaryKey: true
        },
        subject: {
            type: DataTypes.STRING(100),
            allowNull: false
        },
        al_year: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        class_name: {
            type: DataTypes.STRING(255),
            allowNull: true
        },
        class_type: {
            type: DataTypes.STRING(50),
            allowNull: true
        },
        teacher_id: {
            type: DataTypes.STRING(255),
            references: {
                model: 'users',
                key: 'id'
            }
        },
        teacher_name: {
            type: DataTypes.STRING(255)
        },
        class_fees: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: false,
            defaultValue: 0.00,
            validate: {
                min: 0
            }
        },
        schedule: {
            type: DataTypes.JSONB,
            allowNull: true
        },
        cover_image: {
            type: DataTypes.STRING(500),
            allowNull: true
        },
        allow_student_screenshots: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false
        },
        allow_student_recording: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false
        },
        allow_physical_live_classes: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false
        },
        online_material_access: {
            type: DataTypes.STRING(20),
            allowNull: false,
            defaultValue: 'download' // 'view' | 'download'
        },
        physical_material_access: {
            type: DataTypes.STRING(20),
            allowNull: false,
            defaultValue: 'view' // 'view' | 'download'
        },
        whatsapp_number: {
            type: DataTypes.STRING(30),
            allowNull: true
        },
        status: {
            type: DataTypes.STRING(20),
            allowNull: false,
            defaultValue: 'active'
        },
        classroom: {
            type: DataTypes.STRING(100),
            allowNull: true
        },
        building: {
            type: DataTypes.STRING(100),
            allowNull: true
        },
        floor: {
            type: DataTypes.STRING(50),
            allowNull: true
        },
        capacity: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        equipment: {
            type: DataTypes.ARRAY(DataTypes.STRING),
            allowNull: true
        },
        classroom_notes: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        assigned_by: {
            type: DataTypes.STRING(50),
            allowNull: true,
            references: {
                model: 'users',
                key: 'id'
            }
        },
        assigned_at: {
            type: DataTypes.DATE,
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
        tableName: 'classes',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at'
    });

    Classes.associate = (models) => {
        Classes.belongsTo(models.User, {
            foreignKey: 'teacher_id',
            as: 'teacher'
        });
        Classes.belongsTo(models.User, {
            foreignKey: 'assigned_by',
            as: 'assignedBy'
        });
        Classes.hasMany(models.Attendance, {
            foreignKey: 'class_id',
            as: 'attendance'
        });
        Classes.hasMany(models.ClassMaterial, {
            foreignKey: 'class_id',
            as: 'materials'
        });
    };

    return Classes;
}; 