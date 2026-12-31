const sequelize = require('../config/database');
const { DataTypes } = require('sequelize');

// Load core parent models first so sequelize.sync() creates tables in valid FK order
const User = require('./User');
const Classes = require('./Classes')(sequelize, DataTypes);
const TransactionCategory = require('./TransactionCategory');
const FinancialTransaction = require('./FinancialTransaction');

const db = {
    sequelize,
    User,
    Classes,
    TransactionCategory,
    FinancialTransaction,
    StudentDetail: require('./StudentDetail')(sequelize, DataTypes),
    StudentEnrollment: require('./StudentEnrollment')(sequelize, DataTypes),
    SubAdminDetail: require('./SubAdminDetail')(sequelize, DataTypes),
    SubAdminBankAccount: require('./SubAdminBankAccount')(sequelize, DataTypes),
    SuperAdminDetail: require('./SuperAdminDetail')(sequelize, DataTypes),
    TeacherAdminDetail: require('./TeacherAdminDetail')(sequelize, DataTypes),
    TeacherDetail: require('./TeacherDetail')(sequelize, DataTypes),
    AdminTeacherRelationship: require('./AdminTeacherRelationship')(sequelize, DataTypes),
    Attendance: require('./Attendance')(sequelize, DataTypes),
    ClassLmsSection: require('./ClassLmsSection')(sequelize, DataTypes),
    OnlineClassSession: require('./OnlineClassSession')(sequelize, DataTypes),
    ClassMaterial: require('./ClassMaterial')(sequelize, DataTypes),
    MaterialPurchase: require('./MaterialPurchase')(sequelize, DataTypes),
    McqAiTrainingSample: require('./McqAiTrainingSample')(sequelize, DataTypes),
    MCQTestResult: require('./MCQTestResult')(sequelize, DataTypes),
    Notification: require('./Notification')(sequelize, DataTypes),
    PaymentRequest: require('./PaymentRequest')(sequelize, DataTypes),
    QRCode: require('./QRCode')(sequelize, DataTypes),
    PhysicalClassQR: require('./PhysicalClassQR')(sequelize, DataTypes),
    Activity: require('./Activity'),
    OrganizationSetting: require('./OrganizationSetting')(sequelize, DataTypes),
    FreeCard: require('./FreeCard')(sequelize, DataTypes),
    TeacherActionRequest: require('./TeacherActionRequest')(sequelize, DataTypes),
    DeviceChangeRequest: require('./DeviceChangeRequest')(sequelize, DataTypes),
    StudentClassAccess: require('./StudentClassAccess')(sequelize, DataTypes),
};

// Set up associations
TransactionCategory.hasMany(FinancialTransaction, {
  foreignKey: 'category_id',
  as: 'transactions',
});



Object.keys(db).forEach(modelName => {
  if (db[modelName] && db[modelName].associate) {
    db[modelName].associate(db);
  }
});

module.exports = db; 