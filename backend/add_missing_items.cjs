const mysql = require('mysql2/promise');

async function addMissingOrderItems() {
  const connection = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'seller_portal'
  });

  try {
    // Get VitC product
    const [products] = await connection.query(
      "SELECT id, selling_price FROM products WHERE sku = 'CCFA' LIMIT 1"
    );

    if (products.length === 0) {
      console.error('VitC product not found!');
      return;
    }

    const vitcProduct = products[0];
    console.log('Using product:', vitcProduct);

    // Get all orders with 0 items
    const [orders] = await connection.query(`
      SELECT o.id, o.order_number, o.subtotal, o.shipping_fee, o.total_amount
      FROM orders o
      WHERE NOT EXISTS (SELECT 1 FROM order_items WHERE order_id = o.id)
      ORDER BY o.order_date DESC
    `);

    console.log(`\nFound ${orders.length} orders without items\n`);

    for (const order of orders) {
      // Calculate quantity based on subtotal
      const quantity = Math.round(parseFloat(order.subtotal) / parseFloat(vitcProduct.selling_price));
      
      if (quantity <= 0) {
        console.log(`⚠️  Skipping ${order.order_number} - calculated quantity is ${quantity}`);
        continue;
      }

      // Insert order item
      await connection.query(`
        INSERT INTO order_items (order_id, product_id, quantity, unit_price, total_price)
        VALUES (?, ?, ?, ?, ?)
      `, [
        order.id,
        vitcProduct.id,
        quantity,
        vitcProduct.selling_price,
        parseFloat(order.subtotal)
      ]);

      console.log(`✅ Added ${quantity} VitC items to ${order.order_number} (subtotal: ${order.subtotal} DZD)`);
    }

    // Verify results
    const [updated] = await connection.query(`
      SELECT o.id, o.order_number, o.subtotal, o.total_amount, 
             (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) as items_count
      FROM orders o
      ORDER BY o.order_date DESC
      LIMIT 15
    `);

    console.log('\n📊 Updated orders:');
    console.table(updated);

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await connection.end();
  }
}

addMissingOrderItems();
