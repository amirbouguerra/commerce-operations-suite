const mysql = require('mysql2');
const fs = require('fs');
const path = require('path');

const connection = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'seller_portal',
  multipleStatements: true
});

connection.connect((err) => {
  if (err) {
    console.error('Connection error:', err);
    process.exit(1);
  }
  
  console.log('Connected to database');
  
  const sqlPath = path.join(__dirname, '..', 'update_shops_simple.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');
  
  connection.query(sql, (err, results) => {
    if (err) {
      console.error('Error updating table:', err);
      connection.end();
      process.exit(1);
    }
    
    console.log('✓ Shops table updated successfully!');
    console.log(results[results.length - 1]);
    connection.end();
  });
});
