const mysql = require('mysql2');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
}).promise();

async function checkLastLogin(email) {
  try {
    console.log(`Checking current last_login timestamp for user: ${email}`);
    
    // Query user data focusing on last_login
    const [users] = await pool.query(
      'SELECT id, email, first_name, last_name, last_login, DATE_FORMAT(last_login, "%Y-%m-%d %H:%i:%s") AS formatted_last_login FROM users WHERE email = ?', 
      [email]
    );
    
    if (users.length === 0) {
      console.log('No user found with this email');
      return;
    }
    
    const user = users[0];
    
    console.log('CURRENT USER DATA:');
    console.log('------------------');
    console.log(`User ID: ${user.id}`);
    console.log(`Name: ${user.first_name} ${user.last_name}`);
    console.log(`Email: ${user.email}`);
    console.log(`Last Login (ISO): ${user.last_login}`);
    console.log(`Last Login (Formatted): ${user.formatted_last_login}`);
    console.log(`Last Login (JS Date): ${new Date(user.last_login).toString()}`);
    console.log(`Current Time Now: ${new Date().toString()}`);
    
  } catch (error) {
    console.error('Database Error:', error);
  } finally {
    process.exit();
  }
}

// Check last_login for the specified user
checkLastLogin('amir.bouguerra55@gmail.com');