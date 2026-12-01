// Helper function to make API calls
export const makeApiCall = async (endpoint, options = {}) => {
  const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
  const url = `${baseUrl}/api${endpoint}`;

  // Add current origin as Referer for CORS debugging
  const currentOrigin = window.location.origin;
  const currentHost = window.location.host;
  const currentSubdomain = currentHost.split('.')[0];
  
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
    
    // Set timeout to avoid hanging
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout for slower connections
    
    const response = await fetch(url, {
      ...config,
      signal: controller.signal
    });
    
    clearTimeout(timeoutId); // Clear timeout if successful
    
    let data;
    try {
      // Try to parse JSON response
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
      } else {
        // Handle non-JSON responses (text, etc.)
        const textData = await response.text();
        
        // Try to parse it anyway (some APIs return JSON with wrong content type)
        try {
          data = JSON.parse(textData);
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