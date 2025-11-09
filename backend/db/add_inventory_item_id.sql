-- Add shopify_inventory_item_id to products table for webhook integration
USE seller_portal;

ALTER TABLE products 
ADD COLUMN IF NOT EXISTS shopify_inventory_item_id BIGINT,
ADD INDEX IF NOT EXISTS idx_shopify_inventory_item (shopify_inventory_item_id);

-- Note: This field is populated when syncing with Shopify
-- It's used by the inventory_levels/update webhook to match inventory changes to local products
