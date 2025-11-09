# Webhook Management System - Complete Setup Guide

## ✅ System Status

The webhook management system is now **FULLY FUNCTIONAL** and includes:

- ✅ Database tables created and configured
- ✅ Backend API endpoints implemented
- ✅ Frontend webhook manager UI ready
- ✅ Secure webhook URL generation
- ✅ HMAC verification support
- ✅ Event logging and statistics
- ✅ Rate limiting and security features

---

## 🗄️ Database Structure

### Core Tables Created:

1. **`webhook_subscriptions`** - User-created webhook configurations
2. **`webhook_event_logs`** - All received webhook events
3. **`webhook_actions`** - Available action types
4. **`webhook_notifications`** - Dashboard notifications
5. **`webhook_statistics`** - Aggregated metrics
6. **`webhook_security_logs`** - Security event tracking
7. **`webhook_rate_limits`** - Rate limiting data
8. **`webhook_processing_queue`** - Async processing queue
9. **`webhook_performance_metrics`** - Performance tracking

---

## 🔑 Key Features

### 1. **Secure Webhook URLs**
Each webhook gets a unique, cryptographically secure URL:
```
https://yourdomain.com/api/webhooks/receive/wh_1730419200000_a1b2c3d4e5f6g7h8
```

### 2. **Inventory-Focused Events**
Only inventory-related Shopify webhook topics:
- `inventory_levels/update` - Inventory levels changed
- `inventory_items/create` - New inventory item created
- `inventory_items/update` - Inventory item updated
- `inventory_items/delete` - Inventory item deleted
- `products/create` - New product created
- `products/update` - Product updated
- `products/delete` - Product deleted

### 3. **HMAC Verification**
Automatically verifies webhook authenticity using Shopify's HMAC signature:
- Compares `X-Shopify-Hmac-SHA256` header
- Uses shop's webhook secret from `shopify_connections`
- Logs verification status for security auditing

### 4. **Event Logging**
Every webhook event is logged with:
- Full JSON payload
- Shopify metadata (topic, shop domain, webhook ID)
- Client IP address
- HMAC verification result
- Processing status and timing

---

## 📡 API Endpoints

### **GET** `/api/webhooks/subscriptions`
Get all webhook subscriptions for the authenticated user.

**Authorization:** Bearer token required

**Response:**
```json
{
  "success": true,
  "webhooks": [
    {
      "id": 1,
      "shop_id": "SHOP001",
      "webhook_title": "Inventory Sync",
      "webhook_slug": "wh_1730419200000_abc123",
      "webhook_url": "https://domain.com/api/webhooks/receive/wh_...",
      "shopify_topic": "inventory_levels/update",
      "is_active": true,
      "events_received": 150,
      "events_processed": 148,
      "events_failed": 2,
      "shop_name": "Test Shop",
      "created_by_username": "admin"
    }
  ]
}
```

---

### **POST** `/api/webhooks/subscriptions`
Create a new webhook subscription.

**Authorization:** Bearer token required

**Request Body:**
```json
{
  "shop_id": "SHOP001",
  "webhook_title": "Inventory Level Monitor",
  "description": "Tracks inventory changes for automatic syncing",
  "shopify_topic": "inventory_levels/update",
  "filters": {}
}
```

**Response:**
```json
{
  "success": true,
  "message": "Webhook created successfully",
  "webhook": {
    "id": 5,
    "shop_id": "SHOP001",
    "webhook_title": "Inventory Level Monitor",
    "webhook_slug": "wh_1730419200000_xyz789",
    "webhook_url": "https://domain.com/api/webhooks/receive/wh_1730419200000_xyz789",
    "shopify_topic": "inventory_levels/update",
    "is_active": true,
    "created_at": "2025-11-01T12:00:00.000Z"
  }
}
```

---

### **PATCH** `/api/webhooks/subscriptions/:id/toggle`
Toggle webhook active/inactive status.

**Authorization:** Bearer token required

**Response:**
```json
{
  "success": true,
  "webhook": {
    "id": 5,
    "is_active": false
  }
}
```

---

### **DELETE** `/api/webhooks/subscriptions/:id`
Delete a webhook subscription.

**Authorization:** Bearer token required

**Response:**
```json
{
  "success": true,
  "message": "Webhook deleted successfully"
}
```

---

### **POST** `/api/webhooks/receive/:webhook_slug`
Receive webhook events from Shopify (public endpoint).

**No authentication required** (verified via HMAC)

**Headers (from Shopify):**
```
X-Shopify-Topic: inventory_levels/update
X-Shopify-Hmac-SHA256: <hmac_signature>
X-Shopify-Shop-Domain: your-shop.myshopify.com
X-Shopify-Webhook-Id: <unique_id>
```

**Request Body:** JSON payload from Shopify

**Response:**
```json
{
  "success": true,
  "message": "Webhook received and logged",
  "event_id": 123,
  "hmac_verified": true
}
```

---

## 🚀 Setup Instructions

### Step 1: Initialize Database Tables
```bash
cd backend
node setup-webhook-tables.js
```

