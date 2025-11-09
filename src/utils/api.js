import { fakeAuthenticate, fakeRegister } from './mockData';

// Helper function to make API calls
export const makeApiCall = async (endpoint, options = {}) => {
  // For development, we'll use direct API calls with mock responses if API is down
  // In real environment, this would connect to your actual API
  const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
  const url = `${baseUrl}/api${endpoint}`;

  // Add current origin as Referer for CORS debugging
  const currentOrigin = window.location.origin;
  const currentHost = window.location.host;
  const currentSubdomain = currentHost.split('.')[0];
  
  // Log the API request for debugging with enhanced subdomain information
  console.log('API Request:', { 
    url, 
    method: options.method || 'GET', 
    origin: currentOrigin,
    host: currentHost,
    subdomain: currentSubdomain,
    options 
  });
  
  // Use real API by default, but switch to mock data if API is unreachable
  let useMockData = false; // Default to using the real API
  
  // Check localStorage for a flag that might have been set due to previous failures
  const useBackupFlag = localStorage.getItem('useBackupApi');
  if (useBackupFlag === 'true') {
    console.warn('Using backup mock data due to previous API connection failures');
    useMockData = true;
  }
  
  // This mock data section is only used as fallback when API is completely unavailable
  if (useMockData && (endpoint === '/login' || endpoint === '/register' || endpoint === '/roles')) {
    console.log('Using mock data for development/testing');
    
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Handle login mock
    if (endpoint === '/login' && options.method === 'POST') {
      const body = JSON.parse(options.body);
      const authResult = fakeAuthenticate(body.email, body.password);
      
      if (authResult) {
        console.log('Mock login successful:', authResult);
        return authResult;
      } else {
        // Mock failed login
        throw {
          status: 401,
          message: 'Invalid email or password'
        };
      }
    }
    
    // Handle register mock
    if (endpoint === '/register' && options.method === 'POST') {
      const body = JSON.parse(options.body);
      const registerResult = fakeRegister(body);
      
      if (registerResult.success) {
        console.log('Mock registration successful');
        return registerResult;
      } else {
        throw {
          status: 400,
          message: registerResult.error || 'Registration failed'
        };
      }
    }
    
    // Handle roles mock
    if (endpoint === '/roles') {
      return [
        { id: '1', name: 'super_admin' },
        { id: '2', name: 'admin' },
        { id: '3', name: 'seller' },
        { id: '4', name: 'confirmer' },
        { id: '5', name: 'supervisor' }
      ];
    }
  }

  // Real API call configuration
  const defaultHeaders = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    // Keep headers minimal to avoid CORS issues
    // Let the browser handle Origin header automatically
  };
  
  // Add Authorization header if token exists and not already provided
  const token = localStorage.getItem('token');
  if (token && options.headers && !options.headers['Authorization']) {
    console.log('API: Adding Authorization header from localStorage token');
    defaultHeaders['Authorization'] = `Bearer ${token}`;
  }

  // Build the config with proper CORS settings for maximum compatibility
  const config = {
    ...options,
    headers: {
      ...defaultHeaders,
      ...options.headers,
      // We'll rely on the browser to set the Origin header automatically
      // Only keep essential headers to avoid CORS issues
    },
    // For cross-domain requests like localhost to sa.localhost
    credentials: 'include', // Use 'include' for cross-subdomain requests with cookies
    mode: 'cors', // CORS mode
    cache: 'no-cache', // Avoid caching issues
    redirect: 'follow', // Follow any redirects
  };

  // For real API calls
  // Try to make the real API call with proper error handling
  try {
    console.log(`Making API call to: ${url}`);
    
    // Set timeout to avoid hanging
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout for slower connections
    
    // Log the URL and request details for debugging
    console.log('Request details:', {
      url,
      method: config.method || 'GET',
      headers: config.headers,
      body: config.body ? '(request has body)' : '(no body)'
    });
    
    const response = await fetch(url, {
      ...config,
      signal: controller.signal
    });
    
    clearTimeout(timeoutId); // Clear timeout if successful
    
    // Log response details
    console.log('Response received:', {
      status: response.status,
      statusText: response.statusText,
      headers: Object.fromEntries([...response.headers.entries()])
    });
    
    let data;
    try {
      // Try to parse JSON response
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
        console.log('Response data:', data);
      } else {
        // Handle non-JSON responses (text, etc.)
        const textData = await response.text();
        console.log('Response is not JSON. Text content:', textData);
        
        // Try to parse it anyway (some APIs return JSON with wrong content type)
        try {
          data = JSON.parse(textData);
          console.log('Successfully parsed text as JSON:', data);
        } catch (parseError) {
          // If it's not JSON, create a simple object with the text
          data = { 
            message: textData,
            success: response.ok 
          };
        }
      }
    } catch (e) {
      console.error('Failed to parse response:', e);
      // Even if parsing fails, if the status is OK, we consider it a success
      if (response.ok) {
        return { 
          success: true, 
          message: 'Operation completed successfully',
          status: response.status
        };
      }
      
      throw {
        status: response.status || 500,
        message: `Invalid response from server: ${e.message}`
      };
    }

    if (!response.ok) {
      console.error(`API error: ${response.status}`, data);
      throw {
        status: response.status,
        data,
        message: data.error || data.message || `Error ${response.status}: ${response.statusText}`
      };
    }
    
    // For 2xx responses without an explicit success field, add one
    if (!('success' in data) && response.status >= 200 && response.status < 300) {
      data.success = true;
    }

    return data;
  } catch (error) {
    console.error('API call failed:', error);
    
    // Enhanced error logging with CORS-specific information
    if (error.name === 'TypeError' && error.message.includes('Failed to fetch')) {
      console.error('Network error. Check if the API server is running at:', baseUrl);
      
      // Get the current origin for debugging
      const currentOrigin = window.location.origin;
      console.error('Current origin:', currentOrigin);
      
      // Check if this might be caused by CORS issues
      console.error('This may be a CORS issue. Make sure your backend allows requests from:', currentOrigin);
      console.error('Check browser console network tab for specific CORS errors');
      
      // Check if this might be caused by an adblocker or privacy extension
      if (error.message.includes('ERR_BLOCKED_BY_CLIENT') || url.includes('login')) {
        console.warn('The request may be blocked by a browser extension (ad blocker or privacy tool).');
        console.warn('Try disabling browser extensions or adding an exception for this site.');
      }
    } else if (error.name === 'AbortError') {
      console.error('API request timed out after 10 seconds');
    }
    
    if (error.status) {
      throw error;
    }
    
    // Special handling for potential blocker issues
    if (error.message && error.message.includes('ERR_BLOCKED_BY_CLIENT')) {
      // Set a flag to use the backup API for future requests
      localStorage.setItem('useBackupApi', 'true');
      console.warn('Switching to backup mock API due to blocked requests');
      
      // For login endpoints, try to use mock data immediately as fallback
      if (endpoint === '/login' && options.method === 'POST') {
        try {
          const body = JSON.parse(options.body);
          const authResult = fakeAuthenticate(body.email, body.password);
          if (authResult) {
            console.log('Fallback to mock login successful');
            return authResult;
          }
        } catch (e) {
          console.error('Failed to use mock login fallback:', e);
        }
      }
      
      throw {
        status: 499, // Custom status code
        message: 'Request blocked by browser extension. Try disabling ad blockers or privacy extensions.'
      };
    }
    
    throw {
      status: 500,
      message: `Network error: ${error.message || 'Server not responding'}`
    };
  }
};