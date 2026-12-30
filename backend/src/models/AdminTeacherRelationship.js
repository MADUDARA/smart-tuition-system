const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    const AdminTeacherRelationship = sequelize.define('AdminTeacherRelationship', {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        admin_id: {
            type: DataTypes.STRING(255),
            allowNull: false,
            references: {
                model: 'users',
                key: 'id'
            },
            comment: 'ID of the admin (superAdmin, subAdmin, or teachersAdmin)'
        },
        teacher_id: {
            type: DataTypes.STRING(255),
            allowNull: false,
            references: {
                model: 'users',
                key: 'id'
            },
            comment: 'ID of the teacher'
        },
        relationship_type: {
            type: DataTypes.ENUM('direct', 'indirect'),
            allowNull: false,
            defaultValue: 'direct',
            comment: 'Direct: admin directly manages teacher, Indirect: through class assignments'
        },
        status: {
            type: DataTypes.ENUM('active', 'inactive'),
            allowNull: false,
            defaultValue: 'active'
        },
        assigned_at: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW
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
        tableName: 'admin_teacher_relationships',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at',
        indexes: [
            {
                fields: ['admin_id']
            },
            {
                fields: ['teacher_id']
            },
            {
                fields: ['relationship_type']
            },
            {
                fields: ['status']
            },
            {
                unique: true,
                fields: ['admin_id', 'teacher_id']
            }
        ]
    });

    AdminTeacherRelationship.associate = (models) => {
        AdminTeacherRelationship.belongsTo(models.User, {
            foreignKey: 'admin_id',
            as: 'admin'
        });
        AdminTeacherRelationship.belongsTo(models.User, {
            foreignKey: 'teacher_id',
            as: 'teacher'
        });
    };

    return AdminTeacherRelationship;
}; 