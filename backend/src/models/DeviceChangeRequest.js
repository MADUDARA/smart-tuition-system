module.exports = (sequelize, DataTypes) => {
    const DeviceChangeRequest = sequelize.define('DeviceChangeRequest', {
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
        old_device_id: {
            type: DataTypes.STRING(128),
            allowNull: true,
        },
        old_device_name: {
            type: DataTypes.STRING(255),
            allowNull: true,
        },
        new_device_id: {
            type: DataTypes.STRING(128),
            allowNull: false,
        },
        new_device_name: {
            type: DataTypes.STRING(255),
            allowNull: false,
        },
        reason: {
            type: DataTypes.TEXT,
            allowNull: false,
        },
        status: {
            type: DataTypes.STRING(20),
            allowNull: false,
            defaultValue: 'pending',
            validate: {
                isIn: [['pending', 'approved', 'rejected']],
            },
        },
        reviewed_by: {
            type: DataTypes.STRING(50),
            allowNull: true,
        },
        reviewer_name: {
            type: DataTypes.STRING(255),
            allowNull: true,
        },
        reviewer_note: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
        reviewed_at: {
            type: DataTypes.DATE,
            allowNull: true,
        },
    }, {
        tableName: 'device_change_requests',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at',
    });

    DeviceChangeRequest.associate = (models) => {
        DeviceChangeRequest.belongsTo(models.User, {
            foreignKey: 'student_id',
            as: 'student',
        });
    };

    return DeviceChangeRequest;
};
