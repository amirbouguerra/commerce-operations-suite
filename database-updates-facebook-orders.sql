-- Database updates for Facebook CSV Export and Orders Feature
-- Date: 2025-11-18
-- Branch: feature/orders-facebook-csv

USE seller_portal;

-- ============================================
-- 1. UPDATE CUSTOMERS TABLE
-- ============================================

-- Add first_name and last_name (split from name)
ALTER TABLE customers 
ADD COLUMN first_name VARCHAR(100) AFTER name,
ADD COLUMN last_name VARCHAR(100) AFTER first_name;

-- Add optional demographic fields for better Facebook matching
ALTER TABLE customers 
ADD COLUMN date_of_birth DATE NULL AFTER phone,
ADD COLUMN gender ENUM('M', 'F', 'Other') NULL AFTER date_of_birth;

-- Add Shopify customer ID for syncing
ALTER TABLE customers 
ADD COLUMN shopify_customer_id BIGINT NULL UNIQUE AFTER id,
ADD INDEX idx_shopify_customer (shopify_customer_id);

-- ============================================
-- 2. ADD INDEXES FOR PERFORMANCE
-- ============================================

-- Composite index for Facebook CSV export queries (email + phone lookup)
CREATE INDEX idx_customer_email_phone ON customers(email, phone);

-- Index on status for filtering active/blocked customers
CREATE INDEX idx_customer_status ON customers(status);

-- Composite index on orders for customer order queries
CREATE INDEX idx_order_customer_status ON orders(customer_id, status);

-- ============================================
-- 3. HELPER FUNCTION TO SPLIT EXISTING NAMES
-- ============================================

-- If you have existing customer data, use this to populate first_name/last_name:
-- UPDATE customers 
-- SET 
--   first_name = SUBSTRING_INDEX(name, ' ', 1),
--   last_name = CASE 
--     WHEN LOCATE(' ', name) > 0 THEN SUBSTRING_INDEX(name, ' ', -1)
--     ELSE ''
--   END
-- WHERE first_name IS NULL OR last_name IS NULL;

-- ============================================
-- 4. VERIFICATION QUERIES
-- ============================================

-- Check customers table structure
-- DESCRIBE customers;

-- Check all indexes
-- SHOW INDEX FROM customers;
-- SHOW INDEX FROM orders;

-- Check sample data (after import)
-- SELECT id, shopify_customer_id, first_name, last_name, email, phone, 
--        date_of_birth, gender, status 
-- FROM customers LIMIT 5;

-- ============================================
-- 5. FACEBOOK CSV EXPORT QUERY (SAMPLE)
-- ============================================

-- Basic Facebook Custom Audience export
-- SELECT 
--     c.email,
--     c.phone,
--     c.first_name as fn,
--     c.last_name as ln,
--     ca.city as ct,
--     ca.state as st,
--     ca.postal_code as zip,
--     ca.country as country,
--     c.date_of_birth as dob,
--     c.gender as gen
-- FROM customers c
-- LEFT JOIN customer_addresses ca ON c.id = ca.customer_id AND ca.is_default = 1
-- WHERE c.status = 'active'
-- AND c.email IS NOT NULL;

-- Value-based Facebook Lookalike Audience export
-- SELECT 
--     c.email,
--     c.phone,
--     c.first_name as fn,
--     c.last_name as ln,
--     ca.city as ct,
--     ca.state as st,
--     ca.postal_code as zip,
--     ca.country as country,
--     SUM(o.total_amount) as value,
--     COUNT(o.id) as num_purchases,
--     MAX(o.order_date) as last_purchase_date
-- FROM customers c
-- LEFT JOIN customer_addresses ca ON c.id = ca.customer_id AND ca.is_default = 1
-- LEFT JOIN orders o ON c.id = o.customer_id
-- WHERE c.status = 'active'
--   AND o.status IN ('confirmed', 'shipped', 'delivered')
--   AND c.email IS NOT NULL
-- GROUP BY c.id
-- HAVING COUNT(o.id) > 0
-- ORDER BY value DESC;

-- ============================================
-- COMPLETED: All database changes applied ✅
-- ============================================
