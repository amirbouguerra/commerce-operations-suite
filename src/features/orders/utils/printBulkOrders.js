/**
 * Bulk Order Print Utility Module
 * Handles printing multiple orders in table format
 */

import { printConfig } from './printConfig';

/**
 * Generate printable HTML for multiple orders in table format
 * @param {Array} orders - Array of order objects
 * @param {Object} shop - Shop/Store data object (optional)
 * @returns {string} HTML string for printing
 */
export const generateBulkOrdersPrintHTML = (orders, shop = null) => {
  const { company, invoice, print } = printConfig;
  
  // Use shop data if available, otherwise fallback to printConfig
  const companyInfo = shop ? {
    name: shop.name || company.name,
    address: shop.street_address || company.address,
    city: `${shop.city || ''}${shop.state ? ', ' + shop.state : ''}`.trim() || company.city,
    phone: shop.phone || company.phone,
    email: shop.email || company.email,
  } : company;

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
    const formatted = parseFloat(amount || 0).toFixed(invoice.decimalPlaces);
    return invoice.currencyPosition === 'before' 
      ? `${invoice.currency} ${formatted}`
      : `${formatted} ${invoice.currency}`;
  };

  const getStatusDisplay = (status) => {
    const statusMap = {
      pending: 'Pending',
      confirmed: 'Confirmed',
      shipped: 'Shipped',
      delivered: 'Delivered',
      cancelled: 'Cancelled',
      returned: 'Returned'
    };
    return statusMap[status] || 'Pending';
  };

  const getStatusClass = (status) => {
    return `status-${status}`;
  };

  // Calculate totals
  const totalAmount = orders.reduce((sum, order) => sum + parseFloat(order.total_amount || 0), 0);
  const totalItems = orders.reduce((sum, order) => sum + parseInt(order.items_count || 0), 0);

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Orders Report - ${orders.length} Orders</title>
      <style>
        @page {
          size: A4 landscape;
          margin: 15mm;
        }

        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }

        body {
          font-family: 'Arial', sans-serif;
          font-size: 9pt;
          line-height: 1.4;
          color: #333;
        }

        .report-container {
          width: 100%;
          padding: 10mm;
          background: white;
        }

        .report-header {
          margin-bottom: 20px;
          padding-bottom: 15px;
          border-bottom: 2px solid #333;
        }

        .header-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 10px;
        }

        .company-info h1 {
          font-size: 18pt;
          font-weight: bold;
          color: #333;
          margin-bottom: 3px;
        }

        .company-info p {
          font-size: 8pt;
          color: #666;
          margin: 1px 0;
        }

        .report-meta {
          text-align: right;
        }

        .report-meta h2 {
          font-size: 16pt;
          color: #333;
          margin-bottom: 5px;
        }

        .report-meta p {
          font-size: 8pt;
          color: #666;
        }

        .report-summary {
          display: flex;
          gap: 20px;
          margin-top: 10px;
        }

        .summary-item {
          flex: 1;
          padding: 8px 12px;
          background: #f5f5f5;
          border-radius: 4px;
          text-align: center;
        }

        .summary-item .label {
          font-size: 8pt;
          color: #666;
          margin-bottom: 3px;
        }

        .summary-item .value {
          font-size: 12pt;
          font-weight: bold;
          color: #333;
        }

        .orders-table {
          width: 100%;
          border-collapse: collapse;
          margin: 15px 0;
        }

        .orders-table th {
          background: #333;
          color: white;
          padding: 8px 6px;
          text-align: left;
          font-size: 8pt;
          font-weight: bold;
          border: 1px solid #222;
        }

        .orders-table td {
          padding: 6px;
          border: 1px solid #ddd;
          font-size: 8pt;
        }

        .orders-table tbody tr:nth-child(even) {
          background: #f9f9f9;
        }

        .orders-table tbody tr:hover {
          background: #f0f0f0;
        }

        .order-number {
          font-weight: bold;
          color: #1890ff;
        }

        .shopify-badge {
          display: inline-block;
          font-size: 7pt;
          color: #52c41a;
          margin-left: 4px;
        }

        .customer-name {
          font-weight: 500;
          margin-bottom: 2px;
        }

        .customer-phone {
          font-size: 7pt;
          color: #666;
        }

        .status-badge {
          display: inline-block;
          padding: 3px 8px;
          border-radius: 3px;
          font-size: 7pt;
          font-weight: bold;
        }

        .status-pending { background: #fff7e6; color: #fa8c16; }
        .status-confirmed { background: #e6f7ff; color: #1890ff; }
        .status-shipped { background: #f6ffed; color: #52c41a; }
        .status-delivered { background: #f6ffed; color: #52c41a; }
        .status-cancelled { background: #fff1f0; color: #f5222d; }
        .status-returned { background: #fff7e6; color: #fa8c16; }

        .total-row {
          font-weight: bold;
          background: #f0f0f0 !important;
          border-top: 2px solid #333 !important;
        }

        .report-footer {
          margin-top: 20px;
          padding-top: 15px;
          border-top: 1px solid #ddd;
          text-align: center;
          font-size: 7pt;
          color: #666;
        }

        @media print {
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
        }
      </style>
    </head>
    <body>
      <div class="report-container">
        <div class="report-header">
          <div class="header-top">
            <div class="company-info">
              <h1>${companyInfo.name}</h1>
              <p>${companyInfo.address}</p>
              <p>${companyInfo.city}</p>
              ${companyInfo.phone ? `<p>Phone: ${companyInfo.phone}</p>` : ''}
              ${companyInfo.email ? `<p>Email: ${companyInfo.email}</p>` : ''}
            </div>
            <div class="report-meta">
              <h2>Orders Report</h2>
              <p>Generated: ${new Date().toLocaleDateString('en-US', { 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })}</p>
            </div>
          </div>
          
          <div class="report-summary">
            <div class="summary-item">
              <div class="label">Total Orders</div>
              <div class="value">${orders.length}</div>
            </div>
            <div class="summary-item">
              <div class="label">Total Items</div>
              <div class="value">${totalItems}</div>
            </div>
            <div class="summary-item">
              <div class="label">Total Amount</div>
              <div class="value">${formatCurrency(totalAmount)}</div>
            </div>
          </div>
        </div>

        <table class="orders-table">
          <thead>
            <tr>
              <th style="width: 8%;">Order #</th>
              <th style="width: 18%;">Customer</th>
              <th style="width: 15%;">Date</th>
              <th style="width: 8%;">Items</th>
              <th style="width: 12%;">Total</th>
              <th style="width: 10%;">Status</th>
              <th style="width: 29%;">Notes</th>
            </tr>
          </thead>
          <tbody>
            ${orders.map(order => `
              <tr>
                <td class="order-number">
                  ${order.order_number}
                  ${order.shopify_order_number ? `<span class="shopify-badge">📦 Shopify</span>` : ''}
                </td>
                <td>
                  <div class="customer-name">${order.customer_name || 'N/A'}</div>
                  <div class="customer-phone">${order.customer_phone || ''}</div>
                </td>
                <td>${formatDate(order.order_date)}</td>
                <td style="text-align: center;">${order.items_count || 0}</td>
                <td style="text-align: right; font-weight: bold;">${formatCurrency(order.total_amount)}</td>
                <td>
                  <span class="status-badge ${getStatusClass(order.status)}">
                    ${getStatusDisplay(order.status)}
                  </span>
                </td>
                <td style="font-size: 7pt;">${order.notes || ''}</td>
              </tr>
            `).join('')}
            <tr class="total-row">
              <td colspan="3" style="text-align: right;">TOTALS:</td>
              <td style="text-align: center;">${totalItems}</td>
              <td style="text-align: right;">${formatCurrency(totalAmount)}</td>
              <td colspan="2"></td>
            </tr>
          </tbody>
        </table>

        <div class="report-footer">
          <p>${print.footerText}</p>
        </div>
      </div>
    </body>
    </html>
  `;
};

/**
 * Print multiple orders in table format
 * @param {Array} orders - Array of order objects to print
 * @param {Object} shop - Shop/Store data object (optional)
 */
export const printBulkOrders = (orders, shop = null) => {
  if (!orders || orders.length === 0) {
    alert('No orders selected for printing');
    return;
  }

  try {
    const printWindow = window.open('', '_blank', 'width=1200,height=800');
    
    if (!printWindow) {
      console.error('Failed to open print window. Please check popup blocker settings.');
      alert('Please allow popups for this site to print orders.');
      return;
    }

    const htmlContent = generateBulkOrdersPrintHTML(orders, shop);
    
    printWindow.document.write(htmlContent);
    printWindow.document.close();

    // Wait for content to load before printing
    let printed = false;
    
    printWindow.onload = () => {
      if (!printed) {
        printed = true;
        setTimeout(() => {
          printWindow.focus();
          printWindow.print();
        }, 250);
      }
    };

    // Fallback if onload doesn't fire
    setTimeout(() => {
      if (printWindow && !printWindow.closed && !printed) {
        printed = true;
        printWindow.focus();
        printWindow.print();
      }
    }, 1000);

  } catch (error) {
    console.error('Error printing orders:', error);
    alert('An error occurred while preparing the print document.');
  }
};
