/**
 * Standard CSV Export for Customers
 * Exports customer data in readable CSV format
 */

/**
 * Convert customers data to CSV format
 */
export const generateCustomersCSV = (customers) => {
  if (!customers || customers.length === 0) {
    return '';
  }

  // Define CSV headers
  const headers = [
    'ID',
    'Name',
    'First Name',
    'Last Name',
    'Email',
    'Phone',
    'Date of Birth',
    'Gender',
    'City',
    'State',
    'Country',
    'Postal Code',
    'Status',
    'Created At'
  ];

  // Helper to escape CSV values
  const escapeCSV = (value) => {
    if (value === null || value === undefined) return '';
    const stringValue = String(value);
    // Escape quotes and wrap in quotes if contains comma, quote, or newline
    if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
      return `"${stringValue.replace(/"/g, '""')}"`;
    }
    return stringValue;
  };

  // Helper to format date
  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US');
  };

  // Build CSV content
  let csv = headers.map(escapeCSV).join(',') + '\n';

  customers.forEach(customer => {
    const row = [
      customer.id,
      customer.name,
      customer.first_name || '',
      customer.last_name || '',
      customer.email || '',
      customer.phone || '',
      customer.date_of_birth ? formatDate(customer.date_of_birth) : '',
      customer.gender || '',
      customer.city || '',
      customer.state || '',
      customer.country || '',
      customer.postal_code || '',
      customer.status || 'active',
      formatDate(customer.created_at)
    ];

    csv += row.map(escapeCSV).join(',') + '\n';
  });

  return csv;
};

/**
 * Download CSV file
 */
export const downloadCustomersCSV = (customers, filename = 'customers.csv') => {
  const csv = generateCustomersCSV(customers);
  
  if (!csv) {
    console.error('No data to export');
    return;
  }

  // Create blob and download
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  URL.revokeObjectURL(url);
};

/**
 * Export selected customers to CSV
 */
export const exportCustomersCSV = (customers, shop = null) => {
  const timestamp = new Date().toISOString().split('T')[0];
  const shopName = shop?.name ? shop.name.replace(/[^a-z0-9]/gi, '_').toLowerCase() : 'all_shops';
  const filename = `customers_${shopName}_${timestamp}.csv`;
  
  downloadCustomersCSV(customers, filename);
};
