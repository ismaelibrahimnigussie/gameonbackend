const path = require('path');
const dotenv = require('dotenv');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

function isBcryptHash(value) {
  return typeof value === 'string' && /^\$2[aby]?\$\d{2}\$/.test(value);
}

async function main() {
  const pool = await mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });

  try {
    const [admins] = await pool.execute('SELECT admin_id, phone, password FROM admins');
    const legacyAdmins = admins.filter((admin) => !isBcryptHash(admin.password));

    if (legacyAdmins.length === 0) {
      return;
    }


    for (const admin of legacyAdmins) {
      const hashedPassword = await bcrypt.hash(String(admin.password), 10);
      await pool.execute('UPDATE admins SET password = ? WHERE admin_id = ?', [
        hashedPassword,
        admin.admin_id,
      ]);
    }

  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  process.exit(1);
});
