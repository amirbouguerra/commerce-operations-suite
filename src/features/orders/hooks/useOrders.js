import { useState, useEffect, useCallback } from 'react';

export const useOrders = (shopId) => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    pages: 0
  });
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    confirmed: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
    returned: 0
  });

  const fetchOrders = useCallback(async (filters = {}) => {
    if (!shopId) return;
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('token');
      const queryParams = new URLSearchParams({ shopId: shopId, ...filters }).toString();
      const response = await fetch(`http://localhost:5000/api/orders?${queryParams}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to fetch orders');
      const result = await response.json();
      
      if (result.success) {
        setOrders(result.data.orders || []);
        setStats(result.data.stats || stats);
        setPagination(result.data.pagination || pagination);
      } else {
        throw new Error(result.message || 'Failed to fetch orders');
      }
    } catch (err) {
      console.error('Error fetching orders:', err);
      setError(err.message);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  const fetchOrderDetails = useCallback(async (orderId) => {
    const token = localStorage.getItem('token');
    const response = await fetch(`http://localhost:5000/api/orders/${orderId}`, {
      headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
    });
    const result = await response.json();
    return result.success ? result.data : null;
  }, []);

  const updateOrderStatus = useCallback(async (orderId, newStatus, notes = '') => {
    const token = localStorage.getItem('token');
    const response = await fetch(`http://localhost:5000/api/orders/${orderId}/status`, {
      method: 'PUT',
      headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus, notes })
    });
    const result = await response.json();
    if (result.success) {
      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o));
      fetchOrders();
      return result.data;
    }
    throw new Error(result.message);
  }, [fetchOrders]);

  const updateOrder = useCallback(async (orderId, updateData) => {
    const token = localStorage.getItem('token');
    const response = await fetch(`http://localhost:5000/api/orders/${orderId}`, {
      method: 'PUT',
      headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(updateData)
    });
    const result = await response.json();
    if (result.success) {
      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, ...updateData } : o));
      fetchOrders();
      return result.data;
    }
    throw new Error(result.message);
  }, [fetchOrders]);

  const deleteOrder = useCallback(async (orderId) => {
    const token = localStorage.getItem('token');
    const response = await fetch(`http://localhost:5000/api/orders/${orderId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
    });
    const result = await response.json();
    if (result.success) {
      setOrders(prev => prev.filter(o => o.id !== orderId));
      fetchOrders();
      return true;
    }
    throw new Error(result.message);
  }, [fetchOrders]);

  useEffect(() => {
    if (shopId) fetchOrders();
  }, [shopId, fetchOrders]);

  return { orders, loading, error, stats, pagination, fetchOrders, fetchOrderDetails, updateOrderStatus, updateOrder, deleteOrder };
};

export default useOrders;
