# Inventory Management System

## Overview
Implemented a comprehensive inventory management system with Shopify integration for the seller portal.

## Features Implemented

### 1. **Backend API Endpoints** (backend/server.js)

#### GET /api/inventory/:shopId
- Fetches all products with inventory data for a specific shop
- Returns product details including:
  - Product info (name, description, SKU, prices)
  - Current stock quantity
  - Low stock threshold
  - Fulfillment type (self_managed or platform_warehouse)
  - Product images
- Requires authentication
- Verifies shop ownership

#### PUT /api/inventory/:productId
- Updates inventory quantity and low stock threshold for a product
- Logs inventory transactions for audit trail
- Creates inventory record if it doesn't exist
- Requires shop ownership verification

#### POST /api/inventory/sync-shopify/:shopId
- Syncs inventory quantities from Shopify for all self_managed products
- Fetches product data from Shopify API using store credentials
- Aggregates inventory across all product variants
- Updates or creates inventory records in the database
- Returns sync summary with success/error counts
- Only syncs products with shopify_product_id

### 2. **Frontend UI** (SimpleSeller.jsx)

#### Inventory Management Page (Inbounds Section)
Located at: Products > Inbounds (left sidebar menu)

**Features:**
- **Product List Table** with columns:
  - Product (with image and description)
  - SKU
  - Fulfillment Type (Self Managed / Warehouse badge)
  - Selling Price
  - Current Stock (with low stock warning)
  - Low Stock Alert Threshold
  - Edit Actions

- **Inline Editing:**
  - Click "Edit" button to modify quantities
  - Edit both stock quantity and low stock threshold
  - Save/Cancel buttons for each row
  - Real-time validation

- **Sync from Shopify Button:**
  - Fetches latest inventory quantities from Shopify
  - Updates all self-managed products
  - Shows sync progress and results
  - Displays errors if any occur

- **Summary Statistics:**
  - Total Products count
  - Total Stock units
  - Low Stock Items count (items below threshold)
  - Total Inventory Value (quantity × purchasing price)

- **Visual Indicators:**
  - Low stock items highlighted in red with ⚠️ icon
  - Color-coded fulfillment type badges
  - Product images with fallback handling
  - Loading spinner during data fetch
  - Empty states with helpful messages

- **Shop-Specific Data:**
  - Inventory filtered by currently selected shop
  - Message prompts when "All Stores" is selected
  - Automatic refresh when switching shops

### 3. **Database Schema**

#### Products Table
- `fulfillment_type`: ENUM('self_managed', 'platform_warehouse') - Default: 'self_managed'
- `warehouse_status`: ENUM('not_applicable', 'pending_validation', 'active', 'suspended')
- `validated_quantity`: INT - Warehouse validated stock
- `validation_date`: TIMESTAMP - When validated
- `validated_by`: INT - Admin/staff who validated

#### Inventory Table
- `id`: Auto-increment primary key
- `product_id`: VARCHAR(20) - Links to products
- `variant_id`: VARCHAR(20) - Optional variant reference
- `shop_id`: VARCHAR(20) - Shop identifier
- `quantity`: INT - Current stock quantity (default: 0)
- `low_stock_threshold`: INT - Alert threshold (default: 5)
- `updated_at`: TIMESTAMP - Last update time

#### Inventory Transactions Table
- Logs all inventory changes
- Transaction types: purchase, sale, adjustment, return
- Includes notes field for audit trail

#### Warehouse Validations Table
- `seller_entered_quantity`: INT - Quantity seller enters
- `shopify_quantity`: INT - From Shopify
- `warehouse_quantity`: INT - Physical count
- `status`: ENUM('pending', 'quantity_mismatch', 'validated', 'rejected')
- Full audit trail with timestamps and validation notes

## Workflow

### Self-Managed Products (Shopify as Source)
1. Products synced from Shopify have `fulfillment_type = 'self_managed'`
2. Click "Sync from Shopify" to fetch latest quantities
3. System pulls inventory from Shopify API
4. Updates inventory table with aggregated variant quantities
5. Shopify remains the source of truth
6. Seller can manually adjust if needed (for corrections)

### Platform Warehouse Products (Future)
1. Products set to `fulfillment_type = 'platform_warehouse'`
2. Seller ships to warehouse
3. Warehouse staff validates quantity
4. Seller enters warehouse-provided quantity
5. System compares with Shopify quantity
6. If mismatch: Display error, require Shopify update
7. If match: Activate product, platform becomes source of truth
8. Platform syncs TO Shopify (reverse direction)

