const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

dotenv.config();

let pool;
let databaseStatus = 'disconnected';

const initializeDatabase = async () => {
  try {
    pool = mysql.createPool({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });

    // Test connection
    const connection = await pool.getConnection();
    connection.release();
    databaseStatus = 'connected';

    return pool;
  } catch (error) {
    databaseStatus = 'disconnected';
    throw error;
  }
};

const getPool = () => {
  if (!pool) {
    throw new Error('Database not initialized. Call initializeDatabase() first.');
  }
  return pool;
};

const query = async (sql, params) => {
  const pool = getPool();
  const [rows] = await pool.execute(sql, params);
  return rows;
};

const transaction = async (callback) => {
  const pool = getPool();
  const connection = await pool.getConnection();
  await connection.beginTransaction();
  
  try {
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

const getDatabaseStatus = () => databaseStatus;

module.exports = {
  initializeDatabase,
  getPool,
  getDatabaseStatus,
  query,
  transaction
};