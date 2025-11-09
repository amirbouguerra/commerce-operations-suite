# Shopify Reconnect Feature

## Overview
Added ability to disconnect and reconnect Shopify stores without losing data or needing to create new Shopify apps.

## What Changed

### Backend (`backend/routes/shopify.js`)

#### 1. Disconnect Endpoint (Modified)
- **Before**: Deleted connection entirely from database
- **After**: Marks connection as `disconnected` (keeps all data)
```javascript
// Now updates instead of deleting
UPDATE shopify_connections 
SET sync_status = 'disconnected', 
    webhook_ids = NULL,
    last_sync_at = NULL 
WHERE id = ?
```

#### 2. New Reconnect Endpoint
```javascript
POST /api/shopify/reconnect/:connection_id
```
- Accepts optional new access token (or uses saved one)
- Verifies credentials still work
- Re-registers webhooks with current tunnel URL
- Updates connection to `active` status
- No duplicate connections created

#### 3. Get Connections Endpoint (Modified)
- Now returns both active AND disconnected connections
- Orders active first, then disconnected

### Frontend (`SimpleSeller.jsx`)

#### 1. New `handleReconnect` Function
- Prompts for access token (optional - can use saved)
- Calls reconnect endpoint
- Shows success message with webhook count
- Refreshes connection list

#### 2. UI Updates
- **Active Stores**: Green border, full functionality
- **Disconnected Stores**: Orange border, grayscale icon, reconnect button
- Shows disconnected notice explaining what happened
- "Reconnect Store" button with rotating arrow icon

### CSS (`dashboard.css`)

#### New Styles
- `.integration-card.shopify-disconnected` - Orange border, reduced opacity
- `.integration-icon.grayscale` - Grayscale filter on disconnected icons
- `.disconnected-notice` - Warning box explaining disconnection
- Dark theme support

## How It Works

### Disconnect Flow
1. User clicks "Disconnect" on active store
2. Confirmation dialog explains:
   - Webhooks removed from Shopify
   - Syncing stops
   - All data preserved (shop, products, credentials)
   - Can reconnect anytime
3. Backend marks as `disconnected`, removes webhooks
4. Store moves to disconnected section with orange border

### Reconnect Flow
1. User clicks "Reconnect Store" on disconnected store
2. Prompt asks for access token:
   - Leave empty = use saved token
   - Enter new token = update credentials
3. Backend verifies credentials with Shopify
4. Registers new webhooks with current tunnel URL
5. Updates connection to `active`
6. Store returns to active section with green border

## Benefits

✅ **No More Lost Connections**: Data preserved after disconnect
✅ **Easy Reconnection**: One-click reconnect with saved credentials
✅ **Tunnel URL Updates**: Reconnect updates webhooks to new tunnel
✅ **No Shopify App Deletion**: Never need to create new Shopify app
✅ **Visual Feedback**: Clear distinction between active/disconnected

## Testing

### Test Disconnect
1. Go to Apps page
2. Click "Disconnect" on active store
3. Verify store moves to disconnected section
4. Check Products page - products still there
5. Create product in Shopify - webhook won't arrive (expected)

### Test Reconnect
1. Click "Reconnect Store" on disconnected store
2. Leave token empty (use saved) or enter new one
3. Verify success message shows webhook count
4. Store moves back to active section
5. Create product in Shopify - webhook arrives ✅

## Database Schema
No changes required - uses existing `sync_status` column:
- `'active'` - Connected and syncing
- `'disconnected'` - Disconnected but data preserved
- `'syncing'` - Sync in progress

## API Endpoints

### Reconnect Store
```
POST /api/shopify/reconnect/:connection_id
Authorization: Bearer <token>

Body:
{
  "access_token": "shpat_xxxx" // Optional - leave empty to use saved
}

Response:
{
  "success": true,
  "message": "Shopify store reconnected successfully",
  "connection": {
    "id": 1,
    "shop_id": "SHP001",
    "shop_name": "My Store",
    "store_url": "test-shop.myshopify.com",
    "webhooks_registered": 3
  }
}
```

## Files Modified
1. `backend/routes/shopify.js` - Disconnect logic, reconnect endpoint
2. `src/components/dashboards/SimpleSeller.jsx` - UI and reconnect handler
3. `src/components/dashboards/dashboard.css` - Disconnected store styles

## Next Steps
- ✅ Restart backend server to apply changes
- ✅ Test disconnect on active store
- ✅ Test reconnect with saved token
- ✅ Test reconnect with new token
- ✅ Verify webhooks work after reconnection
