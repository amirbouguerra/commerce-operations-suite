/**
 * Print Customers Table
 * Generate printable HTML table for customers (landscape A4)
 */

import { exportConfig, getCompanyInfo } from './exportConfig';

/**
 * Generate HTML for printing customers table
 */
export const generateCustomersPrintHTML = (customers, shop = null) => {
  if (!customers || customers.length === 0) {
    return '';
  }

  const company = getCompanyInfo(shop);
  const printDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  // Calculate summary stats
  const totalCustomers = customers.length;
  const activeCustomers = customers.filter(c => c.status === 'active').length;
  const blockedCustomers = customers.filter(c => c.status === 'blocked').length;
  const customersWithEmail = customers.filter(c => c.email).length;
  const customersWithPhone = customers.filter(c => c.phone).length;

  // Helper to format date
  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  };

  // Generate table rows
  const tableRows = customers.map(customer => `
    <tr>
      <td>${customer.id}</td>
      <td>${customer.name || '-'}</td>
      <td>${customer.email || '-'}</td>
      <td>${customer.phone || '-'}</td>
      <td>${customer.city || '-'}</td>
      <td>${customer.state || '-'}</td>
      <td>${customer.gender || '-'}</td>
      <td>
        <span class="status-badge status-${customer.status || 'active'}">
          ${customer.status || 'active'}
        </span>
      </td>
      <td>${formatDate(customer.created_at)}</td>
    </tr>
  `).join('');

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Customers Report - ${company.name}</title>
  <style>
    @page {
      size: A4 landscape;
      margin: 10mm;
    }
    
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 9pt;
      line-height: 1.4;
      color: #333;
      background: white;
    }
    
    .header {
      display: flex;
      justify-content: space-between;
      align-items: start;
      margin-bottom: 15px;
      padding-bottom: 10px;
      border-bottom: 2px solid #333;
    }
    
    .company-info h1 {
      font-size: 16pt;
      margin-bottom: 4px;
      color: #000;
    }
    
    .company-info p {
      font-size: 8pt;
      color: #666;
      margin-bottom: 2px;
    }
    
    .report-info {
      text-align: right;
      font-size: 8pt;
    }
    
    .report-info h2 {
      font-size: 12pt;
      margin-bottom: 4px;
      color: #000;
    }
    
    .summary {
      display: flex;
      gap: 15px;
      margin-bottom: 15px;
      padding: 10px;
      background: #f8f9fa;
      border-radius: 4px;
    }
    
    .summary-item {
      flex: 1;
      text-align: center;
    }
    
    .summary-item .label {
      font-size: 7pt;
      color: #666;
      text-transform: uppercase;
      margin-bottom: 3px;
    }
    
    .summary-item .value {
      font-size: 14pt;
      font-weight: bold;
      color: #000;
    }
    
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 15px;
    }
    
    thead {
      background: #2c3e50;
      color: white;
    }
    
    th {
      padding: 8px 6px;
      text-align: left;
      font-size: 8pt;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    
    tbody tr {
      border-bottom: 1px solid #e0e0e0;
    }
    
    tbody tr:nth-child(even) {
      background: #f8f9fa;
    }
    
    tbody tr:hover {
      background: #e9ecef;
    }
    
    td {
      padding: 6px 6px;
      font-size: 8pt;
    }
    
    .status-badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 3px;
      font-size: 7pt;
      font-weight: 600;
      text-transform: uppercase;
    }
    
    .status-active {
      background: #d4edda;
      color: #155724;
    }
    
    .status-blocked {
      background: #f8d7da;
      color: #721c24;
    }
    
    .footer {
      margin-top: 15px;
      padding-top: 10px;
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
      
      .no-print {
        display: none;
      }
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="company-info">
      <h1>${company.name}</h1>
      <p>${company.address}</p>
      <p>Phone: ${company.phone} | Email: ${company.email}</p>
    </div>
    <div class="report-info">
      <h2>Customers Report</h2>
      <p>Generated: ${printDate}</p>
      <p>Total: ${totalCustomers} customers</p>
    </div>
  </div>
  
  <div class="summary">
    <div class="summary-item">
      <div class="label">Total Customers</div>
      <div class="value">${totalCustomers}</div>
    </div>
    <div class="summary-item">
      <div class="label">Active</div>
      <div class="value" style="color: #28a745;">${activeCustomers}</div>
    </div>
    <div class="summary-item">
      <div class="label">Blocked</div>
      <div class="value" style="color: #dc3545;">${blockedCustomers}</div>
    </div>
    <div class="summary-item">
      <div class="label">With Email</div>
      <div class="value">${customersWithEmail}</div>
    </div>
    <div class="summary-item">
      <div class="label">With Phone</div>
      <div class="value">${customersWithPhone}</div>
    </div>
  </div>
  
  <table>
    <thead>
      <tr>
        <th style="width: 5%;">ID</th>
        <th style="width: 15%;">Name</th>
        <th style="width: 18%;">Email</th>
        <th style="width: 12%;">Phone</th>
        <th style="width: 10%;">City</th>
        <th style="width: 10%;">State</th>
        <th style="width: 6%;">Gender</th>
        <th style="width: 8%;">Status</th>
        <th style="width: 10%;">Registered</th>
      </tr>
    </thead>
    <tbody>
      ${tableRows}
    </tbody>
  </table>
  
  <div class="footer">
    <p>This report contains ${totalCustomers} customer${totalCustomers !== 1 ? 's' : ''} | Generated on ${printDate}</p>
    <p>${company.name} - Confidential Customer Data</p>
  </div>
</body>
</html>
  `.trim();
};

/**
 * Print customers table
 */
export const printCustomers = (customers, shop = null) => {
  if (!customers || customers.length === 0) {
    console.error('No customers to print');
    return;
  }

  const html = generateCustomersPrintHTML(customers, shop);
  
  // Open print window
  const printWindow = window.open('', '_blank', 'width=1200,height=800');
  
  if (!printWindow) {
    console.error('Failed to open print window. Please allow popups.');
    return;
  }

  printWindow.document.write(html);
  printWindow.document.close();

  // Prevent duplicate print dialogs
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

  // Fallback timeout
  setTimeout(() => {
    if (printWindow && !printWindow.closed && !printed) {
      printed = true;
      printWindow.focus();
      printWindow.print();
    }
  }, 1000);
};
