const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    const Notification = sequelize.define('Notification', {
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
        title: {
            type: DataTypes.STRING(255),
            allowNull: false
        },
        message: {
            type: DataTypes.TEXT,
            allowNull: false
        },
        type: {
            type: DataTypes.STRING(50),
            allowNull: false,
            defaultValue: 'info'
        },
        read_status: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false
        },
        email_sent: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false
        },
        sender_email: {
            type: DataTypes.STRING,
            allowNull: true
        },
        sender_id: {
            type: DataTypes.STRING,
            allowNull: true
        }
    }, {
        tableName: 'notifications',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: false // We don't need updated_at for notifications
    });

    Notification.associate = (models) => {
        Notification.belongsTo(models.User, {
            foreignKey: 'user_id',
            as: 'user'
        });
        Notification.belongsTo(models.User, {
            foreignKey: 'sender_id',
            as: 'sender',
            constraints: false
        });
    };

    return Notification;
}; 