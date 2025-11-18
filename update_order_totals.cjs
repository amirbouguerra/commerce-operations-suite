const mysql = require('mysql2/promise');

(async () => {
  const conn = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'seller_portal'
  });

  const updates = [
    { id: 'ORD-BB36FA', subtotal: 100.00, shipping: 0.00, total: 100.00 },
    { id: 'ORD-9F5E55', subtotal: 150.00, shipping: 0.00, total: 150.00 },
    { id: 'ORD-F131BD', subtotal: 50.00, shipping: 7.00, total: 57.00 },
    { id: 'ORD-9B4A27', subtotal: 200.00, shipping: 0.00, total: 200.00 },
    { id: 'ORD-8BF057', subtotal: 100.00, shipping: 7.00, total: 107.00 },
    { id: 'ORD-67CD6E', subtotal: 50.00, shipping: 7.00, total: 57.00 }
  ];

  for (const order of updates) {
    await conn.query(
      'UPDATE orders SET subtotal = ?, shipping_fee = ?, total_amount = ? WHERE id = ?',
      [order.subtotal, order.shipping, order.total, order.id]
    );
    console.log(`Updated ${order.id}: subtotal=${order.subtotal}, shipping=${order.shipping}, total=${order.total}`);
  }

  console.log('\nVerification:');
  const [orders] = await conn.query(
    'SELECT id, subtotal, shipping_fee, total_amount FROM orders WHERE id IN (?, ?, ?, ?, ?, ?)',
    ['ORD-BB36FA', 'ORD-9F5E55', 'ORD-F131BD', 'ORD-9B4A27', 'ORD-8BF057', 'ORD-67CD6E']
  );
  console.table(orders);

  await conn.end();
})();
