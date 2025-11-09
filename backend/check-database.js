const mysql = require('mysql2/promise');
require('dotenv').config();

async function checkDatabase() {
  let connection;
  
  try {
    console.log('='.repeat(80));
    console.log('DATABASE STRUCTURE ANALYSIS');
    console.log('='.repeat(80));
    
    // Connect to main database
    connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_DATABASE,
    });
    
    console.log('\n✓ Connected to database:', process.env.DB_DATABASE);
    console.log('-'.repeat(80));
    
    // Get all tables
    const [tables] = await connection.query('SHOW TABLES');
    console.log(`\n📊 Found ${tables.length} tables:\n`);
    
    for (const tableRow of tables) {
      const tableName = Object.values(tableRow)[0];
      console.log(`\n${'='.repeat(80)}`);
      console.log(`TABLE: ${tableName}`);
      console.log('='.repeat(80));
      
      // Get table structure
      const [columns] = await connection.query(`DESCRIBE ${tableName}`);
      
      console.log('\nColumns:');
      console.log('-'.repeat(80));
      columns.forEach(col => {
        const nullable = col.Null === 'YES' ? 'NULL' : 'NOT NULL';
        const key = col.Key ? ` [${col.Key}]` : '';
        const extra = col.Extra ? ` (${col.Extra})` : '';
        const defaultVal = col.Default !== null ? ` DEFAULT: ${col.Default}` : '';
        console.log(`  ${col.Field.padEnd(30)} ${col.Type.padEnd(20)} ${nullable.padEnd(10)}${key}${extra}${defaultVal}`);
      });
      
      // Get row count
      const [countResult] = await connection.query(`SELECT COUNT(*) as count FROM ${tableName}`);
      console.log(`\n📈 Total Records: ${countResult[0].count}`);
      
      // Get foreign keys
      const [foreignKeys] = await connection.query(`
        SELECT 
          CONSTRAINT_NAME,
          COLUMN_NAME,
          REFERENCED_TABLE_NAME,
          REFERENCED_COLUMN_NAME
        FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
        WHERE TABLE_SCHEMA = ? 
        AND TABLE_NAME = ?
        AND REFERENCED_TABLE_NAME IS NOT NULL
      `, [process.env.DB_DATABASE, tableName]);
      
      if (foreignKeys.length > 0) {
        console.log('\n🔗 Foreign Keys:');
        console.log('-'.repeat(80));
        foreignKeys.forEach(fk => {
          console.log(`  ${fk.COLUMN_NAME} -> ${fk.REFERENCED_TABLE_NAME}(${fk.REFERENCED_COLUMN_NAME})`);
        });
      }
      
      // Get indexes
      const [indexes] = await connection.query(`SHOW INDEX FROM ${tableName}`);
      const indexGroups = {};
      indexes.forEach(idx => {
        if (!indexGroups[idx.Key_name]) {
          indexGroups[idx.Key_name] = [];
        }
        indexGroups[idx.Key_name].push(idx.Column_name);
      });
      
      if (Object.keys(indexGroups).length > 0) {
        console.log('\n📑 Indexes:');
        console.log('-'.repeat(80));
        Object.entries(indexGroups).forEach(([name, columns]) => {
          console.log(`  ${name}: (${columns.join(', ')})`);
        });
      }
      
      // Show sample data (first 3 rows)
      const [sampleData] = await connection.query(`SELECT * FROM ${tableName} LIMIT 3`);
      if (sampleData.length > 0) {
        console.log('\n📋 Sample Data (first 3 rows):');
        console.log('-'.repeat(80));
        sampleData.forEach((row, idx) => {
          console.log(`\n  Row ${idx + 1}:`, JSON.stringify(row, null, 2));
        });
      }
    }
    
    // Check seller portal database if exists
    console.log('\n\n' + '='.repeat(80));
    console.log('CHECKING SELLER PORTAL DATABASE');
    console.log('='.repeat(80));
    
    try {
      const sellerConnection = await mysql.createConnection({
        host: process.env.SELLER_DB_HOST,
        user: process.env.SELLER_DB_USER,
        password: process.env.SELLER_DB_PASSWORD,
        database: process.env.SELLER_DB_NAME,
      });
      
      console.log('\n✓ Connected to seller database:', process.env.SELLER_DB_NAME);
      
      const [sellerTables] = await sellerConnection.query('SHOW TABLES');
      console.log(`\n📊 Found ${sellerTables.length} tables in seller portal:\n`);
      
      for (const tableRow of sellerTables) {
        const tableName = Object.values(tableRow)[0];
        console.log(`\n${'='.repeat(80)}`);
        console.log(`TABLE: ${tableName}`);
        console.log('='.repeat(80));
        
        const [columns] = await sellerConnection.query(`DESCRIBE ${tableName}`);
        console.log('\nColumns:');
        console.log('-'.repeat(80));
        columns.forEach(col => {
          const nullable = col.Null === 'YES' ? 'NULL' : 'NOT NULL';
          const key = col.Key ? ` [${col.Key}]` : '';
          const extra = col.Extra ? ` (${col.Extra})` : '';
          console.log(`  ${col.Field.padEnd(30)} ${col.Type.padEnd(20)} ${nullable.padEnd(10)}${key}${extra}`);
        });
        
        const [countResult] = await sellerConnection.query(`SELECT COUNT(*) as count FROM ${tableName}`);
        console.log(`\n📈 Total Records: ${countResult[0].count}`);
      }
      
      await sellerConnection.end();
    } catch (sellerError) {
      console.log('\n⚠️  Seller portal database not accessible or not configured');
      console.log('   Error:', sellerError.message);
    }
    
    console.log('\n\n' + '='.repeat(80));
    console.log('DATABASE ANALYSIS COMPLETE');
    console.log('='.repeat(80));
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

checkDatabase();
