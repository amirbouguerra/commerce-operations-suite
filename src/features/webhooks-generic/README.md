# Generic Webhooks Feature Module

A standalone, modular webhook integration system that allows users to receive real-time platform events without requiring third-party integrations like Shopify.

## 📁 Module Structure

```
src/features/webhooks-generic/
├── components/
│   ├── GenericWebhookCard.jsx       (120 lines) - Integration card for dashboard
│   ├── GenericWebhookDashboard.jsx  (180 lines) - Main management dashboard
│   ├── WebhookList.jsx              (110 lines) - List of all webhooks
│   ├── WebhookForm.jsx              (220 lines) - Create/edit webhook form
│   └── WebhookTestPanel.jsx         (150 lines) - Test webhook functionality
├── hooks/
│   └── useGenericWebhooks.js        (200 lines) - API calls & state management
├── styles/
│   └── genericWebhooks.css          (600 lines) - All styling
├── index.js                         (15 lines)  - Module exports
└── README.md                        - This file
```

## 🎯 Features

- ✅ **Create Custom Webhooks** - Define endpoint URLs and event subscriptions
- ✅ **Event Selection** - Subscribe to specific platform events
- ✅ **Custom Headers** - Add authentication headers or custom metadata
- ✅ **Test Webhooks** - Send test payloads to verify endpoints
- ✅ **Activity Monitoring** - Track delivery success rates and failures
- ✅ **Toggle Active/Inactive** - Enable or disable webhooks on demand
- ✅ **Secure Delivery** - HMAC signatures for payload verification (backend)

## 📦 Components

### GenericWebhookCard
Integration card displayed on the App Integration page.

**Props:**
- `onManageClick` - Callback when "Manage Webhooks" is clicked

**Usage:**
```jsx
import { GenericWebhookCard } from '@/features/webhooks-generic';

<GenericWebhookCard onManageClick={() => navigate('/webhooks')} />
```

### GenericWebhookDashboard
Main dashboard for managing all webhooks.

**Props:**
- `onBack` - Callback for back button navigation

**Usage:**
```jsx
import { GenericWebhookDashboard } from '@/features/webhooks-generic';

<GenericWebhookDashboard onBack={() => navigate('/apps')} />
```

### WebhookList
Displays all configured webhooks with actions.

**Props:**
- `webhooks` - Array of webhook objects
- `onEdit` - Callback when edit is clicked
- `onDelete` - Callback when delete is clicked
- `onToggle` - Callback when toggle is clicked
- `onTest` - Callback when test is clicked

### WebhookForm
Modal form for creating or editing webhooks.

**Props:**
- `webhook` - Webhook object (null for create mode)
- `onSave` - Callback with form data
- `onCancel` - Callback when cancelled

### WebhookTestPanel
Side panel for testing webhooks with sample payloads.

**Props:**
- `webhook` - Webhook object to test
- `onClose` - Callback when closed
- `onTest` - Callback to execute test

## 🔧 Hooks

### useGenericWebhooks
Custom hook for webhook state management and API calls.

**Returns:**
```javascript
{
  webhooks,           // Array of webhooks
  loading,            // Boolean loading state
  error,              // Error message or null
  createWebhook,      // Function to create webhook
  updateWebhook,      // Function to update webhook
  deleteWebhook,      // Function to delete webhook
  toggleWebhook,      // Function to toggle active status
  testWebhook,        // Function to test webhook
  refreshWebhooks     // Function to refresh list
}
```

**Usage:**
```jsx
import { useGenericWebhooks } from '@/features/webhooks-generic';

const { webhooks, createWebhook, loading } = useGenericWebhooks();
```

## 🎨 Styling

All styles are contained in `genericWebhooks.css` with:
- CSS variables for theming
- Dark/light mode support
- Responsive design
- Smooth animations

## 🔌 Integration

### Add to App Integration Page

```jsx
import { GenericWebhookCard } from '@/features/webhooks-generic';

// In your integration cards container
<GenericWebhookCard 
  onManageClick={() => setCurrentView('webhooks')} 
/>
```

### Add Route for Dashboard

```jsx
import { GenericWebhookDashboard } from '@/features/webhooks-generic';

// In your routing logic
{currentView === 'webhooks' && (
  <GenericWebhookDashboard 
    onBack={() => setCurrentView('apps')} 
  />
)}
```

## 📡 API Endpoints (Backend Required)

The module expects these endpoints:

- `GET /api/webhooks/generic` - List all webhooks
- `POST /api/webhooks/generic` - Create webhook
- `PUT /api/webhooks/generic/:id` - Update webhook
- `DELETE /api/webhooks/generic/:id` - Delete webhook
- `POST /api/webhooks/generic/:id/toggle` - Toggle active status
- `POST /api/webhooks/generic/:id/test` - Test webhook

## 🎯 Platform Events

Available events to subscribe to:

- `product.created` - New product created
- `product.updated` - Product details updated
- `product.deleted` - Product deleted
- `inventory.changed` - Inventory quantity changed
- `order.created` - New order placed
- `order.updated` - Order status updated
- `shop.created` - New shop created
- `shop.updated` - Shop details updated

## 🔐 Security

Webhooks should include:
- HMAC signature verification (backend)
- HTTPS-only endpoints
- Secret key rotation capability
- Rate limiting (backend)

## 📝 Data Structure

### Webhook Object
```javascript
{
  id: 'webhook_123',
  name: 'My Webhook',
  url: 'https://example.com/webhook',
  events: ['product.created', 'inventory.changed'],
  headers: [
    { key: 'Authorization', value: 'Bearer token' }
  ],
  isActive: true,
  totalDeliveries: 150,
  successRate: 98,
  failedDeliveries: 3,
  lastDelivery: '2025-11-10T10:30:00Z'
}
```

## 🚀 Future Enhancements

- [ ] Webhook delivery logs viewer
- [ ] Retry configuration UI
- [ ] Payload filtering/transformation
- [ ] Webhook templates
- [ ] Batch operations
- [ ] Export/import webhooks

## 🐛 Troubleshooting

**Webhooks not loading?**
- Check backend API is running
- Verify authentication token is valid
- Check browser console for errors

**Test failing?**
- Ensure endpoint URL is accessible
- Check CORS settings on target server
- Verify endpoint accepts POST requests

## 📄 License

Part of the Commerce Operations Suite platform.
