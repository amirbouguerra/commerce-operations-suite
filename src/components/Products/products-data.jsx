import React from 'react';
import './products-data.css';

// Mocked product data for the dashboard
const productsData = [
  {
    id: 1,
    trackingId: 'PRD-TC56DJ',
    name: 'صندوق Carplay متصل بتطبيقات الهاتف للسيارة',
    category: 'gadget',
    image: 'https://api.mdm.express/api/media/01JNMBFKN51WSEXDZNHZHBSAXB',
    price: 249.000,
    currency: 'LYD',
    fulfilledBy: 'MDM',
    confirmation: 'MDM',
    ready: 181,
    processing: 0,
    delivering: 0,
    returning: 0,
    delivered: 163,
    returned: 205
  },
  {
    id: 2,
    trackingId: 'PRD-MSKGM8',
    name: 'حزام تصحيح وضعية الظهر المنحني',
    category: 'gadget',
    image: 'https://api.mdm.express/api/media/01JPEC4PCN3FT937K4QZ8PDCQ1',
    price: 179.000,
    currency: 'LYD',
    fulfilledBy: 'MDM',
    confirmation: 'MDM',
    ready: 144,
    processing: 0,
    delivering: 0,
    returning: 1,
    delivered: 53,
    returned: 117
  },
  {
    id: 3,
    trackingId: 'PRD-MS2WG2',
    name: 'هوائي التلفزيون الرقمي العالي الدقة',
    category: 'gadget',
    image: 'https://api.mdm.express/api/media/01JMHX6J8X4QAHJEABPARQNETN',
    price: 249.000,
    currency: 'LYD',
    fulfilledBy: 'MDM',
    confirmation: 'MDM',
    ready: 122,
    processing: 0,
    delivering: 0,
    returning: 2,
    delivered: 170,
    returned: 399
  }
];

// ProductSummaryCard - Display at the top of the products page
const ProductSummaryCard = () => {
  // Calculate summary stats
  const totalProducts = productsData.length;
  const totalReady = productsData.reduce((sum, product) => sum + product.ready, 0);
  const totalDelivered = productsData.reduce((sum, product) => sum + product.delivered, 0);
  const totalReturned = productsData.reduce((sum, product) => sum + product.returned, 0);
  
  return (
    <div className="product-summary-wrapper">
      <div className="product-summary-card">
        <div className="summary-icon total">
          <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 512 512" height="1.5em" width="1.5em" xmlns="http://www.w3.org/2000/svg">
            <path d="M454.66 169.4A31.86 31.86 0 00432 160h-64v-16a112 112 0 00-224 0v16H80a32 32 0 00-32 32v160a32 32 0 0032 32h352a32 32 0 0032-32V192a32 32 0 00-9.34-22.6zM176 144a80 80 0 01160 0v16H176zm192 160H144a16 16 0 010-32h224a16 16 0 010 32zm0-80H144a16 16 0 010-32h224a16 16 0 010 32z"></path>
          </svg>
        </div>
        <div className="summary-content">
          <h3>Total Products</h3>
          <p className="summary-value">{totalProducts}</p>
        </div>
      </div>
      
      <div className="product-summary-card">
        <div className="summary-icon ready">
          <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 16 16" height="1.5em" width="1.5em" xmlns="http://www.w3.org/2000/svg">
            <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z"></path>
            <path d="M10.97 4.97a.235.235 0 0 0-.02.022L7.477 9.417 5.384 7.323a.75.75 0 0 0-1.06 1.06L6.97 11.03a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 0 0-1.071-1.05z"></path>
          </svg>
        </div>
        <div className="summary-content">
          <h3>Ready</h3>
          <p className="summary-value">{totalReady}</p>
        </div>
      </div>
      
      <div className="product-summary-card">
        <div className="summary-icon delivered">
          <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 24 24" height="1.5em" width="1.5em" xmlns="http://www.w3.org/2000/svg">
            <path d="M5 22h14c1.103 0 2-.897 2-2V9a1 1 0 0 0-.316-.785l-7-7A.997.997 0 0 0 13 1H5c-1.103 0-2 .897-2 2v17c0 1.103.897 2 2 2zm10.956-8.415a.997.997 0 0 0 0-1.414l-3.536-3.536-1.414 1.414 3.536 3.536zm-9.549.414-1.414-1.414-1.414 1.414 1.414 1.414z"></path>
          </svg>
        </div>
        <div className="summary-content">
          <h3>Delivered</h3>
          <p className="summary-value">{totalDelivered}</p>
        </div>
      </div>
      
      <div className="product-summary-card">
        <div className="summary-icon returned">
          <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 24 24" height="1.5em" width="1.5em" xmlns="http://www.w3.org/2000/svg">
            <path fill="none" stroke="#000" strokeWidth="2" d="M11,3 L11,11 L5,11 L12,21 L19,11 L13,11 L13,3 L11,3 Z"></path>
          </svg>
        </div>
        <div className="summary-content">
          <h3>Returned</h3>
          <p className="summary-value">{totalReturned}</p>
        </div>
      </div>
    </div>
  );
};

export { ProductSummaryCard, productsData };