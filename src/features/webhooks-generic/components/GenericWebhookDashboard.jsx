import React, { useState, useEffect } from 'react';
import WebhookList from './WebhookList';
import WebhookForm from './WebhookForm';
import WebhookTestPanel from './WebhookTestPanel';
import useGenericWebhooks from '../hooks/useGenericWebhooks';
import '../styles/genericWebhooks.css';

/**
 * GenericWebhookDashboard Component
 * Main dashboard for managing generic webhooks
 */
export default function GenericWebhookDashboard({ onBack }) {
  const {
    webhooks,
    loading,
    error,
    createWebhook,
    updateWebhook,
    deleteWebhook,
    toggleWebhook,
    testWebhook,
    refreshWebhooks
  } = useGenericWebhooks();

  const [showForm, setShowForm] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState(null);
  const [testingWebhook, setTestingWebhook] = useState(null);

  useEffect(() => {
    refreshWebhooks();
  }, []);

  const handleCreateNew = () => {
    setEditingWebhook(null);
    setShowForm(true);
  };

  const handleEdit = (webhook) => {
    setEditingWebhook(webhook);
    setShowForm(true);
  };

  const handleSave = async (webhookData) => {
    try {
      if (editingWebhook) {
        await updateWebhook(editingWebhook.id, webhookData);
      } else {
        await createWebhook(webhookData);
      }
      setShowForm(false);
      setEditingWebhook(null);
      refreshWebhooks();
    } catch (err) {
      console.error('Error saving webhook:', err);
      alert('Failed to save webhook. Please try again.');
    }
  };

  const handleDelete = async (webhookId) => {
    if (window.confirm('Are you sure you want to delete this webhook?')) {
      try {
        await deleteWebhook(webhookId);
        refreshWebhooks();
      } catch (err) {
        console.error('Error deleting webhook:', err);
        alert('Failed to delete webhook. Please try again.');
      }
    }
  };

  const handleToggle = async (webhookId) => {
    try {
      await toggleWebhook(webhookId);
      refreshWebhooks();
    } catch (err) {
      console.error('Error toggling webhook:', err);
      alert('Failed to toggle webhook. Please try again.');
    }
  };

  const handleTest = (webhookId) => {
    const webhook = webhooks.find(w => w.id === webhookId);
    setTestingWebhook(webhook);
  };

  const handleTestSubmit = async (webhookId, payload) => {
    return await testWebhook(webhookId, payload);
  };

  return (
    <div className="generic-webhook-dashboard">
      {/* Header */}
      <div className="products-header-container">
        <div className="header-left-section">
          <button className="back-button" onClick={onBack}>
            <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
          </button>
          <h2>Generic Webhooks</h2>
        </div>
        <div className="header-right-section">
          <button className="btn-primary" onClick={handleCreateNew}>
            <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            Create Webhook
          </button>
        </div>
      </div>

      {/* Description */}
      <div className="dashboard-description">
        <p>
          Generate unique webhook URLs to receive data from external services. 
          Each webhook provides a secure endpoint that external systems can POST data to.
        </p>
      </div>

      {/* Error Message */}
      {error && (
        <div className="error-banner">
          <span>Error: {error}</span>
        </div>
      )}

      {/* Loading State */}
      {loading && !webhooks.length ? (
        <div className="loading-state">
          <div className="spinner"></div>
          <p>Loading webhooks...</p>
        </div>
      ) : (
        /* Webhook List */
        <div className="dashboard-section">
          <WebhookList
            webhooks={webhooks}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onToggle={handleToggle}
            onTest={handleTest}
          />
        </div>
      )}

      {/* Webhook Form Modal */}
      {showForm && (
        <WebhookForm
          webhook={editingWebhook}
          onSave={handleSave}
          onCancel={() => {
            setShowForm(false);
            setEditingWebhook(null);
          }}
        />
      )}

      {/* Test Panel */}
      {testingWebhook && (
        <WebhookTestPanel
          webhook={testingWebhook}
          onClose={() => setTestingWebhook(null)}
          onTest={handleTestSubmit}
        />
      )}
    </div>
  );
}
