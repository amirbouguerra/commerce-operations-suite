# Automatic Inventory Update via Shopify Webhooks

## Overview
The webhook system now **automatically updates your inventory** when changes occur in Shopify.

## How It Works

### 1. **Webhook Setup**
- Create a webhook subscription for `inventory_levels/update` topic
- Copy the generated webhook URL
- Add it to your Shopify Admin → Settings → Notifications → Webhooks

### 2. **Automatic Processing**
When Shopify sends an inventory update:

```
Shopify Inventory Change
         ↓
Your Webhook URL (http://localhost:5000/api/webhooks/receive/wh_...)
         ↓
Webhook Receiver validates HMAC signature
         ↓
Logs event to webhook_event_logs table
         ↓
Processes inventory_levels/update payload
         ↓
Finds product by shopify_inventory_item_id
         ↓
Updates inventory table with new quantity
         ↓
Logs transaction to inventory_transactions
         ↓
Returns success to Shopify
```

### 3. **Database Updates**
The system automatically:
- ✅ Updates `inventory` table with new quantity
- ✅ Logs change to `inventory_transactions` table
- ✅ Maintains full audit trail
- ✅ Keeps webhook stats updated

## Shopify Payload Example

```json
{
  "inventory_item_id": 43121787355360,
  "location_id": 65646108832,
  "available": 25,
  "updated_at": "2025-11-01T14:30:00Z"
}
```

## Required Database Fields

### products table
- `shopify_inventory_item_id` (BIGINT) - Links to Shopify's inventory item
- Already added via migration script

### inventory table
- `product_id` - Your product ID
- `shop_id` - Your shop ID
- `quantity` - Current stock level (updated automatically)
- `low_stock_threshold` - Alert threshold

### inventory_transactions table
- Logs all changes with:
  - `transaction_type` = 'adjustment'
  - `notes` = 'Shopify webhook sync'
  - Timestamp for audit trail

## How to Set Up

### Step 1: Link Products to Shopify
When you sync products from Shopify, the system stores `shopify_inventory_item_id` in your products table.

### Step 2: Create Webhook
1. Go to **Webhook Management** in your dashboard
2. Click **Create Webhook**
3. Select your shop
4. Choose topic: **inventory_levels/update**
5. Add title and description
6. Click **Create**

### Step 3: Configure in Shopify
1. Copy the webhook URL from the card
2. Go to Shopify Admin
3. Settings → Notifications
4. Scroll to **Webhooks**
5. Click **Create webhook**
6. Event: **Inventory - Inventory levels update**
7. Format: **JSON**
8. URL: Paste your webhook URL
9. API version: Latest (2024-10)
10. Click **Save**

### Step 4: Test
1. Update inventory in Shopify Admin
2. Check your `inventory` table - quantity should update automatically
3. Check `webhook_event_logs` table to see the event
4. Check `inventory_transactions` for the audit log

## Security

✅ **HMAC Verification**: Validates webhook authenticity  
✅ **Active Check**: Only processes active webhook subscriptions  
✅ **Shop Verification**: Ensures webhook targets correct shop  
✅ **Error Logging**: All failures logged for debugging

## Monitoring

Check webhook performance:
- **Events Received**: Total webhooks received
- **Events Processed**: Successfully processed webhooks
- **Events Failed**: Failed HMAC verification or errors
- **Last Triggered**: Most recent webhook received

## Troubleshooting

### Inventory Not Updating?

1. **Check webhook is active**: Toggle should show "Active"
2. **Verify product link**: Product must have `shopify_inventory_item_id` set
3. **Check webhook logs**: Look in `webhook_event_logs` table
4. **Verify HMAC**: Check `hmac_verified` field in logs
5. **Check server logs**: Look for "Processing inventory update" messages

### Finding shopify_inventory_item_id

When you sync a product from Shopify, the system automatically populates this field. If missing:
1. Re-sync product from Shopify
2. Or manually add using Shopify API product data

### Webhook Not Receiving Events?

1. **Check URL is public**: localhost URLs won't work in production
2. **Verify Shopify webhook config**: Check it's active in Shopify Admin
3. **Check server is running**: Webhook endpoint must be accessible
4. **Test with Shopify webhook tester**: Use "Send test notification"

## Logs & Debugging

### webhook_event_logs table
```sql
SELECT * FROM webhook_event_logs 
WHERE shopify_topic = 'inventory_levels/update' 
ORDER BY received_at DESC LIMIT 10;
```

### inventory_transactions table
```sql
SELECT * FROM inventory_transactions 
WHERE notes LIKE '%Shopify webhook%' 
ORDER BY created_at DESC LIMIT 10;
```

### Server console
Look for these messages:
- `🔄 Processing inventory update from Shopify webhook...`
- `✅ Updated inventory for product PRD-XXXXXX: 25`
- `✅ Created inventory for product PRD-XXXXXX: 25`

## Benefits

✅ **Real-time sync**: Inventory updates immediately  
✅ **No manual intervention**: Fully automatic  
✅ **Full audit trail**: Every change logged  
✅ **Error handling**: Failures logged, not silent  
✅ **Scalable**: Handles high-volume webhooks  

## Production Deployment

For production, you need:
1. **Public URL**: Use a domain (not localhost)
2. **HTTPS**: Shopify requires secure webhooks
3. **Webhook secret**: Configure in Shopify connection settings
4. **Monitoring**: Set up alerts for failed webhooks
5. **Backup sync**: Periodic full inventory sync as backup

## Technical Details

### Code Location
`backend/server.js` - Lines 3450-3560

### Key Functions
- `POST /api/webhooks/receive/:webhook_slug` - Receives webhooks
- Inventory processing logic embedded in webhook handler
- Updates inventory table directly
- Logs to inventory_transactions for audit

### Dependencies
- `mysql2` - Database connection
- `crypto` - HMAC validation
- Body parser for raw JSON payload

---

**Status**: ✅ Fully Functional  
**Last Updated**: November 1, 2025  
**Version**: 1.0
