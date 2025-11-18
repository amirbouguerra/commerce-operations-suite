import { useState, useEffect, useCallback } from 'react';

/**
 * Custom hook for managing orders data and operations
 * @param {string} shopId - The shop ID to fetch orders for
 * @returns {Object} Orders state and operations
 */
export const useOrders = (shopId) => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    confirmed: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
    returned: 0
  });

  // Fetch orders from API
  const fetchOrders = useCallback(async (filters = {}) => {
    if (!shopId) return;

    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('token');
      const queryParams = new URLSearchParams({
        shop_id: shopId,
        ...filters
      }).toString();

      const response = await fetch(`http://localhost:5000/api/orders?${queryParams}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch orders');
      }

      const data = await response.json();
      setOrders(data.orders || []);
      
      // Calculate stats
      const statsData = {
        total: data.orders?.length || 0,
        pending: data.orders?.filter(o => o.status === 'pending').length || 0,
        confirmed: data.orders?.filter(o => o.status === 'confirmed').length || 0,
        shipped: data.orders?.filter(o => o.status === 'shipped').length || 0,
        delivered: data.orders?.filter(o => o.status === 'delivered').length || 0,
        cancelled: data.orders?.filter(o => o.status === 'cancelled').length || 0,
        returned: data.orders?.filter(o => o.status === 'returned').length || 0
      };
      setStats(statsData);

    } catch (err) {
      console.error('Error fetching orders:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  // Update order status
  const updateOrderStatus = useCallback(async (orderId, newStatus) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/orders/${orderId}/status`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: newStatus })
      });

      if (!response.ok) {
        throw new Error('Failed to update order status');
      }

      // Refresh orders after update
      await fetchOrders();
      return true;
    } catch (err) {
      console.error('Error updating order status:', err);
      setError(err.message);
      return false;
    }
  }, [fetchOrders]);

  // Delete order
  const deleteOrder = useCallback(async (orderId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/orders/${orderId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error('Failed to delete order');
      }

      // Refresh orders after delete
      await fetchOrders();
      return true;
    } catch (err) {
      console.error('Error deleting order:', err);
      setError(err.message);
      return false;
    }
  }, [fetchOrders]);

  // Initial fetch
  useEffect(() => {
    if (shopId) {
      fetchOrders();
    }
  }, [shopId, fetchOrders]);

  return {
    orders,
    loading,
    error,
    stats,
    fetchOrders,
    updateOrderStatus,
    deleteOrder
  };
};
