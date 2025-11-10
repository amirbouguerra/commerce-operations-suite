import React from 'react';
import { FiTrash2, FiEdit2, FiPlay, FiPause, FiActivity } from 'react-icons/fi';
import '../styles/genericWebhooks.css';

/**
 * WebhookList Component
 * Displays a list of all configured webhooks
 */
export default function WebhookList({ webhooks, onEdit, onDelete, onToggle, onTest }) {
  if (!webhooks || webhooks.length === 0) {
    return (
      <div className="empty-state">
        <FiActivity size={48} className="empty-icon" />
        <h3>No Webhooks Configured</h3>
        <p>Create your first webhook to start receiving platform events</p>
      </div>
    );
  }

  return (
    <div className="webhook-list">
      {webhooks.map((webhook) => (
        <div key={webhook.id} className={`webhook-item ${webhook.isActive ? 'active' : 'inactive'}`}>
          <div className="webhook-item-header">
            <div className="webhook-name-section">
              <h4>{webhook.name}</h4>
              <span className={`webhook-status-badge ${webhook.isActive ? 'active' : 'inactive'}`}>
                {webhook.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
            <div className="webhook-actions">
              <button
                className="icon-btn"
                onClick={() => onToggle(webhook.id)}
                title={webhook.isActive ? 'Pause' : 'Activate'}
              >
                {webhook.isActive ? <FiPause size={16} /> : <FiPlay size={16} />}
              </button>
              <button
                className="icon-btn"
                onClick={() => onTest(webhook.id)}
                title="Test Webhook"
              >
                <FiActivity size={16} />
              </button>
              <button
                className="icon-btn"
                onClick={() => onEdit(webhook)}
                title="Edit"
              >
                <FiEdit2 size={16} />
              </button>
              <button
                className="icon-btn danger"
                onClick={() => onDelete(webhook.id)}
                title="Delete"
              >
                <FiTrash2 size={16} />
              </button>
            </div>
          </div>

          <div className="webhook-item-body">
            <div className="webhook-detail">
              <span className="detail-label">URL:</span>
              <span className="detail-value">{webhook.url}</span>
            </div>
            <div className="webhook-detail">
              <span className="detail-label">Events:</span>
              <div className="event-tags">
                {webhook.events.map((event, index) => (
                  <span key={index} className="event-tag">{event}</span>
                ))}
              </div>
            </div>
            {webhook.lastDelivery && (
              <div className="webhook-detail">
                <span className="detail-label">Last Delivery:</span>
                <span className="detail-value">
                  {new Date(webhook.lastDelivery).toLocaleString()}
                </span>
              </div>
            )}
          </div>

          <div className="webhook-item-footer">
            <div className="webhook-stats">
              <div className="stat-item">
                <span className="stat-label">Total Deliveries:</span>
                <span className="stat-value">{webhook.totalDeliveries || 0}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Success Rate:</span>
                <span className="stat-value success">
                  {webhook.successRate || 0}%
                </span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Failed:</span>
                <span className="stat-value error">
                  {webhook.failedDeliveries || 0}
                </span>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
