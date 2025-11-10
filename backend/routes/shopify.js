const express = require('express');
const router = express.Router();
const ShopifyAPI = require('../shopify-api');
const jwt = require('jsonwebtoken');

// Middleware to authenticate JWT token
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access denied' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      console.error('JWT verification error:', err.message);
      return res.status(403).json({ error: 'Invalid token' });
    }
    console.log('JWT decoded user object:', user);
    req.user = user;
    next();
  });
}

// Middleware to check seller permissions (optional for new connections)
const checkSellerPermission = async (req, res, next) => {
  try {
    const userId = req.user.userId; // JWT payload has 'userId', not 'id'
    const { shop_id, current_shop_id } = req.body || req.params;
    const shopIdToCheck = shop_id || current_shop_id;

    console.log('checkSellerPermission - userId:', userId);
    console.log('checkSellerPermission - shopIdToCheck:', shopIdToCheck);
    console.log('checkSellerPermission - req.sellerPool exists:', !!req.sellerPool);

    // If no shop ID provided, skip check (for new shop creation)
    if (!shopIdToCheck) {
      req.shop = null;
      return next();
    }

    // Check if sellerPool is available
    if (!req.sellerPool) {
      console.error('ERROR: req.sellerPool is undefined');
      return res.status(500).json({ error: 'Database connection not available' });
    }

    // Verify user owns this shop
    const [shop] = await req.sellerPool.query(
      'SELECT * FROM shops WHERE id = ? AND seller_id = ?',
      [shopIdToCheck, userId]
    );

    if (shop.length === 0) {
      return res.status(403).json({ error: 'You do not have permission to access this shop' });
    }

    req.shop = shop[0];
    next();
  } catch (error) {
    console.error('Permission check error:', error);
    res.status(500).json({ error: 'Failed to verify permissions' });
  }
};

// ==================== CONNECTION MANAGEMENT ====================

/**
 * @route POST /api/shopify/connect
 * @desc Connect a Shopify store - auto-create or link to existing shop
 */
