-- Create triggers for ID generation
-- Create these separately after the tables are created

-- Trigger for shop IDs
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

-- Trigger for product IDs
DELIMITER $$
CREATE TRIGGER before_product_insert
BEFORE INSERT ON products
FOR EACH ROW
BEGIN
  DECLARE formatted_id VARCHAR(20);
  
  -- Generate a random string (6 chars)
  SET formatted_id = CONCAT('PRD-', UPPER(SUBSTRING(MD5(RAND()), 1, 6)));
  
  -- Set the new ID
  SET NEW.id = formatted_id;
END$$
DELIMITER ;

-- Trigger for order IDs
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

-- Add sample data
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