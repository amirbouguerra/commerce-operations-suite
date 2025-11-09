const mysql = require('mysql2');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
}).promise();

async function inspectDatabase() {
  try {
    // Test database connection
    const connection = await pool.getConnection();
    console.log('Successfully connected to database:', process.env.DB_DATABASE);
    console.log('Host:', process.env.DB_HOST);
    console.log('User:', process.env.DB_USER);

    // List all tables
    console.log('\n--- DATABASE TABLES ---');
    const [tables] = await pool.query('SHOW TABLES');
    console.log('Tables:', tables.map(t => Object.values(t)[0]).join(', '));

    // Get detailed information about each table
    console.log('\n--- TABLE STRUCTURES ---');
    for (const tableObj of tables) {
      const tableName = Object.values(tableObj)[0];
      console.log(`\n-- Table: ${tableName} --`);
      
      // Get column information
      const [columns] = await pool.query(`DESCRIBE ${tableName}`);
      console.log('Columns:');
      columns.forEach(col => {
        console.log(`  ${col.Field}: ${col.Type} ${col.Null === 'YES' ? 'NULL' : 'NOT NULL'} ${col.Key === 'PRI' ? 'PRIMARY KEY' : ''} ${col.Default ? `DEFAULT '${col.Default}'` : ''}`);
      });
      
      // Get sample data (first 3 rows)
      const [rows] = await pool.query(`SELECT * FROM ${tableName} LIMIT 3`);
      console.log(`Sample data (${rows.length} rows):`);
      if (rows.length > 0) {
        console.log(JSON.stringify(rows, null, 2));
      } else {
        console.log('  No data');
      }
      
      // Get row count
      const [countResult] = await pool.query(`SELECT COUNT(*) as count FROM ${tableName}`);
      console.log(`Total rows: ${countResult[0].count}`);
    }

    connection.release();
  } catch (error) {
    console.error('Database Error:', error);
  } finally {
    process.exit();
  }
}

inspectDatabase();