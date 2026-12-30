const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    const Attendance = sequelize.define('Attendance', {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        class_id: {
            type: DataTypes.STRING(255),
            allowNull: false,
            references: {
                model: 'classes',
                key: 'class_id'
            }
        },
        student_id: {
            type: DataTypes.STRING(255),
            allowNull: false,
            references: {
                model: 'users',
                key: 'id'
            }
        },
        teacher_admin_id: {
            type: DataTypes.STRING(255),
            allowNull: false,
            references: {
                model: 'users',
                key: 'id'
            }
        },
        attendance_date: {
            type: DataTypes.DATEONLY,
            allowNull: false
        },
        check_in_time: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW
        },
        check_out_time: {
            type: DataTypes.DATE,
            allowNull: true
        },
        status: {
            type: DataTypes.ENUM('present', 'absent', 'late', 'excused'),
            defaultValue: 'present'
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
        tableName: 'attendance',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at',
        indexes: [
            {
                unique: true,
                fields: ['class_id', 'student_id', 'attendance_date']
            },
            {
                fields: ['class_id']
            },
            {
                fields: ['student_id']
            },
            {
                fields: ['attendance_date']
            },
            {
                fields: ['teacher_admin_id']
            }
        ]
    });

    Attendance.associate = (models) => {
        Attendance.belongsTo(models.Classes, {
            foreignKey: 'class_id',
            as: 'class'
        });
        Attendance.belongsTo(models.User, {
            foreignKey: 'student_id',
            as: 'student'
        });
        Attendance.belongsTo(models.User, {
            foreignKey: 'teacher_admin_id',
            as: 'teacherAdmin'
        });
    };

    return Attendance;
}; 