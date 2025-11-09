const mysql = require('mysql2/promise');
const fs = require('fs').promises;
const path = require('path');

async function createLocationsDatabase() {
  let connection;
  
  try {
    // Create connection
    connection = await mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: '',
      database: 'seller_portal',
      multipleStatements: true
    });

    console.log('📡 Connected to database...\n');

    // Read SQL file
    const sqlPath = path.join(__dirname, '..', 'create_locations.sql');
    const sqlContent = await fs.readFile(sqlPath, 'utf8');

    console.log('📝 Executing SQL script...\n');

    // Execute the SQL
    const [results] = await connection.query(sqlContent);
    
    console.log('✅ Location tables created successfully!\n');

    // Verify the data
    console.log('🔍 Verifying data...\n');

    const [countries] = await connection.query('SELECT * FROM countries');
    console.log(`✅ Countries: ${countries.length} row(s)`);
    countries.forEach(c => console.log(`   - ${c.name} (${c.code})`));

    const [states] = await connection.query('SELECT COUNT(*) as count FROM states');
    console.log(`\n✅ States: ${states[0].count} row(s)`);

    const [cities] = await connection.query('SELECT COUNT(*) as count FROM cities');
    console.log(`✅ Cities: ${cities[0].count} row(s)`);

    // Show sample cities
    const [sampleCities] = await connection.query(`
      SELECT c.name as city, s.name as state 
      FROM cities c 
      JOIN states s ON c.state_id = s.id 
      LIMIT 10
    `);
    console.log('\n📍 Sample cities:');
    sampleCities.forEach(row => console.log(`   - ${row.city}, ${row.state}`));

    console.log('\n🎉 Location database setup complete!');

  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

createLocationsDatabase();
