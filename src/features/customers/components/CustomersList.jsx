/**
 * CustomersList Component
 * Displays customers with selection and export capabilities
 */

import React, { useState, useEffect } from 'react';
import { 
  exportCustomersCSV, 
  exportFacebookCSV, 
  printCustomers, 
  exportCustomersPDF 
} from '../utils';
import '../styles/CustomersList.css';

const CustomersList = ({ shopData = null }) => {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Selection state
  const [selectedCustomers, setSelectedCustomers] = useState([]);
  const [selectAll, setSelectAll] = useState(false);
  
  // Export state
  const [exporting, setExporting] = useState(false);
  const [exportType, setExportType] = useState(null);

  // Fetch customers
  useEffect(() => {
    fetchCustomers();
  }, []);

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch('/api/customers?limit=1000');
      const data = await response.json();
      
      if (data.success) {
        setCustomers(data.data);
      } else {
        setError(data.error || 'Failed to load customers');
      }
    } catch (err) {
      console.error('Error fetching customers:', err);
      setError('Failed to load customers');
    } finally {
      setLoading(false);
    }
  };

  // Selection handlers
  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedCustomers([]);
    } else {
      setSelectedCustomers(customers.map(c => c.id));
    }
    setSelectAll(!selectAll);
  };

  const handleSelectCustomer = (customerId) => {
    if (selectedCustomers.includes(customerId)) {
      setSelectedCustomers(selectedCustomers.filter(id => id !== customerId));
      setSelectAll(false);
    } else {
      const newSelected = [...selectedCustomers, customerId];
      setSelectedCustomers(newSelected);
      if (newSelected.length === customers.length) {
        setSelectAll(true);
      }
    }
  };

  // Export handlers
  const handleExportCSV = () => {
    const selectedData = customers.filter(c => selectedCustomers.includes(c.id));
    exportCustomersCSV(selectedData, shopData);
  };

  const handleExportFacebookCSV = async () => {
    setExporting(true);
    setExportType('facebook');
    try {
      const selectedData = customers.filter(c => selectedCustomers.includes(c.id));
      await exportFacebookCSV(selectedData, shopData, { hashData: true });
    } catch (err) {
      console.error('Error exporting Facebook CSV:', err);
      alert('Failed to export Facebook CSV');
    } finally {
      setExporting(false);
      setExportType(null);
    }
  };

  const handlePrint = () => {
    const selectedData = customers.filter(c => selectedCustomers.includes(c.id));
    printCustomers(selectedData, shopData);
  };

  const handleExportPDF = () => {
    setExporting(true);
    setExportType('pdf');
    try {
      const selectedData = customers.filter(c => selectedCustomers.includes(c.id));
      exportCustomersPDF(selectedData, shopData);
    } catch (err) {
      console.error('Error exporting PDF:', err);
      alert('Failed to export PDF');
    } finally {
      setExporting(false);
      setExportType(null);
    }
  };

  // Format helpers
  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  };

  if (loading) {
    return (
      <div className="customers-container">
        <div className="loading-state">
          <i className="fa fa-spinner fa-spin"></i>
          <p>Loading customers...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="customers-container">
        <div className="error-state">
          <i className="fa fa-exclamation-circle"></i>
          <p>{error}</p>
          <button onClick={fetchCustomers} className="btn-retry">
            <i className="fa fa-refresh"></i> Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="customers-container">
      {/* Header */}
      <div className="customers-header">
        <div className="header-title">
          <h2>Customers</h2>
          <span className="customers-count">{customers.length} total</span>
        </div>
        <div className="header-actions">
          <button className="btn-refresh" onClick={fetchCustomers}>
            <i className="fa fa-refresh"></i> Refresh
          </button>
        </div>
      </div>

      {/* Bulk Actions Bar */}
      {selectedCustomers.length > 0 && (
        <div className="bulk-actions">
          <div className="bulk-actions-info">
            <span className="selection-count">
              {selectedCustomers.length} customer{selectedCustomers.length !== 1 ? 's' : ''} selected
            </span>
            <button 
              className="btn-clear-selection" 
              onClick={() => {
                setSelectedCustomers([]);
                setSelectAll(false);
              }}
            >
              <i className="fa fa-times"></i> Clear
            </button>
          </div>
          <div className="bulk-actions-buttons">
            <button 
              className="btn-export btn-csv" 
              onClick={handleExportCSV}
              disabled={exporting}
            >
              <i className="fa fa-file-excel-o"></i> Export CSV
            </button>
            <button 
              className="btn-export btn-facebook" 
              onClick={handleExportFacebookCSV}
              disabled={exporting}
            >
              {exporting && exportType === 'facebook' ? (
                <><i className="fa fa-spinner fa-spin"></i> Exporting...</>
              ) : (
                <><i className="fa fa-facebook"></i> Facebook CSV</>
              )}
            </button>
            <button 
              className="btn-export btn-print" 
              onClick={handlePrint}
              disabled={exporting}
            >
              <i className="fa fa-print"></i> Print
            </button>
            <button 
              className="btn-export btn-pdf" 
              onClick={handleExportPDF}
              disabled={exporting}
            >
              {exporting && exportType === 'pdf' ? (
                <><i className="fa fa-spinner fa-spin"></i> Generating...</>
              ) : (
                <><i className="fa fa-file-pdf-o"></i> Save PDF</>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Customers Table */}
      {customers.length === 0 ? (
        <div className="empty-state">
          <i className="fa fa-users"></i>
          <h3>No Customers Yet</h3>
          <p>Customers will appear here once you start adding them</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="customers-table">
            <thead>
              <tr>
                <th className="col-checkbox">
                  <input
                    type="checkbox"
                    checked={selectAll}
                    onChange={handleSelectAll}
                    title="Select all customers"
                  />
                </th>
                <th className="col-id">ID</th>
                <th className="col-name">Name</th>
                <th className="col-email">Email</th>
                <th className="col-phone">Phone</th>
                <th className="col-location">Location</th>
                <th className="col-status">Status</th>
                <th className="col-date">Registered</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((customer) => (
                <tr 
                  key={customer.id}
                  className={selectedCustomers.includes(customer.id) ? 'selected' : ''}
                >
                  <td className="col-checkbox">
                    <input
                      type="checkbox"
                      checked={selectedCustomers.includes(customer.id)}
                      onChange={() => handleSelectCustomer(customer.id)}
                    />
                  </td>
                  <td className="col-id">{customer.id}</td>
                  <td className="col-name">
                    <div className="customer-name">
                      <span className="name-primary">{customer.name}</span>
                      {customer.first_name && customer.last_name && (
                        <span className="name-secondary">
                          {customer.first_name} {customer.last_name}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="col-email">{customer.email || '-'}</td>
                  <td className="col-phone">{customer.phone || '-'}</td>
                  <td className="col-location">
                    {[customer.city, customer.state, customer.country]
                      .filter(Boolean)
                      .join(', ') || '-'}
                  </td>
                  <td className="col-status">
                    <span className={`status-badge status-${customer.status || 'active'}`}>
                      {customer.status || 'active'}
                    </span>
                  </td>
                  <td className="col-date">{formatDate(customer.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default CustomersList;
