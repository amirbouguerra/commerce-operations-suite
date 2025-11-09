-- Create Seller Portal Database
CREATE DATABASE IF NOT EXISTS seller_portal CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE seller_portal;

-- Product Categories
CREATE TABLE product_categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  parent_id INT NULL,
  description TEXT NULL,
  status ENUM('active', 'inactive') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (parent_id) REFERENCES product_categories(id) ON DELETE SET NULL
);

-- Sizes Reference Table
CREATE TABLE sizes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  description VARCHAR(255) NULL,
  category_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Shops
CREATE TABLE shops (
  id VARCHAR(20) PRIMARY KEY, -- format: STR-XXXXXX
  seller_id INT NOT NULL,     -- References auth_system.users.id
  name VARCHAR(255) NOT NULL,
  description TEXT NULL,
  logo_url VARCHAR(255) NULL,
  status ENUM('active', 'inactive', 'suspended') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (seller_id)
);

-- Products
CREATE TABLE products (
  id VARCHAR(20) PRIMARY KEY, -- format: PRD-XXXXXX
  seller_id INT NOT NULL,     -- References auth_system.users.id
  shop_id VARCHAR(20) NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT NULL,
  category_id INT NULL,
  purchasing_price DECIMAL(10, 3) NOT NULL,
  selling_price DECIMAL(10, 3) NOT NULL,
  sku VARCHAR(100) NULL,
  size VARCHAR(50) NULL,
  weight_grams DECIMAL(10, 2) NULL,
  creative_link VARCHAR(255) NULL,
  landing_page_link VARCHAR(255) NULL,
  fulfillment_type VARCHAR(50) DEFAULT 'Seller',
  confirmation_type VARCHAR(50) DEFAULT 'Seller',
  status ENUM('active', 'draft', 'discontinued') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(20) NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  updated_by VARCHAR(20) NULL,
  INDEX (seller_id),
  INDEX (shop_id),
  INDEX (category_id),
  FOREIGN KEY (shop_id) REFERENCES shops(id),
  FOREIGN KEY (category_id) REFERENCES product_categories(id) ON DELETE SET NULL
);

-- Product Images
CREATE TABLE product_images (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id VARCHAR(20) NOT NULL,
  image_url VARCHAR(255) NOT NULL,
  is_primary BOOLEAN DEFAULT FALSE,
  display_order INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  INDEX (product_id)
);

-- Product Variants
CREATE TABLE product_variants (
  id VARCHAR(20) PRIMARY KEY, -- Same format as products
  parent_product_id VARCHAR(20) NOT NULL,
  name VARCHAR(255) NULL,
  purchasing_price DECIMAL(10, 3) NOT NULL,
  selling_price DECIMAL(10, 3) NOT NULL,
  sku VARCHAR(100) NULL,
  size VARCHAR(50) NULL,
  weight_grams DECIMAL(10, 2) NULL,
  status ENUM('active', 'inactive') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (parent_product_id) REFERENCES products(id) ON DELETE CASCADE,
  INDEX (parent_product_id)
);

-- Inventory
CREATE TABLE inventory (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id VARCHAR(20) NOT NULL,
  variant_id VARCHAR(20) NULL,
  shop_id VARCHAR(20) NOT NULL,
  quantity INT NOT NULL DEFAULT 0,
  low_stock_threshold INT DEFAULT 5,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id),
  FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE SET NULL,
  FOREIGN KEY (shop_id) REFERENCES shops(id),
  INDEX (product_id),
  INDEX (shop_id)
);

-- Inventory Transactions
CREATE TABLE inventory_transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id VARCHAR(20) NOT NULL,
  variant_id VARCHAR(20) NULL,
  shop_id VARCHAR(20) NOT NULL,
  quantity_change INT NOT NULL, -- Positive for additions, negative for reductions
  transaction_type ENUM('purchase', 'sale', 'adjustment', 'return') NOT NULL,
  reference_id VARCHAR(50) NULL, -- e.g., order_id for sales
  notes TEXT NULL,
  created_by VARCHAR(20) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id),
  FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE SET NULL,
  FOREIGN KEY (shop_id) REFERENCES shops(id),
  INDEX (product_id),
  INDEX (shop_id),
  INDEX (transaction_type)
);

-- Customers
CREATE TABLE customers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NULL,
  phone VARCHAR(50) NOT NULL,
  status ENUM('active', 'blocked') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (phone),
  INDEX (email)
);

