const mysql = require('mysql2');
require('dotenv').config();

const conn = mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: 'seller_portal'
});

console.log('Checking current database structure...\n');

conn.connect(err => {
  if(err) {
    console.log('❌ DATABASE CONNECTION ERROR:', err.message);
    process.exit(1);
  }

  conn.query('DESCRIBE webhook_subscriptions', (err, results) => {
    if(err) {
      console.log('❌ ERROR:', err.message);
      conn.end();
      process.exit(1);
    }

    console.log('=== Current webhook_subscriptions columns ===');
    const columns = {};
    results.forEach(row => {
      console.log(`${row.Field.padEnd(30)} ${row.Type}`);
      columns[row.Field] = row.Type;
    });

    console.log('\n=== Checking what needs to be added ===');
    
    const neededColumns = {
      'webhook_type': 'enum',
      'custom_payload_schema': 'json',
      'auth_method': 'enum',
      'auth_secret': 'varchar',
      'http_method': 'enum'
    };

    const missing = [];
    Object.keys(neededColumns).forEach(col => {
      if (!columns[col]) {
        missing.push(col);
        console.log(`❌ Missing: ${col}`);
      } else {
        console.log(`✓ Already exists: ${col}`);
      }
    });

    if (missing.length === 0) {
      console.log('\n✅ ALL COLUMNS ALREADY EXIST! No migration needed.');
    } else {
      console.log(`\n⚠ Need to add ${missing.length} columns:`, missing.join(', '));
      console.log('\nRun: node run-migration.js');
    }

    conn.end();
  });
});
