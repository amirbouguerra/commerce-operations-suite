// Authentication System Subdomain Test Script
const fetch = require('node-fetch');
const readline = require('readline');

// Create readline interface for user interaction
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Base URLs for testing
const BASE_URLS = {
  api: 'http://localhost:5000',
  staff: 'http://staff.localhost:5173',
  admin: 'http://admin.localhost:5173',
  sa: 'http://sa.localhost:5173',
};

// Test credentials
const TEST_CREDENTIALS = {
  staff: { email: 'test@example.com', password: 'password' },
  admin: { email: 'admin@example.com', password: 'password' },
  superAdmin: { email: 'superadmin@example.com', password: 'password' }
};

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

/**
 * Print a formatted message
 */
function printMessage(message, color = colors.reset, indent = 0) {
  const indentStr = ' '.repeat(indent);
  console.log(`${indentStr}${color}${message}${colors.reset}`);
}

/**
 * Print test header
 */
function printTestHeader(title) {
  console.log('\n' + '='.repeat(80));
  console.log(`${colors.cyan}${title}${colors.reset}`);
  console.log('='.repeat(80));
}

/**
 * Test subdomain detection
 */
async function testSubdomainDetection() {
  printTestHeader('TESTING SUBDOMAIN DETECTION');
  
  const endpoints = [
    `${BASE_URLS.api}/api/debug/subdomain`,
    `${BASE_URLS.staff}/api/debug/subdomain`,
    `${BASE_URLS.admin}/api/debug/subdomain`,
    `${BASE_URLS.sa}/api/debug/subdomain`,
  ];
  
  for (const endpoint of endpoints) {
    try {
      printMessage(`Testing: ${endpoint}`, colors.yellow);
      
      const response = await fetch(endpoint, {
        headers: {
          'Accept': 'application/json'
        }
      });
      
      const data = await response.json();
      
      if (response.ok) {
        printMessage('✓ Success', colors.green, 2);
        printMessage('Detected Subdomain: ' + (data.detectedSubdomain || 'None'), colors.blue, 4);
        printMessage('Host Header: ' + (data.requestHeaders?.host || 'None'), colors.blue, 4);
        printMessage('Origin Header: ' + (data.requestHeaders?.origin || 'None'), colors.blue, 4);
      } else {
        printMessage('✗ Failed', colors.red, 2);
        printMessage(`Status: ${response.status} ${response.statusText}`, colors.red, 4);
      }
    } catch (error) {
      printMessage('✗ Error: ' + error.message, colors.red, 2);
    }
  }
}

/**
 * Test login functionality
 */
async function testLogin(subdomain, credentials, expectedRole) {
  printTestHeader(`TESTING LOGIN: ${expectedRole} on ${subdomain}`);
  
  try {
    const loginEndpoint = `${BASE_URLS[subdomain]}/api/login`;
    printMessage(`Sending login request to: ${loginEndpoint}`, colors.yellow);
    
    const response = await fetch(loginEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(credentials)
    });
    
    const data = await response.json();
    
    if (response.ok && data.token) {
      printMessage('✓ Login successful', colors.green, 2);
      printMessage(`User role: ${data.role}`, colors.blue, 4);
      printMessage(`User ID: ${data.userId}`, colors.blue, 4);
      printMessage('Token received: ' + data.token.substring(0, 20) + '...', colors.blue, 4);
      return { success: true, token: data.token };
    } else {
      printMessage('✗ Login failed', colors.red, 2);
      printMessage(`Status: ${response.status}`, colors.red, 4);
      printMessage(`Error: ${data.error || 'Unknown error'}`, colors.red, 4);
      if (data.details) {
        printMessage('Details:', colors.red, 4);
        Object.entries(data.details).forEach(([key, value]) => {
          printMessage(`${key}: ${value}`, colors.red, 6);
        });
      }
      return { success: false, error: data.error };
    }
  } catch (error) {
    printMessage('✗ Error: ' + error.message, colors.red, 2);
    return { success: false, error: error.message };
  }
}

/**
 * Run all tests
 */
async function runAllTests() {
  printMessage('Starting Authentication System Tests...', colors.cyan);
  
  // Test subdomain detection
  await testSubdomainDetection();
  
  // Test logins on correct subdomains
  await testLogin('staff', TEST_CREDENTIALS.staff, 'staff');
  await testLogin('admin', TEST_CREDENTIALS.admin, 'admin');
  await testLogin('sa', TEST_CREDENTIALS.superAdmin, 'super_admin');
  
  // Test logins on incorrect subdomains
  printMessage('\nTesting incorrect subdomain scenarios (these should fail):', colors.yellow);
  await testLogin('admin', TEST_CREDENTIALS.staff, 'staff');
  await testLogin('sa', TEST_CREDENTIALS.admin, 'admin');
  await testLogin('staff', TEST_CREDENTIALS.superAdmin, 'super_admin');
  
  printTestHeader('TESTS COMPLETED');
  
  // Close the readline interface
  rl.close();
}

// Allow running specific tests
const args = process.argv.slice(2);
if (args.length > 0) {
  const testName = args[0];
  
  switch(testName) {
    case 'subdomain':
      testSubdomainDetection().then(() => rl.close());
      break;
    case 'staff':
      testLogin('staff', TEST_CREDENTIALS.staff, 'staff').then(() => rl.close());
      break;
    case 'admin':
      testLogin('admin', TEST_CREDENTIALS.admin, 'admin').then(() => rl.close());
      break;
    case 'sa':
      testLogin('sa', TEST_CREDENTIALS.superAdmin, 'super_admin').then(() => rl.close());
      break;
    default:
      printMessage(`Unknown test: ${testName}`, colors.red);
      rl.close();
  }
} else {
  // Run all tests
  runAllTests();
}