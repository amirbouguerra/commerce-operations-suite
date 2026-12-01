// Orders API Routes - Modular Architecture
const express = require('express');
const router = express.Router();
const mysql = require('mysql2');
const authenticateToken = require('../middleware/auth');

// Create database pool (move this to a shared config file later)
const db = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'seller_portal',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// GET /api/orders - Fetch all orders with filters
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { shopId, status, searchTerm, dateFrom, dateTo, page = 1, limit = 20 } = req.query;
    const userId = req.user.userId || req.user.id;
    
    console.log('📦 Orders API - GET /', {
      shopId,
      status,
      userId,
      user: req.user
    });
    // Build query conditions
    const conditions = [];
    const params = [];
    
    // Filter by shop
    if (shopId) {
      conditions.push('o.shop_id = ?');
      params.push(shopId);
    }
    
    // Filter by user's shops only
    conditions.push('o.seller_id = ?');
    params.push(userId);
    
    // Filter by status
    if (status && status !== 'all') {
      conditions.push('o.status = ?');
      params.push(status);
    }
    
    // Filter by search term (order number or customer name)
    if (searchTerm) {
      conditions.push('(o.order_number LIKE ? OR c.name LIKE ? OR c.phone LIKE ?)');
      const searchPattern = `%${searchTerm}%`;
      params.push(searchPattern, searchPattern, searchPattern);
    }
    
    // Filter by date range
    if (dateFrom) {
      conditions.push('DATE(o.order_date) >= ?');
      params.push(dateFrom);
    }
    if (dateTo) {
      conditions.push('DATE(o.order_date) <= ?');
      params.push(dateTo);
    }
    
    const whereClause = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';
    
    // Get total count for pagination
    const countQuery = `
      SELECT COUNT(*) as total
      FROM orders o
      JOIN customers c ON o.customer_id = c.id
      ${whereClause}
    `;
    
    const [countResult] = await db.promise().query(countQuery, params);
    const totalOrders = countResult[0].total;
    
    // Calculate pagination
    const offset = (page - 1) * limit;
    
    // Fetch orders with customer and address details
    const ordersQuery = `
      SELECT 
        o.id,
        o.order_number,
        o.shop_id,
        o.status,
        o.order_date,
        o.subtotal,
        o.shipping_fee,
        o.total_amount,
        o.notes,
        o.created_at,
        o.updated_at,
        c.id as customer_id,
        c.name as customer_name,
        c.first_name,
        c.last_name,
        c.email as customer_email,
        c.phone as customer_phone,
        c.gender,
        c.date_of_birth,
        ca.address_line1,
        ca.address_line2,
        ca.city,
        ca.state,
        ca.postal_code,
        ca.country,
        (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) as items_count
      FROM orders o
      JOIN customers c ON o.customer_id = c.id
      LEFT JOIN customer_addresses ca ON o.address_id = ca.id
      ${whereClause}
      ORDER BY o.order_date DESC, o.created_at DESC
      LIMIT ? OFFSET ?
    `;
    
    params.push(parseInt(limit), parseInt(offset));
    
    const [orders] = await db.promise().query(ordersQuery, params);
    
    // Get statistics
    const statsQuery = `
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) as confirmed,
        SUM(CASE WHEN status = 'shipped' THEN 1 ELSE 0 END) as shipped,
        SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) as delivered,
        SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled,
        SUM(CASE WHEN status = 'returned' THEN 1 ELSE 0 END) as returned,
        ROUND(SUM(total_amount), 2) as total_revenue
      FROM orders o
      WHERE o.seller_id = ? ${shopId ? 'AND o.shop_id = ?' : ''}
    `;
    
    const statsParams = shopId ? [userId, shopId] : [userId];
    const [stats] = await db.promise().query(statsQuery, statsParams);
    
    console.log('📦 Orders API - Sending response:', {
      ordersCount: orders.length,
      totalOrders,
      stats: stats[0]
    });
    
    res.json({
      success: true,
      data: {
        orders,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: totalOrders,
          pages: Math.ceil(totalOrders / limit)
        },
        stats: stats[0]
      }
    });
    
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch orders',
      error: error.message
    });
  }
});

