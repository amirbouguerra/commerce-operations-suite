import React from 'react';
import './ShopifyInstructions.css';

const ShopifyInstructions = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="instructions-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>🛍️ How to Connect Shopify</h2>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        <div className="instructions-body">
          <div className="instruction-section">
            <h3>📋 Step 1: Get Your Shopify Credentials</h3>
            <ol>
              <li>
                <strong>Go to Shopify Admin</strong>
                <p>Log in to your Shopify store admin panel</p>
              </li>
              <li>
                <strong>Navigate to Settings → Apps and sales channels</strong>
                <p>Click the Settings link in the bottom left corner</p>
              </li>
              <li>
                <strong>Click "Develop apps"</strong>
                <p>If prompted, click "Allow custom app development"</p>
              </li>
              <li>
                <strong>Create a new app</strong>
                <p>Click "Create an app" and name it "Seller Portal Integration"</p>
              </li>
              <li>
                <strong>Configure Admin API scopes</strong>
                <p>Enable these permissions:</p>
                <ul className="permissions-list">
                  <li>✅ <code>read_products</code></li>
                  <li>✅ <code>write_products</code></li>
                  <li>✅ <code>read_orders</code></li>
                  <li>✅ <code>write_orders</code></li>
                  <li>✅ <code>read_inventory</code></li>
                  <li>✅ <code>write_inventory</code></li>
                </ul>
              </li>
              <li>
                <strong>Install the app</strong>
                <p>Click "Install app" and review permissions</p>
              </li>
              <li>
                <strong>Copy your credentials</strong>
                <div className="credential-box">
                  <p>� <strong>Admin API access token</strong>: Click "Reveal token once" and copy it</p>
                  <p>� This token starts with <code>shpat_</code></p>
                </div>
                <div className="warning-box">
                  ⚠️ <strong>Important:</strong> The access token is shown only once! Save it securely.
                </div>
              </li>
            </ol>
          </div>

          <div className="instruction-section">
            <h3>🔗 Step 2: Connect in the Portal</h3>
            <ol>
              <li>
                <strong>Enter Store URL</strong>
                <p>Format: <code>your-store.myshopify.com</code> (without https://)</p>
              </li>
              <li>
                <strong>Enter Admin API Access Token</strong>
                <p>Paste the <strong>Admin API access token</strong> you just revealed (starts with <code>shpat_</code>)</p>
              </li>
              <li>
                <strong>Click "Connect Store"</strong>
                <p>The system will verify your credentials and start syncing products</p>
              </li>
            </ol>
          </div>

          <div className="instruction-section">
            <h3>✅ What Happens Next</h3>
            <ul className="success-list">
              <li>✅ Your credentials are verified</li>
              <li>✅ A shop is automatically created/linked</li>
              <li>✅ All products are synced from Shopify</li>
              <li>✅ Webhooks are set up for real-time updates</li>
              <li>✅ Your store is ready to use!</li>
            </ul>
          </div>

          <div className="instruction-section troubleshooting">
            <h3>🔧 Troubleshooting</h3>
            <div className="trouble-item">
              <strong>❌ "Invalid credentials"</strong>
              <p>• Make sure you copied the full Admin API access token</p>
              <p>• Verify the token starts with <code>shpat_</code></p>
              <p>• Check all API scopes are enabled</p>
            </div>
            <div className="trouble-item">
              <strong>❌ "Store not found"</strong>
              <p>• Verify your store URL is correct</p>
              <p>• Don't include <code>https://</code> in the URL</p>
            </div>
          </div>

          <div className="help-footer">
            <p>
              📖 For complete documentation, see: 
              <a href="../../../SHOPIFY-INTEGRATION-GUIDE.md" target="_blank" rel="noopener noreferrer">
                SHOPIFY-INTEGRATION-GUIDE.md
              </a>
            </p>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn-primary" onClick={onClose}>Got it!</button>
        </div>
      </div>
    </div>
  );
};

export default ShopifyInstructions;
