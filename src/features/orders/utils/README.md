# Order Print Module

## Overview
Modular print utility for generating A4-formatted printable invoices for orders.

## Architecture

```
src/features/orders/
├── utils/
│   ├── printOrder.js      # Core print functionality
│   ├── printConfig.js     # Configuration settings
│   └── index.js           # Utility exports
├── components/
│   ├── OrderDetails.jsx   # Uses print functionality
│   └── EditOrder.jsx      # Uses print functionality
└── index.js               # Main feature exports
```

## Usage

### Basic Usage

```javascript
import { printOrder } from '@/features/orders';

// Print an order
const handlePrint = () => {
  printOrder(orderData);
};
```

### In Components

```javascript
import { printOrder } from '../utils';

const OrderDetails = ({ order }) => {
  const handlePrint = () => {
    printOrder(order);
  };

  return (
    <button onClick={handlePrint}>
      <i className="fa fa-print"></i> Print Order
    </button>
  );
};
```

## Configuration

### Default Configuration

The print module uses a centralized configuration in `printConfig.js`:

```javascript
import { printConfig, updatePrintConfig } from '@/features/orders';

// View current config
console.log(printConfig);

// Update company information
updatePrintConfig({
  company: {
    name: 'My Company',
    address: '456 New Street',
    city: 'New City, NC 12345',
    phone: '(555) 123-4567',
    email: 'hello@mycompany.com',
    website: 'www.mycompany.com',
    taxId: 'TAX-987654321'
  }
});
```

### Configuration Options

#### Company Information
- `name` - Company name
- `address` - Street address
- `city` - City, state, zip
- `phone` - Contact phone
- `email` - Contact email
- `website` - Company website (optional)
- `taxId` - Tax ID number (optional)
- `logo` - Path to logo image (optional, future feature)

#### Invoice Settings
- `currency` - Currency symbol/code (default: 'DZD')
- `currencyPosition` - 'before' or 'after' (default: 'after')
- `decimalPlaces` - Number of decimal places (default: 2)
- `dateFormat` - Date formatting options

#### Print Settings
- `pageSize` - Paper size (default: 'A4')
- `margin` - Page margins (default: '20mm')
- `showLogo` - Display logo (default: false)
- `showTaxId` - Display tax ID (default: false)
- `showWebsite` - Display website (default: false)
- `footerText` - Footer main text
- `footerSubtext` - Footer secondary text

## Functions

### `printOrder(order)`
Opens a new window with the formatted invoice and triggers print dialog.

**Parameters:**
- `order` (Object) - Order data object

**Example:**
```javascript
printOrder({
  order_number: 'ORD-001',
  customer_name: 'John Doe',
  items: [...],
  // ... other order data
});
```

### `generateOrderPrintHTML(order)`
Generates HTML string for printing (used internally by printOrder).

**Parameters:**
- `order` (Object) - Order data object

**Returns:**
- `string` - HTML content

### `downloadOrderPDF(order)`
Triggers print dialog with instructions to save as PDF.

**Parameters:**
- `order` (Object) - Order data object

## Features

### A4 Format
- Standard A4 paper size (210mm × 297mm)
- 20mm margins
- Professional layout

### Responsive Design
- Optimized for printing
- Clean, readable typography
- Proper page breaks

### Customizable
- Company information
- Currency formatting
- Date formatting
- Footer text
- Colors and branding

### Print-Optimized CSS
- `@page` rules for paper size
- `print-color-adjust: exact` for accurate colors
- No unnecessary elements in print view
- Proper table formatting

## Order Data Structure

The print module expects order data in this format:

```javascript
{
  order_number: 'ORD-001',
  shopify_order_number: '1001', // Optional
  order_date: '2025-11-18T10:30:00',
  status: 'confirmed',
  customer_name: 'John Doe',
  customer_email: 'john@example.com',
  customer_phone: '+1234567890',
  address_line1: '123 Main St',
  address_line2: 'Apt 4', // Optional
  city: 'New York',
  state: 'NY',
  postal_code: '10001',
  country: 'USA',
  items: [
    {
      product_name: 'Product Name',
      sku: 'SKU-001',
      quantity: 2,
      price: 99.99
    }
  ],
  subtotal: 199.98,
  shipping_fee: 10.00,
  total_amount: 209.98,
  notes: 'Special instructions' // Optional
}
```

## Customization Examples

### Change Currency

```javascript
import { updatePrintConfig } from '@/features/orders';

updatePrintConfig({
  invoice: {
    currency: 'USD',
    currencyPosition: 'before', // $100.00 instead of 100.00 USD
    decimalPlaces: 2
  }
});
```

### Customize Footer

```javascript
updatePrintConfig({
  print: {
    footerText: 'Thank you for shopping with us!',
    footerSubtext: 'For support, contact: support@company.com'
  }
});
```

### Enable Optional Fields

```javascript
updatePrintConfig({
  print: {
    showWebsite: true,
    showTaxId: true
  }
});
```

## Browser Compatibility

- ✅ Chrome/Edge (Chromium)
- ✅ Firefox
- ✅ Safari
- ✅ All modern browsers with print support

## Future Enhancements

- [ ] Logo image support
- [ ] Multiple currency support with conversion
- [ ] QR code for order tracking
- [ ] Barcode generation
- [ ] Email invoice functionality
- [ ] Server-side PDF generation
- [ ] Custom templates
- [ ] Multi-language support
- [ ] Batch printing multiple orders

## Troubleshooting

### Print window doesn't open
- Check browser popup blocker settings
- Allow popups for your domain

### Incorrect formatting
- Verify order data structure matches expected format
- Check browser print settings (margins, scaling)

### Colors not printing
- Enable "Background graphics" in print settings
- Use `print-color-adjust: exact` CSS (already included)

## Support

For issues or questions about the print module, refer to the main documentation or contact the development team.
