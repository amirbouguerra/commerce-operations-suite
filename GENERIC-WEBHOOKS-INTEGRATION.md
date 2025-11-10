# Generic Incoming Webhooks - Database Integration Guide

## ✅ Current Status

Your XAMPP MySQL database already has an excellent webhook system in place!

### Existing Tables (Perfect for Integration!)
- ✅ `webhook_subscriptions` - Already has `webhook_type` field (adding 'incoming' type)
- ✅ `webhook_event_logs` - Perfect for logging incoming requests
- ✅ `webhook_security_logs` - Track security violations
- ✅ `webhook_rate_limits` - Prevent abuse
- ✅ `webhook_performance_metrics` - Monitor performance

### Your Current Webhooks
1. **Inv Test** - 4 events received/processed
2. **Inventory** - 41 events received/processed

## 🔧 Integration Steps

### Step 1: Update Database Schema

Run this SQL to add support for incoming webhooks:

```bash
# From your project root
cd backend
mysql -u root -p seller_portal < db/add_incoming_webhooks.sql
```

Or manually run in phpMyAdmin (XAMPP):
1. Start XAMPP Control Panel (on D: drive)
2. Start Apache and MySQL
3. Open http://localhost/phpmyadmin
4. Select `seller_portal` database
5. Go to SQL tab
6. Copy and paste contents of `backend/db/add_incoming_webhooks.sql`
7. Click "Go"

**What this does:**
- Adds 'incoming' to webhook_type ENUM
- Creates index for faster webhook lookups
- Your existing Shopify webhooks remain untouched!

### Step 2: Integrate API Routes

Add to `backend/server.js` (around line 200, after other route definitions):

```javascript
// Generic Incoming Webhooks API
const genericWebhooksRouter = require('./routes/generic-webhooks');
const incomingWebhooksRouter = require('./routes/incoming-webhooks');

app.use('/api/webhooks/generic', genericWebhooksRouter);
app.use('/webhooks/incoming', incomingWebhooksRouter);
```

### Step 3: Test the Integration

**Create a webhook:**
```bash
curl -X POST http://localhost:5000/api/webhooks/generic \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Product Import Webhook",
    "description": "Receives product data from supplier",
    "events": ["product.data", "inventory.sync"],
    "allowedIPs": [],
    "isActive": true
  }'
```

**Response includes:**
```json
{
  "webhook": {
    "id": 3,
    "name": "Product Import Webhook",
    "webhookUrl": "https://your-domain.com/webhooks/incoming/wh_incoming_1762776216401_abc123...",
    "webhookToken": "secret-token-here",
    "events": ["product.data", "inventory.sync"]
  }
}
```

**Test incoming request:**
```bash
curl -X POST https://your-domain.com/webhooks/incoming/wh_incoming_1762776216401_abc123... \
  -H "Authorization: Bearer secret-token-here" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "product.data",
    "data": {
      "sku": "PROD-001",
      "name": "Test Product",
      "price": 29.99
    }
  }'
```

## 📊 Database Structure

### How Data is Stored

**webhook_subscriptions table:**
```
id: 3
webhook_type: 'incoming'
webhook_title: 'Product Import Webhook'
webhook_slug: 'wh_incoming_1762776216401_abc123...'
description: 'Receives product data from supplier'
custom_payload_schema: '["product.data","inventory.sync"]'
auth_method: 'bearer_token'
auth_secret: 'secret-token-here'
allowed_ips: '192.168.1.1,10.0.0.5' (or NULL)
is_active: 1
events_received: 0
events_processed: 0
events_failed: 0
```

**webhook_event_logs table:**
```
id: 95
subscription_id: 3
webhook_topic: 'product.data'
payload: '{"type":"product.data","data":{...}}'
filter_matched: 1
processed: 1
processing_time_ms: 45
created_at: 2025-11-10 16:45:00
```

## 🔒 Security Features

### IP Whitelisting
- Store comma-separated IPs in `allowed_ips` field
- Automatically validated before processing
- Violations logged to `webhook_security_logs`

### Token Authentication
- Unique `auth_secret` generated per webhook
- Sent as `Authorization: Bearer <token>` header
- Invalid tokens logged as security events

### Rate Limiting
- Tracked in `webhook_rate_limits` table
- Configurable per webhook
- Prevents abuse

### Audit Logging
All events logged:
- `webhook_event_logs` - All incoming requests
- `webhook_security_logs` - Security violations
- `webhook_performance_metrics` - Performance data

## 🚀 Integration with Frontend

Your React frontend is already built! Just needs the backend running.

**API Endpoints Available:**
- `GET /api/webhooks/generic` - List webhooks
- `POST /api/webhooks/generic` - Create webhook
- `PUT /api/webhooks/generic/:id` - Update webhook
- `DELETE /api/webhooks/generic/:id` - Delete webhook
- `POST /api/webhooks/generic/:id/toggle` - Toggle active status
- `POST /api/webhooks/generic/:id/test` - Test webhook

