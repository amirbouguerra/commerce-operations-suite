import React from 'react';
import './ProductsPage.css';
import { Link, useLocation } from 'react-router-dom';




const ProductsPage = () => {
  const location = useLocation();
  const currentPath = location.pathname;
  
  // Parse the current path to determine active tab
  const getActiveTab = () => {
    if (currentPath.includes('/inbounds')) return 'inbounds';
    if (currentPath.includes('/create')) return 'create';
    return 'list'; // default to product list
  };
  
  const activeTab = getActiveTab();

  return (
    <div className="products-main-container">
      <div className="products-header">
        <h1>Products</h1>
        <div className="products-actions">
          <Link to="/dashboard/products/create" className="products-action-link">
            <button className="products-action-button primary">
              <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 256 256" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                <path d="M228,128a12,12,0,0,1-12,12H140v76a12,12,0,0,1-24,0V140H40a12,12,0,0,1,0-24h76V40a12,12,0,0,1,24,0v76h76A12,12,0,0,1,228,128Z"></path>
              </svg>
              Add Product
            </button>
          </Link>
        </div>
      </div>
      
      <div className="products-tabs">
        <Link to="/dashboard/products" className={activeTab === 'list' ? 'products-tab active' : 'products-tab'}>
          Products
        </Link>
        <Link to="/dashboard/products/inbounds" className={activeTab === 'inbounds' ? 'products-tab active' : 'products-tab'}>
          Inbounds
        </Link>
        <Link to="/dashboard/products/create" className={activeTab === 'create' ? 'products-tab active' : 'products-tab'}>
          Create Product
        </Link>
      </div>
      
      {/* Empty content area as requested */}
      <div className="empty-content-area"></div>
    </div>
  );
};

export default ProductsPage;