# Customers Feature Module

A complete modular system for managing and exporting customer data with multiple export formats.

## 📁 Structure

```
src/features/customers/
├── components/
│   ├── CustomersList.jsx         # Main customers list with selection
│   └── index.js
├── styles/
│   └── CustomersList.css          # Complete styling
├── utils/
│   ├── exportConfig.js            # Shared configuration
│   ├── exportCustomersCSV.js      # Standard CSV export
│   ├── exportFacebookCSV.js       # Facebook Lookalike Audience CSV
│   ├── printCustomers.js          # Print table (landscape A4)
│   ├── exportCustomersPDF.js      # PDF generation with jsPDF
│   ├── index.js                   # Central export point
│   └── README.md                  # Utilities documentation
└── index.js                       # Feature module entry point
```

## 🚀 Features

### 1. Customer Selection
- Individual customer selection via checkboxes
- "Select All" functionality
- Visual feedback for selected rows
- Bulk action bar appears when customers are selected

### 2. Export Formats

#### Standard CSV
- All customer data in readable CSV format
- Includes: ID, Name, Email, Phone, Location, Status, Registration Date
- Auto-generates filename: `customers_{shop_name}_{date}.csv`

#### Facebook Lookalike Audience CSV
- Facebook-compatible format with SHA-256 hashing
- Includes: email, phone, fn, ln, dob, ge, ct, st, zip, country
- Data normalization (lowercase, E.164 phone format, YYYYMMDD dates)
- Client-side hashing using Web Crypto API
- Auto-generates filename: `facebook_audience_{shop_name}_{date}_hashed.csv`

#### Print Table
- Landscape A4 format optimized for printing
- Company header with shop information
- Summary statistics (Total, Active, Blocked, With Email, With Phone)
- Professional table layout with alternating row colors
- Prevents duplicate print dialogs

#### PDF Export
- Professional PDF report using jsPDF
- Landscape A4 format with auto-pagination
- Summary statistics dashboard
- Styled table with color-coded status badges
- Page numbers and footer information
- Auto-generates filename: `customers_{shop_name}_{date}.pdf`

### 3. Backend API

#### GET `/api/customers`
Fetch all customers with optional filters
- Query params: `shop_id`, `status`, `search`, `limit`, `offset`
- Returns customers with address data (LEFT JOIN with customer_addresses)
- Includes pagination info

#### GET `/api/customers/export`
Get customers for export with full address data
- Query params: `ids` (comma-separated), `shop_id`, `status`
- Optimized for bulk export operations

#### GET `/api/customers/:id`
Get single customer by ID with address

#### GET `/api/customers/stats/summary`
Get customer statistics
- Returns: total, active, blocked, withEmail, withPhone, thisMonth, thisWeek

## 📦 Installation

1. Install dependencies:
```bash
npm install jspdf jspdf-autotable
```

2. Import the backend route in `server.js`:
```javascript
const customersRoutes = require('./routes/customers');
app.use('/api/customers', customersRoutes);
```

3. Use the component:
```jsx
import { CustomersList } from '@/features/customers';

<CustomersList shopData={currentShop} />
```

## 🎯 Usage Examples

### Basic Implementation
```jsx
import React from 'react';
import { CustomersList } from '@/features/customers';

function CustomersPage() {
  // Get current shop from context/state
  const shopData = {
    name: 'My Shop',
    street_address: '123 Main St',
    city: 'Tunis',
    state: 'Tunis',
    country: 'Tunisia',
    phone: '+216 12 345 678',
    email: 'shop@example.com'
  };

  return (
    <div className="page-container">
      <CustomersList shopData={shopData} />
    </div>
  );
}
```

### Using Export Utilities Directly
```jsx
import { 
  exportCustomersCSV,
  exportFacebookCSV,
  printCustomers,
  exportCustomersPDF
} from '@/features/customers/utils';

// Export CSV
const handleCSVExport = () => {
  exportCustomersCSV(selectedCustomers, shopData);
};

// Export Facebook CSV (with hashing)
const handleFacebookExport = async () => {
  await exportFacebookCSV(selectedCustomers, shopData, { hashData: true });
};

// Print customers
const handlePrint = () => {
  printCustomers(selectedCustomers, shopData);
};

// Export PDF
const handlePDFExport = () => {
  exportCustomersPDF(selectedCustomers, shopData);
};
```

