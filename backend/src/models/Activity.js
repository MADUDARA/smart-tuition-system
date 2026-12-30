const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Activity = sequelize.define('Activity', {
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
    user_name: {
        type: DataTypes.STRING,
        allowNull: false
    },
    user_role: {
        type: DataTypes.ENUM('superAdmin', 'subAdmin', 'teachersAdmin', 'teacher', 'student'),
        allowNull: false
    },
    action_type: {
        type: DataTypes.ENUM('create', 'update', 'delete', 'login', 'logout', 'approve', 'reject'),
        allowNull: false
    },
    entity_type: {
        type: DataTypes.ENUM('user', 'class', 'student', 'teacher', 'material', 'attendance', 'payment', 'question_paper'),
        allowNull: false
    },
    entity_id: {
        type: DataTypes.STRING,
        allowNull: true
    },
    entity_name: {
        type: DataTypes.STRING,
        allowNull: true
    },
    description: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    details: {
        type: DataTypes.JSON,
        allowNull: true
    },
    ip_address: {
        type: DataTypes.STRING,
        allowNull: true
    },
    user_agent: {
        type: DataTypes.TEXT,
        allowNull: true
    }
}, {
    tableName: 'activities',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

module.exports = Activity; 