-- Fix webhook_event_logs table to allow NULL connection_id
-- This is needed for stores that receive webhooks but don't have Shopify API connections

USE seller_portal;

-- Make connection_id nullable
ALTER TABLE webhook_event_logs 
MODIFY COLUMN connection_id INT NULL;

-- Verify the change
DESCRIBE webhook_event_logs;

SELECT 'Migration completed: connection_id is now nullable' AS status;
