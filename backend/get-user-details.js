const mysql = require('mysql2');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
}).promise();

async function getUserDetails(email) {
  try {
    // Get user data
    console.log(`Fetching user details for: ${email}`);
    const [user] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    
    if (user.length === 0) {
      console.log('No user found with this email');
      return;
    }
    
    console.log('\n--- USER DETAILS ---');
    console.log(JSON.stringify(user[0], null, 2));
    
    // Get role information
    const [role] = await pool.query('SELECT * FROM roles WHERE id = ?', [user[0].role_id]);
    console.log('\n--- ROLE DETAILS ---');
    console.log(JSON.stringify(role[0], null, 2));
    
    // Get role-specific details
    const roleType = user[0].role_type || role[0].name;
    
    if (roleType === 'seller') {
      const [sellerDetails] = await pool.query(
        'SELECT * FROM seller_details WHERE user_id = ?', 
        [user[0].id]
      );
      
      console.log('\n--- SELLER DETAILS ---');
      if (sellerDetails.length > 0) {
        console.log(JSON.stringify(sellerDetails[0], null, 2));
      } else {
        console.log('No seller details found');
      }
    }
    
    // Get permissions
    const [permissions] = await pool.query(`
      SELECT p.* 
      FROM permissions p
      JOIN role_permissions rp ON p.id = rp.permission_id
      WHERE rp.role_id = ?
    `, [user[0].role_id]);
    
    console.log('\n--- USER PERMISSIONS ---');
    console.log(JSON.stringify(permissions, null, 2));
    
  } catch (error) {
    console.error('Database Error:', error);
  } finally {
    process.exit();
  }
}

// Get user details for the specified email
getUserDetails('amir.bouguerra55@gmail.com');