import React, { useState } from 'react';
import './ShopifyConnectionModal.css';
import ShopifyInstructions from './ShopifyInstructions';

const ShopifyConnectionModal = ({ isOpen, onClose, shopId, onSuccess }) => {
  const [formData, setFormData] = useState({
    store_url: '',
    api_password: '', // Admin API access token
    link_to_existing: shopId ? 'yes' : 'auto', // yes, no, auto
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [existingShops, setExistingShops] = useState([]);
  const [showInstructions, setShowInstructions] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const token = localStorage.getItem('token');
      
      // Only send current_shop_id if it's a valid shop ID (not 'all', null, or undefined)
      const validShopId = (shopId && shopId !== 'all' && typeof shopId !== 'string') ? shopId : null;
      
      console.log('Shopify Connect - shopId prop:', shopId);
      console.log('Shopify Connect - validShopId:', validShopId);
      
      const response = await fetch('http://localhost:5000/api/shopify/connect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          current_shop_id: validShopId,
          store_url: formData.store_url,
          api_password: formData.api_password,
          link_to_existing: formData.link_to_existing,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to connect');
      }

      onSuccess(data);
      handleClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setFormData({ 
      store_url: '', 
      api_password: '',
      link_to_existing: shopId ? 'yes' : 'auto'
    });
    setError('');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={handleClose}>
      <div className="shopify-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Connect Shopify Store</h2>
          <button className="close-btn" onClick={handleClose}>×</button>
        </div>

        <div className="help-banner">
          <svg viewBox="0 0 24 24" width="18" height="18">
            <path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
          </svg>
          <span>Need help getting your credentials? </span>
          <button 
            type="button"
            className="help-link-btn"
            onClick={() => setShowInstructions(true)}
          >
            📖 View Step-by-Step Guide
          </button>
        </div>

        <div className="modal-body">
          {error && (
            <div className="error-message">
              <svg viewBox="0 0 24 24" width="20" height="20">
                <path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
              </svg>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="store_url">
                Shopify Store URL
                <span className="required">*</span>
              </label>
              <input
                type="text"
                id="store_url"
                value={formData.store_url}
                onChange={(e) => setFormData({ ...formData, store_url: e.target.value })}
                placeholder="your-store.myshopify.com"
                required
              />
              <small className="form_help">Enter your Shopify store URL (without https://)</small>
            </div>

            <div className="form-group">
              <label htmlFor="api_password">
                Admin API Access Token
                <span className="required">*</span>
              </label>
              <input
                type="password"
                id="api_password"
                value={formData.api_password}
                onChange={(e) => setFormData({ ...formData, api_password: e.target.value })}
                placeholder="shpat_..."
                autoComplete="off"
                required
              />
              <small className="form-help">
                Reveal and copy your <strong>Admin API access token</strong> from the Shopify app page
              </small>
            </div>

            {!shopId && (
              <div className="form-group">
                <label htmlFor="link_to_existing">
                  Shop Linking
                </label>
                <select
                  id="link_to_existing"
                  value={formData.link_to_existing}
                  onChange={(e) => setFormData({ ...formData, link_to_existing: e.target.value })}
                  className="form-select"
                >
                  <option value="auto">Auto-detect or create new shop</option>
                  <option value="no">Always create new shop</option>
                </select>
                <small className="form-help">
                  Auto-detect will link to existing shop if found, otherwise create new
                </small>
              </div>
            )}

            <div className="info-box">
              <svg viewBox="0 0 24 24" width="20" height="20">
                <path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/>
              </svg>
              <div>
                <strong>What will happen:</strong>
                <ul>
                  {shopId ? (
                    <li>Connect this Shopify store to your current shop</li>
                  ) : (
                    <>
                      <li>Check if shop exists in system by store name</li>
                      <li>Link to existing shop or create new one automatically</li>
                    </>
                  )}
                  <li>Sync all products from Shopify</li>
                  <li>Set up real-time webhook updates</li>
                </ul>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn-secondary"
                onClick={handleClose}
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="spinner"></span>
                    Connecting...
                  </>
                ) : (
                  'Connect Store'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Instructions Modal */}
      <ShopifyInstructions 
        isOpen={showInstructions} 
        onClose={() => setShowInstructions(false)} 
      />
    </div>
  );
};

export default ShopifyConnectionModal;
