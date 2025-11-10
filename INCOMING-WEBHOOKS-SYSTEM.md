# Incoming Webhooks System - Implementation Guide

## Overview
A standalone, modular webhook system that generates unique URLs to **receive** incoming data from external services. This system operates independently from Shopify and can accept data from any external source.

## System Architecture

### 🎯 Purpose
Generate webhook URLs that external services can POST data to, allowing the platform to receive real-time updates without requiring third-party integrations.

### 📁 File Structure
```
src/features/webhooks-generic/
├── components/
│   ├── GenericWebhookDashboard.jsx    # Main dashboard
│   ├── WebhookForm.jsx                 # Create/edit webhook form
│   ├── WebhookList.jsx                 # Display configured webhooks
│   ├── GenericWebhookCard.jsx          # Integration card for dashboard
│   └── WebhookTestPanel.jsx            # Test webhook endpoints
├── hooks/
│   └── useGenericWebhooks.js           # Webhook state & API management
├── styles/
│   └── genericWebhooks.css             # Component styling
└── index.js                            # Module exports
```

## Features Implemented

### ✅ Frontend Components

#### 1. **Webhook Creation Form**
- **Name & Description**: Identify webhook purpose
- **Generated Webhook URL**: Auto-generated unique endpoint with copy button
- **Data Types Selection**: Dropdown multi-select for:
  - Products (product.data, product.update, product.delete)
  - Inventory (inventory.sync)
  - Orders (order.data, order.status)
  - Payments (purchase.completed)
  - Customers (customer.data)
  - Custom (custom.payload)
- **IP Whitelist**: Optional textarea for allowed IP addresses (one per line)
- **Active Status**: Toggle to enable/disable incoming requests

#### 2. **Webhook Dashboard**
- List all configured webhooks
- Create/Edit/Delete webhooks
- Toggle active status
- View webhook statistics
- Test webhook endpoints

#### 3. **Integration Card**
- Appears on App Integration page
- Shows webhook features:
  - Unique webhook URLs
  - IP whitelisting & security
  - Request logs & validation

### 🔧 Technical Implementation

#### Data Structure
```javascript
{
  name: 'Webhook Name',
  description: 'What this webhook is used for',
  events: ['product.data', 'inventory.sync'],
  allowedIPs: ['192.168.1.1', '10.0.0.5'],
  isActive: true,
  webhookUrl: 'https://yourdomain.com/webhooks/abc123/token456'
}
```

#### Key Components

**WebhookForm.jsx** - Removed outgoing webhook features:
- ❌ URL input field (external URLs)
- ❌ Custom headers section
- ✅ Added description textarea
- ✅ Added generated URL display with copy button
- ✅ Added IP whitelist textarea
- ✅ Updated event labels to "Data Types to Accept"

**WebhookList.jsx** - Updated terminology:
- Changed "Events" → "Data Types"
- Changed "Total Deliveries" → "Total Requests"
- Changed "Failed" → "Rejected"
- Added IP whitelist count display
- Changed "Last Delivery" → "Last Received"

**GenericWebhookCard.jsx** - Updated features:
- Changed to incoming webhook messaging
- Features: Unique URLs, IP whitelisting, Request logs

## Integration Points

### Dashboard Integration
**File**: `src/components/dashboards/SimpleSeller.jsx`

```jsx
// Import
import GenericWebhookDashboard from '../features/webhooks-generic';

// Route Handler
{activeMenuItem === 'generic-webhooks' && <GenericWebhookDashboard />}

// Integration Card (before "More Integrations")
<GenericWebhookCard 
  onManageClick={() => setActiveMenuItem('generic-webhooks')}
/>
```

## Backend Requirements (To Be Implemented)

### API Endpoints Needed

```
POST   /api/webhooks/generic              - Create new webhook
GET    /api/webhooks/generic              - List all webhooks
PUT    /api/webhooks/generic/:id          - Update webhook
DELETE /api/webhooks/generic/:id          - Delete webhook
POST   /api/webhooks/generic/:id/toggle   - Toggle active status
POST   /api/webhooks/generic/:id/test     - Test webhook
```

### Webhook Receiver Endpoint

```
POST   /webhooks/:id/:token                - Receive incoming data
```

#### Expected Flow:
1. External service POSTs data to generated webhook URL
2. Backend validates:
   - Webhook exists and is active
   - Token matches
   - IP address is whitelisted (if configured)
   - Data type matches configured events
3. Backend processes the payload
4. Backend logs the request (success/failure)
5. Backend returns appropriate response

### Database Schema (Suggested)

