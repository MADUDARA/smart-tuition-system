module.exports = (sequelize, DataTypes) => {
    const McqAiTrainingSample = sequelize.define('McqAiTrainingSample', {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        subject: {
            type: DataTypes.STRING(120),
            allowNull: false,
            defaultValue: 'General'
        },
        language: {
            type: DataTypes.STRING(30),
            allowNull: false,
            defaultValue: 'sinhala'
        },
        question_text: {
            type: DataTypes.TEXT,
            allowNull: false
        },
        raw_ocr_text: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        diagram_svg: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        question_image_path: {
            type: DataTypes.STRING(500),
            allowNull: true
        },
        syntax_corrections: {
            type: DataTypes.JSONB,
            allowNull: false,
            defaultValue: []
        },
        options: {
            type: DataTypes.JSONB,
            allowNull: false,
            defaultValue: []
        },
        unit: {
            type: DataTypes.STRING(150),
            allowNull: false,
            defaultValue: 'General'
        },
        correct_answer: {
            type: DataTypes.STRING(10),
            allowNull: true
        },
        source_paper_id: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        verified_by: {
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
        tableName: 'mcq_ai_training_samples',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at',
        indexes: [
            { fields: ['subject'] },
            { fields: ['language'] },
            { fields: ['unit'] },
            { fields: ['source_paper_id'] }
        ]
    });

    return McqAiTrainingSample;
};