// GET /api/orders/:id - Fetch single order with details
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId || req.user.id;
    
    // Fetch order details
    const orderQuery = `
      SELECT 
        o.*,
        o.shopify_order_id,
        o.shopify_order_number,
        o.shopify_synced_at,
        c.name as customer_name,
        c.first_name,
        c.last_name,
        c.email as customer_email,
        c.phone as customer_phone,
        ca.address_line1,
        ca.address_line2,
        ca.city,
        ca.state,
        ca.postal_code,
        ca.country,
        ca.phone as address_phone,
        s.name as shop_name
      FROM orders o
      JOIN customers c ON o.customer_id = c.id
      LEFT JOIN customer_addresses ca ON o.address_id = ca.id
      LEFT JOIN shops s ON o.shop_id = s.id
      WHERE o.id = ? AND o.seller_id = ?
    `;
    
    const [orderResult] = await db.promise().query(orderQuery, [id, userId]);
    
    if (orderResult.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }
    
    const order = orderResult[0];
    
    // Fetch order items with product details
    const itemsQuery = `
      SELECT 
        oi.id,
        oi.quantity,
        oi.unit_price,
        oi.total_price,
        p.id as product_id,
        p.name as product_name,
        p.sku,
        p.selling_price
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
      WHERE oi.order_id = ?
    `;
    
    const [items] = await db.promise().query(itemsQuery, [id]);
    
    // Fetch order status history
    const historyQuery = `
      SELECT 
        id,
        status,
        changed_by,
        changed_at,
        notes
      FROM order_status_history
      WHERE order_id = ?
      ORDER BY changed_at ASC
    `;
    
    const [history] = await db.promise().query(historyQuery, [id]);
    
    res.json({
      success: true,
      data: {
        order,
        items,
        history
      }
    });
    
  } catch (error) {
    console.error('Error fetching order details:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch order details',
      error: error.message
    });
  }
});

// PUT /api/orders/:id/status - Update order status
router.put('/:id/status', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;
    const userId = req.user.userId || req.user.id;
    
    // Validate status
    const validStatuses = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled', 'returned'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status value'
      });
    }
    
    // Get current order status
    const [currentOrder] = await db.promise().query(
      'SELECT status, seller_id FROM orders WHERE id = ?',
      [id]
    );
    
    if (currentOrder.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }
    
    if (currentOrder[0].seller_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this order'
      });
    }
    
    const oldStatus = currentOrder[0].status;
    
    // Update order status
    await db.promise().query(
      'UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, id]
    );
    
    // Log status change in history
    await db.promise().query(
      'INSERT INTO order_status_history (order_id, status, changed_by, notes) VALUES (?, ?, ?, ?)',
      [id, status, userId, notes || null]
    );
    
    res.json({
      success: true,
      message: 'Order status updated successfully',
      data: {
        id,
        oldStatus,
        newStatus: status
      }
    });
    
  } catch (error) {
    console.error('Error updating order status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update order status',
      error: error.message
    });
  }
});

