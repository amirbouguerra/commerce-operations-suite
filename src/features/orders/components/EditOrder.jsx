import React, { useState, useEffect } from 'react';
import '../styles/EditOrder.css';
import { printOrder } from '../utils';

const EditOrder = ({ order, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    customer_name: '',
    customer_email: '',
    customer_phone: '',
    shipping_address: '',
    shipping_city: '',
    shipping_state: '',
    shipping_zip: '',
    shipping_country: '',
    status: '',
    notes: '',
    tracking_number: ''
  });

  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (order) {
      setFormData({
        customer_name: order.customer_name || '',
        customer_email: order.customer_email || '',
        customer_phone: order.customer_phone || '',
        shipping_address: order.address_line1 || '',
        shipping_city: order.city || '',
        shipping_state: order.state || '',
        shipping_zip: order.postal_code || '',
        shipping_country: order.country || 'Algeria',
        status: order.status || 'pending',
        notes: order.notes || '',
        tracking_number: order.tracking_number || ''
      });
    }
  }, [order]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    // Clear error for this field
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: null
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.customer_name.trim()) {
      newErrors.customer_name = 'Customer name is required';
    }

    if (!formData.customer_phone.trim()) {
      newErrors.customer_phone = 'Phone number is required';
    }

    if (!formData.shipping_address.trim()) {
      newErrors.shipping_address = 'Shipping address is required';
    }

    if (!formData.shipping_city.trim()) {
      newErrors.shipping_city = 'City is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setSaving(true);
    try {
      await onSave(order.id, formData);
      onClose();
    } catch (error) {
      console.error('Error saving order:', error);
      setErrors({ submit: 'Failed to save order. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const handleOverlayClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const handlePrint = () => {
    // Get shop data from localStorage - it's already there!
    const shopDataStr = localStorage.getItem('currentShopData');
    const shopData = shopDataStr ? JSON.parse(shopDataStr) : null;
    printOrder(order, shopData);
  };

  return (
    <>
      <div className="edit-order-overlay" onClick={handleOverlayClick}></div>
      <div className="edit-order-modal">
        <div className="edit-order-header">
          <h2>Edit Order {order?.order_number}</h2>
          <button className="close-btn" onClick={onClose}>
            <i className="fa fa-times"></i>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="edit-order-form">
          {errors.submit && (
            <div className="error-message">
              <i className="fa fa-exclamation-circle"></i>
              {errors.submit}
            </div>
          )}

          {/* Customer Information Section */}
          <div className="form-section">
            <h3 className="section-title">
              <i className="fa fa-user"></i> Customer Information
            </h3>
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="customer_name">
                  Customer Name <span className="required">*</span>
                </label>
                <input
                  type="text"
                  id="customer_name"
                  name="customer_name"
                  value={formData.customer_name}
                  onChange={handleChange}
                  className={errors.customer_name ? 'error' : ''}
                  placeholder="Enter customer name"
                />
                {errors.customer_name && (
                  <span className="field-error">{errors.customer_name}</span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="customer_phone">
                  Phone Number <span className="required">*</span>
                </label>
                <input
                  type="tel"
                  id="customer_phone"
                  name="customer_phone"
                  value={formData.customer_phone}
                  onChange={handleChange}
                  className={errors.customer_phone ? 'error' : ''}
                  placeholder="Enter phone number"
                />
                {errors.customer_phone && (
                  <span className="field-error">{errors.customer_phone}</span>
                )}
              </div>

              <div className="form-group full-width">
                <label htmlFor="customer_email">Email Address</label>
                <input
                  type="email"
                  id="customer_email"
                  name="customer_email"
                  value={formData.customer_email}
                  onChange={handleChange}
                  placeholder="Enter email address"
                />
              </div>
            </div>
          </div>

          {/* Shipping Information Section */}
          <div className="form-section">
            <h3 className="section-title">
              <i className="fa fa-map-marker"></i> Shipping Information
            </h3>
            <div className="form-grid">
              <div className="form-group full-width">
                <label htmlFor="shipping_address">
                  Address <span className="required">*</span>
                </label>
                <textarea
                  id="shipping_address"
                  name="shipping_address"
                  value={formData.shipping_address}
                  onChange={handleChange}
                  className={errors.shipping_address ? 'error' : ''}
                  placeholder="Enter shipping address"
                  rows="2"
                />
                {errors.shipping_address && (
                  <span className="field-error">{errors.shipping_address}</span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="shipping_city">
                  City <span className="required">*</span>
                </label>
                <input
                  type="text"
                  id="shipping_city"
                  name="shipping_city"
                  value={formData.shipping_city}
                  onChange={handleChange}
                  className={errors.shipping_city ? 'error' : ''}
                  placeholder="Enter city"
                />
                {errors.shipping_city && (
                  <span className="field-error">{errors.shipping_city}</span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="shipping_state">State/Province</label>
                <input
                  type="text"
                  id="shipping_state"
                  name="shipping_state"
                  value={formData.shipping_state}
                  onChange={handleChange}
                  placeholder="Enter state/province"
                />
              </div>

              <div className="form-group">
                <label htmlFor="shipping_zip">Postal Code</label>
                <input
                  type="text"
                  id="shipping_zip"
                  name="shipping_zip"
                  value={formData.shipping_zip}
                  onChange={handleChange}
                  placeholder="Enter postal code"
                />
              </div>

              <div className="form-group">
                <label htmlFor="shipping_country">Country</label>
                <input
                  type="text"
                  id="shipping_country"
                  name="shipping_country"
                  value={formData.shipping_country}
                  onChange={handleChange}
                  placeholder="Enter country"
                />
              </div>
            </div>
          </div>

          {/* Order Status & Tracking Section */}
          <div className="form-section">
            <h3 className="section-title">
              <i className="fa fa-info-circle"></i> Order Status & Tracking
            </h3>
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="status">Order Status</label>
                <select
                  id="status"
                  name="status"
                  value={formData.status}
                  onChange={handleChange}
                >
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="returned">Returned</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="tracking_number">Tracking Number</label>
                <input
                  type="text"
                  id="tracking_number"
                  name="tracking_number"
                  value={formData.tracking_number}
                  onChange={handleChange}
                  placeholder="Enter tracking number"
                />
              </div>

              <div className="form-group full-width">
                <label htmlFor="notes">Order Notes</label>
                <textarea
                  id="notes"
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  placeholder="Add any notes about this order..."
                  rows="3"
                />
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="form-actions">
            <button
              type="button"
              className="btn-cancel"
              onClick={onClose}
              disabled={saving}
            >
              <i className="fa fa-times"></i> Cancel
            </button>
            <button
              type="button"
              className="btn-print"
              onClick={handlePrint}
              disabled={saving}
            >
              <i className="fa fa-print"></i> Print
            </button>
            <button
              type="submit"
              className="btn-save"
              disabled={saving}
            >
              {saving ? (
                <>
                  <i className="fa fa-spinner fa-spin"></i> Saving...
                </>
              ) : (
                <>
                  <i className="fa fa-save"></i> Save Changes
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </>
  );
};

export default EditOrder;
