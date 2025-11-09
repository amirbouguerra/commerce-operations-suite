-- Add security and tracking fields to webhook tables
-- Run this to enhance webhook security

-- Add webhook ID tracking and shop domain to prevent replay attacks
ALTER TABLE webhook_event_logs 
ADD COLUMN IF NOT EXISTS shopify_webhook_id VARCHAR(255) NULL UNIQUE AFTER connection_id,
ADD COLUMN IF NOT EXISTS shop_domain VARCHAR(255) NULL AFTER shopify_webhook_id,
ADD COLUMN IF NOT EXISTS client_ip VARCHAR(45) NULL AFTER shop_domain,
ADD COLUMN IF NOT EXISTS hmac_verified BOOLEAN DEFAULT FALSE AFTER client_ip,
ADD INDEX IF NOT EXISTS idx_webhook_id (shopify_webhook_id),
ADD INDEX IF NOT EXISTS idx_shop_domain (shop_domain),
ADD INDEX IF NOT EXISTS idx_hmac_verified (hmac_verified, created_at);

-- Add security tracking to webhook subscriptions
ALTER TABLE webhook_subscriptions
ADD COLUMN IF NOT EXISTS require_hmac BOOLEAN DEFAULT TRUE AFTER is_active,
ADD COLUMN IF NOT EXISTS allowed_ips TEXT NULL AFTER require_hmac,
ADD COLUMN IF NOT EXISTS last_failed_attempt TIMESTAMP NULL AFTER last_error,
ADD COLUMN IF NOT EXISTS failed_attempts_count INT DEFAULT 0 AFTER last_failed_attempt,
ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN DEFAULT FALSE AFTER failed_attempts_count,
ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMP NULL AFTER is_suspended,
ADD COLUMN IF NOT EXISTS suspended_reason TEXT NULL AFTER suspended_at;

