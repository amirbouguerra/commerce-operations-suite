import React, { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../../App';
import { useUsers } from '../../context/UserContext';
import PropTypes from 'prop-types';
import './new-dashboard-layout.css';

function SellerDashboard({ data }) {
  const { logout } = useContext(AuthContext);
  const { preferences, setTheme } = useUsers();
  const navigate = useNavigate();
  
  // State for active tab and time filter
  const [activeTab, setActiveTab] = useState('overview');
  const [activeTimeFilter, setActiveTimeFilter] = useState('all');
  const [activeChartFilter, setActiveChartFilter] = useState('daily');
  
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

  // Handle logout
  const handleLogout = () => {
    logout();
    navigate('/login');
  };
  
  // Format number with commas
  const formatNumber = (number) => {
    return number.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  };
  
  return (
    <div className="dashboard-container">
      {/* Dashboard Header - outside the main structure */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h1>Seller Dashboard</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button 
            className="theme-toggle"
            onClick={() => setTheme(preferences.theme === 'light' ? 'dark' : 'light')}
          >
            {preferences.theme === 'light' ? '🌙 Dark Mode' : '☀️ Light Mode'}
          </button>
          <button onClick={handleLogout}>
            Logout
          </button>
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

SellerDashboard.propTypes = {
  data: PropTypes.object
};

export default SellerDashboard;