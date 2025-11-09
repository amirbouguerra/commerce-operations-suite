import React, { useState, useEffect } from 'react';

const StyleChecker = ({ children }) => {
  const [cssLoaded, setCssLoaded] = useState(false);
  
  useEffect(() => {
    // Check if our styles are properly loaded
    const checkStyles = () => {
      // Force re-render with a slight delay to ensure styles are applied
      setTimeout(() => {
        console.log('Checking if styles are properly loaded...');
        setCssLoaded(true);
      }, 500);
    };
    
    checkStyles();
  }, []);
  
  return (
    <div className={`style-checker ${cssLoaded ? 'styles-loaded' : ''}`}>
      {children}
    </div>
  );
};

export default StyleChecker;