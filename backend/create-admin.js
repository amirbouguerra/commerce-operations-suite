const bcrypt = require('bcryptjs');
const mysql = require('mysql2');
require('dotenv').config();

async function createAdminUser() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD before creating an administrator.');
    process.exit(1);
  }

  const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
  }).promise();

  try {
    // Get admin role id
    const [roles] = await pool.query('SELECT id FROM roles WHERE name = ?', ['admin']);
    if (roles.length === 0) {
      console.error('Admin role not found');
      return;
    }

    const adminRoleId = roles[0].id;
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create admin user in transaction
    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      // Insert admin user
      const [result] = await connection.query(
        `INSERT INTO users (
          email, password, first_name, last_name, role_id, status
        ) VALUES (?, ?, ?, ?, ?, 'active')
        ON DUPLICATE KEY UPDATE
        password = VALUES(password),
        status = VALUES(status)`,
        [email, hashedPassword, 'Admin', 'User', adminRoleId]
      );

      const userId = result.insertId || (await connection.query('SELECT id FROM users WHERE email = ?', [email]))[0][0].id;

      // Insert into admin_details
      await connection.query(
        `INSERT INTO admin_details (user_id) VALUES (?)
         ON DUPLICATE KEY UPDATE user_id = VALUES(user_id)`,
        [userId]
      );

      await connection.commit();
      console.log('Admin user created successfully');
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Error creating admin user:', error);
  } finally {
    process.exit();
  }
}

createAdminUser();