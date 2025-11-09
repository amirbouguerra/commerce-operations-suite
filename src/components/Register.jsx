import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getCurrentDomain } from '../config/urls'
import { makeApiCall } from '../utils/api'
import SuccessMessage from './common/SuccessMessage'
import { useUsers } from '../context/UserContext'
import { simulateNewUserRegistration } from '../utils/webSocketMock'
import './auth-themes.css'

function Register({ allowedRole }) {
  const [registrationSuccess, setRegistrationSuccess] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const { addNewUser } = useUsers()
  
  // Set portal-specific theme on body
  useEffect(() => {
    document.body.setAttribute('data-portal', allowedRole);
    
    return () => {
      document.body.removeAttribute('data-portal');
    };
  }, [allowedRole]);
  
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    first_name: '',
    last_name: '',
    phone: '',
    role_id: ''
  })
  const [roles, setRoles] = useState([])
  const [errors, setErrors] = useState({})

  // Fetch roles when component mounts
  useEffect(() => {
    const fetchRoles = async () => {
      try {
        // Use our API utility to get roles (will use mock data if API is down)
        const data = await makeApiCall('/roles');
        const currentDomain = getCurrentDomain();
        
        // Handle role data
        if (currentDomain === 'admin') {
          const adminRole = data.find(role => role.name.toLowerCase() === 'admin');
          if (adminRole) {
            setFormData(prev => ({ ...prev, role_id: adminRole.id }));
          }
          setRoles([]); // No need to show role selection
        } else if (currentDomain === 'staff') {
          const staffRoles = data.filter(role => 
            ['seller', 'confirmer', 'supervisor'].includes(role.name.toLowerCase())
          );
          setRoles(staffRoles);
        } else {
          setRoles([]);
        }
      } catch (error) {
        console.error('Error fetching roles:', error);
        // Fallback to mock data in case of error
        if (getCurrentDomain() === 'staff') {
          const mockRoles = [
            { id: '3', name: 'seller' },
            { id: '4', name: 'confirmer' },
            { id: '5', name: 'supervisor' }
          ];
          setRoles(mockRoles);
        }
      }
    };
    fetchRoles();
  }, [])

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
    if (!formData.confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password'
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match'
    }
    if (!formData.first_name) {
      newErrors.first_name = 'First name is required'
    }
    if (!formData.last_name) {
      newErrors.last_name = 'Last name is required'
    }
    if (!formData.phone) {
      newErrors.phone = 'Phone number is required'
    } else if (!/^\+?[\d\s-]{10,}$/.test(formData.phone)) {
      newErrors.phone = 'Invalid phone number'
    }
    if (!formData.role_id) {
      newErrors.role_id = 'Role selection is required'
    }

    if (Object.keys(newErrors).length === 0) {
      setIsLoading(true)
      try {
        console.log('Submitting registration with data:', {
          ...formData,
          password: '********', // Don't log actual password
          allowed_role: allowedRole
        });
        
        const data = await makeApiCall('/register', {
          method: 'POST',
          body: JSON.stringify({
            email: formData.email,
            password: formData.password,
            first_name: formData.first_name,
            last_name: formData.last_name,
            phone: formData.phone,
            role_id: formData.role_id,
            allowed_role: allowedRole // Include the allowed role from subdomain
          })
        });
        
        console.log('Registration response:', data);
        
        // Handle various response formats - some APIs don't explicitly return success:true
        // Consider registration successful if:
        // 1. We got a response with data.success === true, OR
        // 2. We got a response with no explicit error and status code is 2xx
        
        if (data.error) {
          setErrors({ submit: data.error || 'Registration failed. Please try again.' });
          return;
        }
        
        // We made it here, so registration likely succeeded
        // Create the user object with role name and registration date
        const role = roles.find(role => role.id === formData.role_id);
        const newUser = {
          ...formData,
          id: data.userId || `temp-${Date.now()}`,
          role_name: role?.name || 'Unknown',
          registration_date: new Date().toISOString(),
          status: 'pending'
        };
        
        // Add the new user to the global state so it appears in admin dashboards
        addNewUser(newUser);
        
        // Also simulate a WebSocket notification for real-time updates
        simulateNewUserRegistration(newUser);
        
        // Show success message
        setRegistrationSuccess(true);
        setSuccessMessage('Your account has been created successfully!');
        // We'll let the SuccessMessage component handle the redirect
      } catch (error) {
        console.error('Registration error:', error);
        
        // More detailed error handling based on error type
        if (error.status === 409) {
          setErrors({ submit: 'This email is already registered.' });
        } else if (error.status === 400) {
          setErrors({ 
            submit: error.data?.error || 'Invalid registration data. Please check all fields.' 
          });
        } else if (error.message) {
          setErrors({ submit: error.message });
        } else {
          setErrors({ submit: 'Network error. Please try again.' });
        }
        
        // Despite error, check if user might have been created anyway
        // This handles the case where the backend created the user but returned an unexpected response
        console.log('Checking if registration actually succeeded despite error...');
        try {
          // Try logging in with the credentials - if it works, the registration actually succeeded
          const loginCheck = await makeApiCall('/login', {
            method: 'POST',
            body: JSON.stringify({
              email: formData.email,
              password: formData.password,
              role: allowedRole
            })
          });
          
          if (loginCheck.token) {
            console.log('Login successful after registration, user was actually created');
            
            // Add the new user to the global state
            const role = roles.find(role => role.id === formData.role_id);
            const newUser = {
              ...formData,
              id: loginCheck.userId || `temp-${Date.now()}`,
              role_name: role?.name || loginCheck.role || 'Unknown',
              registration_date: new Date().toISOString(),
              status: 'pending'
            };
            addNewUser(newUser);
            
            // Also simulate a WebSocket notification for real-time updates
            simulateNewUserRegistration(newUser);
            
            setRegistrationSuccess(true);
            setSuccessMessage('Your account has been created successfully, but there was a minor issue. You can now log in with your credentials.');
            return;
          }
        } catch (loginError) {
          // Login failed, registration probably really did fail
          console.log('Login check failed, registration probably did fail:', loginError);
        }
      } finally {
        setIsLoading(false);
      }
    } else {
      setErrors(newErrors)
    }
  }

  return (
    <div className="auth-container">
      {registrationSuccess ? (
        <div className="auth-form" style={{ textAlign: 'center' }}>
          <SuccessMessage 
            message={successMessage || 'Registration successful!'} 
            redirectPath="/login"
            redirectText="Proceed to Login"
            autoRedirectSeconds={5}
          />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="auth-form">
        <h1>Register</h1>
        
        <div className="form-group">
          <input
            type="text"
            name="first_name"
            placeholder="First Name"
            value={formData.first_name}
            onChange={handleChange}
            className={errors.first_name ? 'error' : ''}
            autoComplete="given-name"
          />
          {errors.first_name && <span className="error-message">{errors.first_name}</span>}
        </div>

        <div className="form-group">
          <input
            type="text"
            name="last_name"
            placeholder="Last Name"
            value={formData.last_name}
            onChange={handleChange}
            className={errors.last_name ? 'error' : ''}
            autoComplete="family-name"
          />
          {errors.last_name && <span className="error-message">{errors.last_name}</span>}
        </div>

        <div className="form-group">
          <input
            type="email"
            name="email"
            placeholder="Email"
            value={formData.email}
            onChange={handleChange}
            className={errors.email ? 'error' : ''}
            autoComplete="username email"
          />
          {errors.email && <span className="error-message">{errors.email}</span>}
        </div>

        <div className="form-group">
          <input
            type="tel"
            name="phone"
            placeholder="Phone Number"
            value={formData.phone}
            onChange={handleChange}
            className={errors.phone ? 'error' : ''}
            autoComplete="tel"
          />
          {errors.phone && <span className="error-message">{errors.phone}</span>}
        </div>

        {getCurrentDomain() === 'staff' && (
          <div className="form-group">
            <select
              name="role_id"
              value={formData.role_id}
              onChange={handleChange}
              className={errors.role_id ? 'error' : ''}
            >
              <option value="">Select Role</option>
              {roles.map(role => (
                <option key={role.id} value={role.id}>
                  {role.name.charAt(0).toUpperCase() + role.name.slice(1)}
                </option>
              ))}
            </select>
            {errors.role_id && <span className="error-message">{errors.role_id}</span>}
          </div>
        )}

        <div className="form-group">
          <input
            type="password"
            name="password"
            placeholder="Password"
            value={formData.password}
            onChange={handleChange}
            className={errors.password ? 'error' : ''}
            autoComplete="new-password"
          />
          {errors.password && <span className="error-message">{errors.password}</span>}
        </div>

        <div className="form-group">
          <input
            type="password"
            name="confirmPassword"
            placeholder="Confirm Password"
            value={formData.confirmPassword}
            onChange={handleChange}
            className={errors.confirmPassword ? 'error' : ''}
            autoComplete="new-password"
          />
          {errors.confirmPassword && (
            <span className="error-message">{errors.confirmPassword}</span>
          )}
        </div>

        <button type="submit" disabled={isLoading}>
          {isLoading ? 'Creating account...' : 'Sign Up'}
        </button>
        {errors.submit && <div className="error-message">{errors.submit}</div>}
        
        <p className="toggle-form">
          Already have an account?{' '}
          <Link to="/login" className="toggle-button">Sign In</Link>
        </p>
      </form>
      )}
    </div>
  )
}

export default Register