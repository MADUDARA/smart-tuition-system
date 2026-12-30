// Free card: a student studies a class without paying fees.
// A free card stays valid until an admin revokes it or the class becomes inactive.
module.exports = (sequelize, DataTypes) => {
    const FreeCard = sequelize.define('FreeCard', {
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
        reason: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        // active  -> student does not pay for this class
        // revoked -> removed by an admin
        // expired -> ended automatically because the class became inactive
        status: {
            type: DataTypes.STRING(20),
            allowNull: false,
            defaultValue: 'active'
        },
        granted_by: {
            type: DataTypes.STRING(255),
            allowNull: true
        },
        granted_by_name: {
            type: DataTypes.STRING(255),
            allowNull: true
        },
        ended_at: {
            type: DataTypes.DATE,
            allowNull: true
        },
        ended_by_name: {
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
        tableName: 'free_cards',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at',
        indexes: [
            { fields: ['student_id'] },
            { fields: ['class_id'] },
            { fields: ['status'] }
        ]
    });

    FreeCard.associate = (models) => {
        FreeCard.belongsTo(models.User, {
            foreignKey: 'student_id',
            as: 'student'
        });
        FreeCard.belongsTo(models.Classes, {
            foreignKey: 'class_id',
            as: 'class'
        });
    };

    return FreeCard;
};
