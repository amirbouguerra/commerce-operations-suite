const mysql = require('mysql2');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
}).promise();

async function getComprehensiveSellerData(email) {
  try {
    console.log(`Getting comprehensive data for seller: ${email}`);
    
    // First get the user record
    const [users] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) {
      console.log('No user found with this email');
      return;
    }
    
    const user = users[0];
    const userId = user.id;
    
    console.log(`\n=== USER ID: ${userId} ===`);
    console.log(`NAME: ${user.first_name} ${user.last_name}`);
    console.log(`EMAIL: ${user.email}`);
    console.log(`STATUS: ${user.status}`);
    console.log(`ROLE TYPE: ${user.role_type}`);
    console.log(`LAST LOGIN: ${user.last_login}`);
    
    // Get seller details
    const [sellerDetails] = await pool.query('SELECT * FROM seller_details WHERE user_id = ?', [userId]);
    
    console.log('\n=== SELLER DETAILS ===');
    if (sellerDetails.length > 0) {
      const seller = sellerDetails[0];
      console.log(`COMMISSION RATE: ${seller.commission_rate || 'Not set'}`);
      console.log(`TOTAL SALES: ${seller.total_sales || '$0.00'}`);
      console.log(`RATING: ${seller.rating || 'No rating yet'}`);
    } else {
      console.log('No seller details record found');
    }
    
    // Check all tables in the database to see if they reference this user
    const [tables] = await pool.query('SHOW TABLES');
    console.log('\n=== RELATED DATA IN OTHER TABLES ===');
    
    for (const tableObj of tables) {
      const tableName = Object.values(tableObj)[0];
      
      // Skip users and seller_details tables as we already checked them
      if (['users', 'seller_details'].includes(tableName)) {
        continue;
      }
      
      // Check if this table has a user_id or seller_id column
      try {
        const [columns] = await pool.query(`DESCRIBE ${tableName}`);
        const columnNames = columns.map(col => col.Field);
        
        // Check if this table references users
        const userIdColumn = columnNames.find(col => 
          col === 'user_id' || col === 'seller_id' || col === 'owner_id' || col === 'created_by'
        );
        
        if (userIdColumn) {
          // Find records for this user
          const [records] = await pool.query(
            `SELECT * FROM ${tableName} WHERE ${userIdColumn} = ?`, 
            [userId]
          );
          
          if (records.length > 0) {
            console.log(`\n--- ${tableName.toUpperCase()} (${records.length} records) ---`);
            records.forEach((record, i) => {
              // Only show first 3 records if there are many
              if (i < 3) {
                console.log(JSON.stringify(record, null, 2));
              }
            });
            if (records.length > 3) {
              console.log(`...and ${records.length - 3} more records`);
            }
          }
        }
      } catch (err) {
        // Skip if there's an error accessing this table
        continue;
      }
    }
    
  } catch (error) {
    console.error('Database Error:', error);
  } finally {
    process.exit();
  }
}

// Get comprehensive data for the seller
getComprehensiveSellerData('amir.bouguerra55@gmail.com');