const sequelize = require('./database');
const { User } = require('../models');
const bcrypt = require('bcryptjs');

const initDb = async () => {
  try {
    // Drop views first to allow table alterations
    await sequelize.query('DROP VIEW IF EXISTS sub_admin_view CASCADE;');
    await sequelize.query('DROP VIEW IF EXISTS teacher_details_view CASCADE;');

    // Sync all models first so tables exist on brand-new cloud databases
    await sequelize.sync({ alter: false });
    console.log('Database synchronized successfully');

    // Add status column if an existing legacy users table lacks it
    await sequelize.query(`
      DO $$ 
      BEGIN 
        IF EXISTS (
          SELECT 1
          FROM information_schema.tables
          WHERE table_name = 'users'
        ) AND NOT EXISTS (
          SELECT 1 
          FROM information_schema.columns 
          WHERE table_name = 'users' 
          AND column_name = 'status'
        ) THEN
          ALTER TABLE users ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'active';
        END IF;
      END $$;
    `);

    // Check if super admin exists
    const superAdmin = await User.findOne({
      where: { role: 'superAdmin' }
    });

    // Create super admin only if it doesn't exist
    if (!superAdmin) {
      await User.create({
        id: 'Gen_Super-admin_001',
        name: 'Super Admin',
        email: 'superadmin@example.com',
        password: 'Admin@123',
        role: 'superAdmin',
        status: 'active'
      });
      console.log('Super admin created successfully');
    }

    // Recreate the views after table alterations
    await sequelize.query(`
      CREATE OR REPLACE VIEW sub_admin_view AS
      SELECT 
        u.id,
        u.name,
        u.email,
        u.role,
        u.status,
        u.created_at,
        u.updated_at,
        u.phone,
        sd.address,
        sd.id_card_path
      FROM users u
      LEFT JOIN sub_admin_details sd ON u.id = sd.user_id
      WHERE u.role = 'subAdmin';
    `);

    await sequelize.query(`
      CREATE OR REPLACE VIEW teacher_details_view AS
      SELECT 
        u.id,
        u.name,
        u.email,
        u.role,
        u.status,
        u.created_at,
        u.updated_at,
        u.phone,
        td.address,
        td.subjects,
        td.qualification,
        td.experience,
        td.description,
        td.status as teacher_status,
        td.id_card_path
      FROM users u
      LEFT JOIN teacher_details td ON u.id = td.user_id
      WHERE u.role = 'teacher';
    `);

    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Error initializing database:', error);
    throw error;
  }
};

module.exports = initDb; 