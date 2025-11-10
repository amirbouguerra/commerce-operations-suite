# Incoming Webhooks - Quick Reference

## Accessing the Webhooks Dashboard

### URL Navigation
Direct URL: `https://yourdomain.com/dashboard/generic-webhooks`

### From Apps Integration Page
1. Navigate to App Integration page: `/dashboard/apps`
2. Find "Generic Webhooks" card
3. Click "Manage Webhooks" button

### Back Button
- Click the back arrow (←) in the top-left corner to return to Apps Integration page
- Returns to: `/dashboard/apps`

## What Changed?

### ❌ Removed (Outgoing Webhook Features)
- URL input field for external services
- Custom headers section
- "Send events to external URLs" functionality
- Outgoing delivery terminology

### ✅ Added (Incoming Webhook Features)
- Description textarea
- Generated webhook URL with copy button
- IP whitelist textarea (optional security)
- "Receive data from external services" functionality
- Incoming request terminology

## Key Differences: Outgoing vs Incoming

| Feature | Outgoing Webhooks | Incoming Webhooks |
|---------|-------------------|-------------------|
| **URL** | User provides external URL | System generates unique URL |
| **Direction** | Platform SENDS data OUT | Platform RECEIVES data IN |
| **Headers** | Custom headers for auth | Not needed (validated by token/IP) |
| **Events** | Platform events trigger sends | External services choose when to send |
| **Security** | API keys in headers | IP whitelist + URL token |
| **Purpose** | Notify external services | Accept data from external sources |

## How to Use (Frontend)

### 1. Create New Webhook
1. Navigate to App Integration page
2. Click "Manage Webhooks" on Generic Webhooks card
3. Click "Create New Webhook" button
4. Fill in the form:
   - **Name**: "Product Import Webhook"
   - **Description**: "Receives product data from supplier system"
   - **Data Types**: Select "product.data", "inventory.sync"
   - **IP Whitelist**: (Optional) Add trusted IP addresses
   - **Active**: Check to enable immediately
5. Click "Create Webhook"
6. **Copy the generated URL** - this is what external services will POST to

### 2. Share Webhook URL
Give the generated URL to external services:
```
https://yourdomain.com/webhooks/abc123/token456
```

### 3. External Service Sends Data
External service POSTs JSON to your webhook URL:
```bash
curl -X POST https://yourdomain.com/webhooks/abc123/token456 \
  -H "Content-Type: application/json" \
  -d '{
    "type": "product.data",
    "data": {
      "id": "PROD123",
      "name": "Product Name",
      "price": 99.99
    }
  }'
```

### 4. Monitor Activity
- View total requests received
- Check success rate
- Review rejected requests
- See last received timestamp

## Data Types Available

| Category | Data Type | Description |
|----------|-----------|-------------|
| **Products** | product.data | New product data |
| | product.update | Product updates |
| | product.delete | Product deletions |
| **Inventory** | inventory.sync | Inventory synchronization |
| **Orders** | order.data | Order information |
| | order.status | Order status updates |
| **Payments** | purchase.completed | Purchase completion |
| **Customers** | customer.data | Customer information |
| **Custom** | custom.payload | Any custom data |

## Security Features

### IP Whitelist
- Add trusted IP addresses (one per line)
- Leave empty to accept from any IP
- Format: `192.168.1.1`
- Blocks unauthorized sources automatically

### URL Token
- Unique token embedded in webhook URL
- Prevents unauthorized access
- Auto-generated on creation
- Cannot be changed (regenerate by creating new webhook)

### Active/Inactive Toggle
- Disable webhook without deleting
- Rejected requests don't count toward statistics
- Can be toggled anytime

## Common Use Cases

### 1. Product Import System
```javascript
// Webhook: Product Import
// Data Types: product.data, inventory.sync
// Description: Import products from supplier feed

// External service sends:
POST /webhooks/abc123/token456
{
  "type": "product.data",
  "data": {
    "sku": "PROD-001",
    "name": "Widget",
    "price": 29.99,
    "stock": 100
  }
}
```

### 2. Order Notifications
```javascript
// Webhook: Order Updates
// Data Types: order.data, order.status
// Description: Receive order updates from fulfillment center

// External service sends:
POST /webhooks/def456/token789
{
  "type": "order.status",
  "data": {
    "orderId": "ORD-5678",
    "status": "shipped",
    "trackingNumber": "1Z999AA1"
  }
}
```

### 3. Payment Confirmations
```javascript
// Webhook: Payment Gateway
// Data Types: purchase.completed
// Description: Receive payment confirmations

// Payment processor sends:
POST /webhooks/ghi789/token012
{
  "type": "purchase.completed",
  "data": {
    "transactionId": "TXN-9999",
    "amount": 149.99,
    "status": "completed"
  }
}
```

## Troubleshooting

### Webhook Not Receiving Requests
1. ✅ Check webhook is **Active**
2. ✅ Verify external service is using correct URL
3. ✅ Check IP whitelist if configured
4. ✅ Review webhook logs for rejections

### High Rejection Rate
1. Check if IP whitelist is too restrictive
2. Verify external service is sending correct data types
3. Check payload format matches expected structure

### No Statistics Showing
1. Ensure webhook has received at least one request
2. Backend must be implemented and running
3. Check network connectivity

## Next Steps

The frontend is complete! To make this system functional:

1. **Backend API** - Implement endpoints to create/manage webhooks
2. **Receiver Endpoint** - Create the actual webhook receiver (POST /webhooks/:id/:token)
3. **Database** - Add tables for webhooks and logs
4. **Security** - Implement IP validation, rate limiting
5. **Logging** - Track all incoming requests
6. **Testing** - Test webhook functionality end-to-end

See `INCOMING-WEBHOOKS-SYSTEM.md` for complete implementation details.
