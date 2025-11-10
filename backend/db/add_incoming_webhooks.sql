-- Add columns to existing webhook_subscriptions table if they don't exist
-- This integrates generic incoming webhooks into the existing system

ALTER TABLE webhook_subscriptions 
  MODIFY COLUMN webhook_type ENUM('shopify','generic','incoming') DEFAULT 'shopify';

-- The table already has these fields which are perfect for incoming webhooks:
-- - webhook_type: We can use 'incoming' for generic incoming webhooks
-- - webhook_slug: Will be the unique URL identifier
-- - description: Webhook description
-- - custom_payload_schema: JSON schema for expected payload
-- - auth_method: How to authenticate incoming requests
-- - auth_secret: Token for authentication
-- - http_method: POST/PUT/PATCH
-- - is_active: Enable/disable webhook
-- - allowed_ips: IP whitelist (text, comma-separated)
-- - events_received: Count of incoming requests
-- - events_processed: Successful requests
-- - events_failed: Failed/rejected requests
-- - last_triggered_at: Last time webhook received data

-- Add index for faster lookups by slug
CREATE INDEX IF NOT EXISTS idx_webhook_slug_active ON webhook_subscriptions(webhook_slug, is_active);

-- The existing webhook_event_logs table can store incoming webhook logs
-- The existing webhook_security_logs table can track security events
