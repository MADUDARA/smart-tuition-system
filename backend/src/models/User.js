const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const bcrypt = require('bcryptjs');

const User = sequelize.define('User', {
  id: {
    type: DataTypes.STRING(50),
    primaryKey: true,
    allowNull: false,
    defaultValue: () => {
      const timestamp = Date.now().toString();
      return `STU${timestamp.slice(-6).padStart(6, '0')}`;
    }
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false,
    validate: {
      notEmpty: true
    }
  },
  email: {
    type: DataTypes.STRING(100),
    allowNull: false,
    unique: true,
    validate: {
      isEmail: true
    }
  },
  password: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  phone: {
    type: DataTypes.STRING(20),
    allowNull: true
  },
  role: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'student',
    validate: {
      isIn: [['superAdmin', 'subAdmin', 'teachersAdmin', 'former_teachersAdmin', 'teacher', 'student', 'parent', 'customAdmin', 'customUser']]
    }
  },
  custom_type_key: {
    type: DataTypes.STRING(64),
    allowNull: true
  },
  status: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'active',
    validate: {
      isIn: [['active', 'inactive', 'blocked']]
    }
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
  tableName: 'users',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  hooks: {
    beforeCreate: async (user) => {
      if (user.email) {
        user.email = user.email.trim().toLowerCase();
      }
      if (user.password) {
        user.password = await bcrypt.hash(user.password, 10);
      }
    },
    beforeUpdate: async (user) => {
      if (user.changed('email') && user.email) {
        user.email = user.email.trim().toLowerCase();
      }
      if (user.changed('password')) {
        user.password = await bcrypt.hash(user.password, 10);
      }
    }
  }
});

User.associate = (models) => {
  User.hasOne(models.SubAdminDetail, {
    foreignKey: 'user_id',
    as: 'subAdminDetail'
  });
  User.hasOne(models.SubAdminBankAccount, {
    foreignKey: 'user_id',
    as: 'subAdminBankAccount'
  });
  User.hasOne(models.TeacherAdminDetail, {
    foreignKey: 'user_id',
    as: 'teacherAdminDetail'
  });
  User.hasOne(models.TeacherDetail, {
    foreignKey: 'user_id',
    as: 'teacherDetail'
  });
  User.hasOne(models.StudentDetail, {
    foreignKey: 'user_id',
    as: 'studentDetail'
  });
  
  // Admin-Teacher Relationship associations
  User.hasMany(models.AdminTeacherRelationship, {
    foreignKey: 'admin_id',
    as: 'adminRelationships'
  });
  User.hasMany(models.AdminTeacherRelationship, {
    foreignKey: 'teacher_id',
    as: 'teacherRelationships'
  });
};

module.exports = User; 