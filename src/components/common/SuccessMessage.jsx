import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

const SuccessMessage = ({ message, redirectPath, redirectText, autoRedirectSeconds }) => {
  const [countdown, setCountdown] = useState(autoRedirectSeconds || 0);
  
  useEffect(() => {
    if (autoRedirectSeconds && autoRedirectSeconds > 0) {
      const timer = setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            window.location.href = redirectPath;
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      
      return () => clearInterval(timer);
    }
  }, [autoRedirectSeconds, redirectPath]);
  
  return (
    <div className="success-message" style={{
      backgroundColor: '#e7f7e9',
      border: '1px solid #c3e6cb',
      color: '#155724',
      padding: '15px 20px',
      borderRadius: '5px',
      margin: '20px 0',
      textAlign: 'center'
    }}>
      <div style={{ fontSize: '50px', marginBottom: '15px' }}>✅</div>
      <h2 style={{ marginBottom: '15px' }}>{message}</h2>
      
      {redirectPath && (
        <div>
          {countdown > 0 ? (
            <p>Redirecting in {countdown} seconds...</p>
          ) : (
            <Link 
              to={redirectPath} 
              style={{
                display: 'inline-block',
                padding: '10px 20px',
                backgroundColor: '#28a745',
                color: 'white',
                textDecoration: 'none',
                borderRadius: '5px',
                marginTop: '15px',
                fontWeight: 'bold'
              }}
            >
              {redirectText || 'Continue'}
            </Link>
          )}
        </div>
      )}
    </div>
  );
};

export default SuccessMessage;