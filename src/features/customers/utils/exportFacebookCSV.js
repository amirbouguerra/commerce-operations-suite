/**
 * Facebook Lookalike Audience CSV Export
 * Exports customer data in Facebook-compatible format with SHA-256 hashing
 */

/**
 * SHA-256 hash function
 */
async function sha256(message) {
  const msgBuffer = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return hashHex;
}

/**
 * Normalize and format data for Facebook
 */
const normalizeForFacebook = {
  email: (email) => {
    if (!email) return '';
    return email.toLowerCase().trim();
  },
  
  phone: (phone) => {
    if (!phone) return '';
    // Remove all non-digit characters
    let cleaned = phone.replace(/\D/g, '');
    // Ensure it has country code (assuming +216 for Tunisia if starts with 2)
    if (!cleaned.startsWith('216') && cleaned.length === 8) {
      cleaned = '216' + cleaned;
    }
    return cleaned;
  },
  
  name: (name) => {
    if (!name) return '';
    return name.toLowerCase().trim().replace(/\s+/g, '');
  },
  
  dob: (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`; // YYYYMMDD
  },
  
  gender: (gender) => {
    if (!gender) return '';
    return gender.toLowerCase().charAt(0); // m or f
  },
  
  location: (location) => {
    if (!location) return '';
    return location.toLowerCase().trim().replace(/\s+/g, '');
  },
  
  country: (country) => {
    if (!country) return '';
    // Convert to 2-letter country code if needed
    const countryMap = {
      'tunisia': 'tn',
      'algeria': 'dz',
      'libya': 'ly',
      'morocco': 'ma',
      'egypt': 'eg'
    };
    const normalized = country.toLowerCase().trim();
    return countryMap[normalized] || normalized.substring(0, 2);
  }
};

/**
 * Generate Facebook Lookalike Audience CSV
 */
export const generateFacebookCSV = async (customers, options = {}) => {
  if (!customers || customers.length === 0) {
    return '';
  }

  const { hashData = true } = options;

  // Facebook CSV headers
  const headers = ['email', 'phone', 'fn', 'ln', 'dob', 'ge', 'ct', 'st', 'zip', 'country'];
  
  let csv = headers.join(',') + '\n';

  // Process each customer
  for (const customer of customers) {
    const data = {
      email: normalizeForFacebook.email(customer.email),
      phone: normalizeForFacebook.phone(customer.phone),
      fn: normalizeForFacebook.name(customer.first_name),
      ln: normalizeForFacebook.name(customer.last_name),
      dob: normalizeForFacebook.dob(customer.date_of_birth),
      ge: normalizeForFacebook.gender(customer.gender),
      ct: normalizeForFacebook.location(customer.city),
      st: normalizeForFacebook.location(customer.state),
      zip: customer.postal_code || '',
      country: normalizeForFacebook.country(customer.country)
    };

    // Hash data if required (Facebook requires SHA-256)
    if (hashData) {
      const row = [];
      for (const header of headers) {
        const value = data[header];
        if (value) {
          const hashed = await sha256(value);
          row.push(hashed);
        } else {
          row.push('');
        }
      }
      csv += row.join(',') + '\n';
    } else {
      // Plain text (Facebook can hash on upload)
      csv += headers.map(h => data[h] || '').join(',') + '\n';
    }
  }

  return csv;
};

/**
 * Download Facebook CSV
 */
export const downloadFacebookCSV = async (customers, filename = 'facebook_audience.csv', options = {}) => {
  const csv = await generateFacebookCSV(customers, options);
  
  if (!csv) {
    console.error('No data to export');
    return;
  }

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
 * Export customers for Facebook Lookalike Audience
 */
export const exportFacebookCSV = async (customers, shop = null, options = {}) => {
  const timestamp = new Date().toISOString().split('T')[0];
  const shopName = shop?.name ? shop.name.replace(/[^a-z0-9]/gi, '_').toLowerCase() : 'all_shops';
  const hashSuffix = options.hashData !== false ? '_hashed' : '';
  const filename = `facebook_audience_${shopName}_${timestamp}${hashSuffix}.csv`;
  
  await downloadFacebookCSV(customers, filename, options);
};
