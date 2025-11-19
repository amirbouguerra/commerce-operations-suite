const express = require('express');
const router = express.Router();
const ShopifyOrderService = require('../services/ShopifyOrderService');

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
        created_by,
        shop_id
       FROM webhook_subscriptions 
       WHERE webhook_slug = ? AND webhook_type = 'incoming'`,
      [webhook_slug]
    );

    if (webhooks.length === 0) {
      return res.status(404).json({ error: 'Webhook not found' });
    }

    const webhook = webhooks[0];

    // Check if webhook is active
    if (!webhook.is_active) {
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
    
    console.log(`📥 ${eventType}`);
    
    // REMOVED RESTRICTIVE EVENT FILTERING
    // We now accept all events and process the ones we care about
    // This allows orders.create, inventory.sync, products.update, etc.
    
    let allowedEvents = [];
    try {
      if (webhook.events) {
        allowedEvents = JSON.parse(webhook.events);
      }
    } catch (e) {
      // Failed to parse allowed events
    }

    // Log event for tracking, but DON'T reject unknown events
    if (allowedEvents.length > 0 && !allowedEvents.includes(eventType)) {
      console.log(`⚠️ Event "${eventType}" not in allowed list, but processing anyway`);
      console.log(`   Allowed: ${allowedEvents.join(', ')}`);
    }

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

    // DEBUG: Check what eventType and payload we have
    console.log(`🔍 Event Type: "${eventType}"`);
    console.log(`🔍 Payload ID: ${payload.id}`);

    // ========== PROCESS ORDERS.CREATE WEBHOOK ==========
    if (eventType === 'orders.create' && payload.id) {
      try {
        console.log(`\n========== SHOPIFY ORDER WEBHOOK ==========`);
        console.log(`Order ID: ${payload.id}`);
        console.log(`Order Number: #${payload.order_number || payload.number}`);
        console.log(`Created At: ${payload.created_at}`);
        
        console.log(`\n--- FINANCIAL INFO ---`);
        console.log(`Total: ${payload.total_price} ${payload.currency}`);
        console.log(`Subtotal: ${payload.subtotal_price}`);
        console.log(`Total Tax: ${payload.total_tax}`);
        console.log(`Total Discounts: ${payload.total_discounts}`);
        console.log(`Total Shipping: ${payload.total_shipping_price_set?.shop_money?.amount || 'N/A'}`);
        console.log(`Financial Status: ${payload.financial_status}`);
        console.log(`Fulfillment Status: ${payload.fulfillment_status || 'unfulfilled'}`);
        
        console.log(`\n--- CUSTOMER INFO ---`);
        console.log(`Customer ID: ${payload.customer?.id}`);
        console.log(`Email: ${payload.customer?.email}`);
        console.log(`First Name: ${payload.customer?.first_name}`);
        console.log(`Last Name: ${payload.customer?.last_name}`);
        console.log(`Phone: ${payload.customer?.phone || 'N/A'}`);
        
        console.log(`\n--- SHIPPING ADDRESS ---`);
        console.log(`Name: ${payload.shipping_address?.name}`);
        console.log(`Address 1: ${payload.shipping_address?.address1}`);
        console.log(`Address 2: ${payload.shipping_address?.address2 || 'N/A'}`);
        console.log(`City: ${payload.shipping_address?.city}`);
        console.log(`Province: ${payload.shipping_address?.province}`);
        console.log(`Country: ${payload.shipping_address?.country}`);
        console.log(`Zip: ${payload.shipping_address?.zip}`);
        console.log(`Phone: ${payload.shipping_address?.phone || 'N/A'}`);
        
        console.log(`\n--- LINE ITEMS (${payload.line_items?.length || 0}) ---`);
        payload.line_items?.forEach((item, index) => {
          console.log(`\nItem ${index + 1}:`);
          console.log(`  Product ID: ${item.product_id}`);
          console.log(`  Variant ID: ${item.variant_id}`);
          console.log(`  Title: ${item.title}`);
          console.log(`  Variant Title: ${item.variant_title || 'Default'}`);
          console.log(`  SKU: ${item.sku || 'N/A'}`);
          console.log(`  Quantity: ${item.quantity}`);
          console.log(`  Price: ${item.price}`);
          console.log(`  Total: ${item.price * item.quantity}`);
        });
        
        console.log(`\n--- OTHER INFO ---`);
        console.log(`Note: ${payload.note || 'N/A'}`);
        console.log(`Tags: ${payload.tags || 'N/A'}`);
        console.log(`Source Name: ${payload.source_name}`);
        console.log(`Confirmed: ${payload.confirmed}`);
        console.log(`Test Order: ${payload.test || false}`);
        
        // Check if order is too old (more than 1 hour old) - ignore Shopify retries of old orders
        const orderCreatedAt = new Date(payload.created_at);
        const now = new Date();
        const ageInMinutes = (now - orderCreatedAt) / (1000 * 60);
        
        if (ageInMinutes > 60) {
          console.log(`⚠️ OLD ORDER: Created ${Math.round(ageInMinutes)} minutes ago - ignoring retry`);
          console.log(`========================================\n`);
          return res.status(200).json({ 
            success: true,
            message: 'Old order ignored (Shopify retry)',
            ageInMinutes: Math.round(ageInMinutes)
          });
        }
        
        // Process and save order using ShopifyOrderService
        const orderService = new ShopifyOrderService(req.sellerPool);
        const result = await orderService.processOrder(payload, webhook.shop_id);
        
        if (result.duplicate) {
          console.log(`========================================\n`);
          return res.status(200).json({ 
            success: true,
            message: 'Duplicate order ignored',
            ...result
          });
        }
        
        console.log(`========================================\n`);
        
        // Broadcast real-time update via WebSocket
        if (req.wss && result.success) {
          const broadcastData = {
            type: 'order:created',
            timestamp: new Date().toISOString(),
            data: {
              orderId: result.orderId,
              orderNumber: result.orderNumber,
              shopId: webhook.shop_id,
              customerId: result.customerId,
              itemsCount: result.itemsCount,
              total: payload.total_price,
              currency: payload.currency
            }
          };
          
          const clientCount = req.wss.broadcastToChannel(`order:created`, broadcastData);
          console.log(`📡 WebSocket broadcast sent to ${clientCount} client(s)\n`);
        }

      } catch (orderError) {
        console.error(`❌ Error processing order:`, orderError.message);
      }
    }

    // Process products.update to sync product data and inventory_item_id
    if (eventType === 'products.update' && payload.variants && Array.isArray(payload.variants)) {
      // Update product-level data (title, description, status, etc.)
      if (payload.id && payload.title) {
        try {
          // Find product by Shopify product ID or by SKU from first variant
          const firstVariant = payload.variants[0];
          
          const [products] = await req.sellerPool.query(
            `SELECT p.id, p.shop_id, p.name
             FROM products p
             INNER JOIN shops s ON p.shop_id = s.id
             WHERE (p.shopify_product_id = ? OR (p.sku = ? AND ? IS NOT NULL)) 
             AND s.seller_id = ?
             LIMIT 1`,
            [payload.id, firstVariant?.sku, firstVariant?.sku, webhook.created_by]
          );

          if (products && products.length > 0) {
            const product = products[0];
            
            // Prepare update data
            const updateFields = [];
            const updateValues = [];

            // Update title (name)
            if (payload.title && payload.title !== product.name) {
              updateFields.push('name = ?');
              updateValues.push(payload.title);
            }

            // Update description (body_html)
            if (payload.body_html !== undefined) {
              updateFields.push('description = ?');
              updateValues.push(payload.body_html || '');
            }

            // Update shopify_product_id
            updateFields.push('shopify_product_id = ?');
            updateValues.push(payload.id);

            // Update status based on Shopify status
            if (payload.status) {
              const statusMap = {
                'active': 'active',
                'draft': 'inactive',
                'archived': 'inactive'
              };
              updateFields.push('status = ?');
              updateValues.push(statusMap[payload.status] || 'active');
            }

            if (updateFields.length > 0) {
              updateValues.push(product.id);
              await req.sellerPool.query(
                `UPDATE products SET ${updateFields.join(', ')} WHERE id = ?`,
                updateValues
              );
              console.log(`✅ Product: ${payload.title}`);
              
              // Broadcast product update via WebSocket
              if (req.wss) {
                req.wss.broadcastToChannel(`inventory:${product.shop_id}`, {
                  type: 'product_updated',
                  timestamp: new Date().toISOString(),
                  data: {
                    productId: product.id,
                    shopId: product.shop_id,
                    title: payload.title,
                    status: payload.status,
                    source: 'products_update_webhook'
                  }
                });
              }
            }
          }
        } catch (productUpdateError) {
          console.error(`❌ Error updating product:`, productUpdateError.message);
        }
      }
      
      // Update variant-level data (SKU, price, inventory_item_id)
      for (const variant of payload.variants) {
        if (variant.sku && variant.inventory_item_id) {
          try {
            // Find product by SKU in the webhook creator's shops
            const [products] = await req.sellerPool.query(
              `SELECT p.id, p.shop_id, p.name, p.shopify_inventory_item_id, p.selling_price
               FROM products p
               INNER JOIN shops s ON p.shop_id = s.id
               WHERE p.sku = ? AND s.seller_id = ?
               LIMIT 1`,
              [variant.sku, webhook.created_by]
            );

            if (products && products.length > 0) {
              const product = products[0];
              
              // Prepare variant update
              const variantUpdateFields = [];
              const variantUpdateValues = [];

              // Update shopify_inventory_item_id if not set or different
              if (product.shopify_inventory_item_id !== variant.inventory_item_id) {
                variantUpdateFields.push('shopify_inventory_item_id = ?');
                variantUpdateValues.push(variant.inventory_item_id);
              }

              // Update selling price if changed
              if (variant.price && parseFloat(variant.price) !== parseFloat(product.selling_price || 0)) {
                variantUpdateFields.push('selling_price = ?');
                variantUpdateValues.push(parseFloat(variant.price));
              }

              // Execute variant updates
              if (variantUpdateFields.length > 0) {
                variantUpdateValues.push(product.id);
                await req.sellerPool.query(
                  `UPDATE products SET ${variantUpdateFields.join(', ')} WHERE id = ?`,
                  variantUpdateValues
                );
              }

              // Also update inventory if quantity is present
              if (variant.inventory_quantity !== undefined) {
                const [existing] = await req.sellerPool.query(
                  'SELECT id FROM inventory WHERE product_id = ? AND shop_id = ?',
                  [product.id, product.shop_id]
                );

                if (existing && existing.length > 0) {
                  await req.sellerPool.query(
                    'UPDATE inventory SET quantity = ? WHERE product_id = ? AND shop_id = ?',
                    [variant.inventory_quantity, product.id, product.shop_id]
                  );
                } else {
                  await req.sellerPool.query(
                    'INSERT INTO inventory (product_id, shop_id, quantity, low_stock_threshold) VALUES (?, ?, ?, 5)',
                    [product.id, product.shop_id, variant.inventory_quantity]
                  );
                }

                // Broadcast real-time update via WebSocket
                if (req.wss) {
                  req.wss.broadcastToChannel(`inventory:${product.shop_id}`, {
                    type: 'inventory_updated',
                    timestamp: new Date().toISOString(),
                    data: {
                      productId: product.id,
                      shopId: product.shop_id,
                      quantity: variant.inventory_quantity,
                      source: 'products_update_webhook'
                    }
                  });
                  console.log(`✅ Inventory: ${product.name} (${variant.inventory_quantity})`);
                }
              }
            }
          } catch (syncError) {
            console.error(`❌ Error syncing variant:`, syncError.message);
          }
        }
      }
    }

    // Process inventory updates if event type is inventory.sync
    if (eventType === 'inventory.sync' && payload.inventory_item_id && payload.available !== undefined) {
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
                
                if (sku) {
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
                    // Save inventory_item_id for future webhooks
                    await req.sellerPool.query(
                      'UPDATE products SET shopify_inventory_item_id = ? WHERE id = ?',
                      [inventoryItemId, products[0].product_id]
                    );
                  }
                } else {
                  // No SKU found in Shopify inventory item
                }
              } else {
                // Failed to fetch from Shopify API
              }
            } catch (fetchError) {
              // Error fetching from Shopify
            }
          } else {
            console.log(`⚠️ No Shopify connection found for webhook creator`);
          }
        }

        if (products && products.length > 0) {
          const product = products[0];
          
          // Only update inventory for self-managed products
          if (product.fulfillment_type === 'platform_warehouse') {
            // Skip warehouse fulfillment
          } else {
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
            } else {
              // Insert new inventory record
              await req.sellerPool.query(
                'INSERT INTO inventory (product_id, shop_id, quantity, low_stock_threshold) VALUES (?, ?, ?, 5)',
                [product.product_id, product.shop_id, availableQuantity]
              );
            }

            console.log(`✅ Inventory: ${product.name} (${availableQuantity})`);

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
            }
          }
        }
      } catch (invError) {
        console.error(`❌ Error processing inventory:`, invError.message);
      }
    }

    console.log(`✅ ${processingTime}ms`);

    res.status(200).json({ 
      success: true,
      message: 'Webhook received successfully',
      webhookId: webhook.id,
      eventType,
      processingTime: `${processingTime}ms`
    });

  } catch (error) {
    console.error(`❌ Webhook error:`, error.message);
    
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
