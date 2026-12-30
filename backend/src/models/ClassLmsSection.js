module.exports = (sequelize, DataTypes) => {
    const ClassLmsSection = sequelize.define('ClassLmsSection', {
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
        topic: {
            type: DataTypes.STRING(255),
            allowNull: false
        },
        section_date: {
            type: DataTypes.DATEONLY,
            allowNull: true
        },
        description: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        sort_order: {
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
            defaultValue: 'class_default' // 'class_default' | 'download' | 'view' | 'none'
        },
        physical_access_mode: {
            type: DataTypes.STRING(20),
            allowNull: false,
            defaultValue: 'class_default' // 'class_default' | 'download' | 'view' | 'none'
        },
        created_by: {
            type: DataTypes.STRING(255),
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
        tableName: 'class_lms_sections',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at',
        indexes: [
            { fields: ['class_id'] },
            { fields: ['section_date'] }
        ]
    });

    ClassLmsSection.associate = (models) => {
        ClassLmsSection.belongsTo(models.Classes, {
            foreignKey: 'class_id',
            as: 'class'
        });
        ClassLmsSection.hasMany(models.ClassMaterial, {
            foreignKey: 'section_id',
            as: 'materials'
        });
    };

    return ClassLmsSection;
};
