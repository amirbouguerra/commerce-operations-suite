# 🛍️ Shopify Integration Guide

## Complete Step-by-Step Instructions

This guide will walk you through connecting your Shopify store to the seller portal for automatic product synchronization and order management.

---

## 📋 Prerequisites

Before you begin, make sure you have:
- ✅ An active Shopify store
- ✅ Admin access to your Shopify store
- ✅ A seller account in the portal

---

## 🔑 Step 1: Get Your Shopify API Credentials

### Option A: Create a Custom App (Recommended)

1. **Log in to your Shopify Admin Panel**
   - Go to: `https://your-store.myshopify.com/admin`

2. **Navigate to Apps and sales channels**
   - Click **Settings** (bottom left corner)
   - Click **Apps and sales channels**

3. **Develop apps for your store**
   - Click **"Develop apps"** button (top right)
   - If you see a prompt, click **"Allow custom app development"**

4. **Create a new app**
   - Click **"Create an app"** button
   - Enter app name: `Seller Portal Integration`
   - Select your email for app developer
   - Click **"Create app"**

5. **Configure Admin API scopes**
   - Click **"Configure Admin API scopes"**
   - Enable the following permissions:
     - ✅ `read_products` - Read products, variants, and collections
     - ✅ `write_products` - Modify products, variants, and collections
     - ✅ `read_orders` - Read orders, transactions and fulfillments
     - ✅ `write_orders` - Modify orders, transactions and fulfillments
     - ✅ `read_inventory` - Read inventory
     - ✅ `write_inventory` - Modify inventory
   - Click **"Save"**

6. **Install the app**
   - Click **"Install app"** button
   - Review the permissions
   - Click **"Install"**

7. **Get your credentials**
   - After installation, you'll see the **API credentials** page
   - Copy these two values:
     - 📋 **API key** (starts with a string of letters/numbers)
     - 📋 **Admin API access token** (starts with `shpat_`)
   
   ⚠️ **IMPORTANT**: The Admin API access token is shown **only once**. Save it securely!

---

## 🔗 Step 2: Connect Your Store in the Portal

### Using the Shopify Connection Modal

1. **Log in to the Seller Portal**
   - Use your seller credentials

2. **Navigate to Apps/Integrations**
   - From the dashboard, go to the **Apps** or **Integrations** section
   - You'll see the Shopify integration card

3. **Click "Connect Shopify"**
   - The connection modal will open

4. **Enter your credentials**:

   **Shopify Store URL** (Required)
   ```
   your-store.myshopify.com
   ```
   ⚠️ Enter only the store name, without `https://`

   **API Key (Public)** (Required)
   ```
   Paste the API key from Step 1
   ```
   
   **API Password (Secret)** (Required)
   ```
   Paste the Admin API access token from Step 1
   ```
   (This is the token that starts with `shpat_`)

5. **Choose linking option** (if applicable):
   - **Auto-detect**: System will search for a shop with matching name
   - **Always create new**: Creates a new shop record regardless

6. **Click "Connect Store"**
   - The system will verify your credentials
   - Test connection to Shopify
   - Set up webhooks for real-time updates
   - Start initial product sync

---

## ✅ Step 3: Verify Connection

### What Happens After Connection:

1. **Automatic Shop Creation/Linking**
   - If you have an existing shop with the same name → Links to it
   - If no matching shop exists → Creates a new shop automatically
   - Shop details (name, address, phone) are extracted from Shopify

2. **Initial Product Sync**
   - All products from Shopify are synced to your portal
   - Product variants are mapped
   - Inventory levels are synchronized

3. **Webhook Registration**
   - Real-time webhooks are set up for:
     - Product creation
     - Product updates
     - Product deletion
     - Order creation
     - Order updates

### Check Connection Status:

- ✅ **Green indicator** = Connected and syncing
- 🔄 **Syncing icon** = Currently syncing products
- ⚠️ **Warning** = Connection issues detected
- ❌ **Red indicator** = Disconnected

---

## 🔄 Step 4: Manage Your Integration

### Manual Sync
If you need to force a product sync:
1. Go to the Apps page
2. Find your Shopify connection
3. Click **"Sync Products"**
4. Wait for sync to complete

### View Sync Logs
To check sync history:
1. Look for the **"Sync History"** or **"Logs"** button
2. You'll see:
   - Sync date/time
   - Products synced
   - Success/failure status
   - Error messages (if any)

### Disconnect Store
If you need to disconnect:
1. Click the **"Disconnect"** button
2. Confirm disconnection
3. This will:
   - Remove API credentials
   - Stop webhook updates
   - Keep existing synced data

---

## 🔧 Troubleshooting

### Connection Failed

**Error**: "Invalid credentials"
- ✅ Verify you copied the full Admin API access token
- ✅ Make sure the token starts with `shpat_`
- ✅ Check that all required API scopes are enabled
- ✅ Verify the app is installed in your Shopify store

**Error**: "Store not found"
- ✅ Verify your store URL is correct (e.g., `your-store.myshopify.com`)
- ✅ Don't include `https://` in the URL
- ✅ Check that your store is active

**Error**: "Permission denied"
- ✅ Ensure all required API scopes are enabled in your custom app
- ✅ Reinstall the custom app if needed

