import { useState, useContext, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthContext } from '../App'
import { getCurrentDomain } from '../config/urls'
import { makeApiCall } from '../utils/api'
import './auth-themes.css'

function Login({ allowedRole }) {
  const { login } = useContext(AuthContext)
  
  // Set portal-specific theme on body
  useEffect(() => {
    document.body.setAttribute('data-portal', allowedRole);
    
    return () => {
      document.body.removeAttribute('data-portal');
    };
  }, [allowedRole]);
  
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  })
  const [errors, setErrors] = useState({})

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const [isLoading, setIsLoading] = useState(false)
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    // Clear any previous backup API flag when user attempts to log in again
    localStorage.removeItem('useBackupApi');
    
    const newErrors = {}
    if (!formData.email) {
      newErrors.email = 'Email is required'
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Email is invalid'
    }
    if (!formData.password) {
      newErrors.password = 'Password is required'
    } else if (formData.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters'
    }

    // Add the role to the request based on the subdomain
    const currentDomain = getCurrentDomain()
    if (currentDomain !== allowedRole) {
      newErrors.submit = `Invalid portal access. Please use the correct portal for your account.`
    }

    if (Object.keys(newErrors).length === 0) {
      setIsLoading(true)
      try {
        console.log('Attempting login with role:', allowedRole);
        
        // Remove test account exposure from production code
        
        const data = await makeApiCall('/login', {
          method: 'POST',
          body: JSON.stringify({
            ...formData,
            role: allowedRole // Include the role from the subdomain
          })
        });
        
        console.log('Login successful:', data);
        
        // Validate the response data
        if (!data || !data.token || !data.userId || !data.role) {
          setErrors({ submit: 'Invalid response from server. Missing required data.' });
          return;
        }

        if (!data.token || !data.userId || !data.role) {
          setErrors({ submit: 'Invalid response from server' });
          return;
        }

        // Use the login function from context
        const user = {
          id: data.userId,
          role: data.role
        };
        
        // Allow any staff role (confirmer, seller, supervisor) when on staff portal
        if (allowedRole === 'staff' && ['confirmer', 'seller', 'supervisor'].includes(user.role)) {
          // Staff role is valid
        } else if (user.role !== allowedRole) {
          setErrors({ submit: `Access denied. Please use the correct portal for your account.` });
          return;
        }

        login(data.token, user);
        // Navigate to protected route
        navigate('/dashboard', { replace: true });
      } catch (error) {
        console.error('Login failed:', error);
        let errorMessage = 'Network error. Please try again.';
        
        if (error.status === 401) {
          errorMessage = 'Invalid email or password';
        } else if (error.status === 403) {
          // Enhanced handling for subdomain validation errors without exposing role details
          if (error.data && error.data.error) {
            if (error.data.error.includes('must use the')) {
              // Generic message without exposing specific URLs or roles
              errorMessage = "Access denied. Please use the correct portal for your account.";
            } else if (error.data.error.includes('pending approval')) {
              // Account pending message
              errorMessage = 'Your account is pending approval. Please try again later.';
            } else if (error.data.error.includes('suspended')) {
              // Account suspended message
              errorMessage = 'Your account has been suspended. Please contact support.';
            } else if (error.data.error === 'Invalid domain') {
              errorMessage = `Invalid access attempt. Please use the correct portal for your account.`;
            } else {
              errorMessage = 'You are not authorized to access this portal';
            }
          } else {
            errorMessage = 'Access denied. Please use the correct portal for your account.';
          }
        } else if (error.status === 499) {
          errorMessage = 'Your browser may be blocking the API request. Try disabling ad blockers or privacy extensions.';
        } else if (error.message) {
          errorMessage = error.message;
        }
        
        // Special handling for browser extension blocking
        if (error.message && error.message.includes('ERR_BLOCKED_BY_CLIENT')) {
          errorMessage = 'Your browser extension is blocking the login request. Please disable ad blockers or privacy tools for this site.';
        }
        
        setErrors({ submit: errorMessage });
      } finally {
        setIsLoading(false)
      }
    } else {
      setErrors(newErrors)
    }
  }

  return (
    <div className="auth-container">
      <form onSubmit={handleSubmit} className="auth-form">
        <h1>Login</h1>
        
        <div className="form-group">
          <input
            type="email"
            name="email"
            placeholder="Email"
            value={formData.email}
            onChange={handleChange}
            className={errors.email ? 'error' : ''}
            autoComplete="email"
          />
          {errors.email && <span className="error-message">{errors.email}</span>}
        </div>

        <div className="form-group">
          <input
            type="password"
            name="password"
            placeholder="Password"
            value={formData.password}
            onChange={handleChange}
            className={errors.password ? 'error' : ''}
            autoComplete="current-password"
          />
          {errors.password && <span className="error-message">{errors.password}</span>}
        </div>

        <button type="submit" disabled={isLoading}>
          {isLoading ? 'Signing in...' : 'Sign In'}
        </button>
        {errors.submit && <div className="error-message">{errors.submit}</div>}
        
        {/* Add troubleshooting info when there's an error */}
        {errors.submit && errors.submit.includes('blocked') && (
          <div className="error-message" style={{marginTop: '10px', padding: '10px', backgroundColor: '#fffacd', color: '#8b0000'}}>
            <strong>Troubleshooting:</strong>
            <ul style={{textAlign: 'left', margin: '8px 0'}}>
              <li>Try disabling ad blockers or privacy extensions</li>
              <li>Add this site to your extension's allowlist</li>
              <li>Use a different browser</li>
              <li>If using PHPMyAdmin, ensure it's not blocking cross-site requests</li>
            </ul>
          </div>
        )}
        
        <p className="toggle-form">
          Don't have an account?{' '}
          <Link to="/register" className="toggle-button">Sign Up</Link>
        </p>
      </form>
    </div>
  )
}

export default Login