**Webhook Receiver:**
- `POST /webhooks/incoming/:webhook_slug` - Receive data

## 📝 Example Use Cases

### 1. Product Import from Supplier
```javascript
// Webhook: Product Import
// Events: ["product.data", "inventory.sync"]
// IP Whitelist: ["supplier-ip-address"]

// Supplier POSTs to your webhook:
POST /webhooks/incoming/wh_incoming_...
{
  "type": "product.data",
  "data": {
    "sku": "WIDGET-001",
    "name": "Premium Widget",
    "cost": 15.00,
    "retail": 29.99,
    "stock": 500
  }
}

// Your system:
// 1. Validates IP and token
// 2. Checks event type is allowed
// 3. Logs to webhook_event_logs
// 4. Updates statistics
// 5. Returns success
```

### 2. Payment Gateway Notifications
```javascript
// Webhook: Payment Confirmations
// Events: ["purchase.completed", "payment.refunded"]

POST /webhooks/incoming/wh_incoming_...
{
  "type": "purchase.completed",
  "data": {
    "transactionId": "TXN-123456",
    "amount": 149.99,
    "currency": "USD",
    "orderId": "ORD-789"
  }
}
```

### 3. Order Fulfillment Updates
```javascript
// Webhook: Fulfillment Center
// Events: ["order.shipped", "order.delivered"]

POST /webhooks/incoming/wh_incoming_...
{
  "type": "order.shipped",
  "data": {
    "orderId": "ORD-789",
    "trackingNumber": "1Z999AA1234567890",
    "carrier": "UPS",
    "estimatedDelivery": "2025-11-15"
  }
}
```

## 🔍 Monitoring & Debugging

### View Webhook Logs
```sql
-- Recent webhook events
SELECT 
  ws.webhook_title,
  wel.webhook_topic,
  wel.processed,
  wel.processing_time_ms,
  wel.error_message,
  wel.created_at
FROM webhook_event_logs wel
JOIN webhook_subscriptions ws ON wel.subscription_id = ws.id
WHERE ws.webhook_type = 'incoming'
ORDER BY wel.created_at DESC
LIMIT 20;
```

### View Security Logs
```sql
-- Security violations
SELECT 
  ws.webhook_title,
  wsl.event_type,
  wsl.severity,
  wsl.ip_address,
  wsl.details,
  wsl.created_at
FROM webhook_security_logs wsl
JOIN webhook_subscriptions ws ON wsl.subscription_id = ws.id
WHERE ws.webhook_type = 'incoming'
ORDER BY wsl.created_at DESC;
```

### Webhook Statistics
```sql
-- Performance stats
SELECT 
  webhook_title,
  events_received,
  events_processed,
  events_failed,
  ROUND((events_processed / events_received * 100), 2) as success_rate,
  last_triggered_at
FROM webhook_subscriptions
WHERE webhook_type = 'incoming'
AND events_received > 0;
```

## ⚡ Performance Tips

1. **Payload Size**: Limited to 10MB per request
2. **Timeout**: Requests timeout after 30 seconds
3. **Rate Limiting**: Configurable per webhook
4. **Async Processing**: Consider queue for heavy payloads
5. **Database Indexes**: Already optimized for fast lookups

## 🛠️ Troubleshooting

### Webhook Not Receiving Data
1. Check webhook is active: `is_active = 1`
2. Verify IP whitelist settings
3. Confirm correct token being sent
4. Check webhook_security_logs for violations

### High Rejection Rate
1. Review allowed event types
2. Check IP whitelist is not too restrictive
3. Verify payload format matches expected schema

### Performance Issues
1. Review processing_time_ms in logs
2. Check webhook_performance_metrics table
3. Consider pagination for large payloads
4. Enable rate limiting

## 📚 Next Steps

1. ✅ Run SQL migration (`add_incoming_webhooks.sql`)
2. ✅ Add routes to `backend/server.js`
3. ✅ Restart backend server
4. ✅ Test with Postman/curl
5. ✅ Access UI at `/dashboard/generic-webhooks`
6. ✅ Create your first incoming webhook!

## 🎉 Benefits

**Reuses Your Existing System:**
- Same database structure
- Same logging mechanisms
- Same security features
- Same monitoring tools
- Existing Shopify webhooks unaffected!

**New Capabilities:**
- Receive data from ANY external service
- No Shopify connection required
- Custom event types
- IP whitelisting
- Token-based auth
- Full audit trail

**Integrated UI:**
- Modern React dashboard
- Real-time statistics
- Easy webhook management
- Copy URL with one click
- Test webhooks directly from UI
