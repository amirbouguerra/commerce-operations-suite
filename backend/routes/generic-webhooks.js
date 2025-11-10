const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const jwt = require('jsonwebtoken');

/**
 * Generic Webhooks API Routes
 * These endpoints manage incoming webhooks (where external services POST data to us)
 */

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
    req.user = user;
    next();
  });
}

/**
 * GET /api/webhooks/generic
 * Get all generic incoming webhooks for the authenticated user
 */
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId || req.user.id;
    
    const [webhooks] = await req.sellerPool.query(
      `SELECT 
        id,
        webhook_title as name,
        description,
        webhook_slug,
        custom_payload_schema as events,
        allowed_ips as allowedIPs,
        is_active as isActive,
        events_received as totalRequests,
        events_processed as successfulRequests,
        events_failed as rejectedRequests,
        last_triggered_at as lastReceivedAt,
        created_at as createdAt,
        updated_at as updatedAt
       FROM webhook_subscriptions 
       WHERE webhook_type = 'incoming' 
       AND created_by = ?
       ORDER BY created_at DESC`,
      [userId]
    );

    // Transform data for frontend
    const transformedWebhooks = webhooks.map(wh => {
      // Parse JSON fields
      let events = [];
      let allowedIPs = [];
      
      try {
        if (wh.events) events = JSON.parse(wh.events);
      } catch (e) {
        events = [];
      }
      
      try {
        if (wh.allowedIPs) {
          // Handle both JSON array and comma-separated string
          if (wh.allowedIPs.startsWith('[')) {
            allowedIPs = JSON.parse(wh.allowedIPs);
          } else {
            allowedIPs = wh.allowedIPs.split(',').map(ip => ip.trim()).filter(ip => ip);
          }
        }
      } catch (e) {
        allowedIPs = [];
      }

      // Generate webhook URL
      const baseUrl = process.env.API_URL || 'http://localhost:5000';
      const webhookUrl = `${baseUrl}/webhooks/incoming/${wh.webhook_slug}`;

      return {
        id: wh.id,
        name: wh.name,
        description: wh.description,
        webhookUrl,
        events,
        allowedIPs,
        isActive: Boolean(wh.isActive),
        totalRequests: wh.totalRequests || 0,
        successfulRequests: wh.successfulRequests || 0,
        rejectedRequests: wh.rejectedRequests || 0,
        successRate: wh.totalRequests > 0 
          ? Math.round((wh.successfulRequests / wh.totalRequests) * 100) 
          : 0,
        lastReceivedAt: wh.lastReceivedAt,
        createdAt: wh.createdAt,
        updatedAt: wh.updatedAt
      };
    });

    res.json({ webhooks: transformedWebhooks });
  } catch (error) {
    console.error('Error fetching generic webhooks:', error);
    res.status(500).json({ error: 'Failed to fetch webhooks' });
  }
});

/**
 * POST /api/webhooks/generic
 * Create a new generic incoming webhook
 */