-- Customer Addresses
CREATE TABLE customer_addresses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  address_line1 VARCHAR(255) NOT NULL,
  address_line2 VARCHAR(255) NULL,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NULL,
  postal_code VARCHAR(20) NULL,
  country VARCHAR(100) DEFAULT 'Libya',
  is_default BOOLEAN DEFAULT FALSE,
  phone VARCHAR(50) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  INDEX (customer_id)
);

-- Delivery Companies
CREATE TABLE delivery_companies (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  api_key VARCHAR(255) NULL,
  api_secret VARCHAR(255) NULL,
  webhook_url VARCHAR(255) NULL,
  status ENUM('active', 'inactive') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Orders
CREATE TABLE orders (
  id VARCHAR(20) PRIMARY KEY, -- format: ORD-XXXXXX
  order_number VARCHAR(50) UNIQUE NOT NULL,
  shop_id VARCHAR(20) NOT NULL,
  seller_id INT NOT NULL,    -- References auth_system.users.id
  customer_id INT NOT NULL,
  address_id INT NOT NULL,
  order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  status ENUM('pending', 'confirmed', 'shipped', 'delivered', 'cancelled', 'returned') DEFAULT 'pending',
  subtotal DECIMAL(10, 3) NOT NULL,
  shipping_fee DECIMAL(10, 3) DEFAULT 0,
  total_amount DECIMAL(10, 3) NOT NULL,
  notes TEXT NULL,
  confirmer_id INT NULL,     -- References auth_system.users.id
  confirmed_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (shop_id) REFERENCES shops(id),
  FOREIGN KEY (customer_id) REFERENCES customers(id),
  FOREIGN KEY (address_id) REFERENCES customer_addresses(id),
  INDEX (seller_id),
  INDEX (confirmer_id),
  INDEX (status),
  INDEX (order_date)
);

-- Order Items
CREATE TABLE order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id VARCHAR(20) NOT NULL,
  product_id VARCHAR(20) NOT NULL,
  variant_id VARCHAR(20) NULL,
  quantity INT NOT NULL,
  unit_price DECIMAL(10, 3) NOT NULL,
  total_price DECIMAL(10, 3) NOT NULL,
  status ENUM('confirmed', 'shipped', 'delivered', 'returned') DEFAULT 'confirmed',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id),
  FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE SET NULL,
  INDEX (order_id),
  INDEX (product_id)
);

-- Delivery Tracking
CREATE TABLE delivery_tracking (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id VARCHAR(20) NOT NULL,
  delivery_company_id INT NOT NULL,
  tracking_number VARCHAR(100) NULL,
  tracking_url VARCHAR(255) NULL,
  status ENUM('pending', 'picked_up', 'in_transit', 'delivered', 'failed', 'returned') DEFAULT 'pending',
  estimated_delivery_date DATE NULL,
  actual_delivery_date DATETIME NULL,
  delivery_notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (delivery_company_id) REFERENCES delivery_companies(id),
  INDEX (order_id),
  INDEX (tracking_number),
  INDEX (status)
);

-- COD Collections
CREATE TABLE cod_collections (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id VARCHAR(20) NOT NULL,
  amount_collected DECIMAL(10, 3) NOT NULL,
  collection_date DATETIME NOT NULL,
  delivery_agent_id VARCHAR(50) NULL,
  collection_status ENUM('collected', 'pending', 'failed') DEFAULT 'pending',
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  INDEX (order_id),
  INDEX (collection_status)
);

-- Seller Payouts
CREATE TABLE seller_payouts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  seller_id INT NOT NULL,    -- References auth_system.users.id
  amount DECIMAL(10, 3) NOT NULL,
  payout_date DATETIME NOT NULL,
  status ENUM('pending', 'processed', 'failed') DEFAULT 'pending',
  transaction_reference VARCHAR(100) NULL,
  created_by INT NULL,       -- References auth_system.users.id
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (seller_id),
  INDEX (status)
);

