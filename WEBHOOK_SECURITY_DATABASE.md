# Webhook Security Database Schema - Applied ✅

## Database Security Enhancements Complete
**Applied on:** November 1, 2025

---

## 🛡️ New Security Features

### 1. **Enhanced Event Logging** (`webhook_event_logs`)
Added security tracking fields:
- `shopify_webhook_id` VARCHAR(255) UNIQUE - Prevents replay attacks
- `shop_domain` VARCHAR(255) - Track which shop sent webhook
- `client_ip` VARCHAR(45) - Log source IP for attack analysis
- `hmac_verified` BOOLEAN - Track if signature was valid

### 2. **Security Incident Logging** (`webhook_security_logs`) 🆕
Tracks all attack attempts:
- Attack types: invalid_hmac, replay_attack, rate_limit, invalid_ip, malformed_payload
- Severity levels: low, medium, high, critical
- Full request details: IP, headers, payload sample, user agent
- Indexed for fast security analytics

### 3. **Rate Limiting Tracking** (`webhook_rate_limits`) 🆕
Enforces request limits:
- Per IP + endpoint tracking
- Sliding time windows
- Automatic blocking with expiry
- Configurable limits per webhook

### 4. **Webhook Security Settings** (`webhook_subscriptions`)
Added security controls:
- `require_hmac` BOOLEAN - Enforce signature verification
- `allowed_ips` TEXT - IP whitelist (JSON array)
- `failed_attempts_count` INT - Track consecutive failures
- `is_suspended` BOOLEAN - Auto-suspend after too many failures
- `suspended_reason` TEXT - Why it was suspended

### 5. **Connection Security** (`shopify_connections`)
Secret rotation support:
- `webhook_secret_backup` VARCHAR(255) - Old secret during rotation
- `webhook_secret_updated_at` TIMESTAMP - Track rotation
- `webhook_verification_failures` INT - Failed HMAC count
- `last_verification_failure` TIMESTAMP - Last failed attempt

### 6. **Async Processing Queue** (`webhook_processing_queue`) 🆕
Safe webhook handling:
- Priority levels: low, normal, high, critical
- Status tracking: pending, processing, completed, failed, retry
- Configurable retry logic (max 3 retries by default)
- Processing node tracking for distributed systems

### 7. **Performance Metrics** (`webhook_performance_metrics`) 🆕
Monitor webhook health:
- Hourly/daily aggregation
- Success/failure rates
- Invalid HMAC counts
- Processing time statistics (avg, min, max)

---

## 📊 Database Views Created

### **`webhook_security_summary`**
Daily security overview:
```sql
SELECT * FROM webhook_security_summary;
```
Shows:
- Date
- Attack type distribution
- Severity levels
- Unique attacker IPs
- Affected shops count

### **`webhook_health_status`**
Real-time webhook health:
```sql
SELECT * FROM webhook_health_status;
```
Shows:
- Success rates
- Health status: healthy, degraded, warning, critical, suspended
- Failed attempts count
- Last triggered time

---

## 🔐 Security Workflow

### **Incoming Webhook Request:**
```
1. Rate Limit Check
   ├─ Too many requests? → Log to webhook_rate_limits → BLOCK
   └─ OK → Continue

2. HMAC Verification
   ├─ Invalid signature? → Log to webhook_security_logs → BLOCK
   └─ Valid → Continue

3. Replay Attack Check
   ├─ Duplicate webhook_id? → Log as replay_attack → IGNORE
   └─ New → Continue

4. IP Whitelist Check (if configured)
   ├─ IP not allowed? → Log to webhook_security_logs → BLOCK
   └─ Allowed → Continue

5. Process Webhook
   ├─ Add to webhook_processing_queue
   ├─ Store in webhook_event_logs (hmac_verified=true)
   └─ Update webhook_performance_metrics

6. Handle Failure
   ├─ Increment failed_attempts_count
   ├─ If > 10 failures → Auto-suspend webhook
   └─ Log to webhook_security_logs
```

---

## 🚨 Attack Detection Examples

