const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    const SuperAdminDetail = sequelize.define('SuperAdminDetail', {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        user_id: {
            type: DataTypes.STRING,
            allowNull: false,
            references: {
                model: 'users',
                key: 'id'
            }
        },
        address: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        id_card_path: {
            type: DataTypes.STRING(255),
            allowNull: true
        },
        access_level: {
            type: DataTypes.STRING(20),
            allowNull: false,
            defaultValue: 'full'
        },
        last_login: {
            type: DataTypes.DATE,
            allowNull: true
        }
    }, {
        tableName: 'super_admin_details',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at'
    });

    SuperAdminDetail.associate = (models) => {
        SuperAdminDetail.belongsTo(models.User, {
            foreignKey: 'user_id',
            as: 'user'
        });
    };

    return SuperAdminDetail;
}; 