-- Payout Order Items
CREATE TABLE payout_order_items (
  payout_id INT NOT NULL,
  order_id VARCHAR(20) NOT NULL,
  amount DECIMAL(10, 3) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (payout_id, order_id),
  FOREIGN KEY (payout_id) REFERENCES seller_payouts(id) ON DELETE CASCADE,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

-- Confirmer Assignments
CREATE TABLE confirmer_assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  confirmer_id INT NOT NULL,  -- References auth_system.users.id
  shop_id VARCHAR(20) NOT NULL,
  assigned_by INT NOT NULL,   -- References auth_system.users.id
  assignment_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  status ENUM('active', 'inactive') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (shop_id) REFERENCES shops(id),
  INDEX (confirmer_id),
  INDEX (shop_id)
);

-- Order Status History
CREATE TABLE order_status_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id VARCHAR(20) NOT NULL,
  status VARCHAR(50) NOT NULL,
  changed_by INT NOT NULL,  -- References auth_system.users.id
  changed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  notes TEXT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  INDEX (order_id)
);

-- Product Order Stats (for dashboard display)
CREATE TABLE product_order_stats (
  product_id VARCHAR(20) NOT NULL,
  ready_count INT DEFAULT 0,
  processing_count INT DEFAULT 0,
  delivering_count INT DEFAULT 0,
  returning_count INT DEFAULT 0,
  delivered_count INT DEFAULT 0,
  returned_count INT DEFAULT 0,
  last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (product_id),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- Create trigger to generate formatted IDs for products
DELIMITER $$
CREATE TRIGGER before_product_insert
BEFORE INSERT ON products
FOR EACH ROW
BEGIN
  DECLARE next_id INT;
  DECLARE formatted_id VARCHAR(20);
  
  -- Get the next sequential number
  SELECT IFNULL(MAX(SUBSTRING_INDEX(id, '-', -1) + 0), 0) + 1 INTO next_id FROM products;
  
  -- Generate a random string (6 chars)
  SET formatted_id = CONCAT('PRD-', UPPER(SUBSTRING(MD5(RAND()), 1, 6)));
  
  -- Set the new ID
  SET NEW.id = formatted_id;
END$$
DELIMITER ;

-- Create trigger to generate formatted IDs for shops
DELIMITER $$
CREATE TRIGGER before_shop_insert
BEFORE INSERT ON shops
FOR EACH ROW
BEGIN
  DECLARE formatted_id VARCHAR(20);
  
  -- Generate a random string (6 chars)
  SET formatted_id = CONCAT('STR-', UPPER(SUBSTRING(MD5(RAND()), 1, 6)));
  
  -- Set the new ID
  SET NEW.id = formatted_id;
END$$
DELIMITER ;

-- Create trigger to generate formatted IDs for orders
DELIMITER $$
CREATE TRIGGER before_order_insert
BEFORE INSERT ON orders
FOR EACH ROW
BEGIN
  DECLARE formatted_id VARCHAR(20);
  DECLARE formatted_number VARCHAR(50);
  
  -- Generate a random string (6 chars)
  SET formatted_id = CONCAT('ORD-', UPPER(SUBSTRING(MD5(RAND()), 1, 6)));
  
  -- Generate an order number (current date + sequential number)
  SET formatted_number = CONCAT(
    DATE_FORMAT(CURRENT_DATE, '%Y%m%d'),
    '-',
    LPAD((SELECT IFNULL(MAX(SUBSTRING_INDEX(order_number, '-', -1) + 0), 0) + 1 
          FROM orders 
          WHERE order_number LIKE CONCAT(DATE_FORMAT(CURRENT_DATE, '%Y%m%d'), '-%')), 4, '0')
  );
  
  -- Set the new ID and order number
  SET NEW.id = formatted_id;
  SET NEW.order_number = formatted_number;
END$$
DELIMITER ;

-- Add sample product categories
INSERT INTO product_categories (name, description) VALUES
('Electronics', 'Electronic devices and accessories'),
('Clothing', 'Apparel and fashion items'),
('Home & Kitchen', 'Home goods and kitchen appliances'),
('Beauty & Personal Care', 'Beauty products and personal care items'),
('Toys & Games', 'Toys, games, and entertainment items');

-- Add sample sizes
INSERT INTO sizes (name, description) VALUES
('small', 'Small size'),
('medium', 'Medium size'),
('large', 'Large size'),
('xl', 'Extra large size'),
('xxl', 'Double extra large size'),
('one-size', 'One size fits all');

-- Add sample delivery company
INSERT INTO delivery_companies (name, status) VALUES
('FastDelivery', 'active'),
('ExpressShip', 'active'),
('LocalCourier', 'active');

COMMIT;