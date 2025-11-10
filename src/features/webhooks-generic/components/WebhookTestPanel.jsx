import React, { useState } from 'react';
import { FiSend, FiCheck, FiX, FiCopy } from 'react-icons/fi';
import '../styles/genericWebhooks.css';

/**
 * WebhookTestPanel Component
 * Allows testing webhooks with sample payloads
 */
export default function WebhookTestPanel({ webhook, onClose, onTest }) {
  const [selectedEvent, setSelectedEvent] = useState(webhook?.events?.[0] || '');
  const [testResult, setTestResult] = useState(null);
  const [loading, setLoading] = useState(false);

  // Sample payloads for different events
  const samplePayloads = {
    'product.created': {
      event: 'product.created',
      timestamp: new Date().toISOString(),
      data: {
        productId: 'prod_123456',
        name: 'Sample Product',
        price: 29.99,
        quantity: 100,
        shopId: 'shop_001'
      }
    },
    'product.updated': {
      event: 'product.updated',
      timestamp: new Date().toISOString(),
      data: {
        productId: 'prod_123456',
        changes: {
          price: { old: 29.99, new: 24.99 },
          quantity: { old: 100, new: 95 }
        }
      }
    },
    'inventory.changed': {
      event: 'inventory.changed',
      timestamp: new Date().toISOString(),
      data: {
        productId: 'prod_123456',
        oldQuantity: 100,
        newQuantity: 95,
        change: -5
      }
    },
    'order.created': {
      event: 'order.created',
      timestamp: new Date().toISOString(),
      data: {
        orderId: 'order_789',
        total: 149.95,
        items: 3,
        customerId: 'cust_456'
      }
    }
  };

  const handleTest = async () => {
    setLoading(true);
    setTestResult(null);

    try {
      const payload = samplePayloads[selectedEvent] || {
        event: selectedEvent,
        timestamp: new Date().toISOString(),
        data: { test: true }
      };

      const result = await onTest(webhook.id, payload);
      setTestResult(result);
    } catch (error) {
      setTestResult({
        success: false,
        error: error.message
      });
    } finally {
      setLoading(false);
    }
  };

  const copyPayload = () => {
    const payload = samplePayloads[selectedEvent] || {};
    navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
  };

  return (
    <div className="webhook-test-panel">
      <div className="test-panel-header">
        <h3>Test Webhook: {webhook?.name}</h3>
        <button className="close-btn" onClick={onClose}>
          <FiX size={20} />
        </button>
      </div>

      <div className="test-panel-body">
        {/* Event Selection */}
        <div className="form-group">
          <label htmlFor="test-event">Select Event to Test</label>
          <select
            id="test-event"
            value={selectedEvent}
            onChange={(e) => setSelectedEvent(e.target.value)}
            className="form-select"
          >
            {webhook?.events?.map(event => (
              <option key={event} value={event}>{event}</option>
            ))}
          </select>
        </div>

        {/* Sample Payload */}
        <div className="form-group">
          <div className="payload-header">
            <label>Sample Payload</label>
            <button
              type="button"
              className="icon-btn small"
              onClick={copyPayload}
              title="Copy Payload"
            >
              <FiCopy size={14} />
            </button>
          </div>
          <pre className="payload-preview">
            {JSON.stringify(samplePayloads[selectedEvent] || {}, null, 2)}
          </pre>
        </div>

        {/* Test Button */}
        <button
          className="btn-primary full-width"
          onClick={handleTest}
          disabled={loading}
        >
          <FiSend size={16} />
          {loading ? 'Sending...' : 'Send Test Webhook'}
        </button>

        {/* Test Result */}
        {testResult && (
          <div className={`test-result ${testResult.success ? 'success' : 'error'}`}>
            <div className="result-header">
              {testResult.success ? (
                <>
                  <FiCheck size={20} />
                  <span>Test Successful</span>
                </>
              ) : (
                <>
                  <FiX size={20} />
                  <span>Test Failed</span>
                </>
              )}
            </div>
            <div className="result-details">
              {testResult.success ? (
                <>
                  <div className="result-item">
                    <span className="result-label">Status Code:</span>
                    <span className="result-value">{testResult.statusCode}</span>
                  </div>
                  <div className="result-item">
                    <span className="result-label">Response Time:</span>
                    <span className="result-value">{testResult.responseTime}ms</span>
                  </div>
                  {testResult.response && (
                    <div className="result-item">
                      <span className="result-label">Response:</span>
                      <pre className="result-response">
                        {JSON.stringify(testResult.response, null, 2)}
                      </pre>
                    </div>
                  )}
                </>
              ) : (
                <div className="error-message">
                  {testResult.error || 'Unknown error occurred'}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
