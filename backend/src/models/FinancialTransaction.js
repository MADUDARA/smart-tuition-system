const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const FinancialTransaction = sequelize.define('FinancialTransaction', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  category_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'transaction_categories',
      key: 'id',
    },
    onDelete: 'CASCADE',
  },
  amount: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
  },
  transaction_type: {
    type: DataTypes.STRING(20),
    allowNull: false,
  },
  payment_method: {
    type: DataTypes.STRING(30),
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
  },
  status: {
    type: DataTypes.STRING(20),
    defaultValue: 'completed',
  },
  source: {
    type: DataTypes.STRING(50),
    allowNull: true,
    comment: 'Source of transaction: student_payment, student_refund, manual, etc.'
  },
  account_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'Organization bank account ID'
  },
  account_number: {
    type: DataTypes.STRING(50),
    allowNull: true,
    comment: 'Organization bank account number'
  },
  student_id: {
    type: DataTypes.STRING(255),
    allowNull: true,
    references: {
      model: 'users',
      key: 'id',
    },
    comment: 'Student ID for student payments'
  },
  class_id: {
    type: DataTypes.STRING(255),
    allowNull: true,
    references: {
      model: 'classes',
      key: 'class_id',
    },
    comment: 'Class ID for student payments'
  },
  transaction_id: {
    type: DataTypes.STRING(50),
    allowNull: true,
    unique: true,
    comment: 'Unique transaction identifier'
  },
  date: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: 'Transaction date'
  },
  created_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
  updated_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
}, {
  tableName: 'financial_transactions',
  timestamps: false,
});

// Define associations ONLY in the associate function
FinancialTransaction.associate = (models) => {
  FinancialTransaction.belongsTo(models.TransactionCategory, {
    foreignKey: 'category_id',
    as: 'category'
  });
  FinancialTransaction.belongsTo(models.User, {
    foreignKey: 'student_id',
    as: 'student'
  });
  FinancialTransaction.belongsTo(models.Classes, {
    foreignKey: 'class_id',
    as: 'class'
  });
};

module.exports = FinancialTransaction; 