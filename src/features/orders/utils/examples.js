/**
 * Order Print Module - Usage Examples
 * 
 * This file demonstrates various ways to use the print functionality
 */

import { 
  printOrder, 
  downloadOrderPDF,
  updatePrintConfig,
  printConfig 
} from '@/features/orders';

// ============================================
// Example 1: Basic Print Usage
// ============================================

const basicPrintExample = (order) => {
  // Simple print - uses default configuration
  printOrder(order);
};

// ============================================
// Example 2: Configure Before Printing
// ============================================

const configuredPrintExample = (order) => {
  // Update configuration first
  updatePrintConfig({
    company: {
      name: 'ACME Corporation',
      address: '123 Business Ave',
      city: 'Algiers, Algeria',
      phone: '+213 21 123 456',
      email: 'sales@acme.dz',
      website: 'www.acme.dz',
      taxId: 'NIF-123456789'
    },
    invoice: {
      currency: 'DZD',
      currencyPosition: 'after',
      decimalPlaces: 2
    },
    print: {
      showWebsite: true,
      showTaxId: true,
      footerText: 'شكرا لتعاملكم معنا - Thank you for your business!',
      footerSubtext: 'للإستفسارات: 021-123-456 | For inquiries: info@acme.dz'
    }
  });

  // Then print
  printOrder(order);
};

// ============================================
// Example 3: Print with PDF Download Prompt
// ============================================

const printWithPDFPrompt = (order) => {
  downloadOrderPDF(order);
  // This will open print dialog and show instructions to save as PDF
};

// ============================================
// Example 4: React Component Integration
// ============================================

import React from 'react';

const OrderActionsComponent = ({ order }) => {
  const handlePrint = () => {
    printOrder(order);
  };

  const handleDownloadPDF = () => {
    downloadOrderPDF(order);
  };

  return (
    <div className="order-actions">
      <button onClick={handlePrint}>
        <i className="fa fa-print"></i> Print Invoice
      </button>
      <button onClick={handleDownloadPDF}>
        <i className="fa fa-file-pdf-o"></i> Download PDF
      </button>
    </div>
  );
};

// ============================================
// Example 5: Batch Printing (Custom Implementation)
// ============================================

const batchPrintOrders = async (orderIds) => {
  // Fetch orders from API
  const orders = await Promise.all(
    orderIds.map(id => fetch(`/api/orders/${id}`).then(res => res.json()))
  );

  // Print each order with a delay
  for (let i = 0; i < orders.length; i++) {
    setTimeout(() => {
      printOrder(orders[i]);
    }, i * 1000); // 1 second delay between prints
  }
};

// ============================================
// Example 6: Conditional Configuration
// ============================================

const printWithDynamicConfig = (order, language = 'en') => {
  const configs = {
    en: {
      footerText: 'Thank you for your business!',
      footerSubtext: 'This is a computer-generated document.'
    },
    ar: {
      footerText: 'شكرا لتعاملكم معنا',
      footerSubtext: 'هذه وثيقة إلكترونية'
    },
    fr: {
      footerText: 'Merci pour votre confiance!',
      footerSubtext: 'Document généré automatiquement.'
    }
  };

  updatePrintConfig({
    print: configs[language] || configs.en
  });

  printOrder(order);
};

// ============================================
// Example 7: Print Order from Dashboard
// ============================================

const OrdersDashboardExample = () => {
  const [selectedOrder, setSelectedOrder] = React.useState(null);

  const handlePrintFromList = async (orderId) => {
    // Fetch full order details if needed
    const response = await fetch(`/api/orders/${orderId}`);
    const order = await response.json();
    
    // Print
    printOrder(order);
  };

  return (
    <div>
      <button onClick={() => handlePrintFromList('ORD-001')}>
        Print Order
      </button>
    </div>
  );
};

// ============================================
// Example 8: Custom Company Info per Seller
// ============================================

const printOrderForSeller = (order, sellerInfo) => {
  // Update config with seller-specific information
  updatePrintConfig({
    company: {
      name: sellerInfo.businessName,
      address: sellerInfo.address,
      city: sellerInfo.city,
      phone: sellerInfo.phone,
      email: sellerInfo.email,
      taxId: sellerInfo.taxId
    }
  });

  printOrder(order);
};

// ============================================
// Example 9: Print Preview (Modal)
// ============================================

const PrintPreviewModal = ({ order, onClose }) => {
  const [previewHTML, setPreviewHTML] = React.useState('');

  React.useEffect(() => {
    // Generate HTML for preview
    import('../utils/printOrder').then(({ generateOrderPrintHTML }) => {
      const html = generateOrderPrintHTML(order);
      setPreviewHTML(html);
    });
  }, [order]);

  const handlePrint = () => {
    printOrder(order);
    onClose();
  };

  return (
    <div className="print-preview-modal">
      <div className="preview-content">
        <iframe srcDoc={previewHTML} title="Print Preview" />
      </div>
      <div className="preview-actions">
        <button onClick={handlePrint}>Print</button>
        <button onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
};

// ============================================
// Example 10: Error Handling
// ============================================

const printOrderWithErrorHandling = (order) => {
  try {
    // Validate order data
    if (!order || !order.order_number) {
      throw new Error('Invalid order data');
    }

    if (!order.items || order.items.length === 0) {
      console.warn('Order has no items');
    }

    // Attempt to print
    printOrder(order);

  } catch (error) {
    console.error('Print failed:', error);
    alert('Failed to print order. Please try again.');
  }
};

// Export examples for testing
export {
  basicPrintExample,
  configuredPrintExample,
  printWithPDFPrompt,
  OrderActionsComponent,
  batchPrintOrders,
  printWithDynamicConfig,
  OrdersDashboardExample,
  printOrderForSeller,
  PrintPreviewModal,
  printOrderWithErrorHandling
};
