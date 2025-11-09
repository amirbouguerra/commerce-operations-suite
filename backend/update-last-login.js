const mysql = require('mysql2');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
}).promise();

async function updateLastLogin(email) {
  try {
    console.log(`Updating last_login for user: ${email}`);
    
    // Get current timestamp
    const now = new Date();
    
    // Update the last_login field
    const [result] = await pool.query(
      'UPDATE users SET last_login = ? WHERE email = ?', 
      [now, email]
    );
    
    if (result.affectedRows > 0) {
      console.log(`Last login timestamp updated to: ${now}`);
      
      // Verify the update
      const [user] = await pool.query(
        'SELECT id, email, first_name, last_name, last_login FROM users WHERE email = ?', 
        [email]
      );
      
      console.log('Updated user data:');
      console.log(JSON.stringify(user[0], null, 2));
    } else {
      console.log('No user found with this email');
    }
    
  } catch (error) {
    console.error('Database Error:', error);
  } finally {
    process.exit();
  }
}

// Update last_login for the specified user
updateLastLogin('amir.bouguerra55@gmail.com');