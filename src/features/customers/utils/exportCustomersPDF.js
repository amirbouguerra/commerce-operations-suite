/**
 * Export Customers to PDF
 * Generate PDF document with customers table using jsPDF
 */

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getCompanyInfo } from './exportConfig';

/**
 * Generate PDF document with customers data
 */
export const generateCustomersPDF = (customers, shop = null) => {
  if (!customers || customers.length === 0) {
    console.error('No customers to export');
    return null;
  }

  const company = getCompanyInfo(shop);
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 10;

  // Header
  doc.setFontSize(18);
  doc.setFont(undefined, 'bold');
  doc.text(company.name, margin, 15);

  doc.setFontSize(9);
  doc.setFont(undefined, 'normal');
  doc.text(company.address, margin, 20);
  doc.text(`Phone: ${company.phone} | Email: ${company.email}`, margin, 24);

  // Title
  doc.setFontSize(14);
  doc.setFont(undefined, 'bold');
  doc.text('Customers Report', pageWidth - margin, 15, { align: 'right' });

  doc.setFontSize(9);
  doc.setFont(undefined, 'normal');
  const printDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
  doc.text(`Generated: ${printDate}`, pageWidth - margin, 20, { align: 'right' });
  doc.text(`Total: ${customers.length} customers`, pageWidth - margin, 24, { align: 'right' });

  // Line separator
  doc.setLineWidth(0.5);
  doc.line(margin, 28, pageWidth - margin, 28);

  // Summary statistics
  const totalCustomers = customers.length;
  const activeCustomers = customers.filter(c => c.status === 'active').length;
  const blockedCustomers = customers.filter(c => c.status === 'blocked').length;
  const customersWithEmail = customers.filter(c => c.email).length;
  const customersWithPhone = customers.filter(c => c.phone).length;

  const summaryY = 35;
  const summaryBoxWidth = (pageWidth - (margin * 2) - (4 * 5)) / 5;
  
  const summaryData = [
    { label: 'TOTAL', value: totalCustomers, color: [52, 73, 94] },
    { label: 'ACTIVE', value: activeCustomers, color: [40, 167, 69] },
    { label: 'BLOCKED', value: blockedCustomers, color: [220, 53, 69] },
    { label: 'WITH EMAIL', value: customersWithEmail, color: [0, 123, 255] },
    { label: 'WITH PHONE', value: customersWithPhone, color: [108, 117, 125] }
  ];

  summaryData.forEach((item, index) => {
    const x = margin + (index * (summaryBoxWidth + 5));
    
    // Box background
    doc.setFillColor(248, 249, 250);
    doc.rect(x, summaryY, summaryBoxWidth, 12, 'F');
    
    // Label
    doc.setFontSize(7);
    doc.setTextColor(100, 100, 100);
    doc.text(item.label, x + (summaryBoxWidth / 2), summaryY + 4, { align: 'center' });
    
    // Value
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.setTextColor(item.color[0], item.color[1], item.color[2]);
    doc.text(String(item.value), x + (summaryBoxWidth / 2), summaryY + 10, { align: 'center' });
  });

  // Reset text color
  doc.setTextColor(0, 0, 0);
  doc.setFont(undefined, 'normal');

  // Helper to format date
  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  };

  // Prepare table data
  const tableHeaders = [
    ['ID', 'Name', 'Email', 'Phone', 'City', 'State', 'Gender', 'Status', 'Registered']
  ];

  const tableData = customers.map(customer => [
    customer.id,
    customer.name || '-',
    customer.email || '-',
    customer.phone || '-',
    customer.city || '-',
    customer.state || '-',
    customer.gender || '-',
    customer.status || 'active',
    formatDate(customer.created_at)
  ]);

  // Generate table
  autoTable(doc, {
    head: tableHeaders,
    body: tableData,
    startY: summaryY + 18,
    margin: { left: margin, right: margin },
    styles: {
      fontSize: 8,
      cellPadding: 2,
      overflow: 'linebreak',
      lineWidth: 0.1,
      lineColor: [224, 224, 224]
    },
    headStyles: {
      fillColor: [44, 62, 80],
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: 'bold',
      halign: 'left'
    },
    alternateRowStyles: {
      fillColor: [248, 249, 250]
    },
    columnStyles: {
      0: { halign: 'center' },  // ID
      1: { cellWidth: 'auto' },  // Name
      2: { cellWidth: 'auto' },  // Email
      3: { cellWidth: 'auto' },  // Phone
      4: { cellWidth: 'auto' },  // City
      5: { cellWidth: 'auto' },  // State
      6: { halign: 'center' },   // Gender
      7: { halign: 'center' },   // Status
      8: { cellWidth: 'auto' }   // Registered
    },
    didDrawCell: (data) => {
      // Custom styling for status column
      if (data.column.index === 7 && data.section === 'body') {
        const status = data.cell.raw;
        if (status === 'active') {
          doc.setFillColor(212, 237, 218);
          doc.setTextColor(21, 87, 36);
        } else if (status === 'blocked') {
          doc.setFillColor(248, 215, 218);
          doc.setTextColor(114, 28, 36);
        }
        
        const cellX = data.cell.x + 1;
        const cellY = data.cell.y + 1;
        const cellWidth = data.cell.width - 2;
        const cellHeight = data.cell.height - 2;
        
        doc.rect(cellX, cellY, cellWidth, cellHeight, 'F');
        if (status === 'active') {
          doc.setTextColor(21, 87, 36);
        } else {
          doc.setTextColor(114, 28, 36);
        }
        doc.text(status.toUpperCase(), cellX + (cellWidth / 2), cellY + (cellHeight / 2) + 1, {
          align: 'center',
          baseline: 'middle'
        });
      }
    },
    didDrawPage: (data) => {
      // Footer
      const pageCount = doc.internal.getNumberOfPages();
      const currentPage = doc.internal.getCurrentPageInfo().pageNumber;
      
      doc.setFontSize(7);
      doc.setTextColor(150, 150, 150);
      doc.text(
        `Page ${currentPage} of ${pageCount}`,
        pageWidth / 2,
        pageHeight - 5,
        { align: 'center' }
      );
      
      doc.text(
        `${company.name} - Confidential Customer Data`,
        margin,
        pageHeight - 5
      );
      
      doc.text(
        printDate,
        pageWidth - margin,
        pageHeight - 5,
        { align: 'right' }
      );
    }
  });

  return doc;
};

/**
 * Download PDF file
 */
export const downloadCustomersPDF = (customers, shop = null, filename = null) => {
  const doc = generateCustomersPDF(customers, shop);
  
  if (!doc) {
    return;
  }

  const timestamp = new Date().toISOString().split('T')[0];
  const shopName = shop?.name ? shop.name.replace(/[^a-z0-9]/gi, '_').toLowerCase() : 'all_shops';
  const defaultFilename = `customers_${shopName}_${timestamp}.pdf`;
  
  doc.save(filename || defaultFilename);
};

/**
 * Export customers to PDF
 */
export const exportCustomersPDF = (customers, shop = null) => {
  downloadCustomersPDF(customers, shop);
};

/**
 * Open PDF in new window (preview before download)
 */
export const previewCustomersPDF = (customers, shop = null) => {
  const doc = generateCustomersPDF(customers, shop);
  
  if (!doc) {
    return;
  }

  // Open PDF in new window
  window.open(doc.output('bloburl'), '_blank');
};
