import React, { useState, useEffect } from 'react';
import { FiX, FiPlus, FiTrash2 } from 'react-icons/fi';
import '../styles/genericWebhooks.css';

/**
 * WebhookForm Component
 * Form for creating or editing a webhook
 */
export default function WebhookForm({ webhook, onSave, onCancel }) {
  const [formData, setFormData] = useState({
    name: '',
    url: '',
    events: [],
    headers: [],
    isActive: true,
  });

  const [newHeader, setNewHeader] = useState({ key: '', value: '' });

  // Available platform events
  const availableEvents = [
    { id: 'product.created', label: 'Product Created' },
    { id: 'product.updated', label: 'Product Updated' },
    { id: 'product.deleted', label: 'Product Deleted' },
    { id: 'inventory.changed', label: 'Inventory Changed' },
    { id: 'order.created', label: 'Order Created' },
    { id: 'order.updated', label: 'Order Updated' },
    { id: 'shop.created', label: 'Shop Created' },
    { id: 'shop.updated', label: 'Shop Updated' },
  ];

  useEffect(() => {
    if (webhook) {
      setFormData({
        name: webhook.name || '',
        url: webhook.url || '',
        events: webhook.events || [],
        headers: webhook.headers || [],
        isActive: webhook.isActive !== undefined ? webhook.isActive : true,
      });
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

  const handleAddHeader = () => {
    if (newHeader.key && newHeader.value) {
      setFormData(prev => ({
        ...prev,
        headers: [...prev.headers, { ...newHeader }]
      }));
      setNewHeader({ key: '', value: '' });
    }
  };

  const handleRemoveHeader = (index) => {
    setFormData(prev => ({
      ...prev,
      headers: prev.headers.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    // Validation
    if (!formData.name.trim()) {
      alert('Please enter a webhook name');
      return;
    }
    if (!formData.url.trim()) {
      alert('Please enter a webhook URL');
      return;
    }
    if (!formData.url.startsWith('http://') && !formData.url.startsWith('https://')) {
      alert('URL must start with http:// or https://');
      return;
    }
    if (formData.events.length === 0) {
      alert('Please select at least one event');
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

          {/* Webhook URL */}
          <div className="form-group">
            <label htmlFor="url">Webhook URL *</label>
            <input
              type="url"
              id="url"
              name="url"
              value={formData.url}
              onChange={handleInputChange}
              placeholder="https://your-domain.com/webhook"
              required
            />
            <small className="form-hint">
              The endpoint where webhook payloads will be sent
            </small>
          </div>

          {/* Event Selection */}
          <div className="form-group">
            <label>Events to Subscribe *</label>
            <div className="event-checkboxes">
              {availableEvents.map(event => (
                <label key={event.id} className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={formData.events.includes(event.id)}
                    onChange={() => handleEventToggle(event.id)}
                  />
                  <span>{event.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Custom Headers */}
          <div className="form-group">
            <label>Custom Headers (Optional)</label>
            <div className="headers-section">
              {formData.headers.map((header, index) => (
                <div key={index} className="header-item">
                  <span className="header-key">{header.key}:</span>
                  <span className="header-value">{header.value}</span>
                  <button
                    type="button"
                    className="icon-btn danger small"
                    onClick={() => handleRemoveHeader(index)}
                  >
                    <FiTrash2 size={14} />
                  </button>
                </div>
              ))}
              
              <div className="add-header-form">
                <input
                  type="text"
                  placeholder="Header Key"
                  value={newHeader.key}
                  onChange={(e) => setNewHeader(prev => ({ ...prev, key: e.target.value }))}
                />
                <input
                  type="text"
                  placeholder="Header Value"
                  value={newHeader.value}
                  onChange={(e) => setNewHeader(prev => ({ ...prev, value: e.target.value }))}
                />
                <button
                  type="button"
                  className="icon-btn primary"
                  onClick={handleAddHeader}
                >
                  <FiPlus size={16} />
                </button>
              </div>
            </div>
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
              <span>Active (webhook will receive events immediately)</span>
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