## API Requirements

### Shopify API Scopes Needed
Your current scopes include:
- ✅ `read_inventory` - Required for fetching inventory levels
- ✅ `write_inventory` - For future warehouse products sync TO Shopify
- ✅ `read_products` - For product data
- ✅ `write_products` - For product updates

**Note:** The system currently uses the Products API which includes inventory data for each variant (`variant.inventory_quantity`). This works with the `read_products` and `read_inventory` scopes.

## Usage Instructions

### For Sellers

1. **View Inventory:**
   - Navigate to Products > Inbounds in sidebar
   - Select a specific store from shop selector
   - View all products with current stock levels

2. **Sync from Shopify:**
   - Click "Sync from Shopify" button
   - Wait for sync to complete
   - Review sync results (success count, any errors)
   - Inventory automatically refreshes

3. **Update Quantities Manually:**
   - Click "Edit" button on any product row
   - Modify quantity and/or low stock threshold
   - Click "Save" to confirm or "Cancel" to discard
   - System logs the change in transactions table

4. **Monitor Low Stock:**
   - Red highlighted items indicate low stock
   - ⚠️ icon shows when quantity ≤ threshold
   - Check summary for total low stock count
   - Set appropriate thresholds per product

### For Developers

**Testing the Sync:**
```javascript
// The sync endpoint requires:
// 1. Shop must have shopify_store_url and shopify_access_token
// 2. Products must have shopify_product_id populated
// 3. Products must have fulfillment_type = 'self_managed'

// Example sync call:
POST http://localhost:5000/api/inventory/sync-shopify/STR-XXXXXX
Authorization: Bearer <token>

// Response:
{
  "success": true,
  "message": "Synced 15 of 20 products",
  "synced": 15,
  "total": 20,
  "errors": ["Product A: Failed to fetch from Shopify"]
}
```

**Manual Inventory Update:**
```javascript
PUT http://localhost:5000/api/inventory/PRD-XXXXXX
Authorization: Bearer <token>
Content-Type: application/json

{
  "shopId": "STR-XXXXXX",
  "quantity": 100,
  "low_stock_threshold": 10
}
```

**Fetch Inventory:**
```javascript
GET http://localhost:5000/api/inventory/STR-XXXXXX
Authorization: Bearer <token>

// Returns array of products with inventory data
```

## Next Steps (Future Enhancements)

1. **Warehouse Validation Workflow:**
   - Build admin/warehouse staff interface
   - Implement validation flow UI
   - Add quantity mismatch resolution
   - Enable bidirectional Shopify sync

2. **Advanced Features:**
   - Bulk inventory updates
   - Import/export CSV
   - Inventory history and analytics
   - Low stock email notifications
   - Automated reorder suggestions
   - Multi-location inventory tracking

3. **Shopify Webhooks:**
   - Listen for inventory level updates
   - Auto-sync when Shopify inventory changes
   - Handle product creation/deletion webhooks
   - Real-time inventory synchronization

4. **Reporting:**
   - Inventory turnover rate
   - Stock value by category
   - Reorder point calculations
   - Inventory aging reports
   - Dead stock identification

## Troubleshooting

### "Please select a specific store to view inventory"
- The inventory page requires a specific shop to be selected
- Use the shop selector at the top to choose a store
- Cannot view inventory when "All Stores" is selected

### "No products found in inventory"
- Make sure products are created for the selected shop
- Check if products have been added to the Products page
- Inventory records are created when first updating quantities

### Sync from Shopify fails
- Verify Shopify credentials are configured for the shop (shopify_store_url, shopify_access_token)
- Ensure products have shopify_product_id populated
- Check that API scopes include read_inventory and read_products
- Review error messages in sync results dialog

### Quantities not updating
- Confirm you're editing the correct shop's inventory
- Check browser console for API errors
- Verify database connectivity
- Ensure proper authentication token

## Technical Notes

- All products default to `fulfillment_type = 'self_managed'`
- Inventory table uses composite key (product_id, shop_id)
- Quantities are stored as integers (no decimals)
- Low stock threshold defaults to 5 units
- All inventory changes are logged in transactions table
- Images loaded from `/api/secure-image/products/` endpoint
- Shop selection stored in localStorage for persistence
