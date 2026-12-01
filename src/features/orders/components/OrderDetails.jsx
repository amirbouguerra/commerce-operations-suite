import React from 'react';
import '../styles/OrderDetails.css';
import { printOrder } from '../utils';

const OrderDetails = ({ order, onClose, onStatusChange }) => {
  if (!order) return null;

  const handlePrint = () => {
    // Get shop data from localStorage - it's already there!
    const shopDataStr = localStorage.getItem('currentShopData');
    const shopData = shopDataStr ? JSON.parse(shopDataStr) : null;
    printOrder(order, shopData);
  };

  // Calculate totals from order items
  const calculateItemsTotal = () => {
    if (!order.items || order.items.length === 0) return 0;
    return order.items.reduce((sum, item) => {
      const itemTotal = (item.quantity || 0) * (item.unit_price || item.price || 0);
      return sum + itemTotal;
    }, 0);
  };

  const itemsSubtotal = calculateItemsTotal();
  const shippingFee = parseFloat(order.shipping_fee) || 0;
  const calculatedTotal = itemsSubtotal + shippingFee;

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatCurrency = (amount) => {
    return `${parseFloat(amount || 0).toFixed(2)} DZD`;
  };

  const getStatusClass = (status) => {
    const statusMap = {
      pending: 'status-pending',
      confirmed: 'status-confirmed',
      shipped: 'status-shipped',
      delivered: 'status-delivered',
      cancelled: 'status-cancelled',
      returned: 'status-returned'
    };
    return statusMap[status] || 'status-pending';
  };

  return (
    <>
      <div className="modal-overlay" onClick={onClose}></div>
      <div className="order-details-modal">
        <div className="modal-header">
          <h2>
            <i className="fa fa-file-text-o"></i> Order Details
          </h2>
          <button className="btn-close" onClick={onClose}>
            <i className="fa fa-times"></i>
          </button>
        </div>

        <div className="modal-body">
          {/* Order Header */}
          <div className="order-header-info">
            <div className="order-number-section">
              <h3>Order #{order.order_number}</h3>
              {order.shopify_order_number && (
                <span className="shopify-badge">
                  <i className="fa fa-shopping-bag"></i> Shopify #{order.shopify_order_number}
                </span>
              )}
            </div>
            <div className="order-date">
              <i className="fa fa-calendar"></i> {formatDate(order.order_date)}
            </div>
            <div className={`order-status-badge ${getStatusClass(order.status)}`}>
              {order.status?.toUpperCase()}
            </div>
          </div>

          {/* Customer Information */}
          <div className="order-section">
            <h4><i className="fa fa-user"></i> Customer Information</h4>
            <div className="info-grid">
              <div className="info-item">
                <label>Name:</label>
                <span>{order.customer_name || 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>Email:</label>
                <span>{order.customer_email || 'N/A'}</span>
              </div>
              <div className="info-item">
                <label>Phone:</label>
                <span>{order.customer_phone || 'N/A'}</span>
              </div>
            </div>
          </div>

          {/* Shipping Address */}
          <div className="order-section">
            <h4><i className="fa fa-map-marker"></i> Shipping Address</h4>
            <div className="address-info">
              <p>{order.address_line1}</p>
              {order.address_line2 && <p>{order.address_line2}</p>}
              <p>{order.city}, {order.state} {order.postal_code}</p>
              <p>{order.country || 'Libya'}</p>
            </div>
          </div>

          {/* Order Items */}
          <div className="order-section">
            <h4><i className="fa fa-shopping-cart"></i> Order Items</h4>
            <table className="order-items-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Quantity</th>
                  <th>Price</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {order.items?.map((item, index) => (
                  <tr key={index}>
                    <td>{item.product_name}</td>
                    <td>{item.sku || 'N/A'}</td>
                    <td>{item.quantity}</td>
                    <td>{formatCurrency(item.unit_price || item.price || 0)}</td>
                    <td>{formatCurrency((item.quantity || 0) * (item.unit_price || item.price || 0))}</td>
                  </tr>
                ))}
                {(!order.items || order.items.length === 0) && (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '20px', color: 'var(--text-secondary)' }}>
                      No items found for this order
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Order Summary */}
          <div className="order-section order-summary">
            <h4><i className="fa fa-calculator"></i> Order Summary</h4>
            <div className="summary-grid">
              <div className="summary-row">
                <span>Subtotal:</span>
                <span>{formatCurrency(itemsSubtotal)}</span>
              </div>
              <div className="summary-row">
                <span>Shipping Fee:</span>
                <span>{formatCurrency(shippingFee)}</span>
              </div>
              <div className="summary-row total-row">
                <span><strong>Total:</strong></span>
                <span><strong>{formatCurrency(calculatedTotal)}</strong></span>
              </div>
            </div>
          </div>

          {/* Notes */}
          {order.notes && (
            <div className="order-section">
              <h4><i className="fa fa-sticky-note"></i> Notes</h4>
              <p className="order-notes">{order.notes}</p>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>
            Close
          </button>
          <button className="btn-primary" onClick={handlePrint}>
            <i className="fa fa-print"></i> Print Order
          </button>
        </div>
      </div>
    </>
  );
};

export default OrderDetails;
