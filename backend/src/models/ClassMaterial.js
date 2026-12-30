const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    const ClassMaterial = sequelize.define('ClassMaterial', {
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
        section_id: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        topic: {
            type: DataTypes.STRING(255),
            allowNull: true
        },
        material_date: {
            type: DataTypes.DATEONLY,
            allowNull: true
        },
        teacher_admin_id: {
            type: DataTypes.STRING(255),
            allowNull: false,
            references: {
                model: 'users',
                key: 'id'
            }
        },
        title: {
            type: DataTypes.STRING(255),
            allowNull: false
        },
        description: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        material_type: {
            type: DataTypes.ENUM('quiz', 'paper', 'mcq_paper', 'notes', 'video', 'assignment', 'other'),
            allowNull: false
        },
        file_path: {
            type: DataTypes.STRING(500),
            allowNull: true
        },
        file_name: {
            type: DataTypes.STRING(255),
            allowNull: true
        },
        file_size: {
            type: DataTypes.BIGINT,
            allowNull: true
        },
        file_type: {
            type: DataTypes.STRING(100),
            allowNull: true
        },
        cover_image: {
            type: DataTypes.STRING(500),
            allowNull: true
        },
        download_count: {
            type: DataTypes.INTEGER,
            defaultValue: 0
        },
        price: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: false,
            defaultValue: 0.00
        },
        online_access_mode: {
            type: DataTypes.STRING(20),
            allowNull: false,
            defaultValue: 'class_default' // 'class_default' | 'view' | 'download'
        },
        physical_access_mode: {
            type: DataTypes.STRING(20),
            allowNull: false,
            defaultValue: 'class_default' // 'class_default' | 'view' | 'download'
        },
        is_public: {
            type: DataTypes.BOOLEAN,
            defaultValue: true
        },
        status: {
            type: DataTypes.ENUM('active', 'inactive', 'archived'),
            defaultValue: 'active'
        },
        extracted_questions: {
            type: DataTypes.JSONB,
            allowNull: true,
            comment: 'JSON array of extracted MCQ questions'
        },
        question_count: {
            type: DataTypes.INTEGER,
            defaultValue: 0,
            comment: 'Number of questions in MCQ paper'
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
        tableName: 'class_materials',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at',
        indexes: [
            {
                fields: ['class_id']
            },
            {
                fields: ['teacher_admin_id']
            },
            {
                fields: ['material_type']
            },
            {
                fields: ['status']
            }
        ]
    });

    ClassMaterial.associate = (models) => {
        ClassMaterial.belongsTo(models.Classes, {
            foreignKey: 'class_id',
            as: 'class'
        });
        ClassMaterial.belongsTo(models.User, {
            foreignKey: 'teacher_admin_id',
            as: 'teacherAdmin'
        });
        if (models.ClassLmsSection) {
            ClassMaterial.belongsTo(models.ClassLmsSection, {
                foreignKey: 'section_id',
                as: 'section'
            });
        }
    };

    return ClassMaterial;
}; 