// PUT /api/orders/:id - Update order details
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId || req.user.id;
    const {
      customer_name,
      customer_email,
      customer_phone,
      shipping_address,
      shipping_city,
      shipping_state,
      shipping_zip,
      shipping_country,
      status,
      notes,
      tracking_number
    } = req.body;
    
    // Check if order exists and belongs to user
    const [order] = await db.promise().query(
      'SELECT o.seller_id, o.customer_id, o.address_id, o.status as current_status FROM orders o WHERE o.id = ?',
      [id]
    );
    
    if (order.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }
    
    if (order[0].seller_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this order'
      });
    }
    
    const customerId = order[0].customer_id;
    const addressId = order[0].address_id;
    
    // Update customer information if provided
    if (customer_name || customer_email || customer_phone) {
      const customerUpdates = [];
      const customerParams = [];
      
      if (customer_name !== undefined) {
        customerUpdates.push('name = ?');
        customerParams.push(customer_name);
      }
      if (customer_email !== undefined) {
        customerUpdates.push('email = ?');
        customerParams.push(customer_email);
      }
      if (customer_phone !== undefined) {
        customerUpdates.push('phone = ?');
        customerParams.push(customer_phone);
      }
      
      if (customerUpdates.length > 0) {
        customerUpdates.push('updated_at = CURRENT_TIMESTAMP');
        customerParams.push(customerId);
        
        const customerQuery = `UPDATE customers SET ${customerUpdates.join(', ')} WHERE id = ?`;
        await db.promise().query(customerQuery, customerParams);
      }
    }
    
    // Update address information if provided
    if (shipping_address || shipping_city || shipping_state || shipping_zip || shipping_country) {
      const addressUpdates = [];
      const addressParams = [];
      
      if (shipping_address !== undefined) {
        addressUpdates.push('address_line1 = ?');
        addressParams.push(shipping_address);
      }
      if (shipping_city !== undefined) {
        addressUpdates.push('city = ?');
        addressParams.push(shipping_city);
      }
      if (shipping_state !== undefined) {
        addressUpdates.push('state = ?');
        addressParams.push(shipping_state);
      }
      if (shipping_zip !== undefined) {
        addressUpdates.push('postal_code = ?');
        addressParams.push(shipping_zip);
      }
      if (shipping_country !== undefined) {
        addressUpdates.push('country = ?');
        addressParams.push(shipping_country);
      }
      
      if (addressUpdates.length > 0) {
        addressUpdates.push('updated_at = CURRENT_TIMESTAMP');
        addressParams.push(addressId);
        
        const addressQuery = `UPDATE customer_addresses SET ${addressUpdates.join(', ')} WHERE id = ?`;
        await db.promise().query(addressQuery, addressParams);
      }
    }
    
    // Update order information (status, notes, tracking_number)
    const orderUpdates = [];
    const orderParams = [];
    
    if (status !== undefined) {
      orderUpdates.push('status = ?');
      orderParams.push(status);
    }
    if (notes !== undefined) {
      orderUpdates.push('notes = ?');
      orderParams.push(notes);
    }
    
    if (orderUpdates.length > 0) {
      orderUpdates.push('updated_at = CURRENT_TIMESTAMP');
      orderParams.push(id);
      
      const orderQuery = `UPDATE orders SET ${orderUpdates.join(', ')} WHERE id = ?`;
      await db.promise().query(orderQuery, orderParams);
      
      // If status was updated, log it in history
      if (status !== undefined && status !== order[0].current_status) {
        await db.promise().query(
          'INSERT INTO order_status_history (order_id, status, changed_by, notes) VALUES (?, ?, ?, ?)',
          [id, status, userId, 'Order updated via edit form']
        );
      }
    }
    
    res.json({
      success: true,
      message: 'Order updated successfully',
      data: { id }
    });
    
  } catch (error) {
    console.error('Error updating order:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update order',
      error: error.message
    });
  }
});

// DELETE /api/orders/:id - Delete order
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId || req.user.id;
    
    // Check if order exists and belongs to user
    const [order] = await db.promise().query(
      'SELECT seller_id FROM orders WHERE id = ?',
      [id]
    );
    
    if (order.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }
    
    if (order[0].seller_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this order'
      });
    }
    
    // Delete order (cascade will delete order_items and history)
    await db.promise().query('DELETE FROM orders WHERE id = ?', [id]);
    
    res.json({
      success: true,
      message: 'Order deleted successfully'
    });
    
  } catch (error) {
    console.error('Error deleting order:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete order',
      error: error.message
    });
  }
});

module.exports = router;
