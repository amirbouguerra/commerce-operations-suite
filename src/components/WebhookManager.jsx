import React, { useState, useEffect } from 'react';
import './WebhookManager.css';

const WebhookManager = ({ selectedShop }) => {
  const [webhooks, setWebhooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedWebhook, setSelectedWebhook] = useState(null);
  const [shops, setShops] = useState([]);
  
  // Form state
  const [formData, setFormData] = useState({
    shop_id: '',
    webhook_title: '',
    description: '',
    shopify_topic: 'inventory_levels/update',
    filters: {}
  });

  // Available Shopify webhook topics (Inventory only)
  const webhookTopics = [
    { value: 'inventory_levels/update', label: 'Inventory Levels - Updated', category: 'Inventory', icon: 'bar-chart' },
    { value: 'inventory_items/create', label: 'Inventory Items - Created', category: 'Inventory', icon: 'package' },
    { value: 'inventory_items/update', label: 'Inventory Items - Updated', category: 'Inventory', icon: 'package' },
    { value: 'inventory_items/delete', label: 'Inventory Items - Deleted', category: 'Inventory', icon: 'package' },
    { value: 'products/create', label: 'Products - Created', category: 'Inventory', icon: 'shopping-bag' },
    { value: 'products/update', label: 'Products - Updated', category: 'Inventory', icon: 'shopping-bag' },
    { value: 'products/delete', label: 'Products - Deleted', category: 'Inventory', icon: 'shopping-bag' },
  ];

  useEffect(() => {
    fetchWebhooks();
    fetchShops();
  }, []);

  const fetchWebhooks = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/webhooks/subscriptions', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        console.log('📥 Fetched webhooks:', data.webhooks?.length || 0, 'webhooks');
        console.log('📊 Webhook data:', data.webhooks);
        setWebhooks(data.webhooks || []);
      }
    } catch (error) {
      console.error('Error fetching webhooks:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchShops = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/shops', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        setShops(data.shops || []);
      }
    } catch (error) {
      console.error('Error fetching shops:', error);
    }
  };

  const handleCreateWebhook = async (e) => {
    e.preventDefault();
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/webhooks/subscriptions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });
      
      if (response.ok) {
        const data = await response.json();
        const createdShopId = formData.shop_id;
        
        // Check if the created webhook will be visible with current filter
        if (selectedShop && selectedShop !== 'all' && selectedShop !== createdShopId) {
          alert('✅ Webhook created successfully!\n\n⚠️ Note: The webhook was created for a different shop. Switch to "All Stores" or select the specific shop to view it.');
        } else {
          alert('✅ Webhook created successfully!');
        }
        
        setShowCreateModal(false);
        await fetchWebhooks(); // Ensure webhooks are refetched
        resetForm();
      } else {
        const error = await response.json();
        alert(`Error: ${error.message}`);
      }
    } catch (error) {
      console.error('Error creating webhook:', error);
      alert('❌ Failed to create webhook');
    }
  };

  const handleToggleWebhook = async (webhookId, currentStatus) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/webhooks/subscriptions/${webhookId}/toggle`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ is_active: !currentStatus })
      });
      
      if (response.ok) {
        fetchWebhooks();
      }
    } catch (error) {
      console.error('Error toggling webhook:', error);
    }
  };

  const handleDeleteWebhook = async (webhookId) => {
    if (!confirm('Are you sure you want to delete this webhook?')) return;
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/webhooks/subscriptions/${webhookId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        alert('Webhook deleted successfully');
        fetchWebhooks();
      }
    } catch (error) {
      console.error('Error deleting webhook:', error);
    }
  };

  const resetForm = () => {
    setFormData({
      shop_id: '',
      webhook_title: '',
      description: '',
      shopify_topic: 'inventory_levels/update',
      filters: {}
    });
  };

  const getHealthStatus = (webhook) => {
    if (webhook.is_suspended) return { label: 'Suspended', class: 'status-suspended' };
    if (!webhook.is_active) return { label: 'Inactive', class: 'status-inactive' };
    if (webhook.events_received === 0) return { label: 'No Activity', class: 'status-idle' };
    
    const successRate = (webhook.events_processed / webhook.events_received) * 100;
    if (successRate >= 95) return { label: 'Healthy', class: 'status-healthy' };
    if (successRate >= 80) return { label: 'Degraded', class: 'status-degraded' };
    return { label: 'Critical', class: 'status-critical' };
  };

  // Filter webhooks based on selected shop
  // Convert both to strings for comparison to handle type mismatches
  const filteredWebhooks = selectedShop === 'all' || !selectedShop
    ? webhooks
    : webhooks.filter(w => String(w.shop_id) === String(selectedShop));

  console.log('🔍 Filtering webhooks:', { 
    selectedShop: String(selectedShop),
    selectedShopType: typeof selectedShop,
    totalWebhooks: webhooks.length, 
    filteredCount: filteredWebhooks.length,
    webhookShopIds: webhooks.map(w => ({ 
      id: w.id, 
      shop_id: w.shop_id, 
      shop_id_type: typeof w.shop_id,
      shop_name: w.shop_name 
    }))
  });

  // Group webhooks by shop (for "All Stores" view)
  const groupedWebhooks = filteredWebhooks.reduce((groups, webhook) => {
    const shopId = webhook.shop_id;
    if (!groups[shopId]) {
      groups[shopId] = {
        shop_name: webhook.shop_name,
        shop_id: shopId,
        webhooks: []
      };
    }
    groups[shopId].webhooks.push(webhook);
    return groups;
  }, {});

  const showGroupedView = selectedShop === 'all' && Object.keys(groupedWebhooks).length > 1;

  // Render a single webhook card
  const renderWebhookCard = (webhook) => {
    const healthStatus = getHealthStatus(webhook);
    return (
      <div key={webhook.id} className="webhook-card">
        <div className="webhook-card-header">
          <div className="webhook-title-section">
            <h3>{webhook.webhook_title}</h3>
            <span className={`webhook-status ${healthStatus.class}`}>
              {healthStatus.label}
            </span>
          </div>
          <div className="webhook-actions">
            <button
              className={`toggle-btn ${webhook.is_active ? 'active' : ''}`}
              onClick={() => handleToggleWebhook(webhook.id, webhook.is_active)}
              title={webhook.is_active ? 'Disable' : 'Enable'}
            >
              {webhook.is_active ? (
                <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="16" width="16">
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
              ) : (
                <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="16" width="16">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              )}
            </button>
            <button
              className="delete-btn"
              onClick={() => handleDeleteWebhook(webhook.id)}
              title="Delete"
            >
              <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="16" width="16">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              </svg>
            </button>
          </div>
        </div>

        <div className="webhook-card-body">
          {/* Show shop name badge when viewing all stores or multiple shops */}
          {(selectedShop === 'all' || !showGroupedView) && webhook.shop_name && (
            <div className="webhook-shop-badge">
              <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="14" width="14">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                <polyline points="9 22 9 12 15 12 15 22"></polyline>
              </svg>
              {webhook.shop_name}
            </div>
          )}

          <div className="webhook-topic">
            <span className="webhook-topic-badge">{webhook.shopify_topic}</span>
          </div>
          
          {/* Webhook URL */}
          <div className="webhook-url-section">
            <label className="webhook-url-label">Webhook URL</label>
            <div className="webhook-url-container">
              <input 
                type="text" 
                value={webhook.webhook_url || `http://localhost:5000/api/webhooks/receive/${webhook.webhook_slug}`}
                readOnly 
                className="webhook-url-input"
                onClick={(e) => e.target.select()}
              />
              <button 
                className="copy-url-btn"
                onClick={() => {
                  const url = webhook.webhook_url || `http://localhost:5000/api/webhooks/receive/${webhook.webhook_slug}`;
                  navigator.clipboard.writeText(url);
                  alert('Webhook URL copied to clipboard!');
                }}
                title="Copy URL"
              >
                <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="18" width="18">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
              </button>
            </div>
          </div>

          {webhook.description && (
            <p className="webhook-description">{webhook.description}</p>
          )}

          <div className="webhook-metrics">
            <div className="metric">
              <span className="metric-label">Received:</span>
              <span className="metric-value">{webhook.events_received}</span>
            </div>
            <div className="metric">
              <span className="metric-label">Processed:</span>
              <span className="metric-value success">{webhook.events_processed}</span>
            </div>
            <div className="metric">
              <span className="metric-label">Failed:</span>
              <span className="metric-value error">{webhook.events_failed}</span>
            </div>
          </div>

          {webhook.last_triggered_at && (
            <div className="webhook-last-trigger">
              Last triggered: {new Date(webhook.last_triggered_at).toLocaleString()}
            </div>
          )}
        </div>
      </div>
    );
  };

  if (loading) {
    return <div className="webhook-loading">Loading webhooks...</div>;
  }

  return (
    <div className="webhook-manager">
      {/* Header */}
      <div className="webhook-header">
        <div className="webhook-header-content">
          <h1>Webhook Management</h1>
          <p>Monitor and configure real-time event notifications from Shopify</p>
        </div>
        <button 
          className="btn-create-webhook"
          onClick={() => setShowCreateModal(true)}
        >
          <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
          Create Webhook
        </button>
      </div>

      {/* Stats Summary */}
      <div className="webhook-stats">
        <div className="stat-card">
          <div className="stat-icon">
            <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="24" width="24">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
            </svg>
          </div>
          <div className="stat-content">
            <div className="stat-value">{filteredWebhooks.length}</div>
            <div className="stat-label">Total Webhooks</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">
            <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="24" width="24">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
              <polyline points="22 4 12 14.01 9 11.01"></polyline>
            </svg>
          </div>
          <div className="stat-content">
            <div className="stat-value">{filteredWebhooks.filter(w => w.is_active).length}</div>
            <div className="stat-label">Active</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">
            <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="24" width="24">
              <line x1="12" y1="20" x2="12" y2="10"></line>
              <line x1="18" y1="20" x2="18" y2="4"></line>
              <line x1="6" y1="20" x2="6" y2="16"></line>
            </svg>
          </div>
          <div className="stat-content">
            <div className="stat-value">{filteredWebhooks.reduce((sum, w) => sum + w.events_received, 0)}</div>
            <div className="stat-label">Total Events</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">
            <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="24" width="24">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
            </svg>
          </div>
          <div className="stat-content">
            <div className="stat-value">{filteredWebhooks.reduce((sum, w) => sum + w.events_processed, 0)}</div>
            <div className="stat-label">Processed</div>
          </div>
        </div>
      </div>

      {/* Webhooks List */}
      {filteredWebhooks.length === 0 ? (
        <div className="no-webhooks">
          <div className="no-webhooks-icon">
            <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="48" width="48">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
            </svg>
          </div>
          <h3>No Webhooks Yet</h3>
          <p>Create your first webhook to start receiving real-time notifications from Shopify</p>
        </div>
      ) : showGroupedView ? (
        // Grouped view by shop (when "All Stores" selected and multiple shops have webhooks)
        <div className="webhooks-grouped-container">
          {Object.values(groupedWebhooks).map(group => (
            <div key={group.shop_id} className="webhook-shop-group">
              <div className="webhook-shop-group-header">
                <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="20" width="20">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                  <polyline points="9 22 9 12 15 12 15 22"></polyline>
                </svg>
                <h2>{group.shop_name}</h2>
                <span className="webhook-shop-count">{group.webhooks.length} webhook{group.webhooks.length !== 1 ? 's' : ''}</span>
              </div>
              <div className="webhooks-grid">
                {group.webhooks.map(webhook => renderWebhookCard(webhook))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        // Single shop view or ungrouped view
        <div className="webhooks-grid">
          {filteredWebhooks.map(webhook => renderWebhookCard(webhook))}
        </div>
      )}

      {/* Create Webhook Modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content webhook-create-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>
                <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" style={{marginRight: '8px', verticalAlign: 'middle'}}>
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                </svg>
                Create New Webhook
              </h2>
              <button className="modal-close" onClick={() => setShowCreateModal(false)}>×</button>
            </div>

            <form onSubmit={handleCreateWebhook}>
              <div className="form-group">
                <label>Shop</label>
                <select
                  value={formData.shop_id}
                  onChange={e => setFormData({ ...formData, shop_id: e.target.value })}
                  required
                >
                  <option value="">Select a shop...</option>
                  {shops.map(shop => (
                    <option key={shop.id} value={shop.id}>{shop.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Webhook Title</label>
                <input
                  type="text"
                  placeholder="e.g., High Value Orders Alert"
                  value={formData.webhook_title}
                  onChange={e => setFormData({ ...formData, webhook_title: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label>Description (Optional)</label>
                <textarea
                  placeholder="What does this webhook do?"
                  value={formData.description}
                  onChange={e => setFormData({ ...formData, description: e.target.value })}
                  rows="3"
                />
              </div>

              <div className="form-group">
                <label>Shopify Event</label>
                <select
                  value={formData.shopify_topic}
                  onChange={e => setFormData({ ...formData, shopify_topic: e.target.value })}
                  required
                >
                  {webhookTopics.map(topic => (
                    <option key={topic.value} value={topic.value}>
                      {topic.label}
                    </option>
                  ))}
                </select>
                <small className="form-help">Choose which Shopify inventory event triggers this webhook</small>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Create Webhook
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default WebhookManager;
