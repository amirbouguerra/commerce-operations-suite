# Customer Export Utilities

This module provides comprehensive export functionality for customer data in multiple formats.

## Features

- **CSV Export**: Standard CSV format for all customer data
- **Facebook CSV**: Facebook Lookalike Audience compatible format with SHA-256 hashing
- **Print**: Landscape A4 table format for printing
- **PDF Export**: Professional PDF reports with jsPDF

## Usage

### Standard CSV Export

```javascript
import { exportCustomersCSV } from '@/features/customers/utils';

// Export selected customers
exportCustomersCSV(selectedCustomers, shopData);
```

### Facebook Lookalike Audience CSV

```javascript
import { exportFacebookCSV } from '@/features/customers/utils';

// Export with hashing (default)
await exportFacebookCSV(selectedCustomers, shopData, { hashData: true });

// Export without hashing (Facebook will hash on upload)
await exportFacebookCSV(selectedCustomers, shopData, { hashData: false });
```

### Print Customers Table

```javascript
import { printCustomers } from '@/features/customers/utils';

// Print selected customers
printCustomers(selectedCustomers, shopData);
```

### PDF Export

```javascript
import { exportCustomersPDF, previewCustomersPDF } from '@/features/customers/utils';

// Download PDF
exportCustomersPDF(selectedCustomers, shopData);

// Preview PDF in new window
previewCustomersPDF(selectedCustomers, shopData);
```

## Facebook CSV Format

The Facebook CSV export includes these fields:
- `email` - SHA-256 hashed email
- `phone` - SHA-256 hashed phone (E.164 format)
- `fn` - SHA-256 hashed first name (lowercase, no spaces)
- `ln` - SHA-256 hashed last name (lowercase, no spaces)
- `dob` - SHA-256 hashed date of birth (YYYYMMDD format)
- `ge` - SHA-256 hashed gender (m/f)
- `ct` - SHA-256 hashed city (lowercase, no spaces)
- `st` - SHA-256 hashed state (lowercase, no spaces)
- `zip` - SHA-256 hashed postal code
- `country` - SHA-256 hashed country (2-letter code)

## Data Requirements

### Customer Object Structure

```javascript
{
  id: number,
  name: string,
  first_name: string,
  last_name: string,
  email: string,
  phone: string,
  date_of_birth: string, // ISO date
  gender: 'M' | 'F' | 'Other',
  city: string,
  state: string,
  country: string,
  postal_code: string,
  status: 'active' | 'blocked',
  created_at: string // ISO date
}
```

### Shop Object Structure (Optional)

```javascript
{
  name: string,
  street_address: string,
  city: string,
  state: string,
  country: string,
  phone: string,
  email: string,
  logo: string // URL
}
```

## File Naming Convention

All exports use this naming pattern:
- CSV: `customers_{shop_name}_{date}.csv`
- Facebook CSV: `facebook_audience_{shop_name}_{date}_hashed.csv`
- PDF: `customers_{shop_name}_{date}.pdf`

## Dependencies

- `jspdf` - PDF generation
- `jspdf-autotable` - Table support for PDF
- Native Web Crypto API - SHA-256 hashing for Facebook CSV

## Notes

1. **Print Function**: Opens a new window with print dialog. Ensure popups are allowed.
2. **Facebook CSV**: Hashing is done client-side using Web Crypto API (HTTPS required).
3. **Phone Format**: Automatically converts to E.164 format (assumes +216 Tunisia if missing country code).
4. **PDF**: Supports pagination for large customer lists.
5. **All exports**: Handle missing/null values gracefully with fallbacks to empty strings or dashes.
