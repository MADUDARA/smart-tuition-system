const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    const MCQTestResult = sequelize.define('MCQTestResult', {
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
        paper_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
                model: 'class_materials',
                key: 'id'
            }
        },
        overall_score: {
            type: DataTypes.INTEGER,
            allowNull: false,
            comment: 'Overall score as percentage'
        },
        points_score: {
            type: DataTypes.INTEGER,
            allowNull: true,
            comment: 'Points-based score as percentage'
        },
        total_points: {
            type: DataTypes.INTEGER,
            allowNull: true,
            comment: 'Total possible points for this test'
        },
        earned_points: {
            type: DataTypes.INTEGER,
            allowNull: true,
            comment: 'Points earned by student'
        },
        total_questions: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        correct_answers: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        time_taken: {
            type: DataTypes.INTEGER,
            allowNull: true,
            comment: 'Time taken in seconds'
        },
        start_time: {
            type: DataTypes.DATE,
            allowNull: true
        },
        end_time: {
            type: DataTypes.DATE,
            allowNull: true
        },
        answers: {
            type: DataTypes.JSONB,
            allowNull: false,
            defaultValue: [],
            comment: 'Per-question student answers and grading analysis'
        },
        unit_results: {
            type: DataTypes.JSONB,
            allowNull: true,
            comment: 'Detailed results by unit'
        },
        weak_areas: {
            type: DataTypes.JSONB,
            allowNull: true,
            comment: 'Areas that need improvement'
        },
        recommendations: {
            type: DataTypes.JSONB,
            allowNull: true,
            comment: 'Study recommendations'
        },
        student_rank: {
            type: DataTypes.INTEGER,
            allowNull: true,
            comment: 'Student rank in this test',
            field: 'student_rank' // Map directly to student_rank column in DB
        },
        total_students: {
            type: DataTypes.INTEGER,
            allowNull: true,
            comment: 'Total number of students who took this test'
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
        tableName: 'mcq_test_results',
        timestamps: true,
        createdAt: 'created_at',
        updatedAt: 'updated_at',
        indexes: [
            {
                fields: ['student_id']
            },
            {
                fields: ['paper_id']
            },
            {
                fields: ['overall_score']
            },
            {
                fields: ['created_at']
            }
        ]
    });

    MCQTestResult.associate = (models) => {
        MCQTestResult.belongsTo(models.User, {
            foreignKey: 'student_id',
            as: 'student'
        });
        MCQTestResult.belongsTo(models.ClassMaterial, {
            foreignKey: 'paper_id',
            as: 'paper'
        });
    };

    return MCQTestResult;
}; 