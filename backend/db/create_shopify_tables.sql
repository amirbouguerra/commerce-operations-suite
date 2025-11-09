-- Create Shopify integration tables

-- Table to store Shopify store connections
CREATE TABLE IF NOT EXISTS shopify_connections (
  id INT AUTO_INCREMENT PRIMARY KEY,
  shop_id VARCHAR(20) NOT NULL,
  store_url VARCHAR(255) NOT NULL UNIQUE,
  access_token TEXT NOT NULL,
  api_key VARCHAR(255),
  api_secret TEXT,
  webhook_secret VARCHAR(255),
  scope TEXT,
  sync_status ENUM('active', 'syncing', 'error', 'paused', 'disconnected') DEFAULT 'active',
  last_sync_at DATETIME,
  last_error TEXT,
  webhook_ids JSON,
  shop_data JSON,
  created_by INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE,
  INDEX idx_shop_id (shop_id),
  INDEX idx_created_by (created_by),
  INDEX idx_sync_status (sync_status),
  INDEX idx_store_url (store_url)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table to track Shopify product mappings
CREATE TABLE IF NOT EXISTS shopify_product_mappings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  connection_id INT NOT NULL,
  shopify_product_id BIGINT NOT NULL,
  shopify_variant_id BIGINT,
  local_product_id VARCHAR(20) NOT NULL,
  local_variant_id VARCHAR(20),
  sync_direction ENUM('shopify_to_local', 'local_to_shopify', 'bidirectional') DEFAULT 'shopify_to_local',
  last_synced_at DATETIME,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (connection_id) REFERENCES shopify_connections(id) ON DELETE CASCADE,
  FOREIGN KEY (local_product_id) REFERENCES products(id) ON DELETE CASCADE,
  UNIQUE KEY unique_shopify_product (connection_id, shopify_product_id, shopify_variant_id),
  INDEX idx_shopify_product (shopify_product_id),
  INDEX idx_local_product (local_product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table to track Shopify order mappings
CREATE TABLE IF NOT EXISTS shopify_order_mappings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  connection_id INT NOT NULL,
  shopify_order_id BIGINT NOT NULL UNIQUE,
  shopify_order_number VARCHAR(50),
  local_order_id VARCHAR(20) NOT NULL,
  sync_status ENUM('synced', 'pending', 'error') DEFAULT 'synced',
  last_synced_at DATETIME,
  error_message TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (connection_id) REFERENCES shopify_connections(id) ON DELETE CASCADE,
  FOREIGN KEY (local_order_id) REFERENCES orders(id) ON DELETE CASCADE,
  INDEX idx_shopify_order (shopify_order_id),
  INDEX idx_local_order (local_order_id),
  INDEX idx_sync_status (sync_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table to log sync activities
CREATE TABLE IF NOT EXISTS shopify_sync_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  connection_id INT NOT NULL,
  sync_type ENUM('products', 'orders', 'inventory', 'customers', 'full') NOT NULL,
  sync_direction ENUM('import', 'export', 'bidirectional') NOT NULL,
  status ENUM('started', 'in_progress', 'completed', 'failed', 'partial') NOT NULL,
  items_processed INT DEFAULT 0,
  items_failed INT DEFAULT 0,
  items_succeeded INT DEFAULT 0,
  error_details JSON,
  started_at DATETIME NOT NULL,
  completed_at DATETIME,
  duration_seconds INT,
  triggered_by ENUM('manual', 'webhook', 'scheduled', 'auto') DEFAULT 'manual',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (connection_id) REFERENCES shopify_connections(id) ON DELETE CASCADE,
  INDEX idx_connection_sync (connection_id, sync_type),
  INDEX idx_status (status),
  INDEX idx_started_at (started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table to store webhook events
CREATE TABLE IF NOT EXISTS shopify_webhook_events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  connection_id INT NOT NULL,
  webhook_topic VARCHAR(100) NOT NULL,
  shopify_id BIGINT,
  payload JSON NOT NULL,
  processed BOOLEAN DEFAULT FALSE,
  processed_at DATETIME,
  error_message TEXT,
  retry_count INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (connection_id) REFERENCES shopify_connections(id) ON DELETE CASCADE,
  INDEX idx_processed (processed),
  INDEX idx_topic (webhook_topic),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add Shopify fields to existing products table
ALTER TABLE products 
ADD COLUMN IF NOT EXISTS shopify_product_id BIGINT UNIQUE,
ADD COLUMN IF NOT EXISTS shopify_synced_at DATETIME,
ADD INDEX IF NOT EXISTS idx_shopify_product (shopify_product_id);

-- Add Shopify fields to existing product_variants table
ALTER TABLE product_variants 
ADD COLUMN IF NOT EXISTS shopify_variant_id BIGINT UNIQUE,
ADD COLUMN IF NOT EXISTS shopify_synced_at DATETIME,
ADD INDEX IF NOT EXISTS idx_shopify_variant (shopify_variant_id);

-- Add Shopify fields to existing orders table
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS shopify_order_id BIGINT UNIQUE,
ADD COLUMN IF NOT EXISTS shopify_order_number VARCHAR(50),
ADD COLUMN IF NOT EXISTS shopify_synced_at DATETIME,
ADD INDEX IF NOT EXISTS idx_shopify_order (shopify_order_id);

-- Add Shopify integration status to shops table
ALTER TABLE shops 
ADD COLUMN IF NOT EXISTS shopify_connected BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS integration_status ENUM('none', 'connected', 'syncing', 'error') DEFAULT 'none';