-- Create webhook security log table for attack detection
CREATE TABLE IF NOT EXISTS webhook_security_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  subscription_id INT NULL,
  shop_domain VARCHAR(255) NULL,
  client_ip VARCHAR(45) NOT NULL,
  request_url VARCHAR(500) NOT NULL,
  request_method VARCHAR(10) NOT NULL,
  attack_type ENUM('invalid_hmac', 'replay_attack', 'rate_limit', 'invalid_ip', 'malformed_payload', 'unknown') DEFAULT 'unknown',
  hmac_header TEXT NULL,
  payload_sample TEXT NULL, -- First 1000 chars of payload for analysis
  user_agent TEXT NULL,
  headers JSON NULL,
  blocked BOOLEAN DEFAULT TRUE,
  severity ENUM('low', 'medium', 'high', 'critical') DEFAULT 'medium',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (subscription_id) REFERENCES webhook_subscriptions(id) ON DELETE SET NULL,
  INDEX idx_shop_domain (shop_domain, created_at),
  INDEX idx_client_ip (client_ip, created_at),
  INDEX idx_attack_type (attack_type, created_at),
  INDEX idx_blocked (blocked, created_at),
  INDEX idx_severity (severity, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Create webhook rate limiting tracking table
CREATE TABLE IF NOT EXISTS webhook_rate_limits (
  id INT AUTO_INCREMENT PRIMARY KEY,
  client_ip VARCHAR(45) NOT NULL,
  shop_domain VARCHAR(255) NULL,
  endpoint VARCHAR(500) NOT NULL,
  request_count INT DEFAULT 1,
  window_start TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  window_end TIMESTAMP NULL,
  is_blocked BOOLEAN DEFAULT FALSE,
  blocked_until TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_rate_limit (client_ip, endpoint, window_start),
  INDEX idx_client_ip (client_ip, window_start),
  INDEX idx_blocked (is_blocked, blocked_until),
  INDEX idx_window (window_start, window_end)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add webhook secret rotation support
ALTER TABLE shopify_connections
ADD COLUMN IF NOT EXISTS webhook_secret_backup VARCHAR(255) NULL AFTER webhook_secret,
ADD COLUMN IF NOT EXISTS webhook_secret_updated_at TIMESTAMP NULL AFTER webhook_secret_backup,
ADD COLUMN IF NOT EXISTS webhook_verification_failures INT DEFAULT 0 AFTER webhook_secret_updated_at,
ADD COLUMN IF NOT EXISTS last_verification_failure TIMESTAMP NULL AFTER webhook_verification_failures;

-- Create webhook processing queue for async handling
CREATE TABLE IF NOT EXISTS webhook_processing_queue (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_log_id INT NOT NULL,
  subscription_id INT NULL,
  priority ENUM('low', 'normal', 'high', 'critical') DEFAULT 'normal',
  status ENUM('pending', 'processing', 'completed', 'failed', 'retry') DEFAULT 'pending',
  retry_count INT DEFAULT 0,
  max_retries INT DEFAULT 3,
  next_retry_at TIMESTAMP NULL,
  started_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  error_message TEXT NULL,
  processing_node VARCHAR(100) NULL, -- Server/worker that's processing
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (event_log_id) REFERENCES webhook_event_logs(id) ON DELETE CASCADE,
  FOREIGN KEY (subscription_id) REFERENCES webhook_subscriptions(id) ON DELETE SET NULL,
  INDEX idx_status (status, priority, created_at),
  INDEX idx_retry (status, next_retry_at),
  INDEX idx_event_log (event_log_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Create webhook performance metrics table
CREATE TABLE IF NOT EXISTS webhook_performance_metrics (
  id INT AUTO_INCREMENT PRIMARY KEY,
  subscription_id INT NULL,
  shop_domain VARCHAR(255) NULL,
  metric_date DATE NOT NULL,
  metric_hour TINYINT NULL, -- 0-23 or NULL for daily
  total_requests INT DEFAULT 0,
  successful_requests INT DEFAULT 0,
  failed_requests INT DEFAULT 0,
  invalid_hmac_count INT DEFAULT 0,
  duplicate_count INT DEFAULT 0,
  avg_processing_time_ms INT NULL,
  max_processing_time_ms INT NULL,
  min_processing_time_ms INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (subscription_id) REFERENCES webhook_subscriptions(id) ON DELETE CASCADE,
  UNIQUE KEY unique_metric (subscription_id, metric_date, metric_hour),
  INDEX idx_shop_date (shop_domain, metric_date, metric_hour),
  INDEX idx_date (metric_date, metric_hour)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Migrate existing webhook events to new schema (if any data exists)
UPDATE webhook_event_logs 
SET hmac_verified = processed 
WHERE hmac_verified IS NULL AND processed = 1;

-- Create view for security dashboard
CREATE OR REPLACE VIEW webhook_security_summary AS
SELECT 
  DATE(created_at) as date,
  attack_type,
  severity,
  COUNT(*) as incident_count,
  COUNT(DISTINCT client_ip) as unique_ips,
  COUNT(DISTINCT shop_domain) as affected_shops
FROM webhook_security_logs
GROUP BY DATE(created_at), attack_type, severity
ORDER BY date DESC, incident_count DESC;

-- Create view for webhook health monitoring
CREATE OR REPLACE VIEW webhook_health_status AS
SELECT 
  ws.id,
  ws.webhook_title,
  ws.shop_id,
  ws.shopify_topic,
  ws.is_active,
  ws.is_suspended,
  ws.events_received,
  ws.events_processed,
  ws.events_failed,
  ws.failed_attempts_count,
  ws.last_triggered_at,
  ROUND((ws.events_processed / NULLIF(ws.events_received, 0) * 100), 2) as success_rate,
  CASE 
    WHEN ws.is_suspended THEN 'suspended'
    WHEN ws.failed_attempts_count > 10 THEN 'critical'
    WHEN ws.failed_attempts_count > 5 THEN 'warning'
    WHEN ws.events_failed > ws.events_processed THEN 'degraded'
    ELSE 'healthy'
  END as health_status
FROM webhook_subscriptions ws
WHERE ws.is_active = 1;

-- Add comments for documentation
ALTER TABLE webhook_event_logs 
COMMENT = 'Stores all incoming webhook events with security verification status';

ALTER TABLE webhook_security_logs 
COMMENT = 'Logs all security incidents and attack attempts on webhooks';

ALTER TABLE webhook_rate_limits 
COMMENT = 'Tracks request rates per IP/endpoint for rate limiting enforcement';

ALTER TABLE webhook_processing_queue 
COMMENT = 'Queue for async webhook processing with retry logic';

ALTER TABLE webhook_performance_metrics 
COMMENT = 'Aggregated performance and reliability metrics per webhook';

-- Success message
SELECT 'Webhook security enhancements applied successfully!' as status;
