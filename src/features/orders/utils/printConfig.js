/**
 * Print Configuration Module
 * Configure company information and print settings
 */

export const printConfig = {
  company: {
    name: 'Your Company Name',
    address: '123 Business Street',
    city: 'City, State, ZIP Code',
    phone: '(123) 456-7890',
    email: 'info@company.com',
    website: 'www.company.com',
    taxId: 'TAX-123456789', // Optional
    logo: null, // Path to logo image if available
  },

  invoice: {
    currency: 'DZD',
    currencyPosition: 'after', // 'before' or 'after'
    decimalPlaces: 2,
    dateFormat: {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }
  },

  print: {
    pageSize: 'A4',
    margin: '20mm',
    showLogo: false,
    showTaxId: false,
    showWebsite: false,
    footerText: 'Thank you for your business!',
    footerSubtext: 'This is a computer-generated document. No signature required.'
  },

  colors: {
    primary: '#333333',
    secondary: '#666666',
    accent: '#1890ff',
    success: '#52c41a',
    warning: '#fa8c16',
    danger: '#f5222d',
  }
};

/**
 * Update print configuration
 * @param {Object} updates - Configuration updates
 */
export const updatePrintConfig = (updates) => {
  Object.assign(printConfig, updates);
};

/**
 * Get formatted company info
 * @returns {Object} Formatted company information
 */
export const getCompanyInfo = () => {
  return printConfig.company;
};

/**
 * Get print settings
 * @returns {Object} Print settings
 */
export const getPrintSettings = () => {
  return printConfig.print;
};
