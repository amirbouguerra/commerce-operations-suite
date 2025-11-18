import React from 'react';
import '../styles/OrderStats.css';

const OrderStats = ({ stats }) => {
  const statCards = [
    {
      label: 'Total Orders',
      value: stats.total || 0,
      icon: 'fa-shopping-cart',
      color: 'blue'
    },
    {
      label: 'Pending',
      value: stats.pending || 0,
      icon: 'fa-clock-o',
      color: 'orange'
    },
    {
      label: 'Confirmed',
      value: stats.confirmed || 0,
      icon: 'fa-check-circle',
      color: 'green'
    },
    {
      label: 'Shipped',
      value: stats.shipped || 0,
      icon: 'fa-truck',
      color: 'purple'
    },
    {
      label: 'Delivered',
      value: stats.delivered || 0,
      icon: 'fa-check',
      color: 'success'
    },
    {
      label: 'Cancelled',
      value: stats.cancelled || 0,
      icon: 'fa-times-circle',
      color: 'red'
    }
  ];

  return (
    <div className="order-stats-container">
      {statCards.map((stat, index) => (
        <div key={index} className={`order-stat-card stat-${stat.color}`}>
          <div className="stat-icon">
            <i className={`fa ${stat.icon}`}></i>
          </div>
          <div className="stat-content">
            <div className="stat-value">{stat.value}</div>
            <div className="stat-label">{stat.label}</div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default OrderStats;
