# Shopify Webhooks Setup Guide

## 🎯 What You Get

When you create, update, or delete a product in Shopify, it will **automatically appear/update/remove** in your seller dashboard **within seconds**!

## ✅ What's Already Implemented

### Backend Webhook Endpoints (READY)
- ✅ `POST /api/shopify/webhooks/products-create` - Creates new product in database
- ✅ `POST /api/shopify/webhooks/products-update` - Updates existing product
- ✅ `POST /api/shopify/webhooks/products-delete` - Marks product as inactive

### Automatic Webhook Registration
When you connect a Shopify store, these webhooks are automatically registered:
- ✅ products/create
- ✅ products/update  
- ✅ products/delete
- ✅ orders/create
- ✅ orders/updated
- ✅ inventory_levels/update

## 🚀 How to Enable Webhooks (3 Options)

### Option 1: Using ngrok (Recommended for Testing)

**Step 1: Install ngrok**
```powershell
# Download from: https://ngrok.com/download
# Or use Chocolatey:
choco install ngrok
```

**Step 2: Run ngrok**
```powershell
# In a new terminal window
ngrok http 5000
```

**Step 3: Copy the HTTPS URL**
ngrok will show you something like:
```
Forwarding https://abc123.ngrok.io -> http://localhost:5000
```

**Step 4: Update your .env file**
```env
API_URL=https://abc123.ngrok.io
```

**Step 5: Restart your backend server**
```powershell
cd backend
npm start
```

**Step 6: Reconnect your Shopify store**
- Go to Apps page
- Disconnect your store
- Connect again (webhooks will be registered with ngrok URL)

### Option 2: Using Cloudflare Tunnel (Free & Persistent)

**Step 1: Install Cloudflare Tunnel**
```powershell
# Download from: https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/install-and-setup/installation/
```

**Step 2: Run tunnel**
```powershell
cloudflared tunnel --url http://localhost:5000
```

**Step 3: Use the provided URL** (similar to ngrok)

### Option 3: Deploy to Production Server

Deploy your backend to a real server with a public domain:
- Heroku
- DigitalOcean
- AWS
- Railway
- Render

## 🧪 Testing Webhooks

### Test 1: Create a Product in Shopify

1. Log into your Shopify admin
2. Go to **Products** → **Add product**
3. Fill in:
   - Title: "Test Product 1"
   - Description: "This is a test"
   - Price: $29.99
4. Click **Save**
5. **Within 2-5 seconds**, check your seller dashboard Products page
6. The product should appear automatically! 🎉

### Test 2: Update a Product

1. Edit the product in Shopify
2. Change the title to "Test Product 1 - Updated"
3. Change price to $39.99
4. Click **Save**
5. Refresh your Products page
6. See the updated data! ✨

### Test 3: Delete a Product

1. Delete the product in Shopify
2. Refresh your Products page
3. Product status changes to "Inactive" 🗑️

## 🔍 Monitoring Webhooks

### Check Backend Logs
When a webhook is received, you'll see:
```
🔔 Webhook received: Product created in Shopify
Shop: mystore.myshopify.com
Product ID: 8234567890123
Product Title: Test Product 1
✅ Connection found for shop: SHP1234567890
🆕 Creating new product: Test Product 1
✅ Product created successfully with ID: PRD1729123456ABC
✅ Webhook processed successfully
```

### Check Database
Query webhook events:
```sql
SELECT * FROM shopify_webhook_events 
ORDER BY created_at DESC 
LIMIT 10;
```

View recently synced products:
```sql
SELECT id, name, selling_price, shopify_product_id, shopify_synced_at 
FROM products 
WHERE shopify_product_id IS NOT NULL 
ORDER BY shopify_synced_at DESC 
LIMIT 10;
```

## 🐛 Troubleshooting

### Webhooks Not Working?

**Check 1: ngrok/tunnel running?**
```powershell
# Make sure ngrok is running
ngrok http 5000
```

**Check 2: Backend running?**
```powershell
cd backend
npm start
```

**Check 3: Webhooks registered?**
Query database:
```sql
SELECT shop_id, webhook_ids FROM shopify_connections;
```

Should see webhook IDs in JSON array.

**Check 4: Firewall/Network**
- Make sure no firewall blocking incoming requests
- ngrok/cloudflare tunnel should handle this

**Check 5: Shopify Admin**
Go to: **Settings** → **Notifications** → **Webhooks**
You should see webhooks listed with your ngrok URL.

### Manual Webhook Registration

If webhooks didn't register during connection:

```javascript
// In backend, create a test route
router.post('/test-register-webhooks', async (req, res) => {
  const shopify = new ShopifyAPI('your-store.myshopify.com', 'your-access-token');
  const webhooks = await shopify.registerWebhooks('https://your-ngrok-url.ngrok.io/api/shopify/webhooks');
  res.json({ webhooks });
});
```

## 📊 Webhook Flow Diagram

```
Shopify Admin Panel
       ↓
User creates product
       ↓
Shopify sends webhook POST request
       ↓
https://abc123.ngrok.io/api/shopify/webhooks/products-create
       ↓
ngrok tunnel forwards to localhost:5000
       ↓
Your backend receives webhook
       ↓
Validates shop domain
       ↓
Creates product in database
       ↓
Stores webhook event for audit
       ↓
Responds 200 OK to Shopify (within 5 seconds)
       ↓
User refreshes Products page
       ↓
New product appears! 🎉
```

## 🔐 Security Notes (For Production)

Currently webhook HMAC verification is commented out for development:

```javascript
// TODO: Enable in production
// const isValid = ShopifyAPI.verifyWebhook(JSON.stringify(req.body), hmac, connection[0].webhook_secret);
// if (!isValid) {
//   return res.status(401).send('Invalid signature');
// }
```

**Before going live:**
1. Uncomment HMAC verification
2. Store webhook secrets securely
3. Use HTTPS only
4. Rate limit webhook endpoints
5. Encrypt access tokens in database

## 📝 Summary

✅ **Webhooks are ready to use**
✅ **Just need to expose your backend to internet** (ngrok/cloudflare)
✅ **Products will sync automatically in real-time**
✅ **No manual refresh needed!**

---

**Next Steps:**
1. Install ngrok
2. Run: `ngrok http 5000`
3. Update API_URL in .env
4. Restart backend
5. Reconnect Shopify store
6. Create a test product in Shopify
7. Watch it appear in your dashboard! 🚀
