-- Update all order items to use Vitamin C Serum product (PRD-13E023)
-- SKU: VITC-30ML
-- This will link all orders to the Vitamin C product

USE seller_portal;

-- First, let's see what orders we have
SELECT id, order_number FROM orders ORDER BY created_at DESC LIMIT 10;

-- Check the Vitamin C product details
SELECT id, name, sku, selling_price FROM products WHERE sku = 'VITC-30ML' OR id = 'PRD-13E023';

-- Delete existing order items
DELETE FROM order_items;

-- Insert new order items - all orders will have Vitamin C Serum
-- We'll add 1-3 units per order for variety

-- Get all orders and insert Vitamin C items for each
INSERT INTO order_items (order_id, product_id, variant_id, quantity, unit_price, total_price, status)
SELECT 
    o.id as order_id,
    'PRD-13E023' as product_id,
    NULL as variant_id,
    FLOOR(1 + (RAND() * 3)) as quantity,  -- Random quantity between 1 and 3
    35.000 as unit_price,
    FLOOR(1 + (RAND() * 3)) * 35.000 as total_price,
    o.status
FROM orders o
WHERE o.id IS NOT NULL;

-- Verify the results
SELECT 
    oi.order_id,
    o.order_number,
    oi.product_id,
    p.name,
    p.sku,
    oi.quantity,
    oi.unit_price,
    oi.total_price
FROM order_items oi
JOIN orders o ON oi.order_id = o.id
JOIN products p ON oi.product_id = p.id
ORDER BY o.created_at DESC;
