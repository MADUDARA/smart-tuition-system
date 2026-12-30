const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    const SubAdminDetail = sequelize.define('SubAdminDetail', {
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
        profile_picture_path: {
            type: DataTypes.STRING(255),
            allowNull: true
        }
    }, {
        tableName: 'sub_admin_details',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at'
    });

    SubAdminDetail.associate = (models) => {
        SubAdminDetail.belongsTo(models.User, {
            foreignKey: 'user_id',
            as: 'user'
        });
    };

    return SubAdminDetail;
}; 