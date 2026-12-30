const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
const TeacherDetail = sequelize.define('TeacherDetail', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    user_id: {
        type: DataTypes.STRING(255),
        allowNull: false,
        references: {
                model: 'users',
            key: 'id'
        }
    },
    address: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    subjects: {
        type: DataTypes.STRING(100),
        allowNull: false
    },
    qualification: {
        type: DataTypes.STRING(255),
        allowNull: false
    },
    experience: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    description: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    status: {
        type: DataTypes.STRING(20),
        defaultValue: 'active'
    },
    id_card_path: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    profile_picture: {
        type: DataTypes.STRING(255),
        allowNull: true
    }
}, {
    tableName: 'teacher_details',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

    TeacherDetail.associate = (models) => {
        TeacherDetail.belongsTo(models.User, {
            foreignKey: 'user_id',
            as: 'user'
        });
    };

    return TeacherDetail;
}; 