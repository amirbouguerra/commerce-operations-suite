import React, { useState, useEffect } from 'react';
import { FiX, FiPlus, FiTrash2, FiCopy, FiCheck } from 'react-icons/fi';
import '../styles/genericWebhooks.css';

/**
 * WebhookForm Component
 * Form for creating or editing a webhook
 */
export default function WebhookForm({ webhook, onSave, onCancel }) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    events: [],
    allowedIPs: [],
    isActive: true,
  });

  const [generatedUrl, setGeneratedUrl] = useState('');
  const [copied, setCopied] = useState(false);

  // Available data types this webhook can receive
  const availableEvents = [
    { id: 'product.data', label: 'Product Data', category: 'Products' },
    { id: 'product.update', label: 'Product Updates', category: 'Products' },
    { id: 'product.delete', label: 'Product Deletions', category: 'Products' },
    { id: 'inventory.sync', label: 'Inventory Sync', category: 'Inventory' },
    { id: 'order.data', label: 'Order Data', category: 'Orders' },
    { id: 'order.status', label: 'Order Status Updates', category: 'Orders' },
    { id: 'purchase.completed', label: 'Purchase Completed', category: 'Payments' },
    { id: 'customer.data', label: 'Customer Data', category: 'Customers' },
    { id: 'custom.payload', label: 'Custom Payload', category: 'Custom' },
  ];

  const [showEventDropdown, setShowEventDropdown] = useState(false);

  useEffect(() => {
    if (webhook) {
      setFormData({
        name: webhook.name || '',
        description: webhook.description || '',
        events: webhook.events || [],
        allowedIPs: webhook.allowedIPs || [],
        isActive: webhook.isActive !== undefined ? webhook.isActive : true,
      });
      setGeneratedUrl(webhook.webhookUrl || '');
    }
  }, [webhook]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleEventToggle = (eventId) => {
    setFormData(prev => ({
      ...prev,
      events: prev.events.includes(eventId)
        ? prev.events.filter(e => e !== eventId)
        : [...prev.events, eventId]
    }));
  };

  const handleSelectAllEvents = () => {
    setFormData(prev => ({
      ...prev,
      events: availableEvents.map(e => e.id)
    }));
  };

  const handleClearAllEvents = () => {
    setFormData(prev => ({
      ...prev,
      events: []
    }));
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy URL:', err);
    }
  };

  const getEventsByCategory = () => {
    const categories = {};
    availableEvents.forEach(event => {
      if (!categories[event.category]) {
        categories[event.category] = [];
      }
      categories[event.category].push(event);
    });
    return categories;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    // Validation
    if (!formData.name.trim()) {
      alert('Please enter a webhook name');
      return;
    }
    if (formData.events.length === 0) {
      alert('Please select at least one event type to receive');
      return;
    }

    onSave(formData);
  };

  return (
    <div className="webhook-form-overlay">
      <div className="webhook-form-container">
        <div className="webhook-form-header">
          <h2>{webhook ? 'Edit Webhook' : 'Create New Webhook'}</h2>
          <button className="close-btn" onClick={onCancel}>
            <FiX size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="webhook-form">
          {/* Webhook Name */}
          <div className="form-group">
            <label htmlFor="name">Webhook Name *</label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              placeholder="e.g., Product Sync Webhook"
              required
            />
          </div>

          {/* Description */}
          <div className="form-group">
            <label htmlFor="description">Description (Optional)</label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleInputChange}
              placeholder="Describe what this webhook is used for..."
              rows="3"
              style={{
                padding: '10px 12px',
                border: '1px solid var(--border-color)',
                borderRadius: '6px',
                background: 'var(--background-secondary)',
                color: 'var(--text-primary)',
                fontSize: '14px',
                fontFamily: 'inherit',
                resize: 'vertical'
              }}
            />
          </div>

          {/* Generated Webhook URL - Show after creation */}
          {generatedUrl && (
            <div className="form-group">
              <label>Your Webhook URL</label>
              <div style={{
                display: 'flex',
                gap: '8px',
                alignItems: 'center'
              }}>
                <input
                  type="text"
                  value={generatedUrl}
                  readOnly
                  style={{
                    flex: 1,
                    padding: '10px 12px',
                    border: '2px solid var(--primary-color)',
                    borderRadius: '6px',
                    background: 'var(--background-secondary)',
                    color: 'var(--text-primary)',
                    fontSize: '13px',
                    fontFamily: 'monospace'
                  }}
                />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleCopyUrl}
                  style={{ 
                    whiteSpace: 'nowrap',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  {copied ? <FiCheck size={16} /> : <FiCopy size={16} />}
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <small className="form-hint">
                External services should POST data to this URL
              </small>
            </div>
          )}

          {/* Event Selection */}
          <div className="form-group">
            <label>Data Types to Accept *</label>
            <div className="event-selector-container">
              <div 
                className="event-selector-trigger"
                onClick={() => setShowEventDropdown(!showEventDropdown)}
              >
                <div className="selected-events-display">
                  {formData.events.length === 0 ? (
                    <span className="placeholder">Select data types this webhook can receive...</span>
                  ) : (
                    <div className="selected-events-tags">
                      {formData.events.map(eventId => {
                        const event = availableEvents.find(e => e.id === eventId);
                        return (
                          <span key={eventId} className="event-tag">
                            {event?.label}
                            <button
                              type="button"
                              className="remove-tag"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEventToggle(eventId);
                              }}
                            >
                              <FiX size={14} />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
                <svg 
                  className={`dropdown-arrow ${showEventDropdown ? 'open' : ''}`}
                  stroke="currentColor" 
                  fill="none" 
                  strokeWidth="2" 
                  viewBox="0 0 24 24" 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  height="20" 
                  width="20"
                >
                  <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
              </div>

              {showEventDropdown && (
                <div className="event-dropdown">
                  <div className="dropdown-header">
                    <button
                      type="button"
                      className="select-action-btn"
                      onClick={handleSelectAllEvents}
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      className="select-action-btn"
                      onClick={handleClearAllEvents}
                    >
                      Clear All
                    </button>
                  </div>
                  
                  {Object.entries(getEventsByCategory()).map(([category, events]) => (
                    <div key={category} className="event-category">
                      <div className="category-header">{category}</div>
                      <div className="category-events">
                        {events.map(event => (
                          <label key={event.id} className="event-option">
                            <input
                              type="checkbox"
                              checked={formData.events.includes(event.id)}
                              onChange={() => handleEventToggle(event.id)}
                            />
                            <span className="event-label">{event.label}</span>
                            <span className="event-id">{event.id}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <small className="form-hint">
              {formData.events.length} data type{formData.events.length !== 1 ? 's' : ''} selected - This webhook will accept these types of incoming data
            </small>
          </div>

          {/* Security Settings */}
          <div className="form-group">
            <label>IP Whitelist (Optional)</label>
            <textarea
              placeholder="Enter allowed IP addresses (one per line)&#10;Example:&#10;192.168.1.1&#10;10.0.0.5"
              value={formData.allowedIPs.join('\n')}
              onChange={(e) => setFormData(prev => ({
                ...prev,
                allowedIPs: e.target.value.split('\n').filter(ip => ip.trim())
              }))}
              rows="4"
              style={{
                padding: '10px 12px',
                border: '1px solid var(--border-color)',
                borderRadius: '6px',
                background: 'var(--background-secondary)',
                color: 'var(--text-primary)',
                fontSize: '13px',
                fontFamily: 'monospace',
                resize: 'vertical'
              }}
            />
            <small className="form-hint">
              Leave empty to accept requests from any IP address
            </small>
          </div>

          {/* Active Status */}
          <div className="form-group">
            <label className="checkbox-label">
              <input
                type="checkbox"
                name="isActive"
                checked={formData.isActive}
                onChange={handleInputChange}
              />
              <span>Active (webhook will receive data immediately)</span>
            </label>
          </div>

          {/* Form Actions */}
          <div className="form-actions">
            <button type="button" className="btn-secondary" onClick={onCancel}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {webhook ? 'Update Webhook' : 'Create Webhook'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
