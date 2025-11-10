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

  try {
    // Find webhook by slug
    const [webhooks] = await req.sellerPool.execute(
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
      await req.sellerPool.execute(
        `INSERT INTO webhook_security_logs (
          subscription_id, event_type, severity, ip_address, details, created_at
        ) VALUES (?, ?, ?, ?, ?, NOW())`,
        [webhook.id, 'inactive_webhook_access', 'warning', clientIP, 'Attempt to access inactive webhook']
      );

      // Update failed count
      await req.sellerPool.execute(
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
        await req.sellerPool.execute(
          `INSERT INTO webhook_security_logs (
            subscription_id, event_type, severity, ip_address, details, created_at
          ) VALUES (?, ?, ?, ?, ?, NOW())`,
          [webhook.id, 'ip_whitelist_violation', 'high', clientIP, `Unauthorized IP attempted access`]
        );

        // Update stats
        await req.sellerPool.execute(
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
        await req.sellerPool.execute(
          `INSERT INTO webhook_security_logs (
            subscription_id, event_type, severity, ip_address, details, created_at
          ) VALUES (?, ?, ?, ?, ?, NOW())`,
          [webhook.id, 'invalid_token', 'high', clientIP, 'Invalid authentication token provided']
        );

        // Update stats
        await req.sellerPool.execute(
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

    // Validate event type if payload contains one
    let eventType = payload.type || payload.event || payload.event_type || 'unknown';
    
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
      await req.sellerPool.execute(
        `INSERT INTO webhook_event_logs (
          subscription_id,
          connection_id,
          webhook_topic,
          payload,
          filter_matched,
          processed,
          error_message,
          created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
          webhook.id,
          1, // Generic connection ID
          eventType,
          JSON.stringify(payload),
          false,
          false,
          `Event type not in allowed list: ${allowedEvents.join(', ')}`,
        ]
      );

      await req.sellerPool.execute(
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
    await req.sellerPool.execute(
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
      ) VALUES (?, ?, ?, ?, ?, ?, NOW(), ?, NOW())`,
      [
        webhook.id,
        1, // Generic connection ID
        eventType,
        JSON.stringify(payload),
        true,
        true,
        processingTime
      ]
    );

    // Update webhook statistics
    await req.sellerPool.execute(
      `UPDATE webhook_subscriptions SET 
        events_received = events_received + 1,
        events_processed = events_processed + 1,
        last_triggered_at = NOW(),
        failed_attempts_count = 0
       WHERE id = ?`,
      [webhook.id]
    );

    // Update rate limiting
    await req.sellerPool.execute(
      `INSERT INTO webhook_rate_limits (subscription_id, time_window, request_count, created_at)
       VALUES (?, NOW(), 1, NOW())
       ON DUPLICATE KEY UPDATE request_count = request_count + 1`,
      [webhook.id]
    );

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
      const [webhooks] = await req.sellerPool.execute(
        'SELECT id FROM webhook_subscriptions WHERE webhook_slug = ? AND webhook_type = "incoming"',
        [webhook_slug]
      );

      if (webhooks.length > 0) {
        await req.sellerPool.execute(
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
