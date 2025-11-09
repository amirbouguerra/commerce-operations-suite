import { useContext, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AuthContext } from '../App'
import SuperAdminDashboard from './dashboards/SuperAdminDashboard'
import AdminDashboard from './dashboards/AdminDashboard'
import StaffDashboard from './dashboards/StaffDashboard'
import SellerDashboard from './dashboards/SimpleSeller'
import Loader from './common/Loader'
import { makeApiCall } from '../utils/api'
import { checkWrongPortalAccess, showSecureAccessDenied } from '../utils/portalGuard'

function Dashboard() {
  const { authUser, logout, userRole } = useContext(AuthContext)
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [dashboardData, setDashboardData] = useState(null)
  const [error, setError] = useState(null)
  const [wrongPortalAccess, setWrongPortalAccess] = useState(false)
  const [accessDeniedInfo, setAccessDeniedInfo] = useState(null)
  
  // Remove role logging for security
  console.log('Dashboard Component - User authenticated:', !!authUser)
  
  // Check for wrong portal access
  useEffect(() => {
    if (checkWrongPortalAccess()) {
      setWrongPortalAccess(true)
      setAccessDeniedInfo(showSecureAccessDenied())
      setLoading(false)
    }
  }, [])
  
  // Effect to get dashboard data
  useEffect(() => {
    // If no authUser, we can't proceed
    if (!authUser) {
      console.error('Dashboard - No authUser available');
      setError('User information is missing. Please try logging in again.');
      setLoading(false);
      return;
    }
    
    const getDashboardData = async () => {
      try {
        console.log('Dashboard - Getting user-specific data');
        
        // Get token from localStorage
        const token = localStorage.getItem('token');
        if (!token) {
          throw { status: 401, message: 'No authentication token found' };
        }
        
        // First, try to get user profile data
        const profileData = await makeApiCall('/profile', {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        
        // Initialize with just profile data
        let dashboardData = {
          profile: profileData,
          stats: {}  // Default empty stats
        };
        
        // Then, try to get dashboard-specific data based on role
        try {
          let endpoint = '';
          switch (authUser.role) {
            case 'super_admin':
              endpoint = '/dashboard/super-admin';
              break;
            case 'admin':
              endpoint = '/dashboard/admin';
              break;
            case 'seller':
            case 'confirmer': 
            case 'supervisor':
              endpoint = '/dashboard/staff';
              break;
            default:
              console.warn('Unknown role for dashboard:', authUser.role);
          }
          
          if (endpoint) {
            const roleSpecificData = await makeApiCall(endpoint, { 
              method: 'GET',
              headers: {
                'Authorization': `Bearer ${token}`
              }
            });
            // Combine profile with role-specific data
            dashboardData = { ...dashboardData, ...roleSpecificData };
          }
        } catch (error) {
          console.warn('Could not load dashboard-specific data:', error);
          // Continue with just the profile data
        }
        
        setDashboardData(dashboardData);
      } catch (error) {
        console.error('Error loading dashboard:', error)
        setError(error.message || 'Failed to load dashboard data')
        
        // If unauthorized, log out
        if (error.status === 401) {
          logout()
          navigate('/login')
        }
      } finally {
        setLoading(false)
      }
    }
    
    getDashboardData()
  }, [authUser, logout, navigate])

  if (loading) {
    return <Loader />
  }
  
  // Show secure access denied message if wrong portal
  if (wrongPortalAccess) {
    return (
      <div className="dashboard error">
        <h2>{accessDeniedInfo.title}</h2>
        <p>{accessDeniedInfo.message}</p>
        <p>{accessDeniedInfo.action}</p>
        
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', marginTop: '20px' }}>
          <button onClick={() => logout()}>Log Out</button>
        </div>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="dashboard error">
        <h2>Error Loading Dashboard</h2>
        <p>{error}</p>
        
        {/* Show troubleshooting help if it's an unauthorized error */}
        {error.includes('401') || error.includes('unauthorized') || error.includes('token') ? (
          <div style={{ 
            margin: '15px 0', 
            padding: '10px', 
            backgroundColor: '#f8f8f8', 
            borderRadius: '5px',
            border: '1px solid var(--border-color)'
          }}>
            <h3>Troubleshooting Tips:</h3>
            <ul style={{ textAlign: 'left' }}>
              <li>Your authentication token may have expired</li>
              <li>There may be an issue with your login session</li>
              <li>Try logging out and logging back in</li>
              <li>Check the <a href="/debug" style={{ color: 'blue' }}>Auth Debugger</a> for more details</li>
            </ul>
          </div>
        ) : null}
        
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', marginTop: '20px' }}>
          <button onClick={() => logout()}>Back to Login</button>
          <a href="/debug" style={{ 
            display: 'inline-block', 
            padding: '8px 16px', 
            backgroundColor: '#444', 
            color: 'white', 
            textDecoration: 'none', 
            borderRadius: '4px' 
          }}>
            Debug Auth Issues
          </a>
        </div>
      </div>
    );
  }
  
  // Get the user role for rendering the correct dashboard
  const role = userRole || (authUser?.role);
  // Remove role exposure in logs
  console.log('Dashboard - Rendering appropriate dashboard');
  
  if (!role) {
    console.error('Dashboard - No role available');
    return (
      <div className="dashboard">
        <h2>Missing Role</h2>
        <p>Unable to determine your user role. Please try logging in again.</p>
        <button onClick={logout}>Back to Login</button>
      </div>
    );
  }
  
  switch (role) {
    case 'super_admin':
      return <SuperAdminDashboard data={dashboardData} />
    case 'admin':
      return <AdminDashboard data={dashboardData} />
    case 'seller':
      return <SellerDashboard data={{...dashboardData, userRole: role}} />
    case 'confirmer':
    case 'supervisor':
      return <StaffDashboard data={{...dashboardData, userRole: role}} />
    default:
      console.warn('Unknown role:', role);
      return (
        <div className="dashboard">
          <h2>Unknown Role</h2>
          <p>Your role ({role}) is not recognized by the system.</p>
          <p>Please contact support or try logging in again.</p>
          <button onClick={logout}>Back to Login</button>
        </div>
      );
  }
}

export default Dashboard