const express = require('express');
const router = express.Router();

/**
 * Incoming Webhook Receiver
 * This endpoint receives POST requests from external services
 * URL Format: /webhooks/incoming/:webhook_slug
 */

/**
 * POST /webhooks/incoming/:webhook_slug
 * Receive incoming webhook data from external services
 */
router.post('/:webhook_slug', express.json({ limit: '10mb' }), async (req, res) => {
  const startTime = Date.now();
  const webhook_slug = req.params.webhook_slug;
  const payload = req.body;
  const clientIP = req.ip || req.connection.remoteAddress;
  const authHeader = req.headers.authorization;

  console.log(`\n📥 Incoming webhook: ${webhook_slug}`);
  console.log(`   IP: ${clientIP}`);
  console.log(`   Payload size: ${JSON.stringify(payload).length} bytes`);
  console.log(`   Headers:`, {
    'x-shopify-topic': req.headers['x-shopify-topic'],
    'x-shopify-hmac-sha256': req.headers['x-shopify-hmac-sha256'],
    'authorization': req.headers.authorization ? 'Present' : 'None'
  });

  try {
    // Find webhook by slug
    const [webhooks] = await req.sellerPool.query(
      `SELECT 
        id,
        webhook_title,
        custom_payload_schema as events,
        auth_secret,
        allowed_ips,
        is_active,
        created_by
       FROM webhook_subscriptions 
       WHERE webhook_slug = ? AND webhook_type = 'incoming'`,
      [webhook_slug]
    );

    if (webhooks.length === 0) {
      console.log(`   ❌ Webhook not found`);
      return res.status(404).json({ error: 'Webhook not found' });
    }

    const webhook = webhooks[0];

    // Check if webhook is active
    if (!webhook.is_active) {
      console.log(`   ⚠️  Webhook is inactive`);
      
      // Log security event
      await req.sellerPool.query(
        `INSERT INTO webhook_security_logs (
          subscription_id, event_type, severity, ip_address, details, created_at
        ) VALUES (?, ?, ?, ?, ?, NOW())`,
        [webhook.id, 'inactive_webhook_access', 'warning', clientIP, 'Attempt to access inactive webhook']
      );

      // Update failed count
      await req.sellerPool.query(
        'UPDATE webhook_subscriptions SET events_failed = events_failed + 1 WHERE id = ?',
        [webhook.id]
      );

      return res.status(403).json({ error: 'Webhook is not active' });
    }

    // Validate IP whitelist if configured
    if (webhook.allowed_ips) {
      const allowedIPs = webhook.allowed_ips.split(',').map(ip => ip.trim()).filter(ip => ip);
      
      if (allowedIPs.length > 0 && !allowedIPs.includes(clientIP)) {
        console.log(`   ⚠️  IP ${clientIP} not in whitelist: ${allowedIPs.join(', ')}`);
        
        // Log security event
        await req.sellerPool.query(
          `INSERT INTO webhook_security_logs (
            subscription_id, event_type, severity, ip_address, details, created_at
          ) VALUES (?, ?, ?, ?, ?, NOW())`,
          [webhook.id, 'ip_whitelist_violation', 'high', clientIP, `Unauthorized IP attempted access`]
        );

        // Update stats
        await req.sellerPool.query(
          `UPDATE webhook_subscriptions SET 
            events_failed = events_failed + 1,
            failed_attempts_count = failed_attempts_count + 1,
            last_failed_attempt = NOW()
           WHERE id = ?`,
          [webhook.id]
        );

        return res.status(403).json({ error: 'IP address not authorized' });
      }
    }

    // Validate bearer token if present
    if (authHeader) {
      const token = authHeader.replace('Bearer ', '');
      if (token !== webhook.auth_secret) {
        console.log(`   ⚠️  Invalid authentication token`);
        
        // Log security event
        await req.sellerPool.query(
          `INSERT INTO webhook_security_logs (
            subscription_id, event_type, severity, ip_address, details, created_at
          ) VALUES (?, ?, ?, ?, ?, NOW())`,
          [webhook.id, 'invalid_token', 'high', clientIP, 'Invalid authentication token provided']
        );

        // Update stats
        await req.sellerPool.query(
          `UPDATE webhook_subscriptions SET 
            events_failed = events_failed + 1,
            failed_attempts_count = failed_attempts_count + 1,
            last_failed_attempt = NOW()
           WHERE id = ?`,
          [webhook.id]
        );

        return res.status(401).json({ error: 'Invalid authentication token' });
      }
    }

    // Validate event type - check payload, headers (Shopify), or default to 'unknown'
    let eventType = payload.type || payload.event || payload.event_type;
    
    // For Shopify webhooks, check X-Shopify-Topic header
    if (!eventType && req.headers['x-shopify-topic']) {
      const shopifyTopic = req.headers['x-shopify-topic'];
      // Map Shopify topics to our event names
      // "inventory_levels/update" -> "inventory.sync"
      if (shopifyTopic === 'inventory_levels/update') {
        eventType = 'inventory.sync';
      } else {
        // For other topics, convert "resource/action" to "resource.action"
        eventType = shopifyTopic.replace('/', '.');
      }
    }
    
    // If still no event type, default to 'unknown'
    if (!eventType) {
      eventType = 'unknown';
    }
    
    let allowedEvents = [];
    try {
      if (webhook.events) {
        allowedEvents = JSON.parse(webhook.events);
      }
    } catch (e) {
      console.log(`   ⚠️  Failed to parse allowed events`);
    }

    if (allowedEvents.length > 0 && !allowedEvents.includes(eventType)) {
      console.log(`   ⚠️  Event type "${eventType}" not in allowed list: ${allowedEvents.join(', ')}`);
      
      // Log but don't reject - log as warning
      await req.sellerPool.query(
        `INSERT INTO webhook_event_logs (
          subscription_id,
          connection_id,
          webhook_topic,
          payload,
          filter_matched,
          processed,
          error_message,
          created_at
        ) VALUES (?, NULL, ?, ?, ?, ?, ?, NOW())`,
        [
          webhook.id,
          eventType,
          JSON.stringify(payload),
          false,
          false,
          `Event type not in allowed list: ${allowedEvents.join(', ')}`,
        ]
      );

      await req.sellerPool.query(
        'UPDATE webhook_subscriptions SET events_failed = events_failed + 1 WHERE id = ?',
        [webhook.id]
      );

      return res.status(400).json({ 
        error: 'Event type not accepted',
        allowedTypes: allowedEvents 
      });
    }

    // Process the payload
    console.log(`   ✅ Processing payload (event: ${eventType})`);
    
    const processingTime = Date.now() - startTime;

    // Log successful event
    await req.sellerPool.query(
      `INSERT INTO webhook_event_logs (
        subscription_id,
        connection_id,
        webhook_topic,
        payload,
        filter_matched,
        processed,
        processed_at,
        processing_time_ms,
        created_at
      ) VALUES (?, NULL, ?, ?, ?, ?, NOW(), ?, NOW())`,
      [
        webhook.id,
        eventType,
        JSON.stringify(payload),
        true,
        true,
        processingTime
      ]
    );

    // Update webhook statistics
    await req.sellerPool.query(
      `UPDATE webhook_subscriptions SET 
        events_received = events_received + 1,
        events_processed = events_processed + 1,
        last_triggered_at = NOW(),
        failed_attempts_count = 0
       WHERE id = ?`,
      [webhook.id]
    );

    // Update rate limiting - commented out as table doesn't exist yet
    // await req.sellerPool.query(
    //   `INSERT INTO webhook_rate_limits (subscription_id, time_window, request_count, created_at)
    //    VALUES (?, NOW(), 1, NOW())
    //    ON DUPLICATE KEY UPDATE request_count = request_count + 1`,
    //   [webhook.id]
    // );

    // Process inventory updates if event type is inventory.sync
    if (eventType === 'inventory.sync' && payload.inventory_item_id && payload.available !== undefined) {
      console.log('🔄 Processing inventory update from webhook...');
      console.log('📦 Full webhook payload:', JSON.stringify(payload, null, 2));
      
      const inventoryItemId = payload.inventory_item_id;
      const availableQuantity = payload.available;

      try {
        // First, try to find product by shopify_inventory_item_id
        let [products] = await req.sellerPool.query(
          `SELECT p.id as product_id, p.shop_id, p.name, p.fulfillment_type, p.sku
           FROM products p
           WHERE p.shopify_inventory_item_id = ?
           AND p.seller_id = ?
           LIMIT 1`,
          [inventoryItemId, webhook.created_by]
        );

        // If not found by inventory_item_id, try to fetch from Shopify API to get SKU
        if (!products || products.length === 0) {
          console.log(`⚠️ Product not found by inventory_item_id: ${inventoryItemId}`);
          console.log(`🔍 Attempting to fetch SKU from Shopify API...`);
          
          // Get Shopify connection for this webhook's creator
          const [connections] = await req.sellerPool.query(
            `SELECT sc.store_url, sc.access_token, sc.shop_id
             FROM shopify_connections sc
             WHERE sc.shop_id IN (
               SELECT shop_id FROM shops WHERE seller_id = ?
             )
             LIMIT 1`,
            [webhook.created_by]
          );

          if (connections && connections.length > 0) {
            const connection = connections[0];
            
            try {
              // Fetch inventory item from Shopify to get SKU
              const response = await fetch(
                `https://${connection.store_url}/admin/api/2024-10/inventory_items/${inventoryItemId}.json`,
                {
                  headers: {
                    'X-Shopify-Access-Token': connection.access_token,
                    'Content-Type': 'application/json'
                  }
                }
              );

              if (response.ok) {
                const data = await response.json();
                const sku = data.inventory_item?.sku;
                
                console.log('📦 Shopify API response:', JSON.stringify(data, null, 2));
                
                if (sku) {
                  console.log(`✅ Found SKU from Shopify: ${sku}`);
                  
                  // Find product by SKU
                  [products] = await req.sellerPool.query(
                    `SELECT p.id as product_id, p.shop_id, p.name, p.fulfillment_type, p.sku
                     FROM products p
                     WHERE p.sku = ?
                     AND p.shop_id = ?
                     LIMIT 1`,
                    [sku, connection.shop_id]
                  );

                  if (products && products.length > 0) {
                    console.log(`✅ Product matched by SKU: ${products[0].name}`);
                    
                    // Save inventory_item_id for future webhooks
                    await req.sellerPool.query(
                      'UPDATE products SET shopify_inventory_item_id = ? WHERE id = ?',
                      [inventoryItemId, products[0].product_id]
                    );
                    console.log(`✅ Saved inventory_item_id for future webhooks`);
                  }
                } else {
                  console.log(`⚠️ No SKU found in Shopify inventory item`);
                }
              } else {
                console.log(`❌ Failed to fetch from Shopify API: ${response.status}`);
              }
            } catch (fetchError) {
              console.error('❌ Error fetching from Shopify:', fetchError.message);
            }
          } else {
            console.log(`⚠️ No Shopify connection found for webhook creator`);
          }
        }

        if (products && products.length > 0) {
          const product = products[0];
          
          // Only update inventory for self-managed products
          if (product.fulfillment_type === 'platform_warehouse') {
            console.log(`⚠️ Skipping inventory update for product ${product.product_id} - warehouse fulfillment`);
          } else {
            console.log(`✅ Product found: ${product.name} (${product.product_id})`);
            
            // Check if inventory record exists
            const [existing] = await req.sellerPool.query(
              'SELECT id FROM inventory WHERE product_id = ? AND shop_id = ?',
              [product.product_id, product.shop_id]
            );

            if (existing && existing.length > 0) {
              // Update existing inventory
              await req.sellerPool.query(
                'UPDATE inventory SET quantity = ? WHERE product_id = ? AND shop_id = ?',
                [availableQuantity, product.product_id, product.shop_id]
              );
              console.log(`✅ Updated inventory for product ${product.product_id}: ${availableQuantity}`);
            } else {
              // Insert new inventory record
              await req.sellerPool.query(
                'INSERT INTO inventory (product_id, shop_id, quantity, low_stock_threshold) VALUES (?, ?, ?, 5)',
                [product.product_id, product.shop_id, availableQuantity]
              );
              console.log(`✅ Created inventory for product ${product.product_id}: ${availableQuantity}`);
            }

            // Log inventory transaction
            await req.sellerPool.query(
              `INSERT INTO inventory_transactions 
               (product_id, shop_id, quantity_change, transaction_type, notes) 
               VALUES (?, ?, ?, 'adjustment', 'Generic webhook sync')`,
              [product.product_id, product.shop_id, availableQuantity]
            );

            // Broadcast real-time update via WebSocket
            if (req.wss) {
              req.wss.broadcastToChannel(`inventory:${product.shop_id}`, {
                type: 'inventory_updated',
                timestamp: new Date().toISOString(),
                data: {
                  productId: product.product_id,
                  shopId: product.shop_id,
                  quantity: availableQuantity,
                  source: 'generic_webhook'
                }
              });
              console.log(`📡 Broadcasted inventory update to channel: inventory:${product.shop_id}`);
            }
          }
        } else {
          console.log(`⚠️ No product found with inventory_item_id: ${inventoryItemId}`);
          console.log(`💡 Product needs to be synced from Shopify first`);
        }
      } catch (invError) {
        console.error('❌ Error processing inventory update:', invError);
        // Don't fail the webhook - we already logged it as processed
      }
    }

    console.log(`   ✅ Processed successfully in ${processingTime}ms`);

    res.status(200).json({ 
      success: true,
      message: 'Webhook received successfully',
      webhookId: webhook.id,
      eventType,
      processingTime: `${processingTime}ms`
    });

  } catch (error) {
    console.error(`   ❌ Error processing webhook:`, error);
    
    const processingTime = Date.now() - startTime;

    // Try to log error if we have webhook ID
    try {
      const [webhooks] = await req.sellerPool.query(
        'SELECT id FROM webhook_subscriptions WHERE webhook_slug = ? AND webhook_type = "incoming"',
        [webhook_slug]
      );

      if (webhooks.length > 0) {
        await req.sellerPool.query(
          `UPDATE webhook_subscriptions SET 
            events_failed = events_failed + 1,
            last_error = ?,
            last_failed_attempt = NOW()
           WHERE id = ?`,
          [error.message, webhooks[0].id]
        );
      }
    } catch (logError) {
      console.error('Failed to log error:', logError);
    }

    res.status(500).json({ 
      success: false,
      error: 'Failed to process webhook',
      message: error.message 
    });
  }
});

module.exports = router;
