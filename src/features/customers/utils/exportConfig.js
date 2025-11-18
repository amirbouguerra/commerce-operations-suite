/**
 * Export Configuration
 * Shared configuration for customer exports
 */

export const exportConfig = {
  company: {
    name: 'Your Company Name',
    address: 'Company Address',
    phone: 'Company Phone',
    email: 'company@email.com',
    logo: null // Can be set dynamically
  },
  
  pdf: {
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    margins: {
      top: 10,
      right: 10,
      bottom: 10,
      left: 10
    }
  },
  
  csv: {
    delimiter: ',',
    linebreak: '\n',
    encoding: 'utf-8'
  },
  
  facebook: {
    // Facebook Customer Audience fields mapping
    fields: [
      { key: 'email', label: 'Email', hash: true },
      { key: 'phone', label: 'Phone', hash: true },
      { key: 'fn', label: 'First Name', hash: true },
      { key: 'ln', label: 'Last Name', hash: true },
      { key: 'dob', label: 'Date of Birth', hash: true },
      { key: 'ge', label: 'Gender', hash: true },
      { key: 'ct', label: 'City', hash: true },
      { key: 'st', label: 'State', hash: true },
      { key: 'zip', label: 'Zip', hash: true },
      { key: 'country', label: 'Country', hash: true }
    ],
    // SHA-256 hashing is required by Facebook
    hashAlgorithm: 'SHA-256',
    // Format specs
    phoneFormat: 'E.164', // International format with country code
    dateFormat: 'YYYYMMDD',
    genderFormat: 'lowercase' // m/f
  }
};

/**
 * Get company info from shop data or use defaults
 */
export const getCompanyInfo = (shopData = null) => {
  if (shopData) {
    return {
      name: shopData.name || exportConfig.company.name,
      address: [shopData.street_address, shopData.city, shopData.state, shopData.country]
        .filter(Boolean)
        .join(', ') || exportConfig.company.address,
      phone: shopData.phone || exportConfig.company.phone,
      email: shopData.email || exportConfig.company.email,
      logo: shopData.logo || exportConfig.company.logo
    };
  }
  return exportConfig.company;
};
