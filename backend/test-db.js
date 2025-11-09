const mysql = require('mysql2');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
}).promise();

async function testConnection() {
  try {
    // Test database connection
    const connection = await pool.getConnection();
    console.log('Successfully connected to database');

    // Check roles table
    const [roles] = await pool.query('SHOW TABLES LIKE "roles"');
    if (roles.length === 0) {
      console.log('Creating roles table...');
      await pool.query(`
        CREATE TABLE roles (
          id INT PRIMARY KEY AUTO_INCREMENT,
          name VARCHAR(50) NOT NULL UNIQUE
        )
      `);
      console.log('Roles table created');
    }

    // Insert basic roles
    await pool.query(`
      INSERT INTO roles (name) VALUES 
      ('super_admin'),
      ('admin'),
      ('seller'),
      ('confirmer'),
      ('supervisor')
      ON DUPLICATE KEY UPDATE name=name
    `);
    console.log('Roles inserted/updated');

    // Check users table
    const [users] = await pool.query('SHOW TABLES LIKE "users"');
    if (users.length === 0) {
      console.log('Creating users table...');
      await pool.query(`
        CREATE TABLE users (
          id INT PRIMARY KEY AUTO_INCREMENT,
          role_id INT,
          email VARCHAR(255) NOT NULL UNIQUE,
          password VARCHAR(255) NOT NULL,
          first_name VARCHAR(50),
          last_name VARCHAR(50),
          phone VARCHAR(20),
          is_active TINYINT(1) DEFAULT 1,
          last_login TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          status ENUM('pending', 'active', 'suspended') DEFAULT 'pending',
          registration_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          approved_by INT,
          approved_at TIMESTAMP NULL,
          FOREIGN KEY (role_id) REFERENCES roles(id),
          FOREIGN KEY (approved_by) REFERENCES users(id)
        )
      `);
      console.log('Users table created');
    }

    // List all tables
    const [tables] = await pool.query('SHOW TABLES');
    console.log('Database tables:', tables);

    // List all roles
    const [rolesList] = await pool.query('SELECT * FROM roles');
    console.log('Roles:', rolesList);

    connection.release();
  } catch (error) {
    console.error('Database Error:', error);
  } finally {
    process.exit();
  }
}

testConnection();