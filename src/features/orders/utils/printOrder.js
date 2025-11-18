/**
 * Order Print Utility Module
 * Handles printing order invoices in A4 format
 */

import { printConfig } from './printConfig';

/**
 * Generate printable HTML for an order
 * @param {Object} order - Order data object
 * @param {Object} shop - Shop/Store data object (optional)
 * @returns {string} HTML string for printing
 */
export const generateOrderPrintHTML = (order, shop = null) => {
  const { company, invoice, print } = printConfig;
  
  // Use shop data if available, otherwise fallback to printConfig
  const companyInfo = shop ? {
    name: shop.name || company.name,
    address: shop.street_address || company.address,
    city: `${shop.city || ''}${shop.state ? ', ' + shop.state : ''}`.trim() || company.city,
    phone: shop.phone || company.phone,
    email: shop.email || company.email,
    website: shop.website || company.website,
    taxId: shop.tax_id || company.taxId,
  } : company;

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', invoice.dateFormat);
  };

  const formatCurrency = (amount) => {
    const formatted = parseFloat(amount || 0).toFixed(invoice.decimalPlaces);
    return invoice.currencyPosition === 'before' 
      ? `${invoice.currency} ${formatted}`
      : `${formatted} ${invoice.currency}`;
  };

  const getStatusDisplay = (status) => {
    return status?.toUpperCase() || 'PENDING';
  };

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Order ${order.order_number}</title>
      <style>
        @page {
          size: A4;
          margin: 20mm;
        }

        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }

        body {
          font-family: 'Arial', sans-serif;
          font-size: 12pt;
          line-height: 1.6;
          color: #333;
        }

        .invoice-container {
          width: 100%;
          max-width: 210mm;
          margin: 0 auto;
          padding: 10mm;
          background: white;
        }

        .invoice-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 30px;
          padding-bottom: 20px;
          border-bottom: 3px solid #333;
        }

        .company-info h1 {
          font-size: 28pt;
          font-weight: bold;
          color: #333;
          margin-bottom: 5px;
        }

        .company-info p {
          font-size: 10pt;
          color: #666;
        }

        .invoice-meta {
          text-align: right;
        }

        .invoice-meta h2 {
          font-size: 24pt;
          color: #333;
          margin-bottom: 10px;
        }

        .invoice-meta p {
          font-size: 10pt;
          margin: 3px 0;
        }

        .status-badge {
          display: inline-block;
          padding: 5px 15px;
          border-radius: 4px;
          font-weight: bold;
          font-size: 10pt;
          margin-top: 10px;
        }

        .status-pending { background: #fff7e6; color: #fa8c16; border: 1px solid #ffd591; }
        .status-confirmed { background: #e6f7ff; color: #1890ff; border: 1px solid #91d5ff; }
        .status-shipped { background: #f6ffed; color: #52c41a; border: 1px solid #b7eb8f; }
        .status-delivered { background: #f6ffed; color: #52c41a; border: 1px solid #95de64; }
        .status-cancelled { background: #fff1f0; color: #f5222d; border: 1px solid #ffa39e; }
        .status-returned { background: #fff7e6; color: #fa8c16; border: 1px solid #ffd591; }

        .details-section {
          margin: 30px 0;
        }

        .details-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
          margin-bottom: 30px;
        }

        .detail-box {
          padding: 15px;
          background: #f9f9f9;
          border: 1px solid #e0e0e0;
          border-radius: 4px;
        }

        .detail-box h3 {
          font-size: 12pt;
          margin-bottom: 10px;
          color: #333;
          border-bottom: 2px solid #333;
          padding-bottom: 5px;
        }

        .detail-box p {
          font-size: 10pt;
          margin: 5px 0;
          color: #555;
        }

        .detail-label {
          font-weight: bold;
          color: #333;
        }

        .items-table {
          width: 100%;
          border-collapse: collapse;
          margin: 20px 0;
        }

        .items-table thead {
          background: #333;
          color: white;
        }

        .items-table th {
          padding: 12px 8px;
          text-align: left;
          font-size: 10pt;
          font-weight: bold;
        }

        .items-table td {
          padding: 10px 8px;
          border-bottom: 1px solid #e0e0e0;
          font-size: 10pt;
        }

        .items-table tbody tr:hover {
          background: #f9f9f9;
        }

        .items-table .text-right {
          text-align: right;
        }

        .summary-section {
          margin-top: 30px;
          display: flex;
          justify-content: flex-end;
        }

        .summary-box {
          width: 300px;
          padding: 15px;
          background: #f9f9f9;
          border: 1px solid #e0e0e0;
          border-radius: 4px;
        }

        .summary-row {
          display: flex;
          justify-content: space-between;
          padding: 8px 0;
          font-size: 10pt;
        }

        .summary-row.total {
          border-top: 2px solid #333;
          margin-top: 10px;
          padding-top: 10px;
          font-weight: bold;
          font-size: 12pt;
        }

        .notes-section {
          margin-top: 30px;
          padding: 15px;
          background: #fffbe6;
          border: 1px solid #ffe58f;
          border-radius: 4px;
        }

        .notes-section h3 {
          font-size: 11pt;
          margin-bottom: 8px;
          color: #333;
        }

        .notes-section p {
          font-size: 10pt;
          color: #555;
          line-height: 1.5;
        }

        .footer {
          margin-top: 40px;
          padding-top: 20px;
          border-top: 1px solid #e0e0e0;
          text-align: center;
          font-size: 9pt;
          color: #999;
        }

        @media print {
          body {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }

          .invoice-container {
            padding: 0;
          }

          .status-badge {
            border: 1px solid #333 !important;
          }
        }
      </style>
    </head>
    <body>
      <div class="invoice-container">
        <!-- Header -->
        <div class="invoice-header">
          <div class="company-info">
            <h1>${companyInfo.name}</h1>
            <p>${companyInfo.address}</p>
            <p>${companyInfo.city}</p>
            <p>Phone: ${companyInfo.phone}</p>
            ${companyInfo.email ? `<p>Email: ${companyInfo.email}</p>` : ''}
            ${print.showWebsite && companyInfo.website ? `<p>Web: ${companyInfo.website}</p>` : ''}
            ${print.showTaxId && companyInfo.taxId ? `<p>Tax ID: ${companyInfo.taxId}</p>` : ''}
          </div>
          <div class="invoice-meta">
            <h2>INVOICE</h2>
            <p><strong>Order #:</strong> ${order.order_number}</p>
            ${order.shopify_order_number ? `<p><strong>Shopify #:</strong> ${order.shopify_order_number}</p>` : ''}
            <p><strong>Date:</strong> ${formatDate(order.order_date)}</p>
            <div class="status-badge status-${order.status}">
              ${getStatusDisplay(order.status)}
            </div>
          </div>
        </div>

        <!-- Customer & Shipping Details -->
        <div class="details-grid">
          <div class="detail-box">
            <h3>Customer Information</h3>
            <p><span class="detail-label">Name:</span> ${order.customer_name || 'N/A'}</p>
            <p><span class="detail-label">Email:</span> ${order.customer_email || 'N/A'}</p>
            <p><span class="detail-label">Phone:</span> ${order.customer_phone || 'N/A'}</p>
          </div>

          <div class="detail-box">
            <h3>Shipping Address</h3>
            <p>${order.address_line1 || ''}</p>
            ${order.address_line2 ? `<p>${order.address_line2}</p>` : ''}
            <p>${order.city || ''}, ${order.state || ''} ${order.postal_code || ''}</p>
            <p>${order.country || 'Libya'}</p>
          </div>
        </div>

        <!-- Order Items -->
        <div class="details-section">
          <table class="items-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th class="text-right">Qty</th>
                <th class="text-right">Price</th>
                <th class="text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              ${order.items?.map(item => {
                const price = item.unit_price || item.price || 0;
                const quantity = item.quantity || 0;
                return `
                <tr>
                  <td>${item.product_name || 'N/A'}</td>
                  <td>${item.sku || 'N/A'}</td>
                  <td class="text-right">${quantity}</td>
                  <td class="text-right">${formatCurrency(price)}</td>
                  <td class="text-right">${formatCurrency(quantity * price)}</td>
                </tr>
              `;}).join('') || '<tr><td colspan="5" style="text-align:center;">No items</td></tr>'}
            </tbody>
          </table>
        </div>

        <!-- Order Summary -->
        <div class="summary-section">
          <div class="summary-box">
            <div class="summary-row">
              <span>Subtotal:</span>
              <span>${formatCurrency(order.subtotal)}</span>
            </div>
            <div class="summary-row">
              <span>Shipping Fee:</span>
              <span>${formatCurrency(order.shipping_fee)}</span>
            </div>
            <div class="summary-row total">
              <span>Total:</span>
              <span>${formatCurrency(order.total_amount)}</span>
            </div>
          </div>
        </div>

        <!-- Notes -->
        ${order.notes ? `
          <div class="notes-section">
            <h3>Notes</h3>
            <p>${order.notes}</p>
          </div>
        ` : ''}

        <!-- Footer -->
        <div class="footer">
          <p>${print.footerText}</p>
          <p>${print.footerSubtext}</p>
        </div>
      </div>
    </body>
    </html>
  `;
};

/**
 * Print order in new window with A4 format
 * @param {Object} order - Order data object
 * @param {Object} shop - Shop/Store data object (optional)
 */
export const printOrder = (order, shop = null) => {
  if (!order) {
    console.error('No order data provided for printing');
    return;
  }

  try {
    const printWindow = window.open('', '_blank', 'width=800,height=600');
    
    if (!printWindow) {
      console.error('Failed to open print window. Please check popup blocker settings.');
      alert('Please allow popups for this site to print orders.');
      return;
    }

    const htmlContent = generateOrderPrintHTML(order, shop);
    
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
          // Optionally close the window after printing
          // printWindow.close();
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
    console.error('Error printing order:', error);
    alert('An error occurred while preparing the print document.');
  }
};

/**
 * Download order as PDF (requires browser print-to-PDF functionality)
 * @param {Object} order - Order data object
 */
export const downloadOrderPDF = (order) => {
  printOrder(order);
  // Note: Actual PDF download requires browser's print-to-PDF feature
  // or a server-side PDF generation library
  setTimeout(() => {
    alert('Use your browser\'s print dialog to save as PDF');
  }, 1000);
};