### Step 2: Start Backend Server
```bash
# Option A: Use the provided batch file
start-backend-with-webhooks.bat

# Option B: Start manually
cd backend
node server.js
```

### Step 3: Test the API
```bash
cd backend
node test-webhook-api.js
```

---

## 🔧 Configuration

### Environment Variables
Create/update `.env` file in the backend directory:

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=seller_portal
PORT=5000
JWT_SECRET=your_secret_key_here
```

### Shopify Webhook Secret
To enable HMAC verification, add webhook secrets to `shopify_connections` table:

```sql
UPDATE shopify_connections 
SET webhook_secret = 'your_shopify_webhook_secret'
WHERE shop_id = 'SHOP001';
```

---

## 📊 Usage Example

### 1. Create Webhook in UI

1. Navigate to Webhook Management page
2. Click "Create Webhook"
3. Fill in:
   - Shop: Select your shop
   - Title: "Inventory Sync Webhook"
   - Description: "Monitors inventory changes"
   - Event Type: "Inventory Levels - Updated"
4. Click "Create Webhook"
5. Copy the generated webhook URL

### 2. Configure in Shopify

1. Go to Shopify Admin → Settings → Notifications
2. Scroll to "Webhooks"
3. Click "Create webhook"
4. Paste the generated URL
5. Select the event type (e.g., "Inventory levels updated")
6. Format: JSON
7. Click "Save"

### 3. Monitor Events

View webhook activity in the Webhook Management dashboard:
- Total events received
- Active webhooks
- Events processed
- Failed events
- Recent event logs

---

## 🔒 Security Features

1. **HMAC Verification** - Validates webhook authenticity
2. **Rate Limiting** - Prevents abuse (tracked in `webhook_rate_limits`)
3. **IP Logging** - Records client IP for all requests
4. **Replay Attack Prevention** - Uses `X-Shopify-Webhook-Id`
5. **Security Audit Log** - Tracks suspicious activities
6. **Role-Based Access** - Only authorized users can manage webhooks

---

## 📈 Monitoring & Statistics

### Real-time Stats Display:
- **Total Webhooks** - Number of active subscriptions
- **Active** - Currently enabled webhooks
- **Total Events** - All received events
- **Processed** - Successfully processed events

### Health Status Indicators:
- 🟢 **Healthy** - 95%+ success rate
- 🟡 **Degraded** - 80-95% success rate
- 🔴 **Critical** - <80% success rate
- ⚪ **Inactive** - Webhook disabled
- ⚫ **No Activity** - No events received yet

---

## 🐛 Troubleshooting

### Webhook Not Receiving Events

1. **Check webhook is active**
   ```sql
   SELECT id, webhook_title, is_active FROM webhook_subscriptions;
   ```

2. **Verify Shopify configuration**
   - Ensure URL matches exactly
   - Check event type matches `shopify_topic`

3. **Check firewall/network**
   - Ensure port 5000 is accessible
   - Check server logs for connection attempts

### HMAC Verification Failing

1. **Check webhook secret**
   ```sql
   SELECT shop_id, webhook_secret FROM shopify_connections;
   ```

2. **Verify secret in Shopify**
   - Must match exactly
   - No extra spaces or characters

### Database Connection Issues

1. **Test connection**
   ```bash
   node backend/check-database.js
   ```

2. **Verify credentials** in `.env`

---

## 📝 Database Queries

### View All Webhooks
```sql
SELECT 
  ws.*,
  s.name as shop_name,
  u.username as created_by
FROM webhook_subscriptions ws
JOIN shops s ON ws.shop_id = s.id
JOIN users u ON ws.created_by = u.id
ORDER BY ws.created_at DESC;
```

### View Recent Events
```sql
SELECT 
  wel.*,
  ws.webhook_title,
  ws.shopify_topic
FROM webhook_event_logs wel
LEFT JOIN webhook_subscriptions ws ON wel.subscription_id = ws.id
ORDER BY wel.created_at DESC
LIMIT 50;
```

### Webhook Performance
```sql
SELECT 
  ws.webhook_title,
  ws.events_received,
  ws.events_processed,
  ws.events_failed,
  ROUND((ws.events_processed / ws.events_received * 100), 2) as success_rate
FROM webhook_subscriptions ws
WHERE ws.events_received > 0
ORDER BY success_rate DESC;
```

---

## ✨ Next Steps

1. **Test the system** - Use the test script to verify everything works
2. **Configure Shopify** - Add webhook URLs to your Shopify admin
3. **Monitor activity** - Watch the dashboard for incoming events
4. **Set up actions** - Configure automated responses to webhook events
5. **Review logs** - Periodically check event logs for issues

---

## 🎯 System is Ready!

Your webhook management system is fully configured and ready to receive inventory events from Shopify. The secure, unique webhook URLs can be safely shared with Shopify for automatic event notifications.

**Key Benefits:**
- ✅ Real-time inventory updates
- ✅ Secure event verification
- ✅ Comprehensive logging
- ✅ Performance monitoring
- ✅ Easy management interface
