const sequelize = require('./database');
const { User } = require('../models');
const bcrypt = require('bcryptjs');

const initDb = async () => {
  try {
    // Drop views first to allow table alterations
    await sequelize.query('DROP VIEW IF EXISTS sub_admin_view CASCADE;');
    await sequelize.query('DROP VIEW IF EXISTS teacher_details_view CASCADE;');

    // Create auxiliary tables used by raw-SQL routes & foreign keys before sequelize.sync()
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS payment_intents (
        id SERIAL PRIMARY KEY,
        stripe_payment_intent_id VARCHAR(255) NOT NULL UNIQUE,
        user_id VARCHAR(255) NOT NULL,
        amount INTEGER NOT NULL,
        currency VARCHAR(10) DEFAULT 'lkr',
        description TEXT,
        status VARCHAR(50) NOT NULL DEFAULT 'pending',
        stripe_data JSONB,
        metadata JSONB,
        created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS payment_approvals (
        id SERIAL PRIMARY KEY,
        payment_intent_id VARCHAR(255) NOT NULL,
        student_id VARCHAR(255) NOT NULL,
        subadmin_email VARCHAR(255) NOT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        requested_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        approved_at TIMESTAMP WITHOUT TIME ZONE,
        rejected_at TIMESTAMP WITHOUT TIME ZONE,
        comments TEXT,
        payment_details JSONB,
        created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS physical_class_qrs (
        id SERIAL PRIMARY KEY,
        student_id VARCHAR(255) NOT NULL,
        class_id VARCHAR(255) NOT NULL,
        payment_intent_id VARCHAR(255) NOT NULL,
        qr_data TEXT NOT NULL,
        qr_hash VARCHAR(255) NOT NULL UNIQUE,
        month_start DATE NOT NULL,
        month_end DATE NOT NULL,
        is_active BOOLEAN DEFAULT TRUE,
        is_used BOOLEAN DEFAULT FALSE,
        used_at TIMESTAMP WITHOUT TIME ZONE,
        used_by VARCHAR(255),
        attendance_marked BOOLEAN DEFAULT FALSE,
        attendance_id INTEGER,
        created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS organization_bank_accounts (
        id SERIAL PRIMARY KEY,
        account_name VARCHAR(255) NOT NULL,
        account_number VARCHAR(100) NOT NULL,
        bank_name VARCHAR(255) NOT NULL,
        branch_name VARCHAR(255),
        balance NUMERIC(12, 2) DEFAULT 0.00,
        currency VARCHAR(10) DEFAULT 'LKR',
        status VARCHAR(30) DEFAULT 'active',
        created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Sync all models first so tables exist on brand-new cloud databases
    await sequelize.sync({ alter: false });
    console.log('Database synchronized successfully');

    // Seed default transaction categories on a brand-new database
    try {
      const [cats] = await sequelize.query('SELECT COUNT(*)::int AS cnt FROM transaction_categories;');
      if (!cats?.[0]?.cnt) {
        await sequelize.query(`
          INSERT INTO transaction_categories (name, type, description)
          VALUES
            ('Tuition Fees', 'revenue', 'Student tuition payments'),
            ('Material Sales', 'revenue', 'Printed tutes and digital study packs');
        `);
      }
    } catch (catErr) {
      console.warn('Note seeding transaction_categories:', catErr.message);
    }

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