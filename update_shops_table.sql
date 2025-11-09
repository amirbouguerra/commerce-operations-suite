-- Update shops table to include all shop creation form fields
USE seller_portal;

-- Add new columns for location
ALTER TABLE shops 
  ADD COLUMN IF NOT EXISTS phone VARCHAR(20) NULL AFTER description,
  ADD COLUMN IF NOT EXISTS state VARCHAR(100) NULL AFTER phone,
  ADD COLUMN IF NOT EXISTS city VARCHAR(100) NULL AFTER state,
  ADD COLUMN IF NOT EXISTS street_address VARCHAR(255) NULL AFTER city;

-- Ensure logo column exists (renamed from logo_url if needed, or add if missing)
ALTER TABLE shops 
  ADD COLUMN IF NOT EXISTS logo VARCHAR(255) NULL AFTER description;

-- Add social media links
ALTER TABLE shops
  ADD COLUMN IF NOT EXISTS facebook VARCHAR(255) NULL AFTER street_address,
  ADD COLUMN IF NOT EXISTS instagram VARCHAR(255) NULL AFTER facebook,
  ADD COLUMN IF NOT EXISTS linkedin VARCHAR(255) NULL AFTER instagram,
  ADD COLUMN IF NOT EXISTS tiktok VARCHAR(255) NULL AFTER linkedin,
  ADD COLUMN IF NOT EXISTS twitter VARCHAR(255) NULL AFTER tiktok,
  ADD COLUMN IF NOT EXISTS viber VARCHAR(100) NULL AFTER twitter,
  ADD COLUMN IF NOT EXISTS whatsapp VARCHAR(100) NULL AFTER viber,
  ADD COLUMN IF NOT EXISTS youtube VARCHAR(255) NULL AFTER whatsapp;

-- Add commercial register information
ALTER TABLE shops
  ADD COLUMN IF NOT EXISTS commercial_register_id VARCHAR(100) NULL AFTER youtube,
  ADD COLUMN IF NOT EXISTS registration_article VARCHAR(100) NULL AFTER commercial_register_id,
  ADD COLUMN IF NOT EXISTS tax_id VARCHAR(100) NULL AFTER registration_article,
  ADD COLUMN IF NOT EXISTS statistical_id VARCHAR(100) NULL AFTER tax_id;

-- Modify id to be auto-increment INT instead of VARCHAR
-- First, drop foreign key constraints from products table
ALTER TABLE products DROP FOREIGN KEY products_ibfk_1;

-- Change shops.id to INT AUTO_INCREMENT
ALTER TABLE shops 
  MODIFY COLUMN id INT AUTO_INCREMENT;

-- Update products.shop_id to INT
ALTER TABLE products 
  MODIFY COLUMN shop_id INT NOT NULL;

-- Re-add foreign key constraint
ALTER TABLE products 
  ADD CONSTRAINT products_ibfk_1 
  FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE RESTRICT;

SELECT 'Shops table updated successfully!' as message;