## 🎨 Styling

The module includes complete CSS with:
- Modern gradient bulk actions bar
- Color-coded export buttons (CSV: green, Facebook: blue, Print: gray, PDF: red)
- Responsive design for mobile/tablet
- Hover effects and transitions
- Status badges (active/blocked)
- Loading and error states
- Empty state placeholder

### CSS Custom Properties
```css
--background-primary: Main background color
--text-primary: Primary text color
--text-secondary: Secondary text color
--border-color: Border color
--primary-color: Primary brand color
--hover-bg: Row hover background
--selected-bg: Selected row background
```

## 📊 Data Requirements

### Customer Object
```javascript
{
  id: number,
  name: string,
  first_name: string,
  last_name: string,
  email: string,
  phone: string,
  date_of_birth: string,      // ISO date
  gender: 'M' | 'F' | 'Other',
  status: 'active' | 'blocked',
  city: string,                 // From customer_addresses
  state: string,                // From customer_addresses
  country: string,              // From customer_addresses
  postal_code: string,          // From customer_addresses
  created_at: string           // ISO date
}
```

## 🔒 Facebook CSV Security

The Facebook export uses SHA-256 hashing for privacy:
1. Data is normalized (lowercase, trimmed, formatted)
2. SHA-256 hash computed client-side via Web Crypto API
3. Only hashed values are exported
4. Requires HTTPS in production for Web Crypto API

### Data Normalization Rules
- **Email**: Lowercase, trimmed
- **Phone**: Digits only, E.164 format (+216 country code)
- **Names**: Lowercase, trimmed, no spaces
- **Dates**: YYYYMMDD format
- **Gender**: Single lowercase letter (m/f)
- **Location**: Lowercase, trimmed, no spaces
- **Country**: 2-letter ISO code

## 🧪 Testing

To test the exports:

1. **Start Backend**:
```bash
cd backend
node server.js
```

2. **Start Frontend**:
```bash
npm run dev:staff
```

3. **Navigate to Customers Page** and:
   - Select some customers using checkboxes
   - Click each export button to test:
     - Export CSV → Downloads CSV file
     - Facebook CSV → Downloads hashed CSV (check in text editor)
     - Print → Opens print preview window
     - Save PDF → Downloads PDF file

4. **Verify Output**:
   - CSV: Open in Excel/Sheets, check data formatting
   - Facebook CSV: Open in text editor, verify hashed values
   - PDF: Check layout, pagination, summary stats
   - Print: Verify landscape format, company header

## 🔧 Customization

### Change Export File Names
Edit the filename generation in each export utility:
```javascript
const timestamp = new Date().toISOString().split('T')[0];
const filename = `custom_name_${timestamp}.csv`;
```

### Add Custom Export Format
Create a new file in `utils/` folder:
```javascript
export const exportCustomFormat = (customers, shop) => {
  // Your custom export logic
};
```

### Modify Table Columns
Edit `CustomersList.jsx` to add/remove columns:
```jsx
<th className="col-custom">Custom Column</th>
// ...
<td className="col-custom">{customer.customField}</td>
```

## 📱 Responsive Design

- **Desktop** (>1200px): Full layout with horizontal bulk actions
- **Tablet** (768-1200px): Stacked bulk actions, maintained table
- **Mobile** (<768px): Vertical layout, scrollable table

## ⚡ Performance

- Pagination support (limit/offset)
- Client-side selection state
- Efficient React rendering with keys
- Lazy loading for large datasets
- Optimized SQL queries with JOINs

## 🐛 Troubleshooting

**Print window not opening?**
- Check browser popup blocker settings
- Ensure popups allowed for your domain

**Facebook CSV not hashing?**
- Requires HTTPS in production
- Web Crypto API not available in HTTP

**PDF not generating?**
- Check jsPDF is installed: `npm list jspdf`
- Verify import: `import jsPDF from 'jspdf'`

**No customers loading?**
- Check backend is running on correct port
- Verify API endpoint: `/api/customers`
- Check browser console for errors

## 📝 License

Part of the Commerce Operations Suite project.
