import React, { useState } from 'react';
import OrderStats from './OrderStats';
import OrderFilters from './OrderFilters';
import OrdersList from './OrdersList';
import OrderDetails from './OrderDetails';
import { useOrders } from '../hooks/useOrders';
import '../styles/OrdersDashboard.css';

const OrdersDashboard = ({ shopId }) => {
  const { orders, loading, stats, updateOrderStatus, fetchOrders } = useOrders(shopId);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [filters, setFilters] = useState({});

  const handleFilterChange = (newFilters) => {
    setFilters(newFilters);
    fetchOrders(newFilters);
  };

  const handleViewDetails = (order) => {
    setSelectedOrder(order);
  };

  const handleStatusChange = async (orderId, currentStatus) => {
    // For now, just open the details modal
    // In production, you might want a separate status change modal
    const order = orders.find(o => o.id === orderId);
    if (order) {
      setSelectedOrder(order);
    }
  };

  const handleUpdateStatus = async (orderId, newStatus) => {
    const success = await updateOrderStatus(orderId, newStatus);
    if (success) {
      setSelectedOrder(null);
    }
  };

  return (
    <div className="orders-dashboard">
      {/* Header matching products-header-container */}
      <div className="products-header-container">
        <div className="header-left-section">
          <button className="back-button" onClick={() => window.history.back()}>
            <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
          </button>
          <h2>Orders</h2>
        </div>
        <div className="products-actions">
          <button className="add-product-button">
            <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 256 256" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
              <path d="M228,128a12,12,0,0,1-12,12H140v76a12,12,0,0,1-24,0V140H40a12,12,0,0,1,0-24h76V40a12,12,0,0,1,24,0v76h76A12,12,0,0,1,228,128Z"></path>
            </svg>
            Add Order
          </button>
          <button className="refresh-button" onClick={() => fetchOrders(filters)}>
            <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
              <polyline points="23 4 23 10 17 10"></polyline>
              <polyline points="1 20 1 14 7 14"></polyline>
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
            </svg>
            Refresh
          </button>
        </div>
      </div>

      {/* Order Statistics */}
      <OrderStats stats={stats} />

      {/* Filters */}
      <div className="dashboard-section">
        <OrderFilters onFilterChange={handleFilterChange} />
      </div>

      {/* Orders List */}
      <div className="dashboard-section">
        <OrdersList
          orders={orders}
          loading={loading}
          onStatusChange={handleStatusChange}
          onViewDetails={handleViewDetails}
        />
      </div>

      {/* Order Details Modal */}
      {selectedOrder && (
        <OrderDetails
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onStatusChange={handleUpdateStatus}
        />
      )}
    </div>
  );
};

export default OrdersDashboard;
