module.exports = (sequelize, DataTypes) => {
    const OnlineClassSession = sequelize.define('OnlineClassSession', {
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
        title: {
            type: DataTypes.STRING(255),
            allowNull: false
        },
        provider: {
            type: DataTypes.STRING(32),
            allowNull: false,
            defaultValue: 'builtin'
        },
        meeting_url: {
            type: DataTypes.STRING(1000),
            allowNull: false
        },
        meeting_code: {
            type: DataTypes.STRING(100),
            allowNull: true
        },
        passcode: {
            type: DataTypes.STRING(100),
            allowNull: true
        },
        notes: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        status: {
            type: DataTypes.STRING(20),
            allowNull: false,
            defaultValue: 'live'
        },
        started_by: {
            type: DataTypes.STRING(255),
            allowNull: true
        },
        started_by_name: {
            type: DataTypes.STRING(150),
            allowNull: true
        },
        started_at: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW
        },
        ended_at: {
            type: DataTypes.DATE,
            allowNull: true
        },
        ended_by: {
            type: DataTypes.STRING(255),
            allowNull: true
        },
        recording_url: {
            type: DataTypes.STRING(500),
            allowNull: true
        },
        recording_material_id: {
            type: DataTypes.INTEGER,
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
        tableName: 'online_class_sessions',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at',
        indexes: [
            { fields: ['class_id'] },
            { fields: ['status'] },
            { fields: ['started_at'] }
        ]
    });

    OnlineClassSession.associate = (models) => {
        OnlineClassSession.belongsTo(models.Classes, {
            foreignKey: 'class_id',
            as: 'class'
        });
    };

    return OnlineClassSession;
};
