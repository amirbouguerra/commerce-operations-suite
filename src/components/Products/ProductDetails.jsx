import React from 'react';
import './product-details.css';

/**
 * ProductDetails component displays detailed information about a specific product
 * Used when clicking on a product in the products table
 */
const ProductDetails = ({ product, onClose }) => {
  if (!product) return null;

  return (
    <div className="product-details-modal">
      <div className="product-details-content">
        <div className="product-details-header">
          <h2>Product Details</h2>
          <button onClick={onClose} className="close-button">
            <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 24 24" height="1.5em" width="1.5em" xmlns="http://www.w3.org/2000/svg">
              <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"></path>
            </svg>
          </button>
        </div>

        <div className="product-details-body">
          <div className="product-image-container">
            <img src={product.image} alt={product.name} className="product-image" />
          </div>

          <div className="product-info">
            <div className="product-info-row">
              <div className="info-label">Tracking ID:</div>
              <div className="info-value tracking-id">{product.trackingId}</div>
            </div>
            
            <div className="product-info-row">
              <div className="info-label">Name:</div>
              <div className="info-value">{product.name}</div>
            </div>
            
            <div className="product-info-row">
              <div className="info-label">Category:</div>
              <div className="info-value category-badge">{product.category}</div>
            </div>
            
            <div className="product-info-row">
              <div className="info-label">Price:</div>
              <div className="info-value price">{product.currency} {product.price.toFixed(3)}</div>
            </div>
            
            <div className="product-info-row">
              <div className="info-label">Fulfilled by:</div>
              <div className="info-value badge">{product.fulfilledBy}</div>
            </div>
            
            <div className="product-info-row">
              <div className="info-label">Confirmation:</div>
              <div className="info-value badge">{product.confirmation}</div>
            </div>
          </div>
        </div>

        <div className="product-stats">
          <h3>Product Statistics</h3>
          <div className="stats-container">
            <div className="stat-item">
              <div className="stat-value">{product.ready}</div>
              <div className="stat-label">Ready</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{product.processing}</div>
              <div className="stat-label">Processing</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{product.delivering}</div>
              <div className="stat-label">Delivering</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{product.returning}</div>
              <div className="stat-label">Returning</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{product.delivered}</div>
              <div className="stat-label">Delivered</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{product.returned}</div>
              <div className="stat-label">Returned</div>
            </div>
          </div>
        </div>

        <div className="product-actions">
          <button className="action-button edit">
            <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 24 24" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
              <path d="M7 17.013l4.413-.015 9.632-9.54c.378-.378.586-.88.586-1.414s-.208-1.036-.586-1.414l-1.586-1.586c-.756-.756-2.075-.752-2.825-.003L7 12.583v4.43zM18.045 4.458l1.589 1.583-1.597 1.582-1.586-1.585 1.594-1.58zM9 13.417l6.03-5.973 1.586 1.586-6.029 5.971L9 15.006v-1.589z"></path>
              <path d="M5 21h14c1.103 0 2-.897 2-2v-8.668l-2 2V19H8.158c-.026 0-.053.01-.079.01-.033 0-.066-.009-.1-.01H5V5h6.847l2-2H5c-1.103 0-2 .897-2 2v14c0 1.103.897 2 2 2z"></path>
            </svg>
            Edit Product
          </button>
          <button className="action-button delete">
            <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 24 24" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
              <path d="M5 20a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8h2V6h-4V4a2 2 0 0 0-2-2H9a2 2 0 0 0-2 2v2H3v2h2zM9 4h6v2H9zM8 8h9v12H7V8z"></path>
              <path d="M9 10h2v8H9zm4 0h2v8h-2z"></path>
            </svg>
            Delete Product
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProductDetails;