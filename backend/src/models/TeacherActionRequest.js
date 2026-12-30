// Stores Sub Admin / staff requests to add, edit, or delete a Teacher until Super Admin approves or rejects them.
module.exports = (sequelize, DataTypes) => {
    const TeacherActionRequest = sequelize.define(
        'TeacherActionRequest',
        {
            id: {
                type: DataTypes.INTEGER,
                primaryKey: true,
                autoIncrement: true,
            },
            action_type: {
                type: DataTypes.STRING(20), // 'create' | 'update' | 'delete'
                allowNull: false,
            },
            target_teacher_id: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },
            target_teacher_name: {
                type: DataTypes.STRING(150),
                allowNull: true,
            },
            payload: {
                type: DataTypes.JSONB,
                allowNull: true,
            },
            reason: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            status: {
                type: DataTypes.STRING(20), // 'pending' | 'approved' | 'rejected'
                allowNull: false,
                defaultValue: 'pending',
            },
            requested_by_id: {
                type: DataTypes.STRING(100),
                allowNull: false,
            },
            requested_by_name: {
                type: DataTypes.STRING(150),
                allowNull: true,
            },
            requested_by_role: {
                type: DataTypes.STRING(50),
                allowNull: true,
            },
            reviewed_by_id: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },
            reviewed_by_name: {
                type: DataTypes.STRING(150),
                allowNull: true,
            },
            review_note: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
            reviewed_at: {
                type: DataTypes.DATE,
                allowNull: true,
            },
            created_at: {
                type: DataTypes.DATE,
                defaultValue: DataTypes.NOW,
            },
            updated_at: {
                type: DataTypes.DATE,
                defaultValue: DataTypes.NOW,
            },
        },
        {
            tableName: 'teacher_action_requests',
            timestamps: true,
            createdAt: 'created_at',
            updatedAt: 'updated_at',
            indexes: [
                { fields: ['status'] },
                { fields: ['requested_by_id'] },
                { fields: ['target_teacher_id'] },
            ],
        }
    );

    return TeacherActionRequest;
};
