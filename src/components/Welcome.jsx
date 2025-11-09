import './Welcome.css';
import { urls } from '../config/urls';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

function Welcome() {
  const location = useLocation();

  useEffect(() => {
    if (window.location.hostname === 'localhost') {
      // If someone tries to access /login or /register directly on localhost
      if (location.pathname === '/login' || location.pathname === '/register') {
        window.location.href = `${import.meta.env.VITE_STAFF_URL}${location.pathname}`;
      }
    }
  }, [location]);

  const handlePortalAccess = (portalUrl) => {
    window.location.href = `${portalUrl}/login`;
  };

  return (
    <div className="welcome-container">
      <h1>Welcome to Our Authentication System</h1>
      <div className="portal-links">
        <div className="portal-card">
          <h2>Super Admin Portal</h2>
          <p>For system administrators only</p>
          <button onClick={() => handlePortalAccess(urls.superAdmin)} className="portal-link">Access Super Admin Portal</button>
        </div>
        <div className="portal-card">
          <h2>Admin Portal</h2>
          <p>For administrative staff</p>
          <button onClick={() => handlePortalAccess(urls.admin)} className="portal-link">Access Admin Portal</button>
        </div>
        <div className="portal-card">
          <h2>Staff Portal</h2>
          <p>For sellers, confirmers, and supervisors</p>
          <button onClick={() => handlePortalAccess(urls.staff)} className="portal-link">Access Staff Portal</button>
        </div>
      </div>
      
      <div className="developer-section" style={{ marginTop: '30px', padding: '15px', borderTop: '1px solid #ddd' }}>
        <h3>Developer Tools</h3>
        <a 
          href="/debug" 
          style={{ 
            display: 'inline-block', 
            padding: '8px 16px', 
            backgroundColor: '#444', 
            color: 'white', 
            textDecoration: 'none', 
            borderRadius: '4px',
            marginTop: '10px'
          }}
        >
          Authentication Debugger
        </a>
        <p style={{ fontSize: '0.8rem', color: '#777', marginTop: '10px' }}>
          For testing authentication flow and debugging token issues
        </p>
      </div>
    </div>
  );
}

export default Welcome;