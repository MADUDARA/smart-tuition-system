const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'tuition_management',
    password: 'UDAra*1998', // Updated to correct password
    port: 5421, // Updated to use port 5421
});

// Test the connection
pool.connect((err, client, release) => {
    if (err) {
        console.error('Error connecting to the database:', err);
    } else {
        console.log('Successfully connected to PostgreSQL database on port 5421');
        release();
    }
});

module.exports = pool; 