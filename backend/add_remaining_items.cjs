const mysql = require('mysql2/promise');

async function addRemainingItems() {
  const conn = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'seller_portal'
  });

  try {
    const [product] = await conn.query("SELECT id, selling_price FROM products WHERE sku = 'CCFA'");
    const vitcProduct = product[0];

    const [orders] = await conn.query(`
      SELECT o.id, o.order_number, o.subtotal 
      FROM orders o 
      WHERE NOT EXISTS (SELECT 1 FROM order_items WHERE order_id = o.id)
    `);

    console.log(`Adding items to ${orders.length} remaining orders:\n`);

    for (const order of orders) {
      await conn.query(
        'INSERT INTO order_items (order_id, product_id, quantity, unit_price, total_price) VALUES (?, ?, ?, ?, ?)',
        [order.id, vitcProduct.id, 1, vitcProduct.selling_price, vitcProduct.selling_price]
      );
      console.log(`✅ Added 1 VitC to ${order.order_number} (subtotal was ${order.subtotal})`);
    }

    const [final] = await conn.query(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN EXISTS (SELECT 1 FROM order_items WHERE order_id = o.id) THEN 1 ELSE 0 END) as with_items
      FROM orders o
    `);

    console.log(`\n📊 Final count: ${final[0].with_items}/${final[0].total} orders have items`);

  } finally {
    await conn.end();
  }
}

addRemainingItems();
