import React, { useState, useMemo } from 'react';
import { printBulkOrders } from '../utils';
import { exportCustomersCSV, exportFacebookCSV, exportCustomersPDF } from '../../customers/utils';
import '../styles/OrdersList.css';

const OrdersList = ({ orders, loading, onStatusChange, onViewDetails, pagination, currentPage, itemsPerPage, onPageChange, onItemsPerPageChange }) => {
  const [selectedOrders, setSelectedOrders] = useState([]);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });

  const getStatusBadge = (status) => {
    const statusMap = {
      pending: { class: 'status-pending', icon: 'fa-clock-o', label: 'Pending' },
      confirmed: { class: 'status-confirmed', icon: 'fa-check-circle', label: 'Confirmed' },
      shipped: { class: 'status-shipped', icon: 'fa-truck', label: 'Shipped' },
      delivered: { class: 'status-delivered', icon: 'fa-check', label: 'Delivered' },
      cancelled: { class: 'status-cancelled', icon: 'fa-times-circle', label: 'Cancelled' },
      returned: { class: 'status-returned', icon: 'fa-undo', label: 'Returned' }
    };

    const statusInfo = statusMap[status] || statusMap.pending;

    return (
      <span className={`status-badge ${statusInfo.class}`}>
        <i className={`fa ${statusInfo.icon}`}></i>
        {statusInfo.label}
      </span>
    );
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatCurrency = (amount) => {
    return `${parseFloat(amount || 0).toFixed(2)} DZD`;
  };

  const toggleSelectOrder = (orderId) => {
    setSelectedOrders(prev =>
      prev.includes(orderId)
        ? prev.filter(id => id !== orderId)
        : [...prev, orderId]
    );
  };

  const toggleSelectAll = () => {
    if (selectedOrders.length === orders.length) {
      setSelectedOrders([]);
    } else {
      setSelectedOrders(orders.map(o => o.id));
    }
  };

  const handleBulkPrint = () => {
    const selectedOrdersData = orders.filter(order => selectedOrders.includes(order.id));
    const shopDataStr = localStorage.getItem('currentShopData');
    const shopData = shopDataStr ? JSON.parse(shopDataStr) : null;
    printBulkOrders(selectedOrdersData, shopData);
  };

  const handleExportCustomersCSV = () => {
    const selectedOrdersData = orders.filter(order => selectedOrders.includes(order.id));
    
    // Extract unique customers from selected orders
    const customersMap = new Map();
    selectedOrdersData.forEach(order => {
      if (!customersMap.has(order.customer_id)) {
        customersMap.set(order.customer_id, {
          id: order.customer_id,
          name: order.customer_name,
          first_name: order.first_name || '',
          last_name: order.last_name || '',
          email: order.customer_email || '',
          phone: order.customer_phone || '',
          date_of_birth: order.date_of_birth || '',
          gender: order.gender || '',
          city: order.city || '',
          state: order.state || '',
          country: order.country || '',
          postal_code: order.postal_code || '',
          status: 'active',
          created_at: order.order_date
        });
      }
    });
    
    const customers = Array.from(customersMap.values());
    const shopDataStr = localStorage.getItem('currentShopData');
    const shopData = shopDataStr ? JSON.parse(shopDataStr) : null;
    exportCustomersCSV(customers, shopData);
  };

  const handleExportFacebookCSV = async () => {
    const selectedOrdersData = orders.filter(order => selectedOrders.includes(order.id));
    
    // Extract unique customers from selected orders
    const customersMap = new Map();
    selectedOrdersData.forEach(order => {
      if (!customersMap.has(order.customer_id)) {
        customersMap.set(order.customer_id, {
          id: order.customer_id,
          name: order.customer_name,
          first_name: order.first_name || '',
          last_name: order.last_name || '',
          email: order.customer_email || '',
          phone: order.customer_phone || '',
          date_of_birth: order.date_of_birth || '',
          gender: order.gender || '',
          city: order.city || '',
          state: order.state || '',
          country: order.country || '',
          postal_code: order.postal_code || '',
          status: 'active',
          created_at: order.order_date
        });
      }
    });
    
    const customers = Array.from(customersMap.values());
    const shopDataStr = localStorage.getItem('currentShopData');
    const shopData = shopDataStr ? JSON.parse(shopDataStr) : null;
    await exportFacebookCSV(customers, shopData, { hashData: true });
  };

  const handleExportCustomersPDF = () => {
    const selectedOrdersData = orders.filter(order => selectedOrders.includes(order.id));
    
    // Extract unique customers from selected orders
    const customersMap = new Map();
    selectedOrdersData.forEach(order => {
      if (!customersMap.has(order.customer_id)) {
        customersMap.set(order.customer_id, {
          id: order.customer_id,
          name: order.customer_name,
          first_name: order.first_name || '',
          last_name: order.last_name || '',
          email: order.customer_email || '',
          phone: order.customer_phone || '',
          date_of_birth: order.date_of_birth || '',
          gender: order.gender || '',
          city: order.city || '',
          state: order.state || '',
          country: order.country || '',
          postal_code: order.postal_code || '',
          status: 'active',
          created_at: order.order_date
        });
      }
    });
    
    const customers = Array.from(customersMap.values());
    const shopDataStr = localStorage.getItem('currentShopData');
    const shopData = shopDataStr ? JSON.parse(shopDataStr) : null;
    exportCustomersPDF(customers, shopData);
  };

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const sortedOrders = useMemo(() => {
    if (!sortConfig.key) return orders;

    const sorted = [...orders].sort((a, b) => {
      let aValue = a[sortConfig.key];
      let bValue = b[sortConfig.key];

      // Handle different data types
      if (sortConfig.key === 'order_date') {
        aValue = new Date(aValue);
        bValue = new Date(bValue);
      } else if (sortConfig.key === 'total_amount' || sortConfig.key === 'items_count') {
        aValue = parseFloat(aValue || 0);
        bValue = parseFloat(bValue || 0);
      } else if (typeof aValue === 'string') {
        aValue = aValue.toLowerCase();
        bValue = bValue.toLowerCase();
      }

      if (aValue < bValue) {
        return sortConfig.direction === 'asc' ? -1 : 1;
      }
      if (aValue > bValue) {
        return sortConfig.direction === 'asc' ? 1 : -1;
      }
      return 0;
    });

    return sorted;
  }, [orders, sortConfig]);

  const getSortIcon = (columnKey) => {
    if (sortConfig.key !== columnKey) {
      return <i className="fa fa-sort sort-icon"></i>;
    }
    return sortConfig.direction === 'asc' 
      ? <i className="fa fa-sort-asc sort-icon active"></i>
      : <i className="fa fa-sort-desc sort-icon active"></i>;
  };

  if (loading) {
    return (
      <div className="orders-loading">
        <i className="fa fa-spinner fa-spin fa-3x"></i>
        <p>Loading orders...</p>
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="orders-empty">
        <i className="fa fa-shopping-cart fa-4x"></i>
        <h3>No orders found</h3>
        <p>Orders will appear here once customers start placing them</p>
      </div>
    );
  }

  return (
    <div className="orders-list-container">
      <div className="orders-table-wrapper">
        <table className="orders-table">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  checked={selectedOrders.length === orders.length}
                  onChange={toggleSelectAll}
                />
              </th>
              <th className="sortable" onClick={() => handleSort('order_number')}>
                Order # {getSortIcon('order_number')}
              </th>
              <th>Customer</th>
              <th className="sortable" onClick={() => handleSort('order_date')}>
                Date {getSortIcon('order_date')}
              </th>
              <th className="sortable" onClick={() => handleSort('items_count')}>
                Items {getSortIcon('items_count')}
              </th>
              <th className="sortable" onClick={() => handleSort('total_amount')}>
                Total {getSortIcon('total_amount')}
              </th>
              <th className="sortable" onClick={() => handleSort('status')}>
                Status {getSortIcon('status')}
              </th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sortedOrders.map((order) => (
              <tr key={order.id} className={selectedOrders.includes(order.id) ? 'selected' : ''}>
                <td>
                  <input
                    type="checkbox"
                    checked={selectedOrders.includes(order.id)}
                    onChange={() => toggleSelectOrder(order.id)}
                  />
                </td>
                <td className="order-number">
                  <strong>{order.order_number}</strong>
                  {order.shopify_order_number && (
                    <span className="shopify-badge">
                      <i className="fa fa-shopping-bag"></i> Shopify
                    </span>
                  )}
                </td>
                <td className="customer-info">
                  <div className="customer-name">{order.customer_name || 'N/A'}</div>
                  <div className="customer-phone">{order.customer_phone || 'N/A'}</div>
                </td>
                <td className="order-date">{formatDate(order.order_date)}</td>
                <td className="order-items">{order.items_count || 0} items</td>
                <td className="order-total">
                  <strong>{formatCurrency(order.total_amount)}</strong>
                </td>
                <td className="order-status">{getStatusBadge(order.status)}</td>
                <td className="order-actions">
                  <button
                    className="btn-icon btn-view"
                    onClick={() => onViewDetails(order)}
                    title="View Details"
                  >
                    <i className="fa fa-eye"></i>
                  </button>
                  <button
                    className="btn-icon btn-edit"
                    onClick={() => onStatusChange(order.id, order.status)}
                    title="Change Status"
                  >
                    <i className="fa fa-edit"></i>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      {pagination && pagination.total > 0 && (
        <div className="pagination-container">
          <div className="pagination-info">
            <span>
              Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, pagination.total)} of {pagination.total} orders
            </span>
          </div>

          <div className="pagination-controls">
            <div className="items-per-page">
              <label>Orders per page:</label>
              <select 
                value={itemsPerPage} 
                onChange={(e) => onItemsPerPageChange(Number(e.target.value))}
                className="per-page-select"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>

            <div className="page-navigation">
              <button 
                className="btn-page" 
                onClick={() => onPageChange(1)}
                disabled={currentPage === 1}
              >
                <i className="fa fa-angle-double-left"></i>
              </button>
              <button 
                className="btn-page" 
                onClick={() => onPageChange(currentPage - 1)}
                disabled={currentPage === 1}
              >
                <i className="fa fa-angle-left"></i>
              </button>
              
              <span className="page-numbers">
                Page {currentPage} of {pagination.pages}
              </span>

              <button 
                className="btn-page" 
                onClick={() => onPageChange(currentPage + 1)}
                disabled={currentPage === pagination.pages}
              >
                <i className="fa fa-angle-right"></i>
              </button>
              <button 
                className="btn-page" 
                onClick={() => onPageChange(pagination.pages)}
                disabled={currentPage === pagination.pages}
              >
                <i className="fa fa-angle-double-right"></i>
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedOrders.length > 0 && (
        <div className="bulk-actions">
          <span className="bulk-actions-info">
            {selectedOrders.length} order(s) selected
          </span>
          <div className="bulk-actions-buttons">
            <button className="btn-bulk btn-print" onClick={handleBulkPrint}>
              <i className="fa fa-print"></i> Print Orders
            </button>
            <button className="btn-bulk btn-csv" onClick={handleExportCustomersCSV}>
              <i className="fa fa-file-excel-o"></i> Export Customers CSV
            </button>
            <button className="btn-bulk btn-facebook" onClick={handleExportFacebookCSV}>
              <i className="fa fa-facebook"></i> Facebook CSV
            </button>
            <button className="btn-bulk btn-pdf" onClick={handleExportCustomersPDF}>
              <i className="fa fa-file-pdf-o"></i> Customers PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrdersList;