### **Invalid HMAC Attack:**
```sql
SELECT 
  client_ip,
  COUNT(*) as attempts,
  MAX(created_at) as last_attempt
FROM webhook_security_logs
WHERE attack_type = 'invalid_hmac'
  AND created_at > DATE_SUB(NOW(), INTERVAL 1 HOUR)
GROUP BY client_ip
HAVING attempts > 5;
```

### **Replay Attack Detection:**
```sql
SELECT 
  shopify_webhook_id,
  COUNT(*) as duplicates
FROM webhook_event_logs
WHERE created_at > DATE_SUB(NOW(), INTERVAL 1 DAY)
GROUP BY shopify_webhook_id
HAVING duplicates > 1;
```

### **Rate Limit Violations:**
```sql
SELECT 
  client_ip,
  endpoint,
  request_count,
  window_start
FROM webhook_rate_limits
WHERE is_blocked = TRUE
  AND blocked_until > NOW();
```

---

## 📈 Performance Monitoring

### **Webhook Success Rates:**
```sql
SELECT 
  webhook_title,
  success_rate,
  health_status,
  events_received,
  events_failed
FROM webhook_health_status
ORDER BY success_rate ASC;
```

### **Processing Time Analysis:**
```sql
SELECT 
  DATE(metric_date) as date,
  AVG(avg_processing_time_ms) as avg_time,
  MAX(max_processing_time_ms) as max_time,
  SUM(failed_requests) as total_failures
FROM webhook_performance_metrics
WHERE metric_date > DATE_SUB(CURDATE(), INTERVAL 7 DAY)
GROUP BY DATE(metric_date)
ORDER BY date DESC;
```

---

## 🔧 Admin Queries

### **Suspend Webhook After Too Many Failures:**
```sql
UPDATE webhook_subscriptions
SET is_suspended = TRUE,
    suspended_at = NOW(),
    suspended_reason = 'Too many consecutive failures'
WHERE failed_attempts_count > 10
  AND is_suspended = FALSE;
```

### **Clear Old Security Logs (30 days):**
```sql
DELETE FROM webhook_security_logs
WHERE created_at < DATE_SUB(NOW(), INTERVAL 30 DAY)
  AND severity IN ('low', 'medium');
```

### **Rotate Webhook Secret:**
```sql
UPDATE shopify_connections
SET webhook_secret_backup = webhook_secret,
    webhook_secret = ?,  -- New secret from Shopify
    webhook_secret_updated_at = NOW(),
    webhook_verification_failures = 0
WHERE id = ?;
```

---

## 📊 Current Database State

**Tables:** 11 total
- 5 core webhook tables
- 3 new security tables
- 1 processing queue
- 2 monitoring views

**Indexes:** Optimized for:
- Security log queries (IP, attack type, severity)
- Rate limiting lookups (IP + endpoint)
- Health monitoring (status, date ranges)
- Performance analytics (time-series queries)

**Foreign Keys:** Proper CASCADE deletes maintained

---

## 🎯 Next Steps

### Backend Implementation Needed:
1. ✅ HMAC signature verification middleware
2. ✅ Rate limiting middleware
3. ✅ Replay attack detection
4. ✅ IP whitelist checker
5. ✅ Security log writer
6. ✅ Auto-suspend logic
7. ✅ Async queue processor
8. ✅ Performance metrics aggregator

### Frontend Dashboard Needed:
1. Security alerts page
2. Webhook health monitor
3. Attack incident viewer
4. Performance charts
5. Suspend/resume controls

---

## 🔒 Security Best Practices Applied

✅ **Defense in Depth** - Multiple security layers  
✅ **Fail Secure** - Block by default, allow explicitly  
✅ **Audit Logging** - All security events tracked  
✅ **Rate Limiting** - Prevent DDoS attacks  
✅ **Idempotency** - Prevent duplicate processing  
✅ **Secret Rotation** - Support for key updates  
✅ **Auto-Suspension** - Isolate compromised webhooks  
✅ **Performance Monitoring** - Detect anomalies  

---

**Database is now production-ready for secure webhook handling!** 🎉
