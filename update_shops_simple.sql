-- Simple update to add missing columns to shops table
USE seller_portal;

-- Add location columns if they don't exist
ALTER TABLE shops 
  ADD COLUMN IF NOT EXISTS phone VARCHAR(20) NULL,
  ADD COLUMN IF NOT EXISTS state VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS city VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS street_address VARCHAR(255) NULL;

-- Add social media columns if they don't exist
ALTER TABLE shops
  ADD COLUMN IF NOT EXISTS facebook VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS instagram VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS linkedin VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS tiktok VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS twitter VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS viber VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS whatsapp VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS youtube VARCHAR(255) NULL;

-- Add commercial register columns if they don't exist
ALTER TABLE shops
  ADD COLUMN IF NOT EXISTS commercial_register_id VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS registration_article VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS tax_id VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS statistical_id VARCHAR(100) NULL;

-- Ensure logo column exists  
ALTER TABLE shops 
  ADD COLUMN IF NOT EXISTS logo VARCHAR(255) NULL;

SELECT 'Shops table updated successfully!' as message;
