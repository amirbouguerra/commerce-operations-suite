import React, { useContext, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../App';
import { useUsers } from '../../context/UserContext';
import PropTypes from 'prop-types';
import { applyTheme } from './theme-utils';
import './new-dashboard-layout.css';
import './shop-selector.css';
import './submenu-fixes.css';
import './header-fixes.css';

function SellerDashboard({ data }) {
  const { logout } = useContext(AuthContext);
  const { preferences, setTheme } = useUsers();
  const navigate = useNavigate();
  
  // State for active tab and time filter
  const [activeTab, setActiveTab] = useState('overview');
  const [activeTimeFilter, setActiveTimeFilter] = useState('all');
  const [activeChartFilter, setActiveChartFilter] = useState('daily');
  
  // State for sidebar and shop selection
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selectedShop, setSelectedShop] = useState('all');
  const [shopsSubmenuOpen, setShopsSubmenuOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [shops] = useState([
    { id: 'all', name: 'All Shops', revenue: '$24,500', orders: 189 },
    { id: 'shop1', name: 'Fashion Outlet', revenue: '$12,300', orders: 95 },
    { id: 'shop2', name: 'Electronics Store', revenue: '$8,700', orders: 64 },
    { id: 'shop3', name: 'Home Decor', revenue: '$3,500', orders: 30 }
  ]);
  
  // Mock data for the dashboard
  const [dashboardData] = useState({
    stats: {
      ordersCreated: 18730,
      ordersConfirmed: 10049,
      ordersDelivered: 4432
    },
    topConfirmedProducts: [
      { id: 1, name: 'Sample Product 1', code: 'PRD-001', confirmed: 2315, cancelled: 1636 },
      { id: 2, name: 'Sample Product 2', code: 'PRD-002', confirmed: 1850, cancelled: 1200 }
    ],
    topDeliveredProducts: [
      { id: 1, name: 'Sample Product 1', code: 'PRD-001', delivered: 1117, returned: 839 },
      { id: 2, name: 'Sample Product 2', code: 'PRD-002', delivered: 906, returned: 550 }
    ],
    outOfStockProducts: [
      { id: 1, name: 'Sample Product OOS', code: 'PRD-003', inStock: false },
      { id: 2, name: 'Sample Product Low', code: 'PRD-004', inStock: true, stockCount: 3 }
    ],
    topStates: [
      { id: 1, name: 'State 1', delivered: 906, returned: 1031 },
      { id: 2, name: 'State 2', delivered: 652, returned: 941 }
    ],
    monthlyData: {
      created: [1200, 1500, 1800, 2000, 1900, 2200, 2400, 2300, 2500, 2700, 2600, 2800],
      confirmed: [800, 1000, 1200, 1400, 1300, 1600, 1800, 1700, 1900, 2000, 1950, 2100],
      delivered: [600, 700, 900, 1000, 950, 1200, 1400, 1300, 1500, 1600, 1550, 1700]
    }
  });
  // Apply current theme on component load
  useEffect(() => {
    if (preferences && preferences.theme) {
      applyTheme(preferences.theme);
    }
  }, [preferences]);
  
  // Handle logout
  const handleLogout = () => {
    logout();
    navigate('/login');
  };
  
  // Toggle sidebar collapse
  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };
  
  // Toggle profile dropdown
  const toggleProfileDropdown = () => {
    setProfileDropdownOpen(!profileDropdownOpen);
    // Close shops submenu when toggling profile dropdown
    if (!profileDropdownOpen) {
      setShopsSubmenuOpen(false);
    }
  };
  
  // Toggle shops submenu
  const toggleShopsSubmenu = (e) => {
    e.stopPropagation(); // Prevent toggling profile dropdown
    setShopsSubmenuOpen(!shopsSubmenuOpen);
  };
  
  // Handle shop selection
  const handleShopChange = (shopId) => {
    setSelectedShop(shopId);
    // Here we would fetch or filter data based on the selected shop
    console.log(`Shop changed to ${shopId}`);
    // Close submenu and dropdown after selection
    setShopsSubmenuOpen(false);
    setProfileDropdownOpen(false);
  };
  
  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileDropdownOpen && !event.target.closest('.user-profile')) {
        setProfileDropdownOpen(false);
        setShopsSubmenuOpen(false); // Also close shops submenu
      }
    };
    
    document.addEventListener('click', handleClickOutside);
    
    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  }, [profileDropdownOpen]);
  
  // Format number with commas
  const formatNumber = (number) => {
    return number.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  };
  
  return (
    <div className="dashboard-container">
      {/* Dashboard Header - outside the main structure */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <button onClick={toggleSidebar} className="sidebar-toggle" style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', marginRight: '10px' }}>
            ☰
          </button>
          <h1>Seller Dashboard</h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button 
            className="theme-toggle"
            onClick={() => setTheme(preferences.theme === 'light' ? 'dark' : 'light')}
            style={{ background: 'none', border: '1px solid var(--border-color)', borderRadius: '50%', width: '35px', height: '35px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
          >
            {preferences.theme === 'light' ? '🌙' : '☀️'}
          </button>
          <div className="user-profile" style={{ position: 'relative' }}>
            <div 
              className="user-avatar" 
              onClick={toggleProfileDropdown}
              style={{ 
                width: '35px', 
                height: '35px', 
                borderRadius: '50%', 
                backgroundColor: 'var(--highlight-color)', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                color: 'white',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
            >
              {data?.profile?.name?.charAt(0) || 'S'}
            </div>
            
            {/* Profile dropdown menu */}
            <div className={`profile-dropdown ${profileDropdownOpen ? 'visible' : ''}`}>
              <div className="dropdown-header">
                <p className="dropdown-username">{data?.profile?.name || 'Seller'}</p>
                <p className="dropdown-role">Seller</p>
              </div>
              
              <div className="dropdown-body">
                {/* Shop selection as submenu trigger */}
                <div className="dropdown-item submenu-trigger">
                  <div className="submenu-trigger-content" onClick={toggleShopsSubmenu}>
                    <span className="dropdown-item-icon">🏪</span>
                    <span>Your Shops</span>
                    <span className="current-selection">
                      {selectedShop === 'all' ? 'All Shops' : shops.find(shop => shop.id === selectedShop)?.name}
                    </span>
                    <span className={`submenu-arrow ${shopsSubmenuOpen ? 'open' : ''}`}>▼</span>
                  </div>
                  
                  {/* Shop submenu */}
                  <div className={`submenu shop-submenu ${shopsSubmenuOpen ? 'visible' : ''}`}>
                    <div className="submenu-header">
                      <h4>Select Shop</h4>
                    </div>
                    <div className="shop-selector">
                      {shops.map(shop => (
                        <div 
                          key={shop.id}
                          className={`shop-item ${selectedShop === shop.id ? 'selected' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleShopChange(shop.id);
                          }}
                        >
                          <div className="shop-icon">{shop.id === 'all' ? '🏪' : '🛒'}</div>
                          <div className="shop-details">
                            <div className="shop-name">{shop.name}</div>
                            {shop.id !== 'all' && (
                              <div className="shop-stats">
                                <small>{shop.revenue} · {shop.orders} orders</small>
                              </div>
                            )}
                          </div>
                          {selectedShop === shop.id && (
                            <span className="shop-selected-check">✓</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                
                <div className="dropdown-divider"></div>

                <div className="dropdown-item">
                  <span className="dropdown-item-icon">👤</span>
                  <span>My Profile</span>
                </div>
                <div className="dropdown-item">
                  <span className="dropdown-item-icon">⚙️</span>
                  <span>Settings</span>
                </div>
              </div>
              
              <div className="dropdown-footer">
                <button onClick={handleLogout} className="logout-btn">
                  Logout
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Main Dashboard Content - structured as requested */}
      <div className="dashboard-content">
        {/* Block 1: Navigation Section */}
        <div className="dashboard-section navigation-section">
          {/* Tabs: Overview | Performance */}
          <div className="tabs-navigation">
            <div 
              className={`tab ${activeTab === 'overview' ? 'active' : ''}`}
              onClick={() => setActiveTab('overview')}
            >
              Overview
            </div>
            <div 
              className={`tab ${activeTab === 'performance' ? 'active' : ''}`}
              onClick={() => setActiveTab('performance')}
            >
              Performance
            </div>
          </div>
          
          {/* Time Filters */}
          <div className="time-filter">
            <div 
              className={`time-option ${activeTimeFilter === 'today' ? 'active' : ''}`}
              onClick={() => setActiveTimeFilter('today')}
            >
              Today
            </div>
            <div 
              className={`time-option ${activeTimeFilter === 'yesterday' ? 'active' : ''}`}
              onClick={() => setActiveTimeFilter('yesterday')}
            >
              Yesterday
            </div>
            <div 
              className={`time-option ${activeTimeFilter === 'week' ? 'active' : ''}`}
              onClick={() => setActiveTimeFilter('week')}
            >
              Last Week
            </div>
            <div 
              className={`time-option ${activeTimeFilter === 'month' ? 'active' : ''}`}
              onClick={() => setActiveTimeFilter('month')}
            >
              Last Month
            </div>
            <div 
              className={`time-option ${activeTimeFilter === 'all' ? 'active' : ''}`}
              onClick={() => setActiveTimeFilter('all')}
            >
              All Time
            </div>
            <div className="date-range-selector">
              📅 Date Range
            </div>
          </div>
        </div>
        
        {/* Content based on active tab */}
        {activeTab === 'overview' ? (
          <>
            {/* Block 2: KPI Cards for Overview */}
            <div className="dashboard-section">
              <div className="kpi-section">
                <div className="kpi-card">
                  <div className="kpi-title">ORDER CREATED</div>
                  <div className="kpi-value">{formatNumber(dashboardData.stats.ordersCreated)}</div>
                  <div className="kpi-subtitle">+{formatNumber(Math.round(dashboardData.stats.ordersCreated * 0.12))} from previous period</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-title">ORDER CONFIRMED</div>
                  <div className="kpi-value">{formatNumber(dashboardData.stats.ordersConfirmed)}</div>
                  <div className="kpi-subtitle">{Math.round((dashboardData.stats.ordersConfirmed / dashboardData.stats.ordersCreated) * 100)}% confirmation rate</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-title">ORDER DELIVERED</div>
                  <div className="kpi-value">{formatNumber(dashboardData.stats.ordersDelivered)}</div>
                  <div className="kpi-subtitle">{Math.round((dashboardData.stats.ordersDelivered / dashboardData.stats.ordersConfirmed) * 100)}% delivery rate</div>
                </div>
              </div>
            </div>
            
            {/* Block 3: Analytics Grid */}
            <div className="dashboard-section">
              <div className="analytics-grid">
                <div className="analytics-card">
                  <div className="analytics-header">
                    <div className="analytics-title">Top Confirmed Products</div>
                    <div className="analytics-more">See All →</div>
                  </div>
                  <div className="analytics-content">
                    {dashboardData.topConfirmedProducts.map(product => (
                      <div key={product.id} style={{ padding: '10px 0', borderBottom: '1px solid #f0f0f0' }}>
                        <div style={{ fontWeight: 'bold' }}>{product.name}</div>
                        <div style={{ fontSize: '12px', color: '#666' }}>{product.code}</div>
                        <div style={{ marginTop: '5px', display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                          <span>{product.confirmed} Confirmed</span>
                          <span>{product.cancelled} Cancelled</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="analytics-card">
                  <div className="analytics-header">
                    <div className="analytics-title">Top Delivered Products</div>
                    <div className="analytics-more">See All →</div>
                  </div>
                  <div className="analytics-content">
                    {dashboardData.topDeliveredProducts.map(product => (
                      <div key={product.id} style={{ padding: '10px 0', borderBottom: '1px solid #f0f0f0' }}>
                        <div style={{ fontWeight: 'bold' }}>{product.name}</div>
                        <div style={{ fontSize: '12px', color: '#666' }}>{product.code}</div>
                        <div style={{ marginTop: '5px', display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                          <span>{product.delivered} Delivered</span>
                          <span>{product.returned} Returned</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="analytics-card">
                  <div className="analytics-header">
                    <div className="analytics-title">Out Of Stock Products</div>
                    <div className="analytics-more">See All →</div>
                  </div>
                  <div className="analytics-content">
                    {dashboardData.outOfStockProducts.map(product => (
                      <div key={product.id} style={{ padding: '10px 0', borderBottom: '1px solid #f0f0f0' }}>
                        <div style={{ fontWeight: 'bold' }}>{product.name}</div>
                        <div style={{ fontSize: '12px', color: '#666' }}>{product.code}</div>
                        <div style={{ marginTop: '5px', fontSize: '12px', color: product.inStock ? 'orange' : 'red' }}>
                          {product.inStock ? `${product.stockCount} in stock` : 'Out of stock'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="analytics-card">
                  <div className="analytics-header">
                    <div className="analytics-title">Top Delivered States</div>
                    <div className="analytics-more">See All →</div>
                  </div>
                  <div className="analytics-content">
                    {dashboardData.topStates.map(state => (
                      <div key={state.id} style={{ padding: '10px 0', borderBottom: '1px solid #f0f0f0' }}>
                        <div style={{ fontWeight: 'bold' }}>{state.name}</div>
                        <div style={{ marginTop: '5px', display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                          <span>{state.delivered} Delivered</span>
                          <span>{state.returned} Returned</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            
            {/* Block 4: Chart Section */}
            <div className="dashboard-section chart-section">
              <div className="chart-header">
                <div className="chart-title">Daily Created Orders</div>
                <div className="chart-filters">
                  <div 
                    className={`chart-filter ${activeChartFilter === 'daily' ? 'active' : ''}`}
                    onClick={() => setActiveChartFilter('daily')}
                  >
                    Daily
                  </div>
                  <div 
                    className={`chart-filter ${activeChartFilter === 'weekly' ? 'active' : ''}`}
                    onClick={() => setActiveChartFilter('weekly')}
                  >
                    Weekly
                  </div>
                  <div 
                    className={`chart-filter ${activeChartFilter === 'monthly' ? 'active' : ''}`}
                    onClick={() => setActiveChartFilter('monthly')}
                  >
                    Monthly
                  </div>
                </div>
              </div>
              <div className="chart-container">
                {/* Simple bar chart visualization */}
                <div style={{ display: 'flex', height: '200px', alignItems: 'flex-end', justifyContent: 'space-between', padding: '0 10px' }}>
                  {dashboardData.monthlyData.created.map((value, index) => (
                    <div 
                      key={index}
                      style={{ 
                        height: `${(value / Math.max(...dashboardData.monthlyData.created)) * 100}%`, 
                        width: '30px',
                        backgroundColor: '#4a90e2',
                        borderRadius: '3px 3px 0 0'
                      }}
                    />
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 10px 0', marginTop: '10px' }}>
                  {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((month, index) => (
                    <div key={index} style={{ fontSize: '10px', width: '30px', textAlign: 'center' }}>{month}</div>
                  ))}
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Performance Tab Content */}
            <div className="dashboard-section">
              <div className="performance-grid">
                {/* Chart 1: Monthly Created Orders */}
                <div className="analytics-card">
                  <div className="chart-header">
                    <div className="chart-title">Monthly Created Orders Analytics</div>
                    <div className="chart-filters">
                      <div className="chart-filter active">Daily</div>
                      <div className="chart-filter">Weekly</div>
                      <div className="chart-filter">Monthly</div>
                    </div>
                  </div>
                  <div style={{ height: '200px', marginTop: '15px', background: '#f9f9f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    Chart Visualization
                  </div>
                </div>
                
                {/* Chart 2: Monthly Created Orders */}
                <div className="analytics-card">
                  <div className="chart-header">
                    <div className="chart-title">Monthly Created Orders Analytics</div>
                    <div className="chart-filters">
                      <div className="chart-filter active">Daily</div>
                      <div className="chart-filter">Weekly</div>
                      <div className="chart-filter">Monthly</div>
                    </div>
                  </div>
                  <div style={{ height: '200px', marginTop: '15px', background: '#f9f9f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    Chart Visualization
                  </div>
                </div>
                
                {/* Chart 3: Monthly Confirmation Analytics */}
                <div className="analytics-card">
                  <div className="chart-header">
                    <div className="chart-title">Monthly Confirmation Analytics</div>
                    <div className="chart-filters">
                      <div className="chart-filter active">Daily</div>
                      <div className="chart-filter">Weekly</div>
                      <div className="chart-filter">Monthly</div>
                    </div>
                  </div>
                  <div style={{ height: '200px', marginTop: '15px', background: '#f9f9f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    Chart Visualization
                  </div>
                </div>
                
                {/* Chart 4: Monthly Delivery Analytics */}
                <div className="analytics-card">
                  <div className="chart-header">
                    <div className="chart-title">Monthly Delivery Analytics</div>
                    <div className="chart-filters">
                      <div className="chart-filter active">Daily</div>
                      <div className="chart-filter">Weekly</div>
                      <div className="chart-filter">Monthly</div>
                    </div>
                  </div>
                  <div style={{ height: '200px', marginTop: '15px', background: '#f9f9f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    Chart Visualization
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Product List Card Component
const ProductListCard = ({ title, products, type, moreLink, className }) => {
  return (
    <div className={`product-card ${className || ''}`}>
      <div className="product-card-header">
        <h3>{title}</h3>
        {moreLink && (
          <a href={moreLink} className="more-link">
            More
          </a>
        )}
      </div>
      <ul className="product-list">
        {products.map((product) => (
          <li key={product.id} className="product-list-item">
            {product.image && (
              <img 
                src={product.image} 
                alt={product.name} 
                className="product-image"
              />
            )}
            <div className="product-info">
              <div className="product-name">{product.name}</div>
              <div className="product-code">{product.code}</div>
              
              {type === 'confirmed' && (
                <>
                  <div className="progress-bar-container">
                    <div 
                      className="progress-bar green" 
                      style={{ width: `${(product.confirmed / (product.confirmed + product.cancelled)) * 100}%` }}
                    ></div>
                  </div>
                  <div className="progress-stats">
                    <span>{product.confirmed} Confirmed</span>
                    <span>{product.cancelled} Cancelled</span>
                  </div>
                </>
              )}
              
              {type === 'delivered' && (
                <>
                  <div className="progress-bar-container">
                    <div 
                      className="progress-bar green" 
                      style={{ width: `${(product.delivered / (product.delivered + product.returned)) * 100}%` }}
                    ></div>
                    <div 
                      className="progress-bar red" 
                      style={{ 
                        width: `${(product.returned / (product.delivered + product.returned)) * 100}%`,
                        marginLeft: `${(product.delivered / (product.delivered + product.returned)) * 100}%` 
                      }}
                    ></div>
                  </div>
                  <div className="progress-stats">
                    <span>{product.delivered} Delivered</span>
                    <span>{product.returned} Returned</span>
                  </div>
                </>
              )}
              
              {type === 'stock' && (
                <div className="stock-status">
                  {product.inStock ? `${product.stockCount} in stock` : 'Out of stock'}
                </div>
              )}
              
              {type === 'geography' && (
                <>
                  <div className="progress-bar-container">
                    <div 
                      className="progress-bar green" 
                      style={{ width: `${(product.delivered / (product.delivered + product.returned)) * 100}%` }}
                    ></div>
                    <div 
                      className="progress-bar red" 
                      style={{ 
                        width: `${(product.returned / (product.delivered + product.returned)) * 100}%`,
                        marginLeft: `${(product.delivered / (product.delivered + product.returned)) * 100}%` 
                      }}
                    ></div>
                  </div>
                  <div className="progress-stats">
                    <span>{product.delivered} Delivered</span>
                    <span>{product.returned} Returned</span>
                  </div>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

// Chart Card Component
const ChartCard = ({ title, subtitle, children, className }) => {
  return (
    <div className={`chart-container ${className || ''}`}>
      <div className="chart-header">
        <h3>{title}</h3>
        {subtitle && <div className="chart-subtitle">{subtitle}</div>}
      </div>
      <div className="chart">
        {children}
      </div>
    </div>
  );
};

// Promo Card Component
const PromoCard = ({ 
  title, 
  text, 
  imageUrl, 
  shopName, 
  shopId, 
  shopAvatar, 
  ctaText, 
  className 
}) => {
  return (
    <div className={`promo-card ${className || ''}`}>
      {imageUrl && (
        <div className="promo-card-image">
          <img src={imageUrl} alt={title} style={{ width: '100%' }} />
        </div>
      )}
      <div className="promo-card-content">
        <h3 className="promo-card-title">{title}</h3>
        <p className="promo-card-text">{text}</p>
        <button className="cta-button">{ctaText || 'Learn More'}</button>
      </div>
      {(shopName || shopId) && (
        <div className="promo-card-footer">
          <div className="shop-badge">
            {shopAvatar && (
              <img src={shopAvatar} alt={shopName} className="shop-avatar" />
            )}
            <div className="shop-info">
              {shopName && <div className="shop-name">{shopName}</div>}
              {shopId && <div className="shop-id">{shopId}</div>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Dashboard Filter Tabs
const DashboardTabs = ({ tabs, activeTab, onChange, className }) => {
  return (
    <div className={`dashboard-tabs ${className || ''}`}>
      {tabs.map((tab) => (
        <div 
          key={tab.id} 
          className={`dashboard-tab ${activeTab === tab.id ? 'active' : ''}`}
          onClick={() => onChange(tab.id)}
        >
          {tab.icon && <span className="tab-icon">{tab.icon}</span>}
          {tab.label}
        </div>
      ))}
    </div>
  );
};

// Time Filter Component
const TimeFilter = ({ options, activeOption, onChange, className }) => {
  return (
    <div className={`time-filter ${className || ''}`}>
      {options.map((option) => (
        <div 
          key={option.id} 
          className={`time-filter-item ${activeOption === option.id ? 'active' : ''}`}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </div>
      ))}
    </div>
  );
};

// Floating Help Button
const HelpButton = ({ onClick, className }) => {
  return (
    <div className={`help-button ${className || ''}`} onClick={onClick}>
      ?
    </div>
  );
};

function SellerDashboard({ data }) {
  const { logout } = useContext(AuthContext);
  const { preferences, setTheme } = useUsers();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');
  const [timeRange, setTimeRange] = useState('all');
  
  // We'll use simple text or emojis for icons instead of Font Awesome to avoid loading issues
  useEffect(() => {
    // Initialize any dashboard data or state here
    document.title = "Seller Dashboard";
  }, []);

  // Mock data for the dashboard - initialized with explicit values
  const [dashboardData, setDashboardData] = useState({
    stats: {
      ordersCreated: 18730,
      ordersConfirmed: 10049,
      ordersDelivered: 4432
    },
    topConfirmedProducts: [
      {
        id: 1,
        name: 'Sample Product 1',
        code: 'PRD-SXRCAP',
        image: 'https://via.placeholder.com/40',
        confirmed: 2315,
        cancelled: 1636
      },
      {
        id: 2,
        name: 'Sample Product 2',
        code: 'PRD-PZ9153',
        image: 'https://via.placeholder.com/40',
        confirmed: 1850,
        cancelled: 1200
      }
    ],
    topDeliveredProducts: [
      {
        id: 1,
        name: 'Sample Product 1',
        code: 'PRD-PZ9153',
        image: 'https://via.placeholder.com/40',
        delivered: 1117,
        returned: 839
      },
      {
        id: 2,
        name: 'Sample Product 2',
        code: 'PRD-SXRCAP',
        image: 'https://via.placeholder.com/40',
        delivered: 906,
        returned: 550
      }
    ],
    outOfStockProducts: [
      {
        id: 1,
        name: 'Sample Product OOS',
        code: 'PRD-ZKNVZV',
        image: 'https://via.placeholder.com/40',
        inStock: false
      },
      {
        id: 2,
        name: 'Sample Product Low',
        code: 'PRD-Z9F1KZ',
        image: 'https://via.placeholder.com/40',
        inStock: true,
        stockCount: 3
      }
    ],
    topStates: [
      {
        id: 1,
        name: 'State 1',
        delivered: 906,
        returned: 1031
      },
      {
        id: 2,
        name: 'State 2',
        delivered: 652,
        returned: 941
      }
    ]
  });

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <StyleChecker>
      <div className="dashboard seller-dashboard">
        <div className="dashboard-header">
          <h1>Seller Dashboard</h1>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <button 
              className="theme-toggle"
              onClick={() => setTheme(preferences.theme === 'light' ? 'dark' : 'light')}
            >
              <span className="theme-toggle-icon">
                {preferences.theme === 'light' ? '🌙' : '☀️'}
              </span>
              {preferences.theme === 'light' ? 'Dark Mode' : 'Light Mode'}
            </button>
            <button onClick={handleLogout} className="logout-btn">
              Logout
            </button>
          </div>
        </div>
      
      <div className="dashboard-header-controls">
        {/* Data Overview Tabs */}
        <DashboardTabs 
          tabs={[
            { id: 'overview', label: 'Overview' },
            { id: 'performance', label: 'Performance' }
          ]}
          activeTab={activeTab}
          onChange={setActiveTab}
        />
      </div>
      
      {/* Time Range Filter */}
      <TimeFilter
        options={[
          { id: 'today', label: 'Today' },
          { id: 'yesterday', label: 'Yesterday' },
          { id: 'week', label: 'Last 7 Days' },
          { id: 'month', label: 'Last 30 Days' },
          { id: 'quarter', label: 'This Quarter' },
          { id: 'all', label: 'All Time' }
        ]}
        activeOption={timeRange}
        onChange={setTimeRange}
      />
      
      {/* Main Content */}
      {activeTab === 'overview' && (
        <>
          {/* KPI Cards Row */}
          <div className="kpi-row">
            <KPICard
              title="ORDERS CREATED"
              value={dashboardData.stats.ordersCreated}
              icon="📦"
              color="red"
              subtitle={`+${Math.round(dashboardData.stats.ordersCreated * 0.12)} from previous period`}
            />
            <KPICard
              title="ORDERS CONFIRMED"
              value={dashboardData.stats.ordersConfirmed}
              icon="✅"
              color="green"
              subtitle={`${Math.round((dashboardData.stats.ordersConfirmed / dashboardData.stats.ordersCreated) * 100)}% confirmation rate`}
            />
            <KPICard
              title="ORDERS DELIVERED"
              value={dashboardData.stats.ordersDelivered}
              icon="🚚"
              color="blue"
              subtitle={`${Math.round((dashboardData.stats.ordersDelivered / dashboardData.stats.ordersConfirmed) * 100)}% delivery rate`}
            />
          </div>
          
          {/* Promo Content */}
          <div className="promo-section">
            <PromoCard
              title="Mastering E-commerce in 2025"
              text="Discover the latest trends and strategies to grow your business. Watch this video to learn more."
              imageUrl="https://via.placeholder.com/400x200"
              shopName="Your Shop"
              shopId="STR-EH4433"
              shopAvatar={data?.profile?.avatar || "https://via.placeholder.com/30"}
              ctaText="Watch Video"
            />
          </div>
          
          {/* Analytics Section Title */}
          <div className="section-header">
            <h2 className="section-title">Product Performance</h2>
            <div className="section-actions">
              <button className="section-action-btn">
                🔄 Refresh
              </button>
              <button className="section-action-btn">
                📥 Export
              </button>
            </div>
          </div>
          
          {/* Products Analytics Grid */}
          <div className="products-grid">
            <ProductListCard
              title="Top Confirmed Products"
              products={dashboardData.topConfirmedProducts}
              type="confirmed"
              moreLink="/products/confirmed"
            />
            
            <ProductListCard
              title="Top Delivered Products"
              products={dashboardData.topDeliveredProducts}
              type="delivered"
              moreLink="/products/delivered"
            />
            
            <ProductListCard
              title="Stock Alert Products"
              products={dashboardData.outOfStockProducts}
              type="stock"
              moreLink="/products/stock"
            />
            
            <ProductListCard
              title="Geographic Performance"
              products={dashboardData.topStates}
              type="geography"
              moreLink="/analytics/geography"
            />
          </div>
          
          {/* Analytics Section Title */}
          <div className="section-header">
            <h2 className="section-title">Order Analytics</h2>
            <div className="section-actions">
              <button className="section-action-btn">
                📅 Date Range
              </button>
              <button className="section-action-btn">
                📥 Export
              </button>
            </div>
          </div>
          
          {/* Chart Section */}
          <ChartCard
            title="Daily Created Orders"
            subtitle="Overview of orders created in the selected time period"
          >
            <div className="chart-filter">
              <button className="chart-filter-btn active">Daily</button>
              <button className="chart-filter-btn">Weekly</button>
              <button className="chart-filter-btn">Monthly</button>
            </div>
            
            {/* Enhanced chart with gradient and data points */}
            <div className="chart-visualization">
              <div className="chart-info">
                <div className="chart-stat">
                  <div className="chart-stat-value">12,486</div>
                  <div className="chart-stat-label">Total Orders</div>
                </div>
                <div className="chart-stat">
                  <div className="chart-stat-value">+8.2%</div>
                  <div className="chart-stat-label">Growth Rate</div>
                </div>
              </div>
              <div className="chart-placeholder">
                <div className="bar-chart">
                  {[35, 55, 40, 65, 70, 45, 60, 50, 75, 45, 60, 55].map((height, index) => (
                    <div key={index} className="chart-bar" style={{ height: `${height}%` }}>
                      <div className="chart-bar-tooltip">{Math.round(height * 12)}</div>
                    </div>
                  ))}
                </div>
                <div className="chart-x-axis">
                  {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map(
                    (month, index) => (
                      <div key={index} className="chart-x-label">
                        {month}
                      </div>
                    )
                  )}
                </div>
              </div>
            </div>
          </ChartCard>
        </>
      )}
      
      {activeTab === 'performance' && (
        <div className="performance-section">
          <h3>Performance Metrics</h3>
          <p>This section would contain performance analytics and metrics.</p>
        </div>
      )}
      
      {/* Floating Help Button */}
      <HelpButton onClick={() => alert('Help Center')} />
    </div>
    </StyleChecker>
  );
}

export default SellerDashboard;