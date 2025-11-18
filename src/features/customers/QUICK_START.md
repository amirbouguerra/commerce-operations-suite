# Quick Start Guide - Customers Export Feature

Get up and running with the customers export system in 5 minutes!

## ⚡ Quick Setup

### 1. Backend is Ready ✅
The backend route has already been added to `server.js`. Just start your server:

```bash
cd backend
node server.js
```

The following endpoints are now available:
- `GET /api/customers` - List customers
- `GET /api/customers/export` - Export customers
- `GET /api/customers/:id` - Get customer details
- `GET /api/customers/stats/summary` - Get statistics

### 2. Dependencies Installed ✅
```bash
npm install jspdf jspdf-autotable  # Already done!
```

### 3. Use the Component

**Option A: Simple Usage**
```jsx
import { CustomersList } from './features/customers';

function CustomersPage() {
  return <CustomersList />;
}
```

**Option B: With Shop Data**
```jsx
import { CustomersList } from './features/customers';

function CustomersPage() {
  const shopData = {
    name: 'VitC Shop',
    street_address: '123 Avenue Habib Bourguiba',
    city: 'Tunis',
    state: 'Tunis',
    country: 'Tunisia',
    phone: '+216 71 123 456',
    email: 'contact@vitcshop.tn'
  };

  return <CustomersList shopData={shopData} />;
}
```

## 🎯 Test It Out

### 1. Create a Test Page

Create `src/pages/CustomersPage.jsx`:

```jsx
import React from 'react';
import { CustomersList } from '../features/customers';

export default function CustomersPage() {
  // Get shop data from localStorage or context
  const shopDataStr = localStorage.getItem('currentShopData');
  const shopData = shopDataStr ? JSON.parse(shopDataStr) : null;

  return (
    <div style={{ padding: '20px' }}>
      <CustomersList shopData={shopData} />
    </div>
  );
}
```

### 2. Add Route (if using React Router)

In your `App.jsx` or routes file:

```jsx
import CustomersPage from './pages/CustomersPage';

// Inside your Routes:
<Route path="/customers" element={<CustomersPage />} />
```

### 3. Add Navigation Link

```jsx
<nav>
  <a href="/customers">
    <i className="fa fa-users"></i>
    Customers
  </a>
</nav>
```

## 🧪 Test the Exports

### 1. Make Sure You Have Customer Data

Run this in MySQL to check:
```sql
SELECT COUNT(*) FROM customers;
```

If you have 0 customers, add some test data:
```sql
INSERT INTO customers (name, first_name, last_name, email, phone, status) VALUES
('Ahmed Ben Ali', 'Ahmed', 'Ben Ali', 'ahmed@email.tn', '+216 98 123 456', 'active'),
('Fatma Trabelsi', 'Fatma', 'Trabelsi', 'fatma@email.tn', '+216 55 234 567', 'active'),
('Mohamed Jebali', 'Mohamed', 'Jebali', 'mohamed@email.tn', '+216 22 345 678', 'active');
```

### 2. Test Each Export Button

1. **Navigate** to `/customers`
2. **Select** some customers using checkboxes
3. **Click each button**:
   - ✅ **Export CSV** → File downloads
   - ✅ **Facebook CSV** → File downloads (hashed)
   - ✅ **Print** → Print window opens
   - ✅ **Save PDF** → PDF downloads

### 3. Verify Output

**CSV**: Open in Excel/Google Sheets
```
ID,Name,First Name,Last Name,Email,Phone,Date of Birth,Gender,City,State,Country,Postal Code,Status,Created At
1,Ahmed Ben Ali,Ahmed,Ben Ali,ahmed@email.tn,+216 98 123 456,,,,,,,active,Nov 18, 2025
```

**Facebook CSV**: Open in text editor (will show hashed values)
```
email,phone,fn,ln,dob,ge,ct,st,zip,country
a3f8d9e2...,b7c1e4f3...,c8d2f5a1...,d9e3a6b2...,,,,,
```

**PDF**: Should have:
- Company header
- Summary statistics
- Professional table
- Page numbers

**Print**: Should open browser print dialog with landscape layout

## 🎨 Customization

### Change Button Colors

Edit `src/features/customers/styles/CustomersList.css`:

```css
.btn-csv {
  background: #your-color;
}

.btn-facebook {
  background: #your-color;
}
```

### Add More Columns to Table

Edit `src/features/customers/components/CustomersList.jsx`:

```jsx
// In the table header:
<th className="col-gender">Gender</th>

// In the table body:
<td className="col-gender">{customer.gender || '-'}</td>
```

### Modify Export Filenames

Edit the respective utility file:

```javascript
// exportCustomersCSV.js
const filename = `my_customers_${timestamp}.csv`;

// exportFacebookCSV.js
const filename = `fb_audience_${timestamp}.csv`;

// exportCustomersPDF.js
const filename = `customers_report_${timestamp}.pdf`;
```

## 🔥 Advanced Usage

### Use Export Functions Directly

```jsx
import {
  exportCustomersCSV,
  exportFacebookCSV,
  printCustomers,
  exportCustomersPDF
} from './features/customers/utils';

// In your component:
const handleExport = async () => {
  const customers = await fetchCustomers();
  
  // Standard CSV
  exportCustomersCSV(customers);
  
  // Facebook CSV with hashing
  await exportFacebookCSV(customers, null, { hashData: true });
  
  // Print
  printCustomers(customers);
  
  // PDF
  exportCustomersPDF(customers);
};
```

### Fetch from API Directly

```jsx
// Get all customers
const response = await fetch('/api/customers?limit=100');
const data = await response.json();
console.log(data.data); // Array of customers

// Search
const response = await fetch('/api/customers?search=ahmed&status=active');

// Export specific IDs
const response = await fetch('/api/customers/export?ids=1,2,3,4,5');

// Get stats
const response = await fetch('/api/customers/stats/summary');
console.log(data.data); // { total: 100, active: 95, ... }
```

## 📱 Responsive Design

The component is fully responsive:
- **Desktop**: Full layout with horizontal bulk actions
- **Tablet**: Stacked actions, scrollable table
- **Mobile**: Vertical layout, simplified view

Test on different screen sizes!

## 🐛 Troubleshooting

**Customers not loading?**
```bash
# Check backend is running
curl http://localhost:5000/api/customers

# Check database
mysql -u root seller_portal -e "SELECT COUNT(*) FROM customers;"
```

**Print window not opening?**
- Allow popups in browser settings
- Check browser console for errors

**PDF not generating?**
```bash
# Verify jsPDF is installed
npm list jspdf

# Should show:
# jspdf@2.5.2
# jspdf-autotable@3.8.4
```

**Facebook CSV not hashing?**
- Requires HTTPS in production (Web Crypto API)
- Works on localhost in development

## ✅ You're Done!

You now have a fully functional customer export system with:
- ✅ 4 export formats
- ✅ Selection system
- ✅ Professional styling
- ✅ Complete documentation

**Start exporting!** 🚀
