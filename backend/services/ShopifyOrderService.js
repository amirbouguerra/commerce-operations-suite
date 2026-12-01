/**
 * Shopify Order Service
 * Handles syncing Shopify orders to the database
 */

class ShopifyOrderService {
  constructor(db) {
    this.db = db;
  }

  /**
   * Main method to process and save Shopify order
   */
  async processOrder(payload, shopId) {
    const connection = await this.db.getConnection();
    
    try {
      await connection.beginTransaction();
      
      // Disable FK checks to allow inserting order_items before order commit
      await connection.query('SET FOREIGN_KEY_CHECKS = 0');

      console.log(`\n🔄 Processing order #${payload.order_number}...`);

      // Step 1: Check for duplicate order
      const isDuplicate = await this.checkDuplicate(payload.id, connection);
      if (isDuplicate) {
        await connection.rollback();
        return { success: false, message: 'Duplicate order', duplicate: true };
      }

      // Step 2: Get shop details and seller_id
      const shop = await this.getShopDetails(shopId, connection);
      if (!shop) {
        throw new Error(`Shop ${shopId} not found`);
      }

      // Step 3: Sync or create customer
      const customerId = await this.syncCustomer(payload.customer, payload.shipping_address, connection);
      console.log(`✅ Customer ID: ${customerId}`);

      // Step 4: Sync shipping address
      const addressId = await this.syncAddress(payload.shipping_address, customerId, connection);
      console.log(`✅ Address ID: ${addressId}`);

      // Step 5: Create order
      const orderId = await this.createOrder(payload, shopId, shop.seller_id, customerId, addressId, connection);
      console.log(`✅ Order ID: ${orderId}`);

      // Step 6: Create order items
      const itemsCount = await this.createOrderItems(orderId, payload.line_items, shopId, connection);
      console.log(`✅ Order items: ${itemsCount} items created`);

      // Re-enable FK checks before commit
      await connection.query('SET FOREIGN_KEY_CHECKS = 1');
      
      await connection.commit();
      console.log(`✅ Order #${payload.order_number} processed successfully\n`);

      return {
        success: true,
        orderId,
        orderNumber: payload.order_number,
        customerId,
        itemsCount
      };

    } catch (error) {
      // Re-enable FK checks before rollback
      try {
        await connection.query('SET FOREIGN_KEY_CHECKS = 1');
      } catch (fkError) {
        console.error('⚠️ Failed to re-enable FK checks:', fkError.message);
      }
      
      await connection.rollback();
      console.error(`❌ Order processing failed:`, error.message);
      throw error;
    } finally {
      connection.release();
    }
  }

  /**
   * Check if order already exists by Shopify order ID
   */
  async checkDuplicate(shopifyOrderId, connection) {
    const [existing] = await connection.query(
      'SELECT id, order_number FROM orders WHERE shopify_order_id = ? LIMIT 1',
      [shopifyOrderId]
    );

    if (existing && existing.length > 0) {
      console.log(`⚠️ DUPLICATE: Order already exists (${existing[0].order_number})`);
      return true;
    }

    return false;
  }

  /**
   * Get shop details including seller_id
   */
  async getShopDetails(shopId, connection) {
    const [shops] = await connection.query(
      'SELECT id, seller_id, name FROM shops WHERE id = ? LIMIT 1',
      [shopId]
    );

    return shops && shops.length > 0 ? shops[0] : null;
  }

  /**
   * Sync customer - create or update
   */
  async syncCustomer(customerData, shippingAddress, connection) {
    if (!customerData) {
      throw new Error('Customer data is required');
    }

    const shopifyCustomerId = customerData.id;
    const email = customerData.email;
    
    // Use ONLY shipping address name - that's what customer entered for THIS order
    let firstName = '';
    let lastName = '';
    
    if (shippingAddress?.name) {
      const nameParts = shippingAddress.name.trim().split(' ');
      if (nameParts.length > 1) {
        firstName = nameParts[0];
        lastName = nameParts.slice(1).join(' ');
      } else {
        lastName = shippingAddress.name;
      }
    }
    
    const name = `${firstName} ${lastName}`.trim() || email || 'N/A';
    const phone = shippingAddress?.phone || customerData.phone || '';

    // Check if customer exists by Shopify customer ID
    const [existing] = await connection.query(
      'SELECT id FROM customers WHERE shopify_customer_id = ? LIMIT 1',
      [shopifyCustomerId]
    );

    if (existing && existing.length > 0) {
      // Update existing customer
      await connection.query(
        `UPDATE customers SET
          name = ?,
          first_name = ?,
          last_name = ?,
          email = ?,
          phone = ?,
          updated_at = NOW()
         WHERE id = ?`,
        [name, firstName, lastName, email, phone, existing[0].id]
      );
      return existing[0].id;
    } else {
      // Create new customer
      const [result] = await connection.query(
        `INSERT INTO customers (shopify_customer_id, name, first_name, last_name, email, phone, created_at)
         VALUES (?, ?, ?, ?, ?, ?, NOW())`,
        [shopifyCustomerId, name, firstName, lastName, email, phone]
      );
      return result.insertId;
    }
  }

