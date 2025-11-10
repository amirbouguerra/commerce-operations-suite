import React from 'react';
import { FiZap, FiSettings, FiActivity } from 'react-icons/fi';
import '../styles/genericWebhooks.css';

/**
 * GenericWebhookCard Component
 * Displays a card for the generic webhook integration on the App Integration page
 */
export default function GenericWebhookCard({ onManageClick }) {
  return (
    <div className="integration-card">
      <div className="integration-card-header">
        <div className="integration-icon webhook-icon">
          <FiZap size={32} />
        </div>
        <div className="integration-info">
          <h3>Generic Webhooks</h3>
          <p className="integration-status">Ready to Configure</p>
        </div>
      </div>

      <div className="integration-card-body">
        <p className="integration-description">
          Create custom webhooks to receive real-time notifications about platform events. 
          Send data to any external service without requiring third-party integrations.
        </p>

        <div className="integration-features">
          <div className="feature-item">
            <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 16 16" height="1em" width="1em">
              <path d="M10.97 4.97a.75.75 0 0 1 1.07 1.05l-3.99 4.99a.75.75 0 0 1-1.08.02L4.324 8.384a.75.75 0 1 1 1.06-1.06l2.094 2.093 3.473-4.425a.267.267 0 0 1 .02-.022z"></path>
            </svg>
            <span>Custom event triggers</span>
          </div>
          <div className="feature-item">
            <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 16 16" height="1em" width="1em">
              <path d="M10.97 4.97a.75.75 0 0 1 1.07 1.05l-3.99 4.99a.75.75 0 0 1-1.08.02L4.324 8.384a.75.75 0 1 1 1.06-1.06l2.094 2.093 3.473-4.425a.267.267 0 0 1 .02-.022z"></path>
            </svg>
            <span>Secure payload delivery</span>
          </div>
          <div className="feature-item">
            <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 16 16" height="1em" width="1em">
              <path d="M10.97 4.97a.75.75 0 0 1 1.07 1.05l-3.99 4.99a.75.75 0 0 1-1.08.02L4.324 8.384a.75.75 0 1 1 1.06-1.06l2.094 2.093 3.473-4.425a.267.267 0 0 1 .02-.022z"></path>
            </svg>
            <span>Delivery logs & retry</span>
          </div>
        </div>
      </div>

      <div className="integration-card-footer">
        <button 
          className="btn-primary" 
          onClick={onManageClick}
          title="Manage Webhooks"
        >
          <FiSettings size={16} />
          Manage Webhooks
        </button>
      </div>
    </div>
  );
}
