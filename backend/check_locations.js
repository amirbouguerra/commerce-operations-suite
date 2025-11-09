require('dotenv').config();
const mysql = require('mysql2');

// Check seller_portal database
const db = mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: 'seller_portal'
});

console.log('Checking for location-related tables in seller_portal database...\n');

db.query('SHOW TABLES', (err, results) => {
  if (err) {
    console.error('Error:', err);
    db.end();
    return;
  }

  console.log('📋 All tables in seller_portal:');
  results.forEach(table => {
    const tableName = Object.values(table)[0];
    console.log(`  - ${tableName}`);
  });

  // Check for location-related tables
  const locationTables = results.filter(table => {
    const name = Object.values(table)[0].toLowerCase();
    return name.includes('country') || name.includes('state') || 
           name.includes('city') || name.includes('location') ||
           name.includes('province') || name.includes('region');
  });

  console.log('\n🌍 Location-related tables:');
  if (locationTables.length === 0) {
    console.log('  ❌ No location tables found');
  } else {
    locationTables.forEach(table => {
      console.log(`  ✅ ${Object.values(table)[0]}`);
    });
  }

  db.end();
});
