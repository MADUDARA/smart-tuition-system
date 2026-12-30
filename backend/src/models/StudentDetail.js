const { DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');

module.exports = (sequelize, DataTypes) => {
    const StudentDetail = sequelize.define('StudentDetail', {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        user_id: {
            type: DataTypes.STRING(50),
            allowNull: false,
            references: {
                model: 'users',
                key: 'id'
            }
        },
        phone: {
            type: DataTypes.STRING(20),
            allowNull: false,
            validate: {
                notEmpty: true
            }
        },
        street: {
            type: DataTypes.STRING(255),
            allowNull: false,
            validate: {
                notEmpty: true
            }
        },
        city: {
            type: DataTypes.STRING(100),
            allowNull: false,
            validate: {
                notEmpty: true
            }
        },
        district: {
            type: DataTypes.STRING(100),
            allowNull: false,
            validate: {
                notEmpty: true
            }
        },
        country: {
            type: DataTypes.STRING(100),
            allowNull: false,
            defaultValue: 'Sri Lanka',
            validate: {
                notEmpty: true
            }
        },
        birthday: {
            type: DataTypes.DATE,
            allowNull: false,
            validate: {
                isDate: true
            }
        },
        nic: {
            type: DataTypes.STRING(20),
            allowNull: true
        },
        gender: {
            type: DataTypes.STRING(20),
            allowNull: true
        },
        shy_attempt: {
            type: DataTypes.ENUM('First Shy', 'Second Shy', 'Third Shy'),
            allowNull: false,
            validate: {
                isIn: [['First Shy', 'Second Shy', 'Third Shy']]
            }
        },
        school_name: {
            type: DataTypes.STRING(255),
            allowNull: false,
            validate: {
                notEmpty: true
            }
        },
        al_exam_year: {
            type: DataTypes.INTEGER,
            allowNull: false,
            validate: {
                min: 2000,
                max: new Date().getFullYear() + 2
            },
            get() {
                const rawValue = this.getDataValue('al_exam_year');
                return rawValue ? rawValue.toString() : null;
            },
            set(value) {
                this.setDataValue('al_exam_year', parseInt(value) || null);
            }
        },
        subjects: {
            type: DataTypes.STRING(255),
            allowNull: false,
            validate: {
                notEmpty: true
            }
        },
        parent_name: {
            type: DataTypes.STRING(100),
            allowNull: false,
            validate: {
                notEmpty: true
            }
        },
        parent_phone: {
            type: DataTypes.STRING(20),
            allowNull: false,
            validate: {
                notEmpty: true
            }
        },
        parent_email: {
            type: DataTypes.STRING(100),
            allowNull: true,
            validate: {
                isValidOptionalEmail(value) {
                    if (value === null || value === undefined || String(value).trim() === '') {
                        return;
                    }
                    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim())) {
                        throw new Error('Invalid parent email address');
                    }
                }
            }
        },
        profile_picture: {
            type: DataTypes.STRING(255),
            allowNull: true
        },
        id_card_path: {
            type: DataTypes.STRING(255),
            allowNull: true
        },
        teacher_name: {
            type: DataTypes.STRING(255),
            allowNull: true
        },
        class_name: {
            type: DataTypes.STRING(255),
            allowNull: true
        },
        student_type: {
            type: DataTypes.STRING(20),
            allowNull: false,
            defaultValue: 'physical'
        },
        registered_device_id: {
            type: DataTypes.STRING(128),
            allowNull: true
        },
        registered_device_name: {
            type: DataTypes.STRING(255),
            allowNull: true
        },
        device_registered_at: {
            type: DataTypes.DATE,
            allowNull: true
        },
        active_session_id: {
            type: DataTypes.STRING(128),
            allowNull: true
        }
    }, {
        tableName: 'student_details',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at',
        underscored: true,
        freezeTableName: true,
        hooks: {
            beforeCreate: async (student) => {
                if (student.password) {
                    student.password = await bcrypt.hash(student.password, 10);
                }
                if (student.al_exam_year && typeof student.al_exam_year === 'string') {
                    student.al_exam_year = parseInt(student.al_exam_year);
                }
                console.log('Creating new student record:', student.name);
            },
            afterCreate: async (student) => {
                console.log('Student record created successfully:', student.id);
            },
            beforeUpdate: async (student) => {
                if (student.changed('password')) {
                    student.password = await bcrypt.hash(student.password, 10);
                }
                if (student.changed('al_exam_year') && typeof student.al_exam_year === 'string') {
                    student.al_exam_year = parseInt(student.al_exam_year);
                }
                console.log('Updating student record:', student.id);
            },
            afterUpdate: async (student) => {
                console.log('Student record updated successfully:', student.id);
            }
        }
    });

    StudentDetail.associate = (models) => {
        StudentDetail.belongsTo(models.User, {
            foreignKey: 'user_id',
            as: 'user'
        });
    };

    return StudentDetail;
}; 