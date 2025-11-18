/**
 * Example Usage - Customers Feature
 * How to integrate the customers module into your application
 */

import React from 'react';
import { CustomersList } from '@/features/customers';

/**
 * EXAMPLE 1: Basic Usage
 * Simple customers page with all export functionality
 */
export function CustomersPage() {
  // Get shop data from your context/state
  const shopData = {
    name: 'My Shop',
    street_address: '123 Main St',
    city: 'Tunis',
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

/**
 * EXAMPLE 2: With Shop Context
 * Using shop context to get current shop data
 */
import { useShop } from '@/context/ShopContext';

export function CustomersPageWithContext() {
  const { currentShop } = useShop();

  return (
    <div className="page-container">
      <CustomersList shopData={currentShop} />
    </div>
  );
}

/**
 * EXAMPLE 3: Custom Export Buttons
 * Using export utilities directly in your own component
 */
import { useState, useEffect } from 'react';
import {
  exportCustomersCSV,
  exportFacebookCSV,
  printCustomers,
  exportCustomersPDF
} from '@/features/customers/utils';

export function CustomExportComponent() {
  const [customers, setCustomers] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);

  useEffect(() => {
    // Fetch customers from API
    fetch('/api/customers?limit=1000')
      .then(res => res.json())
      .then(data => setCustomers(data.data));
  }, []);

  const handleCSVExport = () => {
    const selected = customers.filter(c => selectedIds.includes(c.id));
    exportCustomersCSV(selected);
  };

  const handleFacebookExport = async () => {
    const selected = customers.filter(c => selectedIds.includes(c.id));
    await exportFacebookCSV(selected, null, { hashData: true });
  };

  const handlePrint = () => {
    const selected = customers.filter(c => selectedIds.includes(c.id));
    printCustomers(selected);
  };

  const handlePDFExport = () => {
    const selected = customers.filter(c => selectedIds.includes(c.id));
    exportCustomersPDF(selected);
  };

  return (
    <div>
      <h2>Custom Export Interface</h2>
      <div className="export-buttons">
        <button onClick={handleCSVExport}>Export CSV</button>
        <button onClick={handleFacebookExport}>Export Facebook CSV</button>
        <button onClick={handlePrint}>Print</button>
        <button onClick={handlePDFExport}>Save PDF</button>
      </div>
      {/* Your custom customer display */}
    </div>
  );
}

/**
 * EXAMPLE 4: API Usage
 * Fetching customers from backend
 */
export async function fetchCustomersExamples() {
  // Get all customers
  const response1 = await fetch('/api/customers?limit=100&offset=0');
  const data1 = await response1.json();
  console.log('All customers:', data1.data);

  // Search customers
  const response2 = await fetch('/api/customers?search=john&status=active');
  const data2 = await response2.json();
  console.log('Search results:', data2.data);

  // Get specific customers for export
  const response3 = await fetch('/api/customers/export?ids=1,2,3,4,5');
  const data3 = await response3.json();
  console.log('Export data:', data3.data);

  // Get single customer
  const response4 = await fetch('/api/customers/123');
  const data4 = await response4.json();
  console.log('Customer detail:', data4.data);

  // Get statistics
  const response5 = await fetch('/api/customers/stats/summary');
  const data5 = await response5.json();
  console.log('Stats:', data5.data);
  // { total: 100, active: 95, blocked: 5, withEmail: 90, withPhone: 98, ... }
}

/**
 * EXAMPLE 5: Facebook CSV Options
 * Different options for Facebook export
 */
export async function facebookExportExamples(customers) {
  // Export with hashing (recommended)
  await exportFacebookCSV(customers, null, { hashData: true });

  // Export without hashing (Facebook will hash on upload)
  await exportFacebookCSV(customers, null, { hashData: false });

  // Export with shop data
  const shop = { name: 'My Shop', city: 'Tunis' };
  await exportFacebookCSV(customers, shop, { hashData: true });
}

/**
 * EXAMPLE 6: Integrating into Existing Routes
 * Add to your React Router setup
 */
import { Routes, Route } from 'react-router-dom';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/dashboard/customers" element={<CustomersPage />} />
      {/* Other routes */}
    </Routes>
  );
}

/**
 * EXAMPLE 7: Adding to Navigation Menu
 */
export function NavigationMenu() {
  return (
    <nav>
      <a href="/dashboard/customers">
        <i className="fa fa-users"></i>
        Customers
      </a>
      {/* Other menu items */}
    </nav>
  );
}
