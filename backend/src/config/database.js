require('dotenv').config();
const { Sequelize } = require('sequelize');

// Debug: Log environment variables
console.log('🔧 Environment Variables Loaded:');
console.log('DB_HOST:', process.env.DB_HOST || '127.0.0.1 (default)');
console.log('DB_PORT:', process.env.DB_PORT || '5421 (default)');
console.log('DB_NAME:', process.env.DB_NAME || 'tuition_management (default)');
console.log('DB_USER:', process.env.DB_USER || 'postgres (default)');
console.log('DB_PASSWORD:', process.env.DB_PASSWORD ? '***SET***' : 'UDAra*1998 (default)');

const sequelize = new Sequelize({
  database: process.env.DB_NAME || 'tuition_management',
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'UDAra*1998',
  host: process.env.DB_HOST || '127.0.0.1',
  port: process.env.DB_PORT || 5421,
  dialect: 'postgres',
  logging: (msg) => console.log('Database:', msg),
  pool: {
    max: 5,
    min: 0,
    acquire: 60000,
    idle: 10000
  },
  dialectOptions: {
    connectTimeout: 60000,
    statement_timeout: 60000,
    idle_in_transaction_session_timeout: 60000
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
      /TimeoutError/
    ]
  },
  // Add these options for better persistence
  define: {
    timestamps: true,
    underscored: true,
    freezeTableName: true
  },
  // Add these options for better connection handling
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000,
    evict: 1000,
    handleDisconnects: true
  }
});

// Test the connection with retry logic
const initializeDatabase = async (retries = 3, delay = 2000) => {
  for (let i = 0; i < retries; i++) {
    try {
      console.log(`\n=== Database Connection Attempt ${i + 1}/${retries} ===`);
      console.log('Connection details:', {
        host: process.env.DB_HOST || '127.0.0.1',
        port: process.env.DB_PORT || 5421,
        database: process.env.DB_NAME || 'tuition_management',
        username: process.env.DB_USER || 'postgres'
      });

      await sequelize.authenticate();
      console.log('✅ Database connection established successfully');

      // Verify the connection
      const [results] = await sequelize.query('SELECT current_database()');
      console.log('Connected to database:', results[0].current_database);

      // Test a simple query
      const [userCount] = await sequelize.query('SELECT COUNT(*) FROM users');
      console.log('User count:', userCount[0].count);

      return true;
    } catch (error) {
      console.error(`❌ Database connection attempt ${i + 1} failed:`);
      console.error('Error details:', {
        message: error.message,
        code: error.parent?.code,
        errno: error.parent?.errno
      });

      if (i === retries - 1) {
        console.error('All database connection attempts failed');
        throw error;
      }

      console.log(`Retrying in ${delay / 1000} seconds...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
};

// Initialize database
initializeDatabase().catch(error => {
  console.error('Failed to initialize database:', error);
  process.exit(1);
});

module.exports = sequelize; 