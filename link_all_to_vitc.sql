-- Simple update: Link all order items to VitC product
-- Product: VitC
-- SKU: CCFA
-- Product ID: PRD-F4302C
-- Price: 50.00 DZD (setting a reasonable price)

USE seller_portal;

-- Clear existing order items
DELETE FROM order_items;

-- Insert VitC items for each order
-- Order 1: ORD-BB36FA - 2 units
INSERT INTO order_items (order_id, product_id, variant_id, quantity, unit_price, total_price, status) VALUES
('ORD-BB36FA', 'PRD-F4302C', NULL, 2, 50.000, 100.000, 'confirmed');

-- Order 2: ORD-9F5E55 - 3 units
INSERT INTO order_items (order_id, product_id, variant_id, quantity, unit_price, total_price, status) VALUES
('ORD-9F5E55', 'PRD-F4302C', NULL, 3, 50.000, 150.000, 'confirmed');

-- Order 3: ORD-F131BD - 1 unit
INSERT INTO order_items (order_id, product_id, variant_id, quantity, unit_price, total_price, status) VALUES
('ORD-F131BD', 'PRD-F4302C', NULL, 1, 50.000, 50.000, 'confirmed');

-- Order 4: ORD-9B4A27 - 4 units
INSERT INTO order_items (order_id, product_id, variant_id, quantity, unit_price, total_price, status) VALUES
('ORD-9B4A27', 'PRD-F4302C', NULL, 4, 50.000, 200.000, 'confirmed');

-- Order 5: ORD-8BF057 - 2 units
INSERT INTO order_items (order_id, product_id, variant_id, quantity, unit_price, total_price, status) VALUES
('ORD-8BF057', 'PRD-F4302C', NULL, 2, 50.000, 100.000, 'confirmed');

-- Order 6: ORD-67CD6E - 1 unit (if this order exists)
INSERT INTO order_items (order_id, product_id, variant_id, quantity, unit_price, total_price, status) VALUES
('ORD-67CD6E', 'PRD-F4302C', NULL, 1, 50.000, 50.000, 'confirmed');

-- Verify results
SELECT 
    oi.order_id,
    oi.product_id,
    p.name as product_name,
    p.sku,
    oi.quantity,
    oi.unit_price,
    oi.total_price,
    oi.status
FROM order_items oi
LEFT JOIN products p ON oi.product_id = p.id
ORDER BY oi.order_id;
