const mysql = require('mysql2/promise');

(async () => {
  const conn = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'seller_portal'
  });
  
  const [shops] = await conn.execute('SELECT * FROM shops LIMIT 5');
  console.log('\nAvailable shops:');
  shops.forEach(s => console.log(`  ${s.id} - ${JSON.stringify(s)}`));
  console.log('');
  
  await conn.end();
})();
