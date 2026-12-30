module.exports = (sequelize, DataTypes) => {
    const StudentClassAccess = sequelize.define('StudentClassAccess', {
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
        class_id: {
            type: DataTypes.STRING(50),
            allowNull: false,
            references: {
                model: 'classes',
                key: 'class_id',
            },
        },
        // 'auto'          -> access determined automatically by payment / free card
        // 'manual_grant'  -> Teacher's Admin manually gave access (even if unpaid)
        // 'manual_revoke' -> Teacher's Admin manually locked access
        access_mode: {
            type: DataTypes.STRING(24),
            allowNull: false,
            defaultValue: 'auto',
            validate: {
                isIn: [['auto', 'manual_grant', 'manual_revoke']],
            },
        },
        // Optional YYYY-MM scope for manual_grant (null = valid until revoked)
        billing_month: {
            type: DataTypes.STRING(10),
            allowNull: true,
        },
        reason: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
        updated_by: {
            type: DataTypes.STRING(50),
            allowNull: true,
        },
        updated_by_name: {
            type: DataTypes.STRING(255),
            allowNull: true,
        },
    }, {
        tableName: 'student_class_access',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at',
        indexes: [
            {
                unique: true,
                fields: ['student_id', 'class_id'],
            },
            { fields: ['class_id'] },
            { fields: ['access_mode'] },
        ],
    });

    StudentClassAccess.associate = (models) => {
        StudentClassAccess.belongsTo(models.User, {
            foreignKey: 'student_id',
            as: 'student',
        });
        StudentClassAccess.belongsTo(models.Classes, {
            foreignKey: 'class_id',
            as: 'class',
        });
    };

    return StudentClassAccess;
};