```sql
CREATE TABLE generic_webhooks (
  id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  webhook_url TEXT NOT NULL,
  webhook_token VARCHAR(255) NOT NULL,
  events JSON NOT NULL,                    -- ['product.data', 'inventory.sync']
  allowed_ips JSON,                        -- ['192.168.1.1', '10.0.0.5']
  is_active BOOLEAN DEFAULT true,
  total_requests INT DEFAULT 0,
  rejected_requests INT DEFAULT 0,
  success_rate DECIMAL(5,2) DEFAULT 0,
  last_received TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE webhook_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  webhook_id VARCHAR(255) NOT NULL,
  request_ip VARCHAR(45),
  payload JSON,
  status ENUM('success', 'rejected', 'error'),
  error_message TEXT,
  received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (webhook_id) REFERENCES generic_webhooks(id)
);
```

## Security Considerations

### ✅ Implemented
- IP whitelisting support in frontend
- Copy URL with temporary feedback (prevents shoulder surfing)
- Active/Inactive toggle to disable endpoints

### 🔄 To Implement in Backend
- Generate secure random tokens for webhook URLs
- Validate IP addresses against whitelist
- Rate limiting per webhook
- Request signature validation (optional)
- Payload size limits
- Request timeout handling
- Audit logging for all webhook activity

## Usage Example

### External Service Integration

```bash
# External service POSTs data to generated webhook URL
curl -X POST https://yourdomain.com/webhooks/abc123/token456 \
  -H "Content-Type: application/json" \
  -d '{
    "type": "product.data",
    "data": {
      "id": "PROD123",
      "name": "New Product",
      "price": 99.99,
      "inventory": 50
    }
  }'
```

### Backend Processing (Pseudo-code)

```javascript
// POST /webhooks/:id/:token
async function receiveWebhook(req, res) {
  const { id, token } = req.params;
  const clientIP = req.ip;
  const payload = req.body;
  
  // 1. Find webhook
  const webhook = await findWebhook(id);
  if (!webhook) return res.status(404).json({ error: 'Webhook not found' });
  
  // 2. Validate token
  if (webhook.token !== token) return res.status(401).json({ error: 'Invalid token' });
  
  // 3. Check if active
  if (!webhook.isActive) return res.status(403).json({ error: 'Webhook disabled' });
  
  // 4. Validate IP whitelist
  if (webhook.allowedIPs.length > 0 && !webhook.allowedIPs.includes(clientIP)) {
    await logRejection(webhook.id, clientIP, 'IP not whitelisted');
    return res.status(403).json({ error: 'IP not authorized' });
  }
  
  // 5. Validate data type
  if (!webhook.events.includes(payload.type)) {
    await logRejection(webhook.id, clientIP, 'Event type not accepted');
    return res.status(400).json({ error: 'Event type not accepted' });
  }
  
  // 6. Process payload
  try {
    await processIncomingData(webhook, payload);
    await logSuccess(webhook.id, clientIP, payload);
    await updateWebhookStats(webhook.id, 'success');
    
    return res.status(200).json({ 
      success: true, 
      message: 'Webhook received' 
    });
  } catch (error) {
    await logError(webhook.id, clientIP, payload, error);
    await updateWebhookStats(webhook.id, 'error');
    
    return res.status(500).json({ 
      success: false, 
      error: 'Processing failed' 
    });
  }
}
```

## Next Steps

### Immediate Tasks
1. ✅ Frontend implementation complete
2. ⏳ Create backend API endpoints
3. ⏳ Implement webhook receiver endpoint
4. ⏳ Add database tables
5. ⏳ Implement security features (IP validation, token generation)
6. ⏳ Add request logging system
7. ⏳ Build webhook testing functionality

### Future Enhancements
- Webhook payload transformation rules
- Custom response templates
- Webhook retry mechanisms
- Webhook delivery queue
- Real-time webhook monitoring dashboard
- Webhook activity notifications
- Batch webhook operations
- Webhook templates/presets

## Testing

### Manual Testing Checklist
- [ ] Create new webhook
- [ ] Edit existing webhook
- [ ] Delete webhook
- [ ] Toggle active status
- [ ] Copy webhook URL
- [ ] Select/deselect data types
- [ ] Add/remove IP addresses
- [ ] Send test request to webhook URL
- [ ] Verify IP whitelist blocks unauthorized IPs
- [ ] Verify inactive webhooks reject requests
- [ ] Check request logs
- [ ] Verify statistics update correctly

## Dependencies
- `react`: 18.2.0
- `react-icons`: Latest (for UI icons)
- `react-router-dom`: 6.22.3 (for routing)

## Notes
- System is designed to be modular and maintainable
- No database modifications required for frontend
- Backend API structure follows RESTful conventions
- All webhook URLs are unique and contain security tokens
- IP whitelisting is optional but recommended for production
