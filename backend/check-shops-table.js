const mysql = require('mysql2/promise');
require('dotenv').config();

async function checkShopsTable() {
  const connection = await mysql.createConnection({
    host: process.env.SELLER_DB_HOST || 'localhost',
    user: process.env.SELLER_DB_USER || 'root',
    password: process.env.SELLER_DB_PASSWORD || '',
    database: process.env.SELLER_DB_NAME || 'seller_portal'
  });

  try {
    // Check table structure
    const [columns] = await connection.query('DESCRIBE shops');
    console.log('\n=== SHOPS TABLE STRUCTURE ===');
    columns.forEach(col => {
      console.log(`${col.Field}: ${col.Type} - NULL: ${col.Null} - Default: ${col.Default}`);
    });

    // Check for any NOT NULL fields without defaults
    console.log('\n=== REQUIRED FIELDS (NOT NULL without defaults) ===');
    const required = columns.filter(col => col.Null === 'NO' && col.Default === null && col.Extra !== 'auto_increment');
    required.forEach(col => {
      console.log(`- ${col.Field} (${col.Type})`);
    });

  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await connection.end();
  }
}

checkShopsTable();
