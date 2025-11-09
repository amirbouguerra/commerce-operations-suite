// This is a test file to help debug the authentication flow

// Helper to test localStorage handling
export function testLocalStorage() {
  console.log('Testing localStorage functionality...');
  
  try {
    // Test basic localStorage functionality
    localStorage.setItem('test', 'value');
    const value = localStorage.getItem('test');
    console.log('Basic localStorage test:', value === 'value' ? 'PASSED' : 'FAILED');
    localStorage.removeItem('test');
    
    // Test current auth state
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    console.log('Current auth state:');
    console.log('- Token exists:', !!token);
    if (token) console.log('- Token length:', token.length);
    console.log('- User exists:', !!userStr);
    
    if (userStr) {
      try {
        const userData = JSON.parse(userStr);
        console.log('- User data:', userData);
        console.log('- User role:', userData.role);
      } catch (e) {
        console.error('- Failed to parse user data:', e);
      }
    }
    
    return { token, userStr };
  } catch (e) {
    console.error('localStorage test failed:', e);
    return { error: e.message };
  }
}

// Test token parsing
export function testTokenParsing(tokenStr) {
  const token = tokenStr || localStorage.getItem('token');
  
  if (!token) {
    console.log('No token found in localStorage');
    return null;
  }
  
  try {
    // Check if token is in JWT format (header.payload.signature)
    const parts = token.split('.');
    if (parts.length !== 3) {
      console.log('Token is not in valid JWT format');
      return { isValid: false, token };
    }
    
    // Try to decode the payload (middle part)
    try {
      const payload = JSON.parse(atob(parts[1]));
      console.log('Token payload:', payload);
      
      // Check token expiration
      if (payload.exp) {
        const expiryDate = new Date(payload.exp * 1000);
        const now = new Date();
        console.log('Token expires:', expiryDate.toLocaleString());
        console.log('Current time:', now.toLocaleString());
        console.log('Token expired:', expiryDate < now ? 'YES' : 'NO');
      }
      
      return { 
        isValid: true, 
        payload,
        expiresAt: payload.exp ? new Date(payload.exp * 1000) : null
      };
    } catch (e) {
      console.error('Failed to decode token payload:', e);
      return { isValid: false, error: 'Cannot decode payload' };
    }
  } catch (e) {
    console.error('Token test failed:', e);
    return { isValid: false, error: e.message };
  }
}

// Test API request with auth token
export async function testApiWithAuth(endpoint = '/profile') {
  const token = localStorage.getItem('token');
  
  if (!token) {
    console.error('No token found in localStorage');
    return { error: 'No token available' };
  }
  
  try {
    console.log(`Testing API call to ${endpoint} with auth token...`);
    
    const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
    const url = `${baseUrl}/api${endpoint}`;
    
    console.log('Request URL:', url);
    console.log('Using token:', token.substring(0, 10) + '...');
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      credentials: 'include',
      mode: 'cors'
    });
    
    console.log('Response status:', response.status, response.statusText);
    console.log('Response headers:', Object.fromEntries([...response.headers.entries()]));
    
    if (!response.ok) {
      return {
        success: false,
        status: response.status,
        statusText: response.statusText
      };
    }
    
    const data = await response.json();
    console.log('API response data:', data);
    
    return {
      success: true,
      status: response.status,
      data
    };
  } catch (e) {
    console.error('API test failed:', e);
    return { error: e.message };
  }
}

// Test the entire authentication flow
export async function runAuthTests() {
  console.log('===== AUTHENTICATION FLOW TESTS =====');
  
  const storageState = testLocalStorage();
  console.log('\n----- Token Validation -----');
  const tokenInfo = testTokenParsing();
  
  if (tokenInfo?.isValid) {
    console.log('\n----- API Auth Test -----');
    const apiResult = await testApiWithAuth();
    return {
      storageState,
      tokenInfo,
      apiResult
    };
  }
  
  return {
    storageState,
    tokenInfo
  };
}