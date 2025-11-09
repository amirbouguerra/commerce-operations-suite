const mysql = require('mysql2');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
}).promise();

async function getSellerRelatedTables() {
  try {
    // Check for tables that might contain seller information
    console.log('Looking for seller-related tables...');
    
    // Look for tables with seller in the name
    const [sellerTables] = await pool.query(`
      SHOW TABLES LIKE '%seller%'
    `);
    
    console.log('\n--- SELLER-RELATED TABLES ---');
    console.log(sellerTables.map(t => Object.values(t)[0]).join(', '));
    
    // Get sales or orders related information if it exists
    const [tables] = await pool.query('SHOW TABLES');
    const allTables = tables.map(t => Object.values(t)[0]);
    
    // Check for orders table
    if (allTables.includes('orders')) {
      const [orders] = await pool.query('SELECT * FROM orders WHERE seller_id = ? LIMIT 5', [2]);
      console.log('\n--- RECENT ORDERS ---');
      console.log(JSON.stringify(orders, null, 2));
    } else {
      console.log('\nNo orders table found');
    }
    
    // Check for products table
    if (allTables.includes('products')) {
      const [products] = await pool.query('SELECT * FROM products WHERE seller_id = ? LIMIT 5', [2]);
      console.log('\n--- SELLER PRODUCTS ---');
      console.log(JSON.stringify(products, null, 2));
    } else {
      console.log('\nNo products table found');
    }
    
    // Check for teams or membership in teams
    if (allTables.includes('team_members')) {
      const [teamMemberships] = await pool.query('SELECT * FROM team_members WHERE user_id = ?', [2]);
      console.log('\n--- TEAM MEMBERSHIPS ---');
      console.log(JSON.stringify(teamMemberships, null, 2));
    } else {
      console.log('\nNo team memberships found');
    }
    
  } catch (error) {
    console.error('Database Error:', error);
  } finally {
    process.exit();
  }
}

// Get seller-related tables and data
getSellerRelatedTables();