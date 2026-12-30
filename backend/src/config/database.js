require('dotenv').config();
const { Sequelize } = require('sequelize');

const isProduction = process.env.NODE_ENV === 'production';
const useDatabaseUrl = Boolean(process.env.DATABASE_URL);
const useSsl =
  process.env.DB_SSL === 'true' ||
  (useDatabaseUrl && process.env.DB_SSL !== 'false');

console.log('🔧 Database Configuration Loaded:', {
  mode: useDatabaseUrl ? 'DATABASE_URL' : 'host/port',
  host: useDatabaseUrl ? '(from DATABASE_URL)' : (process.env.DB_HOST || '127.0.0.1'),
  port: useDatabaseUrl ? '(from DATABASE_URL)' : (process.env.DB_PORT || 5421),
  database: useDatabaseUrl ? '(from DATABASE_URL)' : (process.env.DB_NAME || 'tuition_management'),
  ssl: useSsl,
});

const commonOptions = {
  dialect: 'postgres',
  logging: isProduction ? false : (msg) => console.log('Database:', msg),
  dialectOptions: {
    connectTimeout: 60000,
    statement_timeout: 60000,
    idle_in_transaction_session_timeout: 60000,
    ...(useSsl
      ? {
          ssl: {
            require: true,
            rejectUnauthorized: false,
          },
        }
      : {}),
  },
  retry: {
    max: 5,
    match: [
      /SequelizeConnectionError/,
      /SequelizeConnectionRefusedError/,
      /SequelizeHostNotFoundError/,
      /SequelizeHostNotReachableError/,
      /SequelizeInvalidConnectionError/,
      /SequelizeConnectionTimedOutError/,
      /TimeoutError/,
    ],
  },
  define: {
    timestamps: true,
    underscored: true,
    freezeTableName: true,
  },
  pool: {
    max: 10,
    min: 0,
    acquire: 60000,
    idle: 10000,
    evict: 1000,
    handleDisconnects: true,
  },
};

const sequelize = useDatabaseUrl
  ? new Sequelize(process.env.DATABASE_URL, commonOptions)
  : new Sequelize({
      database: process.env.DB_NAME || 'tuition_management',
      username: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'UDAra*1998',
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT) || 5421,
      ...commonOptions,
    });

// Test the connection with retry logic (safe on brand-new empty cloud databases)
const initializeDatabase = async (retries = 5, delay = 2000) => {
  for (let i = 0; i < retries; i++) {
    try {
      console.log(`\n=== Database Connection Attempt ${i + 1}/${retries} ===`);
      await sequelize.authenticate();
      console.log('✅ Database connection established successfully');

      const [results] = await sequelize.query('SELECT current_database()');
      console.log('Connected to database:', results[0].current_database);

      // Non-fatal on fresh empty databases before initDatabase() creates tables
      try {
        const [userCount] = await sequelize.query('SELECT COUNT(*) FROM users');
        console.log('User count:', userCount[0].count);
      } catch {
        console.log('Fresh database detected — tables will be initialized shortly.');
      }

      return true;
    } catch (error) {
      console.error(`❌ Database connection attempt ${i + 1} failed:`, {
        message: error.message,
        code: error.parent?.code,
        errno: error.parent?.errno,
      });

      if (i === retries - 1) {
        console.error('All database connection attempts failed');
        throw error;
      }

      console.log(`Retrying in ${delay / 1000} seconds...`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
};

initializeDatabase().catch((error) => {
  console.error('Failed to initialize database:', error);
  process.exit(1);
});

module.exports = sequelize;