  /**
   * Sync shipping address
   */
  async syncAddress(addressData, customerId, connection) {
    if (!addressData || !customerId) {
      throw new Error('Address data and customer ID are required');
    }

    const address1 = addressData.address1 || '';
    const address2 = addressData.address2 || '';
    const city = addressData.city || '';
    const state = addressData.province || '';
    const zip = addressData.zip || '';
    const country = addressData.country || 'Algeria';
    const phone = addressData.phone || '';

    // Check if similar address exists
    const [existing] = await connection.query(
      `SELECT id FROM customer_addresses 
       WHERE customer_id = ? 
       AND address_line1 = ? 
       AND city = ?
       LIMIT 1`,
      [customerId, address1, city]
    );

    if (existing && existing.length > 0) {
      return existing[0].id;
    }

    // Create new address
    const [result] = await connection.query(
      `INSERT INTO customer_addresses 
       (customer_id, address_line1, address_line2, city, state, postal_code, country, phone, is_default, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, NOW())`,
      [customerId, address1, address2, city, state, zip, country, phone]
    );

    return result.insertId;
  }

  /**
   * Generate unique order ID
   */
  generateOrderId() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let id = 'ORD-';
    for (let i = 0; i < 6; i++) {
      id += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return id;
  }

  /**
   * Create order record
   */
  async createOrder(payload, shopId, sellerId, customerId, addressId, connection) {
    const orderId = this.generateOrderId();
    
    // Generate order number in format: YYYYMMDD-XXXX
    const today = new Date();
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
    
    // Get count of orders today for this shop
    const [todayOrders] = await connection.query(
      `SELECT COUNT(*) as count FROM orders 
       WHERE shop_id = ? 
       AND DATE(order_date) = CURDATE()`,
      [shopId]
    );
    
    const orderSequence = (todayOrders[0].count + 1).toString().padStart(4, '0');
    const orderNumber = `${dateStr}-${orderSequence}`;

    // Map Shopify fulfillment status to our status
    let status = 'pending';
    if (payload.financial_status === 'paid') {
      status = 'confirmed';
    }
    if (payload.fulfillment_status === 'fulfilled') {
      status = 'delivered';
    }
    if (payload.cancelled_at) {
      status = 'cancelled';
    }

    await connection.query(
      `INSERT INTO orders (
        id, order_number, shop_id, seller_id, customer_id, address_id,
        shopify_order_id, shopify_order_number,
        subtotal, shipping_fee, total_amount,
        status, notes,
        order_date, shopify_synced_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [
        orderId,
        orderNumber,
        shopId,
        sellerId,
        customerId,
        addressId,
        payload.id,
        payload.order_number || payload.number,
        parseFloat(payload.subtotal_price) || 0,
        parseFloat(payload.total_shipping_price_set?.shop_money?.amount || 0),
        parseFloat(payload.total_price) || 0,
        status,
        payload.note || null,
        new Date(payload.created_at)
      ]
    );

    console.log(`✅ Order inserted: ${orderId} (${orderNumber})`);

    return orderId;
  }

  /**
   * Create order items
   */
  async createOrderItems(orderId, lineItems, shopId, connection) {
    if (!lineItems || lineItems.length === 0) {
      return 0;
    }

    console.log(`\n🔍 DEBUG: createOrderItems called with orderId = ${orderId}`);

    let itemsCreated = 0;

    for (const item of lineItems) {
      console.log(`\n  📦 Processing item: ${item.title} (SKU: ${item.sku})`);
      
      // Find product by SKU
      const product = await this.findProductBySKU(item.sku, shopId, connection);
      
      if (!product) {
        console.log(`  ⚠️ Product not found for SKU: ${item.sku} - skipping item`);
        continue;
      }

      console.log(`  ✅ Found product: ${product.id} (${product.name})`);

      const unitPrice = parseFloat(item.price) || 0;
      const quantity = parseInt(item.quantity) || 1;
      const totalPrice = unitPrice * quantity;

      // Note: variant_id is set to NULL because Shopify variant IDs don't match our product_variants table
      // In the future, we can create a mapping between Shopify variant IDs and local variant IDs
      
      console.log(`  💾 Inserting order item: order_id=${orderId}, product_id=${product.id}, qty=${quantity}`);
      
      await connection.query(
        `INSERT INTO order_items (
          order_id, product_id, variant_id, quantity, unit_price, total_price, status, created_at
        ) VALUES (?, ?, NULL, ?, ?, ?, 'confirmed', NOW())`,
        [
          orderId,
          product.id,
          quantity,
          unitPrice,
          totalPrice
        ]
      );

      console.log(`  ✅ Order item inserted successfully`);
      itemsCreated++;
    }

    return itemsCreated;
  }

  /**
   * Find product by SKU
   */
  async findProductBySKU(sku, shopId, connection) {
    if (!sku) return null;

    const [products] = await connection.query(
      `SELECT id, name, sku FROM products 
       WHERE sku = ? AND shop_id = ? 
       LIMIT 1`,
      [sku, shopId]
    );

    return products && products.length > 0 ? products[0] : null;
  }
}

module.exports = ShopifyOrderService;
