const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    const StudentEnrollment = sequelize.define('StudentEnrollment', {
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
        enrollment_date: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW
        },
        enrollment_status: {
            type: DataTypes.ENUM('active', 'inactive', 'completed', 'dropped'),
            defaultValue: 'active',
            allowNull: false
        },
        enrollment_type: {
            type: DataTypes.ENUM('regular', 'trial', 'makeup', 'special'),
            defaultValue: 'regular',
            allowNull: false
        },
        start_date: {
            type: DataTypes.DATEONLY,
            allowNull: true
        },
        end_date: {
            type: DataTypes.DATEONLY,
            allowNull: true
        },
        notes: {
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
        tableName: 'student_enrollments',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at',
        indexes: [
            {
                unique: true,
                fields: ['student_id', 'class_id', 'enrollment_status']
            },
            {
                fields: ['student_id']
            },
            {
                fields: ['class_id']
            },
            {
                fields: ['enrollment_status']
            },
            {
                fields: ['enrollment_date']
            }
        ]
    });

    StudentEnrollment.associate = (models) => {
        StudentEnrollment.belongsTo(models.User, {
            foreignKey: 'student_id',
            as: 'student'
        });
        StudentEnrollment.belongsTo(models.Classes, {
            foreignKey: 'class_id',
            as: 'class'
        });
    };

    return StudentEnrollment;
}; 