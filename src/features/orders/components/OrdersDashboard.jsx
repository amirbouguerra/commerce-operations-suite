import React, { useState } from 'react';
import OrderStats from './OrderStats';
import OrderFilters from './OrderFilters';
import OrdersList from './OrdersList';
import OrderDetails from './OrderDetails';
import EditOrder from './EditOrder';
import { useOrders } from '../hooks/useOrders';
import '../styles/OrdersDashboard.css';

const OrdersDashboard = ({ shopId }) => {
  const { orders, loading, stats, updateOrderStatus, updateOrder, fetchOrders, fetchOrderDetails, pagination } = useOrders(shopId);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [editingOrder, setEditingOrder] = useState(null);
  const [filters, setFilters] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const handleFilterChange = (newFilters) => {
    setFilters(newFilters);
    setCurrentPage(1); // Reset to first page on filter change
    fetchOrders({ ...newFilters, page: 1, limit: itemsPerPage });
  };

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
    fetchOrders({ ...filters, page: newPage, limit: itemsPerPage });
  };

  const handleItemsPerPageChange = (newLimit) => {
    setItemsPerPage(newLimit);
    setCurrentPage(1);
    fetchOrders({ ...filters, page: 1, limit: newLimit });
  };

  const handleViewDetails = async (order) => {
    setLoadingDetails(true);
    try {
      // Fetch full order details including items
      const fullOrder = await fetchOrderDetails(order.id);
      if (fullOrder && fullOrder.order) {
        // Combine order data with items
        setSelectedOrder({
          ...fullOrder.order,
          items: fullOrder.items || []
        });
      }
    } catch (error) {
      console.error('Error loading order details:', error);
      setSelectedOrder(order); // Fallback to basic order data
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleEditOrder = async (order) => {
    setLoadingDetails(true);
    try {
      // Fetch full order details for editing
      const fullOrder = await fetchOrderDetails(order.id);
      if (fullOrder && fullOrder.order) {
        setEditingOrder({
          ...fullOrder.order,
          items: fullOrder.items || []
        });
      }
    } catch (error) {
      console.error('Error loading order for edit:', error);
      setEditingOrder(order); // Fallback to basic order data
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleStatusChange = async (orderId, currentStatus) => {
    // Open edit modal when edit button is clicked
    const order = orders.find(o => o.id === orderId);
    if (order) {
      setEditingOrder(order);
    }
  };

  const handleUpdateStatus = async (orderId, newStatus) => {
    const success = await updateOrderStatus(orderId, newStatus);
    if (success) {
      setSelectedOrder(null);
    }
  };

  const handleSaveOrder = async (orderId, updateData) => {
    await updateOrder(orderId, updateData);
    setEditingOrder(null);
    fetchOrders({ ...filters, page: currentPage, limit: itemsPerPage });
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
          pagination={pagination}
          currentPage={currentPage}
          itemsPerPage={itemsPerPage}
          onPageChange={handlePageChange}
          onItemsPerPageChange={handleItemsPerPageChange}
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

      {/* Edit Order Modal */}
      {editingOrder && (
        <EditOrder
          order={editingOrder}
          onClose={() => setEditingOrder(null)}
          onSave={handleSaveOrder}
        />
      )}
    </div>
  );
};

export default OrdersDashboard;
