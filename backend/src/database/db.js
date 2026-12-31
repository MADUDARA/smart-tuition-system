require('dotenv').config();
const { Pool } = require('pg');

const useDatabaseUrl = Boolean(process.env.DATABASE_URL);
const useSsl =
    process.env.DB_SSL === 'true' ||
    (useDatabaseUrl && process.env.DB_SSL !== 'false') ||
    process.env.NODE_ENV === 'production';

const pool = useDatabaseUrl
    ? new Pool({
          connectionString: process.env.DATABASE_URL,
          ssl: useSsl ? { rejectUnauthorized: false } : false,
      })
    : new Pool({
          user: process.env.DB_USER || 'postgres',
          host: process.env.DB_HOST || '127.0.0.1',
          database: process.env.DB_NAME || 'tuition_management',
          password: process.env.DB_PASSWORD || '',
          port: Number(process.env.DB_PORT) || 5421,
          ssl: useSsl ? { rejectUnauthorized: false } : false,
      });

// Test the connection
pool.connect((err, client, release) => {
    if (err) {
        console.error('Error connecting pg Pool to database:', err.message);
    } else {
        console.log('Successfully connected pg Pool to PostgreSQL database');
        release();
    }
});

module.exports = pool;