router.post('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId || req.user.id;
    const { name, description, events, allowedIPs, isActive } = req.body;

    // Validate input
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Webhook name is required' });
    }

    if (!events || !Array.isArray(events) || events.length === 0) {
      return res.status(400).json({ error: 'At least one event type is required' });
    }

    // Generate unique webhook slug and token
    const timestamp = Date.now();
    const randomStr = crypto.randomBytes(16).toString('hex');
    const webhook_slug = `wh_incoming_${timestamp}_${randomStr}`;
    const auth_secret = crypto.randomBytes(32).toString('hex');

    // Get user's first shop or use a default one
    const [userShops] = await req.sellerPool.query(
      'SELECT id FROM shops WHERE seller_id = ? LIMIT 1',
      [userId]
    );
    
    const shop_id = userShops.length > 0 ? userShops[0].id : 'STR-2C30E7'; // Default shop

    // Insert webhook
    const [result] = await req.sellerPool.query(
      `INSERT INTO webhook_subscriptions (
        shop_id,
        webhook_type,
        webhook_title,
        webhook_slug,
        description,
        custom_payload_schema,
        auth_method,
        auth_secret,
        http_method,
        allowed_ips,
        is_active,
        created_by,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [
        shop_id,
        'incoming',
        name,
        webhook_slug,
        description || null,
        JSON.stringify(events),
        'bearer_token',
        auth_secret,
        'POST',
        allowedIPs && allowedIPs.length > 0 ? allowedIPs.join(',') : null,
        isActive !== undefined ? isActive : true,
        userId
      ]
    );

    // Generate webhook URL
    const baseUrl = process.env.API_URL || 'http://localhost:5000';
    const webhookUrl = `${baseUrl}/webhooks/incoming/${webhook_slug}`;

    // Return created webhook
    const webhook = {
      id: result.insertId,
      name,
      description: description || null,
      webhookUrl,
      webhookToken: auth_secret,
      events,
      allowedIPs: allowedIPs || [],
      isActive: isActive !== undefined ? isActive : true,
      totalRequests: 0,
      successfulRequests: 0,
      rejectedRequests: 0,
      successRate: 0,
      lastReceivedAt: null,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    res.status(201).json({ webhook });
  } catch (error) {
    console.error('Error creating generic webhook:', error);
    res.status(500).json({ error: 'Failed to create webhook' });
  }
});

/**
 * PUT /api/webhooks/generic/:id
 * Update an existing generic webhook
 */
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId || req.user.id;
    const webhookId = req.params.id;
    const { name, description, events, allowedIPs, isActive } = req.body;

    // Verify ownership
    const [existing] = await req.sellerPool.query(
      'SELECT id FROM webhook_subscriptions WHERE id = ? AND created_by = ? AND webhook_type = "incoming"',
      [webhookId, userId]
    );

    if (existing.length === 0) {
      return res.status(404).json({ error: 'Webhook not found' });
    }

    // Update webhook
    await req.sellerPool.query(
      `UPDATE webhook_subscriptions SET
        webhook_title = ?,
        description = ?,
        custom_payload_schema = ?,
        allowed_ips = ?,
        is_active = ?,
        updated_at = NOW()
       WHERE id = ?`,
      [
        name,
        description || null,
        JSON.stringify(events),
        allowedIPs && allowedIPs.length > 0 ? allowedIPs.join(',') : null,
        isActive !== undefined ? isActive : true,
        webhookId
      ]
    );

    res.json({ message: 'Webhook updated successfully' });
  } catch (error) {
    console.error('Error updating webhook:', error);
    res.status(500).json({ error: 'Failed to update webhook' });
  }
});

/**
 * DELETE /api/webhooks/generic/:id
 * Delete a generic webhook
 */
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId || req.user.id;
    const webhookId = req.params.id;

    // Verify ownership
    const [existing] = await req.sellerPool.query(
      'SELECT id FROM webhook_subscriptions WHERE id = ? AND created_by = ? AND webhook_type = "incoming"',
      [webhookId, userId]
    );

    if (existing.length === 0) {
      return res.status(404).json({ error: 'Webhook not found' });
    }

    // Delete webhook (cascade will handle related logs)
    await req.sellerPool.query(
      'DELETE FROM webhook_subscriptions WHERE id = ?',
      [webhookId]
    );

    res.json({ message: 'Webhook deleted successfully' });
  } catch (error) {
    console.error('Error deleting webhook:', error);
    res.status(500).json({ error: 'Failed to delete webhook' });
  }
});

/**
 * POST /api/webhooks/generic/:id/toggle
 * Toggle webhook active status
 */
router.post('/:id/toggle', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId || req.user.id;
    const webhookId = req.params.id;

    // Verify ownership and get current status
    const [existing] = await req.sellerPool.query(
      'SELECT is_active FROM webhook_subscriptions WHERE id = ? AND created_by = ? AND webhook_type = "incoming"',
      [webhookId, userId]
    );

    if (existing.length === 0) {
      return res.status(404).json({ error: 'Webhook not found' });
    }

    const newStatus = !existing[0].is_active;

    // Toggle status
    await req.sellerPool.query(
      'UPDATE webhook_subscriptions SET is_active = ?, updated_at = NOW() WHERE id = ?',
      [newStatus, webhookId]
    );

    res.json({ isActive: Boolean(newStatus) });
  } catch (error) {
    console.error('Error toggling webhook:', error);
    res.status(500).json({ error: 'Failed to toggle webhook' });
  }
});

/**
 * POST /api/webhooks/generic/:id/test
 * Test a webhook by sending a sample request
 */
router.post('/:id/test', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId || req.user.id;
    const webhookId = req.params.id;
    const { payload } = req.body;

    // Get webhook details
    const [webhooks] = await req.sellerPool.query(
      'SELECT webhook_slug FROM webhook_subscriptions WHERE id = ? AND created_by = ? AND webhook_type = "incoming"',
      [webhookId, userId]
    );

    if (webhooks.length === 0) {
      return res.status(404).json({ error: 'Webhook not found' });
    }

    // Simulate incoming request
    const baseUrl = process.env.API_URL || 'http://localhost:5000';
    const webhookUrl = `${baseUrl}/webhooks/incoming/${webhooks[0].webhook_slug}`;

    res.json({ 
      message: 'Test payload ready',
      webhookUrl,
      testPayload: payload || {
        type: 'test.event',
        data: {
          message: 'This is a test webhook event',
          timestamp: new Date().toISOString()
        }
      }
    });
  } catch (error) {
    console.error('Error testing webhook:', error);
    res.status(500).json({ error: 'Failed to test webhook' });
  }
});

module.exports = router;
