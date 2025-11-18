/**
 * Customers Routes
 * API endpoints for customer management and export
 */

const express = require('express');
const router = express.Router();
const mysql = require('mysql2/promise');

// Database pool (import from server.js or create here)
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'seller_portal',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

/**
 * GET /api/customers
 * Get all customers with optional filters
 * Query params: shop_id, status, search, limit, offset
 */
router.get('/', async (req, res) => {
  try {
    const { shop_id, status, search, limit = 100, offset = 0 } = req.query;
    
    let query = `
      SELECT 
        c.*,
        ca.city,
        ca.state,
        ca.country,
        ca.postal_code,
        ca.address_line1,
        ca.address_line2
      FROM customers c
      LEFT JOIN customer_addresses ca ON c.id = ca.customer_id AND ca.is_default = 1
      WHERE 1=1
    `;
    
    const params = [];
    
    // Filter by status
    if (status) {
      query += ' AND c.status = ?';
      params.push(status);
    }
    
    // Search by name, email, or phone
    if (search) {
      query += ' AND (c.name LIKE ? OR c.email LIKE ? OR c.phone LIKE ?)';
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }
    
    // Order by created_at descending
    query += ' ORDER BY c.created_at DESC';
    
    // Pagination
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const [customers] = await pool.query(query, params);
    
    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM customers c WHERE 1=1';
    const countParams = [];
    
    if (status) {
      countQuery += ' AND c.status = ?';
      countParams.push(status);
    }
    
    if (search) {
      countQuery += ' AND (c.name LIKE ? OR c.email LIKE ? OR c.phone LIKE ?)';
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm, searchTerm);
    }
    
    const [countResult] = await pool.query(countQuery, countParams);
    const total = countResult[0].total;
    
    res.json({
      success: true,
      data: customers,
      pagination: {
        total,
        limit: parseInt(limit),
        offset: parseInt(offset),
        hasMore: (parseInt(offset) + customers.length) < total
      }
    });
    
  } catch (error) {
    console.error('Error fetching customers:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch customers',
      message: error.message
    });
  }
});

/**
 * GET /api/customers/export
 * Get customers for export (with address data)
 * Query params: ids (comma-separated), shop_id, status
 */
router.get('/export', async (req, res) => {
  try {
    const { ids, shop_id, status } = req.query;
    
    let query = `
      SELECT 
        c.id,
        c.shopify_customer_id,
        c.name,
        c.first_name,
        c.last_name,
        c.email,
        c.phone,
        c.date_of_birth,
        c.gender,
        c.status,
        c.created_at,
        c.updated_at,
        ca.city,
        ca.state,
        ca.country,
        ca.postal_code,
        ca.address_line1,
        ca.address_line2,
        ca.phone as address_phone
      FROM customers c
      LEFT JOIN customer_addresses ca ON c.id = ca.customer_id AND ca.is_default = 1
      WHERE 1=1
    `;
    
    const params = [];
    
    // Filter by specific IDs
    if (ids) {
      const idArray = ids.split(',').map(id => parseInt(id.trim())).filter(id => !isNaN(id));
      if (idArray.length > 0) {
        query += ` AND c.id IN (${idArray.map(() => '?').join(',')})`;
        params.push(...idArray);
      }
    }
    
    // Filter by status
    if (status) {
      query += ' AND c.status = ?';
      params.push(status);
    }
    
    query += ' ORDER BY c.created_at DESC';
    
    const [customers] = await pool.query(query, params);
    
    res.json({
      success: true,
      data: customers,
      count: customers.length
    });
    
  } catch (error) {
    console.error('Error exporting customers:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to export customers',
      message: error.message
    });
  }
});

/**
 * GET /api/customers/:id
 * Get single customer by ID
 */
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = `
      SELECT 
        c.*,
        ca.city,
        ca.state,
        ca.country,
        ca.postal_code,
        ca.address_line1,
        ca.address_line2,
        ca.phone as address_phone
      FROM customers c
      LEFT JOIN customer_addresses ca ON c.id = ca.customer_id AND ca.is_default = 1
      WHERE c.id = ?
    `;
    
    const [customers] = await pool.query(query, [id]);
    
    if (customers.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Customer not found'
      });
    }
    
    res.json({
      success: true,
      data: customers[0]
    });
    
  } catch (error) {
    console.error('Error fetching customer:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch customer',
      message: error.message
    });
  }
});

/**
 * GET /api/customers/stats/summary
 * Get customer statistics
 */
router.get('/stats/summary', async (req, res) => {
  try {
    const { shop_id } = req.query;
    
    let baseQuery = 'FROM customers c WHERE 1=1';
    const params = [];
    
    const queries = {
      total: `SELECT COUNT(*) as count ${baseQuery}`,
      active: `SELECT COUNT(*) as count ${baseQuery} AND c.status = 'active'`,
      blocked: `SELECT COUNT(*) as count ${baseQuery} AND c.status = 'blocked'`,
      withEmail: `SELECT COUNT(*) as count ${baseQuery} AND c.email IS NOT NULL AND c.email != ''`,
      withPhone: `SELECT COUNT(*) as count ${baseQuery} AND c.phone IS NOT NULL AND c.phone != ''`,
      thisMonth: `SELECT COUNT(*) as count ${baseQuery} AND c.created_at >= DATE_FORMAT(NOW(), '%Y-%m-01')`,
      thisWeek: `SELECT COUNT(*) as count ${baseQuery} AND c.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)`
    };
    
    const results = {};
    
    for (const [key, query] of Object.entries(queries)) {
      const [result] = await pool.query(query, params);
      results[key] = result[0].count;
    }
    
    res.json({
      success: true,
      data: results
    });
    
  } catch (error) {
    console.error('Error fetching customer stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch customer statistics',
      message: error.message
    });
  }
});

module.exports = router;