router.post('/connect', authenticateToken, async (req, res) => {
  try {
    const { current_shop_id, store_url, api_password, link_to_existing = 'auto' } = req.body;
    const userId = req.user.userId; // JWT payload has 'userId', not 'id'

    console.log('=== Shopify Connect Request ===');
    console.log('User ID:', userId);
    console.log('Current Shop ID:', current_shop_id);
    console.log('Store URL:', store_url);
    console.log('Link to existing:', link_to_existing);
    console.log('Token provided:', api_password ? 'Yes' : 'No');

    // If current_shop_id is provided, verify user owns it
    if (current_shop_id) {
      console.log('Checking shop ownership for shop_id:', current_shop_id);
      const [shop] = await req.sellerPool.query(
        'SELECT * FROM shops WHERE id = ? AND seller_id = ?',
        [current_shop_id, userId]
      );

      console.log('Shop query result:', shop.length > 0 ? 'Found' : 'Not found');
      
      if (shop.length === 0) {
        console.error('PERMISSION DENIED: User', userId, 'does not own shop', current_shop_id);
        return res.status(403).json({ 
          error: 'You do not have permission to access this shop',
          debug: {
            userId: userId,
            shopId: current_shop_id,
            message: 'Shop not found or not owned by user'
          }
        });
      }
    } else {
      console.log('No shop_id provided, skipping ownership check');
    }

    // Validate input
    if (!store_url || !api_password) {
      return res.status(400).json({ error: 'Store URL and Admin API access token are required' });
    }

    // Normalize store URL
    const normalizedUrl = store_url.replace(/^https?:\/\//, '').replace(/\/$/, '');

    // Use the Admin API access token directly (not Basic Auth)
    // For Shopify private apps, the Admin API access token starts with 'shpat_'
    const accessToken = api_password; // This is actually the Admin API access token

    // Test connection to Shopify
    const shopify = new ShopifyAPI(normalizedUrl, accessToken);
    let shopData;
    
    try {
      const shopResponse = await shopify.getShop();
      shopData = shopResponse.shop;
    } catch (error) {
      return res.status(400).json({ 
        error: 'Failed to connect to Shopify store. Please check your credentials.',
        details: error.message 
      });
    }

    // Check if this Shopify store is already connected
    const [existingConnection] = await req.sellerPool.query(
      'SELECT * FROM shopify_connections WHERE store_url = ?',
      [normalizedUrl]
    );

    if (existingConnection.length > 0) {
      const existing = existingConnection[0];
      
      // If disconnected, allow reconnection (update existing record)
      if (existing.sync_status === 'disconnected') {
        console.log('🔄 Reconnecting previously disconnected store...');
        
        // Register webhooks
        const webhookUrl = `${process.env.API_URL || 'http://localhost:5000'}/api/shopify/webhooks`;
        let webhooks = [];
        
        try {
          webhooks = await shopify.registerWebhooks(webhookUrl);
        } catch (error) {
          console.error('Failed to register webhooks:', error);
        }
        
        // Update existing connection
        await req.sellerPool.query(
          `UPDATE shopify_connections 
           SET access_token = ?, 
               webhook_ids = ?, 
               shop_data = ?,
               sync_status = 'active',
               last_sync_at = NOW()
           WHERE id = ?`,
          [
            accessToken,
            JSON.stringify(webhooks.map(w => w.id)),
            JSON.stringify(shopData),
            existing.id
          ]
        );
        
        // Update shop status
        await req.sellerPool.query(
          `UPDATE shops SET shopify_connected = TRUE, integration_status = 'connected' WHERE id = ?`,
          [existing.shop_id]
        );
        
        return res.json({
          success: true,
          message: 'Shopify store reconnected successfully',
          connection: {
            id: existing.id,
            shop_id: existing.shop_id,
            shop_name: shopData.name,
            store_url: normalizedUrl,
            webhooks_registered: webhooks.length,
            reconnected: true
          }
        });
      }
      
      // If active, don't allow duplicate
      return res.status(400).json({ 
        error: 'This Shopify store is already connected',
        shop_id: existing.shop_id
      });
    }

    let targetShopId = current_shop_id;
    let shopCreated = false;
    let shopLinked = false;

    // If no shop selected, handle auto-creation or linking
    if (!current_shop_id) {
      if (link_to_existing === 'auto') {
        // Try to find existing shop by name
        const [existingShop] = await req.sellerPool.query(
          'SELECT * FROM shops WHERE seller_id = ? AND LOWER(name) = LOWER(?)',
          [userId, shopData.name]
        );

        if (existingShop.length > 0) {
          // Link to existing shop
          targetShopId = existingShop[0].id;
          shopLinked = true;
        } else {
          // Create new shop
          targetShopId = await createShopFromShopify(req.sellerPool, userId, shopData);
          shopCreated = true;
        }
      } else {
        // Always create new shop
        targetShopId = await createShopFromShopify(req.sellerPool, userId, shopData);
        shopCreated = true;
      }
    }

    // Register webhooks
    const webhookUrl = `${process.env.API_URL || 'http://localhost:5000'}/api/shopify/webhooks`;
    let webhooks = [];
    
    try {
      webhooks = await shopify.registerWebhooks(webhookUrl);
    } catch (error) {
      console.error('Failed to register webhooks:', error);
      // Continue anyway - webhooks can be set up later
    }

    // Save connection
    const [result] = await req.sellerPool.query(
      `INSERT INTO shopify_connections 
      (shop_id, store_url, access_token, webhook_ids, shop_data, created_by, sync_status) 
      VALUES (?, ?, ?, ?, ?, ?, 'active')`,
      [
        targetShopId,
        normalizedUrl,
        accessToken, // TODO: Encrypt this in production!
        JSON.stringify(webhooks.map(w => w.id)),
        JSON.stringify(shopData),
        userId
      ]
    );

    // Update shop status
    await req.sellerPool.query(
      `UPDATE shops SET shopify_connected = TRUE, integration_status = 'connected' WHERE id = ?`,
      [targetShopId]
    );

    res.json({
      success: true,
      message: shopCreated 
        ? 'Shopify store connected and new shop created successfully'
        : shopLinked
        ? 'Shopify store connected and linked to existing shop'
        : 'Shopify store connected successfully',
      connection: {
        id: result.insertId,
        shop_id: targetShopId,
        shop_name: shopData.name,
        store_url: normalizedUrl,
        webhooks_registered: webhooks.length,
        shop_created: shopCreated,
        shop_linked: shopLinked
      }
    });

  } catch (error) {
    console.error('==========================================');
    console.error('SHOPIFY CONNECTION ERROR:');
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);
    console.error('==========================================');
    res.status(500).json({ 
      error: 'Failed to connect Shopify store', 
      details: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

/**
 * Helper function to create a shop from Shopify data
 */
async function createShopFromShopify(pool, sellerId, shopData) {
  const shopId = `SHP${Date.now()}${Math.random().toString(36).substr(2, 6)}`.toUpperCase();
  
  // Extract address details
  const address = shopData.address1 || '';
  const city = shopData.city || '';
  const state = shopData.province || '';
  
  await pool.query(
    `INSERT INTO shops 
    (id, seller_id, name, description, phone, state, city, street_address, 
     status, created_at, updated_at) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', NOW(), NOW())`,
    [
      shopId,
      sellerId,
      shopData.name,
      `Shopify store: ${shopData.domain}`,
      shopData.phone || shopData.customer_email,
      state,
      city,
      address
    ]
  );

  return shopId;
}

/**
 * @route GET /api/shopify/connection/:shop_id
 * @desc Get Shopify connection details for a shop
 */
router.get('/connection/:shop_id', authenticateToken, async (req, res) => {
  try {
    const { shop_id } = req.params;
    const userId = req.user.userId; // JWT payload has 'userId', not 'id'

    // Verify ownership
    const [shop] = await req.sellerPool.query(
      'SELECT * FROM shops WHERE id = ? AND seller_id = ?',
      [shop_id, userId]
    );

    if (shop.length === 0) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const [connection] = await req.sellerPool.query(
      `SELECT id, shop_id, store_url, sync_status, last_sync_at, last_error, shop_data, created_at 
       FROM shopify_connections WHERE shop_id = ?`,
      [shop_id]
    );

    if (connection.length === 0) {
      return res.json({ connected: false });
    }

    const conn = connection[0];
    res.json({
      connected: true,
      connection: {
        id: conn.id,
        store_url: conn.store_url,
        sync_status: conn.sync_status,
        last_sync_at: conn.last_sync_at,
        last_error: conn.last_error,
        shop_data: conn.shop_data,
        created_at: conn.created_at
      }
    });

  } catch (error) {
    console.error('Get connection error:', error);
    res.status(500).json({ error: 'Failed to get connection details' });
  }
});

/**
 * @route GET /api/shopify/connections/all
 * @desc Get all Shopify connections for the current user
 */
router.get('/connections/all', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;

    // Get all connections (including disconnected) for shops owned by this user
    const [connections] = await req.sellerPool.query(
      `SELECT 
        sc.*,
        s.name as shop_name,
        s.status as shop_status
      FROM shopify_connections sc
      JOIN shops s ON sc.shop_id = s.id
      WHERE s.seller_id = ?
      ORDER BY 
        CASE WHEN sc.sync_status = 'active' THEN 0 ELSE 1 END,
        sc.created_at DESC`,
      [userId]
    );

    // Mask sensitive data
    const maskedConnections = connections.map(conn => ({
      id: conn.id,
      shop_id: conn.shop_id,
      shop_name: conn.shop_name,
      shop_status: conn.shop_status,
      store_url: conn.store_url,
      access_token_preview: conn.access_token ? `${conn.access_token.substring(0, 10)}...` : null,
      sync_status: conn.sync_status,
      last_sync_at: conn.last_sync_at,
      last_error: conn.last_error,
      shop_data: conn.shop_data,
      created_at: conn.created_at,
      updated_at: conn.updated_at
    }));

    res.json({
      success: true,
      connections: maskedConnections
    });

  } catch (error) {
    console.error('Get all connections error:', error);
    res.status(500).json({ error: 'Failed to get connections' });
  }
});

/**
 * @route DELETE /api/shopify/disconnect/:shop_id
 * @desc Disconnect Shopify store
 */
router.delete('/disconnect/:shop_id', authenticateToken, checkSellerPermission, async (req, res) => {
  try {
    const { shop_id } = req.params;

    // Get connection
    const [connection] = await req.sellerPool.query(
      'SELECT * FROM shopify_connections WHERE shop_id = ?',
      [shop_id]
    );

    if (connection.length === 0) {
      return res.status(404).json({ error: 'No Shopify connection found' });
    }

    const conn = connection[0];

    // Delete webhooks from Shopify
    if (conn.webhook_ids) {
      const shopify = new ShopifyAPI(conn.store_url, conn.access_token);
      const webhookIds = JSON.parse(conn.webhook_ids);
      
      for (const webhookId of webhookIds) {
        try {
          await shopify.deleteWebhook(webhookId);
        } catch (error) {
          console.error(`Failed to delete webhook ${webhookId}:`, error);
        }
      }
    }

    // Mark connection as disconnected (keep data for reconnection)
    await req.sellerPool.query(
      `UPDATE shopify_connections 
       SET sync_status = 'disconnected', 
           webhook_ids = NULL,
           last_sync_at = NULL 
       WHERE id = ?`,
      [conn.id]
    );

    // Update shop status
    await req.sellerPool.query(
      `UPDATE shops SET shopify_connected = FALSE, integration_status = 'disconnected' WHERE id = ?`,
      [shop_id]
    );

    res.json({ success: true, message: 'Shopify store disconnected successfully' });

  } catch (error) {
    console.error('Disconnect error:', error);
    res.status(500).json({ error: 'Failed to disconnect Shopify store' });
  }
});

/**
 * @route POST /api/shopify/reconnect/:connection_id
 * @desc Reconnect a disconnected Shopify store (re-registers webhooks)
 */
router.post('/reconnect/:connection_id', authenticateToken, checkSellerPermission, async (req, res) => {
  try {
    const { connection_id } = req.params;
    const { access_token } = req.body; // Optional: new access token

    // Get connection
    const [connection] = await req.sellerPool.query(
      'SELECT * FROM shopify_connections WHERE id = ?',
      [connection_id]
    );

    if (connection.length === 0) {
      return res.status(404).json({ error: 'Connection not found' });
    }

    const conn = connection[0];

    // Check if already active
    if (conn.sync_status === 'active') {
      return res.status(400).json({ error: 'Store is already connected' });
    }

    // Use new token if provided, otherwise use existing
    const tokenToUse = (access_token && access_token.trim()) ? access_token.trim() : conn.access_token;
    
    if (!tokenToUse) {
      return res.status(400).json({ 
        error: 'Access token required',
        details: 'No saved token found and no new token provided. Please enter a valid access token.'
      });
    }

    console.log(`🔄 Reconnecting store: ${conn.store_url}`);
    console.log(`📝 Using ${access_token ? 'new' : 'saved'} access token`);

    // Verify credentials still work
    const shopify = new ShopifyAPI(conn.store_url, tokenToUse);
    let shopData;
    try {
      const shopResponse = await shopify.getShop();
      shopData = shopResponse.shop;
      console.log(`✅ Credentials verified for: ${shopData.name}`);
    } catch (error) {
      console.error('❌ Failed to verify credentials:', error.message);
      return res.status(400).json({ 
        error: 'Failed to verify Shopify credentials. Token may be invalid.',
        details: error.message 
      });
    }

    // Register webhooks
    const webhookUrl = `${process.env.API_URL || 'http://localhost:5000'}/api/shopify/webhooks`;
    let webhooks = [];
    
    try {
      webhooks = await shopify.registerWebhooks(webhookUrl);
      console.log(`✅ Registered ${webhooks.length} webhooks for reconnection`);
    } catch (error) {
      console.error('Failed to register webhooks:', error);
      // Continue anyway - can be set up later
    }

    // Update connection
    await req.sellerPool.query(
      `UPDATE shopify_connections 
       SET access_token = ?, 
           webhook_ids = ?, 
           shop_data = ?,
           sync_status = 'active',
           last_sync_at = NOW(),
           last_error = NULL
       WHERE id = ?`,
      [
        tokenToUse,
        JSON.stringify(webhooks.map(w => w.id)),
        JSON.stringify(shopData),
        conn.id
      ]
    );

    // Update shop status
    await req.sellerPool.query(
      `UPDATE shops SET shopify_connected = TRUE, integration_status = 'connected' WHERE id = ?`,
      [conn.shop_id]
    );

    res.json({
      success: true,
      message: 'Shopify store reconnected successfully',
      connection: {
        id: conn.id,
        shop_id: conn.shop_id,
        shop_name: shopData.name,
        store_url: conn.store_url,
        webhooks_registered: webhooks.length
      }
    });

  } catch (error) {
    console.error('Reconnect error:', error);
    res.status(500).json({ error: 'Failed to reconnect Shopify store' });
  }
});

/**
 * @route DELETE /api/shopify/connections/:connection_id
 * @desc Permanently delete a Shopify connection record
 */
router.delete('/connections/:connection_id', authenticateToken, checkSellerPermission, async (req, res) => {
  try {
    const { connection_id } = req.params;

    // Get connection
    const [connection] = await req.sellerPool.query(
      'SELECT * FROM shopify_connections WHERE id = ?',
      [connection_id]
    );

    if (connection.length === 0) {
      return res.status(404).json({ error: 'Connection not found' });
    }

    const conn = connection[0];

    // If connection is still active, disconnect first
    if (conn.sync_status === 'active' && conn.webhook_ids) {
      const shopify = new ShopifyAPI(conn.store_url, conn.access_token);
      const webhookIds = JSON.parse(conn.webhook_ids);
      
      for (const webhookId of webhookIds) {
        try {
          await shopify.deleteWebhook(webhookId);
        } catch (error) {
          console.error(`Failed to delete webhook ${webhookId}:`, error);
        }
      }
    }

    // Delete the connection record
    await req.sellerPool.query(
      'DELETE FROM shopify_connections WHERE id = ?',
      [connection_id]
    );

    // Update shop status
    await req.sellerPool.query(
      `UPDATE shops SET shopify_connected = FALSE, integration_status = NULL WHERE id = ?`,
      [conn.shop_id]
    );

    res.json({ success: true, message: 'Shopify connection deleted successfully' });

  } catch (error) {
    console.error('Delete connection error:', error);
    res.status(500).json({ error: 'Failed to delete Shopify connection' });
  }
});

// ==================== SYNC OPERATIONS ====================

/**
 * @route POST /api/shopify/detect-conflicts/:shop_id
 * @desc Detect SKU conflicts before syncing
 */
router.post('/detect-conflicts/:shop_id', authenticateToken, checkSellerPermission, async (req, res) => {
  try {
    const { shop_id } = req.params;

    // Get connection
    const [connection] = await req.sellerPool.query(
      'SELECT * FROM shopify_connections WHERE shop_id = ?',
      [shop_id]
    );

    if (connection.length === 0) {
      return res.status(404).json({ error: 'No Shopify connection found' });
    }

    const conn = connection[0];
    const shopify = new ShopifyAPI(conn.store_url, conn.access_token);

    // Get all products from Shopify
    const { products } = await shopify.getProducts({ limit: 250 });

    const conflicts = [];

    for (const shopifyProduct of products) {
      const variant = shopifyProduct.variants[0] || {};
      const shopifySku = variant.sku || null;

      if (!shopifySku) continue; // Skip products without SKU

      // Check if already linked by Shopify ID
      const [linked] = await req.sellerPool.query(
        'SELECT id FROM products WHERE shopify_product_id = ? AND shop_id = ?',
        [shopifyProduct.id, conn.shop_id]
      );

      if (linked.length > 0) continue; // Already linked, no conflict

      // Check for SKU match with unlinked products
      const [skuMatch] = await req.sellerPool.query(
        'SELECT id, name, selling_price, sku FROM products WHERE sku = ? AND shop_id = ? AND (shopify_product_id IS NULL OR shopify_product_id = "")',
        [shopifySku, conn.shop_id]
      );

      if (skuMatch.length > 0) {
        // SKU conflict found!
        conflicts.push({
          sku: shopifySku,
          localProduct: {
            id: skuMatch[0].id,
            name: skuMatch[0].name,
            price: skuMatch[0].selling_price
          },
          shopifyProduct: {
            id: shopifyProduct.id,
            name: shopifyProduct.title,
            price: variant.price,
            images: shopifyProduct.images?.length || 0
          }
        });
      }
    }

    res.json({
      success: true,
      conflicts: conflicts,
      hasConflicts: conflicts.length > 0
    });

  } catch (error) {
    console.error('Conflict detection error:', error);
    res.status(500).json({ error: 'Failed to detect conflicts' });
  }
});

/**
 * @route POST /api/shopify/sync/products/:shop_id
 * @desc Sync products from Shopify to local database
 */
router.post('/sync/products/:shop_id', authenticateToken, checkSellerPermission, async (req, res) => {
  try {
    const { shop_id } = req.params;
    const { skuConflictResolutions } = req.body; // User's decisions on SKU conflicts
    const userId = req.user.userId; // JWT payload has 'userId', not 'id'

    // Get connection
    const [connection] = await req.sellerPool.query(
      'SELECT * FROM shopify_connections WHERE shop_id = ?',
      [shop_id]
    );

    if (connection.length === 0) {
      return res.status(404).json({ error: 'No Shopify connection found' });
    }

    const conn = connection[0];
    const shopify = new ShopifyAPI(conn.store_url, conn.access_token);

    // Update sync status
    await req.sellerPool.query(
      `UPDATE shopify_connections SET sync_status = 'syncing' WHERE id = ?`,
      [conn.id]
    );

    // Create sync log
    const [logResult] = await req.sellerPool.query(
      `INSERT INTO shopify_sync_logs 
      (connection_id, sync_type, sync_direction, status, started_at, triggered_by) 
      VALUES (?, 'products', 'import', 'started', NOW(), 'manual')`,
      [conn.id]
    );
    const logId = logResult.insertId;

    // Start sync in background
    syncProductsFromShopify(conn, shopify, req.sellerPool, userId, logId, skuConflictResolutions);

    res.json({ 
      success: true, 
      message: 'Product sync started',
      log_id: logId 
    });

  } catch (error) {
    console.error('Sync products error:', error);
    res.status(500).json({ error: 'Failed to start product sync' });
  }
});

/**
 * @route GET /api/shopify/sync/status/:log_id
 * @desc Get sync status
 */
router.get('/sync/status/:log_id', authenticateToken, async (req, res) => {
  try {
    const { log_id } = req.params;

    const [log] = await req.sellerPool.query(
      'SELECT * FROM shopify_sync_logs WHERE id = ?',
      [log_id]
    );

    if (log.length === 0) {
      return res.status(404).json({ error: 'Sync log not found' });
    }

    res.json({ sync: log[0] });

  } catch (error) {
    console.error('Get sync status error:', error);
    res.status(500).json({ error: 'Failed to get sync status' });
  }
});

// ==================== WEBHOOK HANDLERS ====================

/**
 * @route POST /api/shopify/webhooks/products-create
 * @desc Handle product creation webhook - Process immediately
 */

/**
 * @route GET /api/shopify/webhooks/ping
 * @desc Test endpoint to verify webhook URL is reachable
 */
router.get('/webhooks/ping', (req, res) => {
  console.log('🏓 Webhook PING received at:', new Date().toISOString());
  res.json({ 
    status: 'ok', 
    message: 'Webhook endpoint is reachable',
    timestamp: new Date().toISOString()
  });
});

/**
 * @route POST /api/shopify/webhooks/products-create
 * @desc Webhook handler for product creation in Shopify
 */
router.post('/webhooks/products-create', async (req, res) => {
  console.log('\n🚨🚨🚨 WEBHOOK ENDPOINT HIT - products-create 🚨🚨🚨');
  console.log('Timestamp:', new Date().toISOString());
  console.log('Request Headers:', JSON.stringify(req.headers, null, 2));
  console.log('Request Body Preview:', JSON.stringify(req.body).substring(0, 200));
  
  try {
    const hmac = req.get('X-Shopify-Hmac-Sha256');
    const shop = req.get('X-Shopify-Shop-Domain');
    
    console.log('🔔 Webhook received: Product created in Shopify');
    console.log('Shop:', shop);
    console.log('Product ID:', req.body.id);
    console.log('Product Title:', req.body.title);
    
    // Get connection by shop domain
    const [connection] = await req.sellerPool.query(
      'SELECT sc.*, s.seller_id FROM shopify_connections sc JOIN shops s ON sc.shop_id = s.id WHERE sc.store_url = ?',
      [shop]
    );

    if (connection.length === 0) {
      console.error('❌ Webhook error: Shop not found:', shop);
      return res.status(404).send('Shop not found');
    }

    const conn = connection[0];
    console.log('✅ Connection found for shop:', conn.shop_id);

    // Verify webhook signature (commented out for development)
    // const isValid = ShopifyAPI.verifyWebhook(JSON.stringify(req.body), hmac, connection[0].webhook_secret);
    // if (!isValid) {
    //   return res.status(401).send('Invalid signature');
    // }

    // Store webhook event for audit
    const [eventResult] = await req.sellerPool.query(
      `INSERT INTO shopify_webhook_events 
      (connection_id, webhook_topic, shopify_id, payload, processed) 
      VALUES (?, 'products/create', ?, ?, FALSE)`,
      [conn.id, req.body.id, JSON.stringify(req.body)]
    );

    // Process the product immediately
    try {
      const shopifyProduct = req.body;
      
      // Check if product already exists
      const [existing] = await req.sellerPool.query(
        'SELECT * FROM products WHERE shopify_product_id = ?',
        [shopifyProduct.id]
      );

      if (existing.length > 0) {
        console.log('⚠️ Product already exists, updating:', shopifyProduct.id);
        
        // Update existing product
        await req.sellerPool.query(
          `UPDATE products SET 
          name = ?, description = ?, selling_price = ?, shopify_synced_at = NOW()
          WHERE shopify_product_id = ?`,
          [
            shopifyProduct.title,
            shopifyProduct.body_html || '',
            shopifyProduct.variants[0]?.price || 0,
            shopifyProduct.id
          ]
        );
        
        console.log('✅ Product updated successfully');
      } else {
        console.log('🆕 Creating new product:', shopifyProduct.title);
        
        // Create new product with all available fields
        const productId = `PRD${Date.now()}${Math.random().toString(36).substr(2, 9)}`.toUpperCase();
        const variant = shopifyProduct.variants[0] || {};
        
        // Log what we're receiving from Shopify
        console.log('📦 Shopify Product Data:');
        console.log('  - Title:', shopifyProduct.title);
        console.log('  - Body HTML:', shopifyProduct.body_html ? 'YES' : 'NO');
        console.log('  - Images:', shopifyProduct.images?.length || 0);
        console.log('📦 Variant Data (First Variant):');
        console.log('  - SKU:', variant.sku || 'EMPTY');
        console.log('  - Variant Title:', variant.title);
        console.log('  - Weight:', variant.weight || 'EMPTY');
        console.log('  - Weight Unit:', variant.weight_unit || 'N/A');
        console.log('  - Price:', variant.price || 'EMPTY');
        console.log('  - Compare At Price:', variant.compare_at_price || 'N/A');
        console.log('  - Barcode:', variant.barcode || 'N/A');
        console.log('\n🔍 FULL VARIANT OBJECT:', JSON.stringify(variant, null, 2));
        
        await req.sellerPool.query(
          `INSERT INTO products 
          (id, seller_id, shop_id, name, description, selling_price, purchasing_price, 
           sku, size, weight_grams,
           shopify_product_id, shopify_synced_at, status, created_by) 
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), 'active', ?)`,
          [
            productId,
            conn.seller_id,
            conn.shop_id,
            shopifyProduct.title,
            shopifyProduct.body_html || '',
            variant.price || 0,
            variant.price ? variant.price * 0.7 : 0, // Assume 30% margin
            variant.sku || null,
            variant.title !== 'Default Title' ? variant.title : null, // Size/variant name
            variant.weight || null,
            shopifyProduct.id,
            productId
          ]
        );

        console.log(`✅ Product created successfully with ID: ${productId}`);
        
        // Store product images if available
        if (shopifyProduct.images && shopifyProduct.images.length > 0) {
          for (let i = 0; i < shopifyProduct.images.length; i++) {
            const img = shopifyProduct.images[i];
            await req.sellerPool.query(
              `INSERT INTO product_images (product_id, image_url, is_primary, display_order) 
               VALUES (?, ?, ?, ?)`,
              [productId, img.src, i === 0, i]
            );
          }
          console.log(`✅ Saved ${shopifyProduct.images.length} product images`);
        }

        // Create mapping using the actual product ID from database
        const [actualProduct] = await req.sellerPool.query(
          'SELECT id FROM products WHERE shopify_product_id = ? ORDER BY created_at DESC LIMIT 1',
          [shopifyProduct.id.toString()]
        );
        const actualProductId = actualProduct[0].id;
        
        await req.sellerPool.query(
          `INSERT INTO shopify_product_mappings 
          (connection_id, shopify_product_id, local_product_id, last_synced_at) 
          VALUES (?, ?, ?, NOW())`,
          [conn.id, shopifyProduct.id, actualProductId]
        );
        
        console.log('✅ Mapping created successfully');
      }

      // Mark webhook as processed
      await req.sellerPool.query(
        'UPDATE shopify_webhook_events SET processed = TRUE, processed_at = NOW() WHERE id = ?',
        [eventResult.insertId]
      );

      console.log('✅ Webhook processed successfully');
    } catch (processingError) {
      console.error('❌ Error processing webhook product:', processingError);
      
      // Mark webhook as failed but still respond OK to Shopify
      await req.sellerPool.query(
        'UPDATE shopify_webhook_events SET error_message = ? WHERE id = ?',
        [processingError.message, eventResult.insertId]
      );
    }

    // Always respond OK to Shopify within 5 seconds
    res.status(200).send('OK');

  } catch (error) {
    console.error('❌ Webhook handler error:', error);
    res.status(500).send('Error');
  }
});

/**
 * @route POST /api/shopify/webhooks/products-update
 * @desc Handle product update webhook
 */
router.post('/webhooks/products-update', async (req, res) => {
  try {
    const shop = req.get('X-Shopify-Shop-Domain');
    
    console.log('🔔 Webhook received: Product updated in Shopify');
    console.log('Product ID:', req.body.id);
    
    const [connection] = await req.sellerPool.query(
      'SELECT sc.*, s.seller_id FROM shopify_connections sc JOIN shops s ON sc.shop_id = s.id WHERE sc.store_url = ?',
      [shop]
    );

    if (connection.length === 0) {
      return res.status(404).send('Shop not found');
    }

    const conn = connection[0];
    const shopifyProduct = req.body;

    // Update existing product
    const [result] = await req.sellerPool.query(
      `UPDATE products SET 
      name = ?, description = ?, selling_price = ?, shopify_synced_at = NOW()
      WHERE shopify_product_id = ?`,
      [
        shopifyProduct.title,
        shopifyProduct.body_html || '',
        shopifyProduct.variants[0]?.price || 0,
        shopifyProduct.id
      ]
    );

    if (result.affectedRows > 0) {
      console.log('✅ Product updated via webhook:', shopifyProduct.title);
    } else {
      console.log('⚠️ Product not found in database, might need manual sync');
    }

    // Store event
    await req.sellerPool.query(
      `INSERT INTO shopify_webhook_events 
      (connection_id, webhook_topic, shopify_id, payload, processed, processed_at) 
      VALUES (?, 'products/update', ?, ?, TRUE, NOW())`,
      [conn.id, req.body.id, JSON.stringify(req.body)]
    );

    res.status(200).send('OK');
  } catch (error) {
    console.error('❌ Webhook update error:', error);
    res.status(500).send('Error');
  }
});

/**
 * @route POST /api/shopify/webhooks/products-delete
 * @desc Handle product deletion webhook
 */
router.post('/webhooks/products-delete', async (req, res) => {
  try {
    const shop = req.get('X-Shopify-Shop-Domain');
    
    console.log('🔔 Webhook received: Product deleted in Shopify');
    console.log('Product ID:', req.body.id);
    
    const [connection] = await req.sellerPool.query(
      'SELECT sc.*, s.seller_id FROM shopify_connections sc JOIN shops s ON sc.shop_id = s.id WHERE sc.store_url = ?',
      [shop]
    );

    if (connection.length === 0) {
      return res.status(404).send('Shop not found');
    }

    const conn = connection[0];
    const shopifyProductId = req.body.id;

    // Mark product as inactive instead of deleting (soft delete)
    const [result] = await req.sellerPool.query(
      `UPDATE products SET 
      status = 'inactive', shopify_synced_at = NOW()
      WHERE shopify_product_id = ?`,
      [shopifyProductId]
    );

    if (result.affectedRows > 0) {
      console.log('✅ Product marked as inactive via webhook:', shopifyProductId);
    }

    // Store event
    await req.sellerPool.query(
      `INSERT INTO shopify_webhook_events 
      (connection_id, webhook_topic, shopify_id, payload, processed, processed_at) 
      VALUES (?, 'products/delete', ?, ?, TRUE, NOW())`,
      [conn.id, shopifyProductId, JSON.stringify(req.body)]
    );

    res.status(200).send('OK');
  } catch (error) {
    console.error('❌ Webhook delete error:', error);
    res.status(500).send('Error');
  }
});

/**
 * @route POST /api/shopify/test-webhook
 * @desc Test webhook processing with sample data (development only)
 */
router.post('/test-webhook', authenticateToken, async (req, res) => {
  // Get a single connection from the pool for all operations
  const connection = await req.sellerPool.getConnection();
  
  try {
    // Start a transaction to ensure all operations complete together
    await connection.beginTransaction();
    console.log('🔄 Transaction started');
    
    const { shop_id } = req.body;
    
    console.log('🧪 Test webhook called with shop_id:', shop_id);
    
    if (!shop_id) {
      await connection.rollback();
      connection.release();
      return res.status(400).json({ error: 'shop_id is required' });
    }

    // Get Shopify connection using the single DB connection
    const [shopifyConnections] = await connection.query(
      'SELECT sc.*, s.seller_id FROM shopify_connections sc JOIN shops s ON sc.shop_id = s.id WHERE sc.shop_id = ?',
      [shop_id]
    );

    console.log('📊 Connection query result:', shopifyConnections);

    if (shopifyConnections.length === 0) {
      await connection.rollback();
      connection.release();
      return res.status(404).json({ error: 'Connection not found for shop_id: ' + shop_id });
    }

    const conn = shopifyConnections[0];
    
    console.log('✅ Connection found:', {
      connection_id: conn.id,
      shop_id: conn.shop_id,
      seller_id: conn.seller_id,
      store_url: conn.store_url
    });

    // Get user ID from token
    const userId = req.user.userId;
    console.log('👤 User ID from token:', userId);

    // Create a test product
    const testProduct = {
      id: Date.now(), // Unique Shopify product ID
      title: `Test Product ${new Date().toLocaleTimeString()}`,
      body_html: '<p>This is a test product created via webhook simulator</p>',
      vendor: 'Test Vendor',
      product_type: 'Test',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      published_at: new Date().toISOString(),
      variants: [
        {
          id: Date.now() + 1,
          product_id: Date.now(),
          title: 'Default Title',
          price: '99.99',
          sku: 'TEST-SKU-' + Date.now(),
          position: 1,
          inventory_policy: 'deny',
          compare_at_price: null,
          fulfillment_service: 'manual',
          inventory_management: 'shopify',
          option1: 'Default Title',
          option2: null,
          option3: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          taxable: true,
          grams: 0,
          weight: 0,
          weight_unit: 'kg'
        }
      ],
      options: [
        {
          id: Date.now() + 2,
          product_id: Date.now(),
          name: 'Title',
          position: 1,
          values: ['Default Title']
        }
      ],
      images: [],
      image: null
    };

    // Create the product
    const productId = `PRD${Date.now()}${Math.random().toString(36).substr(2, 9)}`.toUpperCase();
    
    console.log('📦 Creating product with ID:', productId);
    console.log('📦 Product data:', {
      seller_id: conn.seller_id || userId,
      shop_id: conn.shop_id,
      name: testProduct.title,
      price: testProduct.variants[0]?.price
    });

    // Use seller_id from connection, or fallback to userId from token
    const sellerId = conn.seller_id || userId;
    
    // Insert product using the same connection
    const [productResult] = await connection.query(
      `INSERT INTO products 
      (id, seller_id, shop_id, name, description, selling_price, purchasing_price, 
       shopify_product_id, shopify_synced_at, status, created_by) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), 'active', ?)`,
      [
        productId,
        sellerId,
        conn.shop_id,
        testProduct.title,
        testProduct.body_html || '',
        testProduct.variants[0]?.price || 0,
        parseFloat(testProduct.variants[0]?.price) * 0.7 || 0,
        testProduct.id.toString(),
        userId
      ]
    );

    console.log('✅ Product inserted successfully:', productResult);
    console.log('✅ Inserted rows:', productResult.affectedRows);

    // COMMIT THE PRODUCT FIRST so it exists for the foreign key
    await connection.commit();
    console.log('✅ Product transaction committed - product now exists in database');

    // GET THE ACTUAL PRODUCT ID (trigger may have changed it!)
    const [actualProduct] = await connection.query(
      'SELECT id FROM products WHERE shopify_product_id = ? ORDER BY created_at DESC LIMIT 1',
      [testProduct.id.toString()]
    );

    if (actualProduct.length === 0) {
      throw new Error('Product was inserted but cannot be found by shopify_product_id');
    }

    const actualProductId = actualProduct[0].id;
    console.log('🔍 Actual product ID from database:', actualProductId);
    console.log('📝 Original product ID we tried to insert:', productId);

    // Now create mapping in a NEW transaction (or without transaction)
    // Start new transaction for mapping
    await connection.beginTransaction();
    console.log('🔄 Starting new transaction for mapping');

    console.log('📋 Creating mapping with:', {
      connection_id: conn.id,
      shopify_product_id: testProduct.id,
      local_product_id: actualProductId
    });

    const [mappingResult] = await connection.query(
      `INSERT INTO shopify_product_mappings 
      (connection_id, shopify_product_id, local_product_id, last_synced_at) 
      VALUES (?, ?, ?, NOW())
      ON DUPLICATE KEY UPDATE last_synced_at = NOW()`,
      [conn.id, testProduct.id, actualProductId]
    );

    console.log('✅ Mapping created successfully:', mappingResult);

    // Commit the mapping transaction
    await connection.commit();
    console.log('✅ Mapping transaction committed successfully');

    // Release connection back to pool
    connection.release();

    res.json({
      success: true,
      message: 'Test product created successfully',
      product: {
        id: actualProductId,
        shopify_id: testProduct.id,
        name: testProduct.title,
        price: testProduct.variants[0]?.price
      }
    });

  } catch (error) {
    // Rollback transaction on error
    try {
      await connection.rollback();
      console.log('🔙 Transaction rolled back');
    } catch (rollbackError) {
      console.error('❌ Rollback failed:', rollbackError);
    }
    
    // Make sure to release connection on error
    connection.release();
    
    console.error('❌ Test webhook error:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ 
      error: error.message,
      details: error.sqlMessage || 'No additional details'
    });
  }
});

// ==================== HELPER FUNCTIONS ====================

async function syncProductsFromShopify(connection, shopify, pool, userId, logId, skuConflictResolutions = {}) {
  let processed = 0, succeeded = 0, failed = 0;

  try {
    // Update status
    await pool.query(
      `UPDATE shopify_sync_logs SET status = 'in_progress' WHERE id = ?`,
      [logId]
    );

    // Get all products from Shopify
    const { products } = await shopify.getProducts({ limit: 250 });

    for (const shopifyProduct of products) {
      try {
        processed++;

        const variant = shopifyProduct.variants[0] || {};
        const shopifySku = variant.sku || null;

        // Check if product already exists - try multiple strategies:
        // 1. By shopify_product_id (most reliable - already linked)
        // 2. By SKU match in same shop (merge manually created products)
        let [existing] = await pool.query(
          'SELECT * FROM products WHERE shopify_product_id = ? AND shop_id = ?',
          [shopifyProduct.id, connection.shop_id]
        );

        // If not found by Shopify ID, try SKU match (only if SKU exists)
        if (existing.length === 0 && shopifySku) {
          console.log(`🔍 Product not found by Shopify ID, checking SKU: ${shopifySku}`);
          
          const [skuMatch] = await pool.query(
            'SELECT * FROM products WHERE sku = ? AND shop_id = ? AND (shopify_product_id IS NULL OR shopify_product_id = "")',
            [shopifySku, connection.shop_id]
          );
          
          if (skuMatch.length > 0) {
            // SKU conflict detected - check user's decision
            const resolution = skuConflictResolutions[shopifySku];
            
            if (resolution === 'merge') {
              console.log(`✅ User chose MERGE: ${skuMatch[0].name} → Linking to Shopify`);
              existing = skuMatch;
            } else if (resolution === 'keep_both') {
              console.log(`⚠️ User chose KEEP BOTH: Will create new product, local product keeps SKU`);
              // Clear the SKU match so a new product gets created
              // We'll need to modify the Shopify product SKU to avoid future conflicts
              existing = [];
            } else if (resolution === 'skip') {
              console.log(`⏭️ User chose SKIP: Ignoring Shopify product with SKU ${shopifySku}`);
              succeeded++; // Count as successful skip
              continue; // Skip this product entirely
            } else {
              // No resolution provided - skip by default (user needs to decide)
              console.log(`❓ No resolution for SKU conflict: ${shopifySku} - Skipping`);
              failed++;
              continue;
            }
          }
        }

        if (existing.length > 0) {
          // Update existing product with Shopify data
          console.log(`📝 Updating existing product: ${existing[0].name} → ${shopifyProduct.title}`);
          console.log(`   Old price: ${existing[0].selling_price} → New price: ${variant.price}`);
          console.log(`   Product ID: ${existing[0].id}`);
          
          await pool.query(
            `UPDATE products SET 
            name = ?, description = ?, selling_price = ?, purchasing_price = ?,
            sku = ?, size = ?, weight_grams = ?, 
            shopify_product_id = ?, shopify_synced_at = NOW()
            WHERE id = ?`,
            [
              shopifyProduct.title,
              shopifyProduct.body_html || '',
              variant.price || 0,
              variant.price ? variant.price * 0.7 : 0,
              shopifySku,
              variant.title !== 'Default Title' ? variant.title : null,
              variant.weight || null,
              shopifyProduct.id, // Link it to Shopify
              existing[0].id
            ]
          );
          
          console.log(`✅ Product updated successfully`);
          console.log(`✅ Product updated successfully`);
          
          // Update images
          console.log(`🖼️ Updating images: deleting old, adding ${shopifyProduct.images?.length || 0} new`);
          await pool.query('DELETE FROM product_images WHERE product_id = ?', [existing[0].id]);
          if (shopifyProduct.images && shopifyProduct.images.length > 0) {
            for (let i = 0; i < shopifyProduct.images.length; i++) {
              const img = shopifyProduct.images[i];
              await pool.query(
                `INSERT INTO product_images (product_id, image_url, is_primary, display_order) 
                 VALUES (?, ?, ?, ?)`,
                [existing[0].id, img.src, i === 0, i]
              );
            }
          }
          
          // Ensure mapping exists (in case it was SKU-matched and newly linked)
          const [mappingExists] = await pool.query(
            'SELECT id FROM shopify_product_mappings WHERE local_product_id = ?',
            [existing[0].id]
          );
          
          if (mappingExists.length === 0) {
            await pool.query(
              `INSERT INTO shopify_product_mappings 
              (connection_id, shopify_product_id, local_product_id, last_synced_at) 
              VALUES (?, ?, ?, NOW())`,
              [connection.id, shopifyProduct.id, existing[0].id]
            );
            console.log(`🔗 Created mapping for SKU-matched product`);
          } else {
            await pool.query(
              `UPDATE shopify_product_mappings 
              SET last_synced_at = NOW() 
              WHERE id = ?`,
              [mappingExists[0].id]
            );
          }
        } else {
          // Create new product
          const productId = `PRD${Date.now()}${Math.random().toString(36).substr(2, 9)}`.toUpperCase();
          
          console.log(`\n📦 SYNC - Creating NEW product: ${shopifyProduct.title}`);
          console.log('  - SKU:', shopifySku || 'EMPTY');
          console.log('  - Weight:', variant.weight || 'EMPTY');
          console.log('  - Images:', shopifyProduct.images?.length || 0);
          
          await pool.query(
            `INSERT INTO products 
            (id, seller_id, shop_id, name, description, selling_price, purchasing_price, 
             sku, size, weight_grams,
             shopify_product_id, shopify_synced_at, status, created_by) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), 'active', ?)`,
            [
              productId,
              userId,
              connection.shop_id,
              shopifyProduct.title,
              shopifyProduct.body_html || '',
              variant.price || 0,
              variant.price ? variant.price * 0.7 : 0,
              shopifySku,
              variant.title !== 'Default Title' ? variant.title : null,
              variant.weight || null,
              shopifyProduct.id,
              productId
            ]
          );

          // Query actual product ID (in case trigger modified it)
          const [actualProduct] = await pool.query(
            'SELECT id FROM products WHERE shopify_product_id = ? ORDER BY created_at DESC LIMIT 1',
            [shopifyProduct.id.toString()]
          );
          const actualProductId = actualProduct[0]?.id || productId;
          
          // Save product images
          if (shopifyProduct.images && shopifyProduct.images.length > 0) {
            for (let i = 0; i < shopifyProduct.images.length; i++) {
              const img = shopifyProduct.images[i];
              await pool.query(
                `INSERT INTO product_images (product_id, image_url, is_primary, display_order) 
                 VALUES (?, ?, ?, ?)`,
                [actualProductId, img.src, i === 0, i]
              );
            }
            console.log(`  ✅ Saved ${shopifyProduct.images.length} images`);
          }

          // Create mapping
          await pool.query(
            `INSERT INTO shopify_product_mappings 
            (connection_id, shopify_product_id, local_product_id, last_synced_at) 
            VALUES (?, ?, ?, NOW())`,
            [connection.id, shopifyProduct.id, actualProductId]
          );
        }

        succeeded++;
      } catch (error) {
        console.error(`Failed to sync product ${shopifyProduct.id}:`, error);
        failed++;
      }
    }

    // Update sync log
    await pool.query(
      `UPDATE shopify_sync_logs SET 
      status = 'completed', items_processed = ?, items_succeeded = ?, items_failed = ?,
      completed_at = NOW(), duration_seconds = TIMESTAMPDIFF(SECOND, started_at, NOW())
      WHERE id = ?`,
      [processed, succeeded, failed, logId]
    );

    // Update connection
    await pool.query(
      `UPDATE shopify_connections SET sync_status = 'active', last_sync_at = NOW() WHERE id = ?`,
      [connection.id]
    );

  } catch (error) {
    console.error('Sync error:', error);
    
    await pool.query(
      `UPDATE shopify_sync_logs SET 
      status = 'failed', items_processed = ?, items_failed = ?,
      error_details = ?, completed_at = NOW()
      WHERE id = ?`,
      [processed, failed, JSON.stringify({ error: error.message }), logId]
    );

    await pool.query(
      `UPDATE shopify_connections SET sync_status = 'error', last_error = ? WHERE id = ?`,
      [error.message, connection.id]
    );
  }
}

module.exports = router;