### Sync Issues

**Products not syncing**
1. Check webhook status in Shopify Admin
2. Verify API credentials are still valid
3. Try manual sync
4. Check sync logs for error messages

**Inventory mismatch**
1. Products sync from Shopify → Portal (one direction)
2. Update inventory in Shopify, not the portal
3. Wait for webhook to trigger (usually instant)
4. Or use manual sync

### Webhook Problems

**Webhooks not firing**
1. Go to Shopify Admin → Settings → Notifications → Webhooks
2. Verify webhooks are registered
3. Check webhook delivery status
4. If missing, disconnect and reconnect the integration

---

## 📊 Understanding the Sync Process

### What Gets Synced:

✅ **Product Information**
- Product title
- Product description
- Product status (active/draft)
- Product images
- Product variants
- SKU codes
- Pricing

✅ **Inventory**
- Stock levels
- Variant tracking

✅ **Orders** (if enabled)
- Order details
- Customer information
- Line items
- Fulfillment status

### What Doesn't Get Synced:

❌ Changes made in the portal don't sync back to Shopify
❌ Customer data (for privacy)
❌ Store settings
❌ Themes or pages

### Sync Direction:

```
Shopify → Seller Portal (One-way sync)
```

Real-time updates via webhooks:
- Product created in Shopify → Appears in portal
- Product updated in Shopify → Updates in portal
- Product deleted in Shopify → Marked inactive in portal

---

## 🔒 Security Best Practices

### Protect Your Credentials

1. **Never share your API credentials**
   - API key and access token give full access to your store

2. **Store credentials securely**
   - The portal encrypts credentials in the database
   - Access tokens are never displayed after initial entry

3. **Rotate credentials periodically**
   - Create a new custom app every 6-12 months
   - Delete old apps after migration

4. **Monitor API usage**
   - Check Shopify Admin for unusual API activity
   - Review webhook delivery logs regularly

### Revoke Access

If credentials are compromised:
1. Go to Shopify Admin → Settings → Apps and sales channels
2. Find your custom app
3. Click **"Delete app"**
4. Create a new app with new credentials
5. Reconnect in the portal

---

## 💡 Tips & Best Practices

### Before Connecting

- ✅ Ensure your Shopify products are properly organized
- ✅ Set correct inventory levels in Shopify
- ✅ Review product pricing and variants
- ✅ Test with a Shopify development store first (if available)

### After Connecting

- ✅ Verify all products synced correctly
- ✅ Check that inventory levels match
- ✅ Test webhook updates by creating a test product
- ✅ Monitor sync logs for first 24 hours

### Ongoing Maintenance

- ✅ Keep your Shopify store as the source of truth
- ✅ Update products in Shopify, not the portal
- ✅ Check sync status weekly
- ✅ Review error logs monthly
- ✅ Update API scopes if new features require them

---

## 📞 Support

### Need Help?

If you encounter issues:

1. **Check the troubleshooting section** above
2. **Review sync logs** for specific error messages
3. **Verify Shopify API status**: https://www.shopifystatus.com/
4. **Contact support** with:
   - Error message
   - Sync log ID
   - Steps to reproduce the issue

### Common Questions

**Q: Can I connect multiple Shopify stores?**
A: Yes, if you have multiple shops in the portal, you can connect a different Shopify store to each shop.

**Q: Will this affect my Shopify store?**
A: No, the integration only reads data from Shopify. It doesn't modify your store.

**Q: How often does it sync?**
A: Real-time via webhooks. Changes appear within seconds.

**Q: Can I sync specific products only?**
A: Currently, all products are synced. Filtering coming in future updates.

**Q: What happens if I disconnect?**
A: Synced data remains in the portal, but no new updates will come from Shopify.

---

## 🚀 What's Next?

After successful integration:

1. **Explore synced products** in your inventory
2. **Set up order fulfillment** workflows
3. **Configure notifications** for new orders
4. **Enable additional integrations** (if available)
5. **Train your team** on the integrated system

---

## 📝 Quick Reference Card

```
┌─────────────────────────────────────────────────────┐
│  SHOPIFY INTEGRATION QUICK START                    │
├─────────────────────────────────────────────────────┤
│                                                      │
│  1. Shopify Admin → Settings → Apps and sales       │
│     channels → Develop apps → Create an app         │
│                                                      │
│  2. Configure Admin API scopes:                     │
│     ✓ read_products   ✓ write_products             │
│     ✓ read_orders     ✓ write_orders               │
│     ✓ read_inventory  ✓ write_inventory            │
│                                                      │
│  3. Install app → Copy credentials:                 │
│     • API key                                        │
│     • Admin API access token (shpat_...)           │
│                                                      │
│  4. Portal → Apps → Connect Shopify                 │
│     • Enter store URL (your-store.myshopify.com)   │
│     • Paste API key                                 │
│     • Paste access token as password               │
│     • Click Connect Store                           │
│                                                      │
│  5. Wait for initial sync to complete ✓            │
│                                                      │
└─────────────────────────────────────────────────────┘
```

---

**Last Updated**: October 2025  
**Version**: 1.0  
**Integration Type**: Shopify Admin API 2024-01

