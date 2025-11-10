const express = require('express');
const http = require('http');
const mysql = require('mysql2');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const WebSocketServer = require('./websocket-server');
require('dotenv').config();

const app = express();
const server = http.createServer(app);

// Configure CORS for subdomains with dynamic origin checking
app.use(cors({
  // In development, allow all origins to simplify testing
  origin: function(origin, callback) {
    console.log('CORS request from origin:', origin);
    // Allow all origins in development mode
    callback(null, true);
  },
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'Origin', 'X-Requested-With', 
                  'X-Client-Host', 'X-Subdomain'], // Added custom headers here
  exposedHeaders: ['Content-Length', 'X-Content-Type-Options', 'Authorization'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  preflightContinue: false,
  maxAge: 86400, // Cache preflight response for 24 hours
  optionsSuccessStatus: 200 // Use 200 for OPTIONS responses
}));

// Extract subdomain middleware with enhanced detection using both host and origin headers
app.use((req, res, next) => {
  const host = req.get('host') || '';
  const origin = req.get('origin') || '';
  
  console.log('Request host:', host);
  console.log('Request origin:', origin);
  
  // First try to get subdomain from origin (most reliable for browser requests)
  let subdomain = null;
  
  if (origin) {
    try {
      // Parse URL to get hostname without protocol
      const url = new URL(origin);
      const hostname = url.hostname;
      
      console.log('Extracted hostname from origin:', hostname);
      
      if (hostname && hostname.includes('.')) {
        // Get the first part as subdomain
        subdomain = hostname.split('.')[0];
        console.log('Subdomain from origin:', subdomain);
      }
    } catch (e) {
      console.error('Error parsing origin:', e);
    }
  }
  
  // If no subdomain from origin, fall back to host header
  if (!subdomain && host.includes('.')) {
    // Remove port if present
    const hostWithoutPort = host.split(':')[0];
    const parts = hostWithoutPort.split('.');
    
    // Handle cases like sa.localhost or sa.example.com
    subdomain = parts[0];
    console.log('Subdomain from host:', subdomain);
  } else if (!subdomain && (host === 'localhost' || host.startsWith('localhost:'))) {
    // Direct localhost request
    subdomain = 'localhost';
  }
  
  // Final check to ensure we have a subdomain
  if (!subdomain) {
    subdomain = 'localhost'; // Default to localhost if no subdomain found
  }
  
  // Store the subdomain in the request object
  req.subdomain = subdomain;
  
  console.log('Final extracted subdomain:', req.subdomain);
  next();
});

// Other middleware
app.use(express.json());

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads', 'products');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Create shops uploads directory
const shopsUploadsDir = path.join(__dirname, 'uploads', 'shops');
if (!fs.existsSync(shopsUploadsDir)) {
  fs.mkdirSync(shopsUploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Check if this is a shop logo upload based on the route
    if (req.path === '/api/shops' || req.path.includes('/shops')) {
      cb(null, shopsUploadsDir);
    } else {
      cb(null, uploadsDir);
    }
  },
  filename: (req, file, cb) => {
    // Generate unique filename: timestamp-randomstring-originalname
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    const nameWithoutExt = path.basename(file.originalname, ext);
    cb(null, `${nameWithoutExt}-${uniqueSuffix}${ext}`);
  }
});

// File filter to accept only images
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/png', 'image/gif', 'image/jpeg', 'image/svg+xml', 'image/webp', 'image/avif'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only PNG, GIF, JPEG, SVG, WebP, and AVIF are allowed.'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 1572864, // 1.5MB in bytes
    files: 5 // Max 5 files
  }
});

// Serve uploaded images statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Create MySQL connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
}).promise();

// Create seller portal connection pool for locations
const sellerPool = mysql.createPool({
  host: process.env.SELLER_DB_HOST,
  user: process.env.SELLER_DB_USER,
  password: process.env.SELLER_DB_PASSWORD,
  database: process.env.SELLER_DB_NAME,
}).promise();

// Middleware to attach database pools to requests
app.use((req, res, next) => {
  req.pool = pool;
  req.sellerPool = sellerPool;
  next();
});

// Import Shopify routes
const shopifyRoutes = require('./routes/shopify');
app.use('/api/shopify', shopifyRoutes);

// ===== LOCATION ENDPOINTS =====

// Get all active countries
app.get('/api/locations/countries', async (req, res) => {
  try {
    const [countries] = await sellerPool.query(
      'SELECT id, name, code, phone_code FROM countries WHERE status = ? ORDER BY name',
      ['active']
    );
    res.json(countries);
  } catch (error) {
    console.error('Error fetching countries:', error);
    res.status(500).json({ error: 'Failed to fetch countries' });
  }
});

// Get states for a country
app.get('/api/locations/states/:countryId', async (req, res) => {
  try {
    const { countryId } = req.params;
    const [states] = await sellerPool.query(
      'SELECT id, name, code FROM states WHERE country_id = ? AND status = ? ORDER BY name',
      [countryId, 'active']
    );
    res.json(states);
  } catch (error) {
    console.error('Error fetching states:', error);
    res.status(500).json({ error: 'Failed to fetch states' });
  }
});

// Get cities for a state
app.get('/api/locations/cities/:stateId', async (req, res) => {
  try {
    const { stateId } = req.params;
    const [cities] = await sellerPool.query(
      'SELECT id, name FROM cities WHERE state_id = ? AND status = ? ORDER BY name',
      [stateId, 'active']
    );
    res.json(cities);
  } catch (error) {
    console.error('Error fetching cities:', error);
    res.status(500).json({ error: 'Failed to fetch cities' });
  }
});

// Search locations (autocomplete)
app.get('/api/locations/search', async (req, res) => {
  try {
    const { q, type, countryId, stateId } = req.query;
    
    if (!q || q.length < 2) {
      return res.json([]);
    }

    const searchPattern = `%${q}%`;
    let results = [];

    if (type === 'state' && countryId) {
      const [states] = await sellerPool.query(
        'SELECT id, name, code FROM states WHERE country_id = ? AND name LIKE ? AND status = ? ORDER BY name LIMIT 20',
        [countryId, searchPattern, 'active']
      );
      results = states;
    } else if (type === 'city' && stateId) {
      const [cities] = await sellerPool.query(
        'SELECT id, name FROM cities WHERE state_id = ? AND name LIKE ? AND status = ? ORDER BY name LIMIT 20',
        [stateId, searchPattern, 'active']
      );
      results = cities;
    }

    res.json(results);
  } catch (error) {
    console.error('Error searching locations:', error);
    res.status(500).json({ error: 'Failed to search locations' });
  }
});

// ===== END LOCATION ENDPOINTS =====

// Get roles endpoint
app.get('/api/roles', async (req, res) => {
  try {
    const [roles] = await pool.query('SELECT * FROM roles');
    res.json(roles);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error fetching roles' });
  }
});

// Diagnostic endpoint for subdomain detection
app.get('/api/debug/subdomain', (req, res) => {
  const host = req.get('host') || '';
  const origin = req.get('origin') || '';
  
  // Parse origin into components
  let originData = {};
  if (origin) {
    try {
      const url = new URL(origin);
      originData = {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port,
        host: url.host,
        firstPart: url.hostname.split('.')[0]
      };
    } catch (e) {
      originData = { error: e.message };
    }
  }
  
  res.json({
    detectedSubdomain: req.subdomain,
    requestHeaders: {
      host: host,
      origin: origin,
      referer: req.get('referer') || '',
      userAgent: req.get('user-agent') || ''
    },
    originParsed: originData,
    hostParsed: {
      raw: host,
      withoutPort: host.split(':')[0],
      firstPart: host.includes('.') ? host.split(':')[0].split('.')[0] : null
    },
    subdomain: req.subdomain,
    ipAddress: req.ip,
    timestamp: new Date().toISOString()
  });
});

// Middleware to validate subdomain access - improved with better debugging and handling
const validateSubdomainAccess = async (req, res, next) => {
  const host = req.get('host') || '';
  const origin = req.get('origin') || '';
  let subdomain = 'localhost';
  
  // Extract subdomain more carefully, handling port numbers
  if (host.includes('.')) {
    // Remove port if present
    const hostWithoutPort = host.split(':')[0];
    subdomain = hostWithoutPort.split('.')[0];
  }
  
  console.log('Validating access with enhanced logging:', {
    host: host,
    origin: origin,
    subdomain: subdomain,
    path: req.path,
    bodyRole: req.body?.role,
    userRole: req.user?.role
  });

  // Skip validation during development if coming from localhost without subdomain
  if (host === 'localhost' || host.startsWith('localhost:')) {
    console.log('Allowing access for direct localhost request');
    return next();
  }
  
  const role = req.body?.role || req.user?.role;
  console.log('Role from request:', role);

  // If no role is provided in the login request, allow it to proceed
  // The actual role validation will happen after user is found in the database
  if (!role && req.path === '/api/login') {
    console.log('No role specified in login request, allowing to proceed');
    return next();
  }

  // Validate access based on subdomain with more permissive development mode
  switch(subdomain) {
    case 'sa':
      // In development mode, allow login attempts without strict validation
      // The actual validation will happen after authentication
      if (req.path === '/api/login') {
        console.log('Login request on sa subdomain - allowing to proceed');
        return next();
      }
      
      if (role !== 'super_admin') {
        console.log('Access denied for sa subdomain with role:', role);
        return res.status(403).json({ error: 'Access denied. Super admin domain.' });
      }
      break;
    case 'admin':
      // Allow login attempts through
      if (req.path === '/api/login') {
        console.log('Login request on admin subdomain - allowing to proceed');
        return next();
      }
      
      if (role !== 'admin') {
        console.log('Access denied for admin subdomain with role:', role);
        return res.status(403).json({ error: 'Access denied. Admin domain.' });
      }
      break;
    case 'staff':
      // Allow login attempts through
      if (req.path === '/api/login') {
        console.log('Login request on staff subdomain - allowing to proceed');
        return next();
      }
      
      if (!['seller', 'confirmer', 'supervisor'].includes(role)) {
        console.log('Access denied for staff subdomain with role:', role);
        return res.status(403).json({ error: 'Access denied. Staff domain.' });
      }
      break;
    default:
      // Allow without subdomain for development and testing
      console.log('Unknown subdomain:', subdomain, '- allowing for development');
  }

  next();
};

// Register endpoint
app.post('/api/register', validateSubdomainAccess, async (req, res) => {
  try {
    const { email, password, first_name, last_name, phone, role_id } = req.body;
    console.log('Registration attempt:', { email, first_name, last_name, phone, role_id });

    // Validate required fields
    if (!email || !password || !first_name || !last_name || !phone || !role_id) {
      console.log('Missing required fields:', { 
        hasEmail: !!email, 
        hasPassword: !!password, 
        hasFirstName: !!first_name, 
        hasLastName: !!last_name, 
        hasPhone: !!phone, 
        hasRoleId: !!role_id 
      });
      return res.status(400).json({ error: 'All fields are required' });
    }

    // Validate role_id exists and prevent super_admin registration
    const [roles] = await pool.query('SELECT * FROM roles WHERE id = ?', [role_id]);
    if (roles.length === 0) {
      console.log('Invalid role_id:', role_id);
      return res.status(400).json({ error: 'Invalid role selected' });
    }

    // Prevent super_admin registration
    if (roles[0].name.toLowerCase() === 'super_admin') {
      return res.status(403).json({ error: 'Super Admin role cannot be registered' });
    }

    // Check if user already exists
    const [users] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length > 0) {
      return res.status(400).json({ error: 'User already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Start a transaction
    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      console.log('Starting user insertion with role:', roles[0].name);
      
      // Insert new user
      const [result] = await connection.query(
        `INSERT INTO users (
          email, password, first_name, last_name, phone, role_id, 
          status, registration_date
        ) VALUES (?, ?, ?, ?, ?, ?, 'pending', CURRENT_TIMESTAMP)`,
        [email, hashedPassword, first_name, last_name, phone, role_id]
      );
      
      console.log('User inserted successfully, ID:', result.insertId);

      const userId = result.insertId;

      // Get the role name
      const [roleResult] = await connection.query('SELECT name FROM roles WHERE id = ?', [role_id]);
      
      if (roleResult.length === 0) {
        throw new Error('Invalid role_id');
      }

      // Insert into role-specific details table
      const roleName = roleResult[0].name.toLowerCase();
      const detailsTableName = `${roleName}_details`;
      
      await connection.query(
        `INSERT INTO ${detailsTableName} (user_id) VALUES (?)`,
        [userId]
      );

      await connection.commit();
      
      // Get full user data to broadcast
      const [userData] = await connection.query(
        `SELECT u.*, r.name as role_name FROM users u 
         JOIN roles r ON u.role_id = r.id 
         WHERE u.id = ?`,
        [userId]
      );
      
      // Broadcast user registration event
      if (req.broadcastUserEvent && userData[0]) {
        req.broadcastUserEvent('user_registered', userData[0]);
      }
    } catch (error) {
      console.error('Error during user registration transaction:', error);
      await connection.rollback();
      if (error.code === 'ER_NO_REFERENCED_ROW_2') {
        return res.status(400).json({ error: 'Invalid role selected' });
      }
      if (error.code === 'ER_DUP_ENTRY') {
        return res.status(400).json({ error: 'Email already registered' });
      }
      throw error;
    } finally {
      connection.release();
    }

    res.status(201).json({ 
      message: 'Registration successful! Please wait for admin approval.'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error registering user' });
  }
});

// Login endpoint with improved subdomain validation 
app.post('/api/login', validateSubdomainAccess, async (req, res) => {
  // Log the incoming request details for debugging
  console.log('Login request:', {
    host: req.get('host'),
    subdomain: req.subdomain,
    origin: req.get('origin'),
    body: {
      email: req.body.email,
      role: req.body.role || 'not provided'
    }
  });
  try {
    const { email, password } = req.body;

    // Find user
    const [users] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = users[0];

    // Verify password
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check user status
    if (user.status === 'pending') {
      return res.status(403).json({ 
        error: 'Your account is pending approval. Please wait for admin confirmation.' 
      });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({ 
        error: 'Your account has been suspended. Please contact administration.' 
      });
    }

    // Get user role with all details
    const [roles] = await pool.query(
      `SELECT r.name as role, r.id as role_id, r.description
       FROM roles r 
       JOIN users u ON u.role_id = r.id 
       WHERE u.id = ?`,
      [user.id]
    );

    const userRole = roles[0]?.role || null;
    
    // Validate that the user is logging in from the correct subdomain for their role
    const subdomain = req.subdomain;
    console.log(`Validating post-auth: User role: ${userRole}, Subdomain: ${subdomain}`);
    
    // Enhanced logging for debugging
    console.log('Login validation:', {
      userRole: userRole,
      subdomain: subdomain,
      host: req.get('host'),
      origin: req.get('origin')
    });
    
    // Enhanced logging for subdomain validation
    console.log('DETAILED SUBDOMAIN CHECK:', {
      userRole,
      subdomain,
      host: req.get('host'),
      origin: req.get('origin'),
      isStaffOnStaffSubdomain: ['seller', 'confirmer', 'supervisor'].includes(userRole) && subdomain === 'staff',
      isAdminOnAdminSubdomain: userRole === 'admin' && subdomain === 'admin',
      isSuperAdminOnSaSubdomain: userRole === 'super_admin' && subdomain === 'sa'
    });
    
    // Development mode: Allow flexible subdomain matching with detailed logging
    let isValidSubdomain = true;
    
    // Only apply role-based subdomain restrictions if we're on a specific subdomain
    if (subdomain !== 'localhost') {
      if (userRole === 'super_admin' && subdomain !== 'sa') {
        isValidSubdomain = false;
        console.log(`Invalid subdomain for super_admin: ${subdomain}`);
      }
      
      if (userRole === 'admin' && subdomain !== 'admin') {
        isValidSubdomain = false;
        console.log(`Invalid subdomain for admin: ${subdomain}`);
      }
      
      if (['seller', 'confirmer', 'supervisor'].includes(userRole) && subdomain !== 'staff') {
        isValidSubdomain = false;
        console.log(`Invalid subdomain for staff role: ${subdomain}`);
      }
      
      if (!isValidSubdomain) {
        // Map user role to correct subdomain for error message
        let correctSubdomain = 'localhost';
        if (userRole === 'super_admin') correctSubdomain = 'sa.localhost';
        else if (userRole === 'admin') correctSubdomain = 'admin.localhost';
        else if (['seller', 'confirmer', 'supervisor'].includes(userRole)) correctSubdomain = 'staff.localhost';
        
        return res.status(403).json({ 
          error: `${userRole} users must use the ${correctSubdomain} subdomain to log in.`,
          details: {
            currentSubdomain: subdomain,
            requiredSubdomain: correctSubdomain.split('.')[0],
            currentHost: req.get('host'),
            currentOrigin: req.get('origin')
          }
        });
      }
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, email: user.email, role: userRole },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({ token, userId: user.id, role: userRole });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error logging in' });
  }
});

// Middleware to check if user is admin
const isAdmin = async (req, res, next) => {
  try {
    const [roles] = await pool.query(
      'SELECT r.name as role FROM roles r JOIN users u ON u.role_id = r.id WHERE u.id = ?',
      [req.user.userId]
    );
    
    const userRole = roles[0]?.role;
    if (userRole === 'admin' || userRole === 'super_admin') {
      next();
    } else {
      res.status(403).json({ error: 'Access denied. Admin privileges required.' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Error checking admin status' });
  }
};

// Get pending users - Original endpoint
app.get('/api/pending-users', authenticateToken, isAdmin, async (req, res) => {
  try {
    const [users] = await pool.query(`
      SELECT u.*, r.name as role_name 
      FROM users u 
      JOIN roles r ON u.role_id = r.id 
      WHERE u.status = 'pending'
      ORDER BY u.registration_date DESC
    `);
    res.json(users);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error fetching pending users' });
  }
});

// Get all users (for SuperAdmin dashboard)
app.get('/api/users/all', authenticateToken, isAdmin, async (req, res) => {
  try {
    // Only super_admin should access all users
    if (req.user.role !== 'super_admin') {
      return res.status(403).json({ success: false, message: 'Access denied. Super Admin role required.' });
    }
    
    const [users] = await pool.query(`
      SELECT u.*, r.name as role_name 
      FROM users u 
      JOIN roles r ON u.role_id = r.id
      ORDER BY u.created_at DESC
    `);
    
    res.json(users);
  } catch (error) {
    console.error('Error getting all users:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve users' });
  }
});

// Get active users
app.get('/api/users/active', authenticateToken, isAdmin, async (req, res) => {
  try {
    const [users] = await pool.query(`
      SELECT u.*, r.name as role_name 
      FROM users u 
      JOIN roles r ON u.role_id = r.id 
      WHERE u.status = 'active'
      ORDER BY u.created_at DESC
    `);
    
    res.json(users);
  } catch (error) {
    console.error('Error getting active users:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve active users' });
  }
});

// Get pending users - New endpoint to match frontend URL
app.get('/api/users/pending', authenticateToken, isAdmin, async (req, res) => {
  try {
    const [users] = await pool.query(`
      SELECT u.*, r.name as role_name 
      FROM users u 
      JOIN roles r ON u.role_id = r.id 
      WHERE u.status = 'pending'
      ORDER BY u.registration_date DESC
    `);
    console.log('Pending users fetched successfully:', users.length);
    res.json(users);
  } catch (error) {
    console.error('Error fetching pending users:', error);
    res.status(500).json({ error: 'Error fetching pending users' });
  }
});

// Approve or reject user
app.post('/api/users/:userId/:action', authenticateToken, isAdmin, async (req, res) => {
  const { userId, action } = req.params;
  const adminId = req.user.userId;

  try {
    // Get admin's role
    const [adminRole] = await pool.query(
      'SELECT r.name as role FROM roles r JOIN users u ON u.role_id = r.id WHERE u.id = ?',
      [adminId]
    );

    // Get user's role
    const [userRole] = await pool.query(
      'SELECT r.name as role FROM roles r JOIN users u ON u.role_id = r.id WHERE u.id = ?',
      [userId]
    );

    // Check if admin is trying to approve/reject super_admin
    if (userRole[0]?.role === 'super_admin') {
      return res.status(403).json({ error: 'Cannot approve/reject super admin accounts' });
    }

    // Only super_admin can approve/reject admin accounts
    if (userRole[0]?.role === 'admin' && adminRole[0]?.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only super admin can approve/reject admin accounts' });
    }

    if (action === 'approve') {
      await pool.query(`
        UPDATE users 
        SET status = 'active', 
            approved_by = ?,
            approved_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [adminId, userId]);
      
      // Get user data for broadcast
      const [userData] = await pool.query(
        `SELECT u.*, r.name as role_name FROM users u 
         JOIN roles r ON u.role_id = r.id 
         WHERE u.id = ?`,
        [userId]
      );
      
      // Broadcast user approval event
      if (req.broadcastUserEvent && userData[0]) {
        req.broadcastUserEvent('user_approved', userData[0]);
      }
    } else if (action === 'reject') {
      // Instead of deleting, just mark as rejected to avoid foreign key issues
      try {
        // Start a transaction
        const connection = await pool.getConnection();
        await connection.beginTransaction();
        
        try {
          // First try to delete role-specific details
          const roleName = userRole[0].role.toLowerCase();
          // Check if the role details table exists
          const [tables] = await connection.query("SHOW TABLES LIKE ?", [`${roleName}_details`]);
          
          if (tables.length > 0) {
            // Delete role-specific details first
            await connection.query(`DELETE FROM ${roleName}_details WHERE user_id = ?`, [userId]);
          }
          
          // Get user data for broadcast before deletion
          const [userData] = await connection.query(
            `SELECT u.*, r.name as role_name FROM users u 
             JOIN roles r ON u.role_id = r.id 
             WHERE u.id = ?`,
            [userId]
          );
          
          // Then delete the user
          await connection.query('DELETE FROM users WHERE id = ?', [userId]);
          
          await connection.commit();
          
          // Broadcast user rejection event
          if (req.broadcastUserEvent && userData[0]) {
            req.broadcastUserEvent('user_rejected', userData[0]);
          }
        } catch (error) {
          await connection.rollback();
          console.error('Transaction failed:', error);
          
          // If delete fails due to constraints, mark as rejected instead
          await pool.query(`
            UPDATE users 
            SET status = 'rejected', 
                rejected_by = ?,
                rejected_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `, [adminId, userId]);
          
          // Get user data for broadcast
          const [userData] = await pool.query(
            `SELECT u.*, r.name as role_name FROM users u 
             JOIN roles r ON u.role_id = r.id 
             WHERE u.id = ?`,
            [userId]
          );
          
          // Broadcast user rejection event
          if (req.broadcastUserEvent && userData[0]) {
            req.broadcastUserEvent('user_rejected', userData[0]);
          }
        } finally {
          connection.release();
        }
      } catch (error) {
        console.error('Error rejecting user:', error);
        throw error;
      }
    } else {
      return res.status(400).json({ error: 'Invalid action' });
    }

    res.json({ message: `User successfully ${action}ed` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: `Error ${action}ing user` });
  }
});

// Get user profile
app.get('/api/profile', authenticateToken, async (req, res) => {
  try {
    const [users] = await pool.query(`
      SELECT u.*, r.name as role_name 
      FROM users u 
      JOIN roles r ON u.role_id = r.id 
      WHERE u.id = ?
    `, [req.user.userId]);

    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = users[0];
    delete user.password; // Don't send password to client
    res.json(user);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error fetching profile' });
  }
});

// Update user profile
app.put('/api/profile', authenticateToken, async (req, res) => {
  try {
    const { first_name, last_name, phone, current_password, new_password } = req.body;

    // If updating password, verify current password
    if (new_password) {
      const [users] = await pool.query('SELECT password FROM users WHERE id = ?', [req.user.userId]);
      const validPassword = await bcrypt.compare(current_password, users[0].password);
      
      if (!validPassword) {
        return res.status(400).json({ error: 'Current password is incorrect' });
      }
    }

    // Update user information
    if (new_password) {
      const hashedPassword = await bcrypt.hash(new_password, 10);
      await pool.query(`
        UPDATE users 
        SET first_name = ?, last_name = ?, phone = ?, password = ?
        WHERE id = ?
      `, [first_name, last_name, phone, hashedPassword, req.user.userId]);
    } else {
      await pool.query(`
        UPDATE users 
        SET first_name = ?, last_name = ?, phone = ?
        WHERE id = ?
      `, [first_name, last_name, phone, req.user.userId]);
    }

    res.json({ message: 'Profile updated successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error updating profile' });
  }
});

// Protected route for dashboard
app.get('/api/protected', authenticateToken, (req, res) => {
  res.json({ message: `Welcome ${req.user.email}! You are authenticated.` });
});

// Dashboard endpoints
app.get('/api/dashboard/super-admin', authenticateToken, async (req, res) => {
  // Verify user is super admin
  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  try {
    // Get pending users count
    const [pendingUsers] = await pool.query('SELECT COUNT(*) as count FROM users WHERE status = "pending"');
    // Get total users count
    const [totalUsers] = await pool.query('SELECT COUNT(*) as count FROM users');
    // Get user counts by role
    const [usersByRole] = await pool.query(`
      SELECT r.name, COUNT(u.id) as count
      FROM roles r
      LEFT JOIN users u ON r.id = u.role_id
      GROUP BY r.id
    `);
    
    res.json({
      pendingUsersCount: pendingUsers[0].count,
      totalUsersCount: totalUsers[0].count,
      usersByRole
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error fetching dashboard data' });
  }
});

// Admin dashboard endpoint with appropriate data
app.get('/api/dashboard/admin', authenticateToken, async (req, res) => {
  if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  // Return appropriate admin dashboard data
  res.json({
    message: 'Welcome to the Admin Dashboard',
    stats: {
      // Sample stats - replace with real data from your database
      pendingApprovals: 5,
      recentActivity: 12
    }
  });
});

// Staff dashboard endpoint with data for staff roles
app.get('/api/dashboard/staff', authenticateToken, async (req, res) => {
  const staffRoles = ['seller', 'confirmer', 'supervisor'];
  
  if (!staffRoles.includes(req.user.role) && req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  // Return appropriate staff dashboard data based on specific role
  res.json({
    message: `Welcome to the ${req.user.role} Dashboard`,
    stats: {
      // Role-specific sample stats
      completedTasks: 8,
      pendingTasks: 3
    }
  });
});

// Middleware to authenticate JWT token
function authenticateToken(req, res, next) {
  // Support both Authorization header and query string token (for image URLs)
  const authHeader = req.headers['authorization'];
  const headerToken = authHeader && authHeader.split(' ')[1];
  const queryToken = req.query.token;
  
  const token = headerToken || queryToken;

  if (!token) {
    return res.status(401).json({ error: 'Access denied' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
    console.log('🔑 JWT decoded user:', user);
    req.user = user;
    next();
  });
}

const PORT = process.env.PORT || 5000;

// Initialize WebSocket server with debugging
const wss = new WebSocketServer(server, {
  path: '/ws',
  authRequired: true,
  strictAuth: false, // Allow connections even if auth fails in development
  jwtSecret: process.env.JWT_SECRET || 'your-secret-key',
  debug: true // Enable debug logging for WebSocket server
});

// Utility function to broadcast user events via WebSocket
const broadcastUserEvent = (type, userData) => {
  if (!wss) return;
  
  // Broadcast to admin channels
  const eventData = {
    type,
    timestamp: new Date().toISOString(),
    data: userData
  };
  
  switch (type) {
    case 'user_registered':
      // Send notification to admin notification channel
      wss.broadcastToChannel('admin:notifications', {
        ...eventData,
        title: 'New User Registration',
        message: `${userData.first_name} ${userData.last_name} registered as ${userData.role_name || userData.role}`
      });
      
      // Send user data to pending users channel with explicit channel name
      wss.broadcastToChannel('users:pending', {
        ...eventData,
        action: 'add',
        channel: 'users:pending', // Explicitly include the channel name
        type: 'user_registered' // Ensure type is preserved
      });
      
      // Log the broadcast for debugging
      console.log(`[WebSocket] Broadcasting user_registered event to users:pending channel:`, {
        userId: userData.id,
        name: `${userData.first_name} ${userData.last_name}`,
        role: userData.role
      });
      break;
      
    case 'user_approved':
      wss.broadcastToChannel('admin:notifications', {
        ...eventData,
        title: 'User Approved',
        message: `${userData.first_name} ${userData.last_name} was approved`
      });
      // Remove from pending users channel
      wss.broadcastToChannel('users:pending', {
        ...eventData,
        action: 'remove',
        channel: 'users:pending' // Explicitly include the channel name
      });
      
      // Also broadcast to users:all channel for SuperAdmin dashboard
      wss.broadcastToChannel('users:all', {
        ...eventData,
        action: 'update',
        channel: 'users:all' // Explicitly include the channel name
      });
      
      // Notify the specific user
      wss.broadcastToChannel(`user:${userData.id}`, {
        type: 'account_status',
        status: 'approved',
        message: 'Your account has been approved!'
      });
      break;
      
    case 'user_rejected':
      wss.broadcastToChannel('admin:notifications', {
        ...eventData,
        title: 'User Rejected',
        message: `${userData.first_name} ${userData.last_name} was rejected`
      });
      // Remove from pending users channel
      wss.broadcastToChannel('users:pending', {
        ...eventData,
        action: 'remove',
        channel: 'users:pending' // Explicitly include the channel name
      });
      
      // Also broadcast to users:all channel for SuperAdmin dashboard
      wss.broadcastToChannel('users:all', {
        ...eventData,
        action: 'remove', // Use 'remove' instead of 'update' since the user was rejected
        channel: 'users:all', // Explicitly include the channel name
        type: 'user_rejected' // Ensure type is preserved
      });
      
      console.log(`[WebSocket] Broadcasting user_rejected event for ${userData.id} to both channels`);
      break;
  }
};

// Make the broadcast function available to route handlers
app.use((req, res, next) => {
  req.broadcastUserEvent = broadcastUserEvent;
  next();
});

// ============================================
// PRODUCT MANAGEMENT ENDPOINTS
// ============================================

// Get product categories
app.get('/api/products/categories', authenticateToken, async (req, res) => {
  try {
    const sellerDb = mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: 'seller_portal'
    });

    sellerDb.query(
      'SELECT id, name, parent_id, description, status FROM product_categories WHERE status = ? ORDER BY name',
      ['active'],
      (error, results) => {
        sellerDb.end();
        
        if (error) {
          console.error('Error fetching categories:', error);
          return res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch categories' 
          });
        }
        
        res.json({ success: true, categories: results });
      }
    );
  } catch (error) {
    console.error('Categories endpoint error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error' 
    });
  }
});

// Generate unique product ID
function generateProductId() {
  const randomNum = Math.floor(100000 + Math.random() * 900000);
  return `PRD-${randomNum}`;
}

// Upload product images endpoint
app.post('/api/products/upload-images', authenticateToken, upload.array('images', 5), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No files uploaded'
      });
    }

    // Return file information
    const uploadedFiles = req.files.map(file => ({
      filename: file.filename,
      originalName: file.originalname,
      path: `/uploads/products/${file.filename}`,
      size: file.size,
      mimetype: file.mimetype
    }));

    res.json({
      success: true,
      message: `${req.files.length} image(s) uploaded successfully`,
      files: uploadedFiles
    });
  } catch (error) {
    console.error('Error uploading images:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error uploading images'
    });
  }
});

// Secure image serving - requires authentication and ownership verification
app.get('/api/secure-image/products/:filename', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId || req.user.id;
    const { filename } = req.params;
    
    // Construct the file path
    const filePath = path.join(__dirname, 'uploads', 'products', filename);
    
    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: 'Image not found'
      });
    }

    // Connect to seller database
    const sellerDb = mysql.createConnection({
      host: process.env.SELLER_DB_HOST,
      user: process.env.SELLER_DB_USER,
      password: process.env.SELLER_DB_PASSWORD,
      database: process.env.SELLER_DB_NAME
    });

    sellerDb.connect(err => {
      if (err) {
        console.error('Database connection error:', err);
        return res.status(500).json({
          success: false,
          message: 'Database error'
        });
      }

      // Find the product that owns this image
      const imageUrl = `/uploads/products/${filename}`;
      const query = `
        SELECT p.seller_id 
        FROM products p
        INNER JOIN product_images pi ON p.id = pi.product_id
        WHERE pi.image_url = ?
        LIMIT 1
      `;

      sellerDb.query(query, [imageUrl], (error, results) => {
        sellerDb.end();

        if (error) {
          console.error('Query error:', error);
          return res.status(500).json({
            success: false,
            message: 'Error verifying image ownership'
          });
        }

        // Check if image belongs to a product owned by this user
        if (results.length === 0 || results[0].seller_id !== userId) {
          return res.status(403).json({
            success: false,
            message: 'Access denied - you do not own this image'
          });
        }

        // User owns the image, serve it
        const ext = path.extname(filename).toLowerCase();
        const mimeTypes = {
          '.jpg': 'image/jpeg',
          '.jpeg': 'image/jpeg',
          '.png': 'image/png',
          '.gif': 'image/gif',
          '.svg': 'image/svg+xml',
          '.webp': 'image/webp',
          '.avif': 'image/avif'
        };

        res.setHeader('Content-Type', mimeTypes[ext] || 'application/octet-stream');
        res.setHeader('Cache-Control', 'private, max-age=86400'); // Cache for 24 hours
        res.sendFile(filePath);
      });
    });
  } catch (error) {
    console.error('Secure image error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// ==================== SHOP ENDPOINTS ====================

// Create a new shop
app.post('/api/shops', authenticateToken, upload.single('logo'), async (req, res) => {
  try {
    const {
      name,
      description,
      phone,
      state,
      city,
      street_address,
      facebook,
      instagram,
      linkedin,
      tiktok,
      twitter,
      viber,
      whatsapp,
      youtube,
      commercial_register_id,
      registration_article,
      tax_id,
      statistical_id
    } = req.body;

    // Validation
    if (!name || !phone || !street_address) {
      return res.status(400).json({
        success: false,
        message: 'Store name, phone, and street address are required'
      });
    }

    const userId = req.user.userId || req.user.id;
    
    // Get user from auth_system database
    const authDb = mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: 'auth_system'
    });

    authDb.query(
      'SELECT id FROM users WHERE id = ?',
      [userId],
      (authError, authResults) => {
        authDb.end();
        
        if (authError || !authResults || authResults.length === 0) {
          return res.status(400).json({
            success: false,
            message: 'User not found'
          });
        }

        const sellerId = authResults[0].id;

        // Connect to seller_portal database
        const sellerDb = mysql.createConnection({
          host: process.env.DB_HOST || 'localhost',
          user: process.env.DB_USER || 'root',
          password: process.env.DB_PASSWORD || '',
          database: 'seller_portal'
        });

        // Check if user has reached the shop limit (max 20 shops)
        sellerDb.query(
          'SELECT id FROM shops WHERE seller_id = ?',
          [sellerId],
          (checkError, checkResults) => {
            if (checkError) {
              sellerDb.end();
              return res.status(500).json({
                success: false,
                message: 'Database error'
              });
            }

            if (checkResults && checkResults.length >= 20) {
              sellerDb.end();
              return res.status(400).json({
                success: false,
                message: 'You have reached the maximum limit of 20 shops per seller.'
              });
            }

            // Prepare logo path
            let logoPath = null;
            if (req.file) {
              logoPath = `/uploads/shops/${req.file.filename}`;
            }

            // Insert shop
            const shopData = {
              seller_id: sellerId,
              name,
              description: description || null,
              phone,
              state: state || null,
              city: city || null,
              street_address,
              logo: logoPath,  // Use logo as column name
              facebook: facebook || null,
              instagram: instagram || null,
              linkedin: linkedin || null,
              tiktok: tiktok || null,
              twitter: twitter || null,
              viber: viber || null,
              whatsapp: whatsapp || null,
              youtube: youtube || null,
              commercial_register_id: commercial_register_id || null,
              registration_article: registration_article || null,
              tax_id: tax_id || null,
              statistical_id: statistical_id || null,
              status: 'active'
            };

            sellerDb.query(
              'INSERT INTO shops SET ?',
              shopData,
              (insertError, insertResult) => {
                sellerDb.end();
                
                if (insertError) {
                  console.error('Error inserting shop:', insertError);
                  return res.status(500).json({
                    success: false,
                    message: 'Failed to create shop'
                  });
                }

                res.status(201).json({
                  success: true,
                  message: 'Shop created successfully',
                  shopId: insertResult.insertId
                });
              }
            );
          }
        );
      }
    );
  } catch (error) {
    console.error('Shop creation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// Get seller's shop
app.get('/api/shops/my-shop', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId || req.user.id;
    
    // Get user from auth_system database
    const authDb = mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: 'auth_system'
    });

    authDb.query(
      'SELECT id FROM users WHERE id = ?',
      [userId],
      (authError, authResults) => {
        authDb.end();
        
        if (authError || !authResults || authResults.length === 0) {
          return res.status(400).json({
            success: false,
            message: 'User not found'
          });
        }

        const sellerId = authResults[0].id;

        // Connect to seller_portal database
        const sellerDb = mysql.createConnection({
          host: process.env.DB_HOST || 'localhost',
          user: process.env.DB_USER || 'root',
          password: process.env.DB_PASSWORD || '',
          database: 'seller_portal'
        });

        sellerDb.query(
          'SELECT * FROM shops WHERE seller_id = ?',
          [sellerId],
          (shopError, shopResults) => {
            sellerDb.end();
            
            if (shopError) {
              return res.status(500).json({
                success: false,
                message: 'Database error'
              });
            }

            if (!shopResults || shopResults.length === 0) {
              return res.status(404).json({
                success: false,
                message: 'No shop found'
              });
            }

            res.json({
              success: true,
              shop: shopResults[0]
            });
          }
        );
      }
    );
  } catch (error) {
    console.error('Get shop error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// Get all shops for the current seller
app.get('/api/shops', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId || req.user.id;
    
    // Get user from auth_system database
    const authDb = mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: 'auth_system'
    });

    authDb.query(
      'SELECT id FROM users WHERE id = ?',
      [userId],
      (authError, authResults) => {
        authDb.end();
        
        if (authError || !authResults || authResults.length === 0) {
          return res.status(400).json({
            success: false,
            message: 'User not found'
          });
        }

        const sellerId = authResults[0].id;

        // Connect to seller_portal database
        const sellerDb = mysql.createConnection({
          host: process.env.DB_HOST || 'localhost',
          user: process.env.DB_USER || 'root',
          password: process.env.DB_PASSWORD || '',
          database: 'seller_portal'
        });

        // Get all shops for this seller with product counts
        const query = `
          SELECT 
            s.*,
            COUNT(DISTINCT p.id) as product_count,
            COUNT(DISTINCT CASE WHEN p.status = 'active' THEN p.id END) as active_products,
            COALESCE(SUM(i.quantity), 0) as total_inventory
          FROM shops s
          LEFT JOIN products p ON s.id = p.shop_id
          LEFT JOIN inventory i ON s.id = i.shop_id
          WHERE s.seller_id = ?
          GROUP BY s.id
          ORDER BY s.created_at DESC
        `;

        sellerDb.query(query, [sellerId], (shopError, shopResults) => {
          sellerDb.end();
          
          if (shopError) {
            console.error('Error fetching shops:', shopError);
            return res.status(500).json({
              success: false,
              message: 'Database error'
            });
          }

          console.log('=== SHOPS QUERY RESULTS ===');
          console.log('Shop results:', shopResults);
          console.log('Shop IDs:', shopResults?.map(s => ({ id: s.id, type: typeof s.id })));

          res.json({
            success: true,
            shops: shopResults || []
          });
        });
      }
    );
  } catch (error) {
    console.error('Get shops error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// Update a shop
app.put('/api/shops/:id', authenticateToken, upload.single('logo'), async (req, res) => {
  try {
    const shopId = req.params.id;
    console.log('=== UPDATE SHOP REQUEST ===');
    console.log('Shop ID from URL:', shopId, typeof shopId);
    console.log('Request body:', req.body);
    console.log('User:', req.user);
    
    const {
      name,
      description,
      phone,
      country,
      state,
      city,
      street_address,
      facebook,
      instagram,
      linkedin,
      tiktok,
      twitter,
      viber,
      whatsapp,
      youtube,
      commercial_register_id,
      registration_article,
      tax_id,
      statistical_id
    } = req.body;

    // Validation
    if (!name || !phone || !street_address) {
      return res.status(400).json({
        success: false,
        message: 'Store name, phone, and street address are required'
      });
    }

    const userId = req.user.userId || req.user.id;
    
    // Get user from auth_system database
    const authDb = mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: 'auth_system'
    });

    authDb.query(
      'SELECT id FROM users WHERE id = ?',
      [userId],
      (authError, authResults) => {
        authDb.end();
        
        if (authError || !authResults || authResults.length === 0) {
          return res.status(400).json({
            success: false,
            message: 'User not found'
          });
        }

        const sellerId = authResults[0].id;

        // Connect to seller_portal database
        const sellerDb = mysql.createConnection({
          host: process.env.DB_HOST || 'localhost',
          user: process.env.DB_USER || 'root',
          password: process.env.DB_PASSWORD || '',
          database: 'seller_portal'
        });

        // First verify that the shop belongs to this seller
        console.log('Checking shop ownership:', { shopId, sellerId, shopIdType: typeof shopId });
        
        // Try to find shop by id - works for both VARCHAR and INT
        const checkQuery = 'SELECT * FROM shops WHERE id = ? AND seller_id = ?';
        console.log('Check query:', checkQuery, [shopId, sellerId]);
        
        sellerDb.query(
          checkQuery,
          [shopId, sellerId],
          (checkError, checkResults) => {
            console.log('Check query error:', checkError);
            console.log('Check query results:', checkResults);
            console.log('Check results length:', checkResults?.length);
            
            if (checkError) {
              console.error('Database check error:', checkError);
              sellerDb.end();
              return res.status(500).json({
                success: false,
                message: 'Database error: ' + checkError.message
              });
            }

            if (!checkResults || checkResults.length === 0) {
              sellerDb.end();
              return res.status(404).json({
                success: false,
                message: 'Shop not found or you do not have permission to update it'
              });
            }

            const oldLogoPath = checkResults[0].logo;

            // Prepare update data
            const updateData = {
              name,
              description: description || null,
              phone,
              state: state || null,
              city: city || null,
              street_address,
              facebook: facebook || null,
              instagram: instagram || null,
              linkedin: linkedin || null,
              tiktok: tiktok || null,
              twitter: twitter || null,
              viber: viber || null,
              whatsapp: whatsapp || null,
              youtube: youtube || null,
              commercial_register_id: commercial_register_id || null,
              registration_article: registration_article || null,
              tax_id: tax_id || null,
              statistical_id: statistical_id || null
            };

            // If new logo is uploaded, add it to update data
            if (req.file) {
              updateData.logo = `/uploads/shops/${req.file.filename}`;
              
              // Delete old logo file if it exists
              if (oldLogoPath) {
                const oldLogoFullPath = path.join(__dirname, oldLogoPath);
                fs.unlink(oldLogoFullPath, (unlinkErr) => {
                  if (unlinkErr) console.error('Error deleting old logo:', unlinkErr);
                });
              }
            }

            // Update shop
            sellerDb.query(
              'UPDATE shops SET ? WHERE id = ? AND seller_id = ?',
              [updateData, shopId, sellerId],
              (updateError, updateResult) => {
                sellerDb.end();
                
                if (updateError) {
                  console.error('Error updating shop:', updateError);
                  return res.status(500).json({
                    success: false,
                    message: 'Failed to update shop'
                  });
                }

                if (updateResult.affectedRows === 0) {
                  return res.status(404).json({
                    success: false,
                    message: 'Shop not found'
                  });
                }

                res.json({
                  success: true,
                  message: 'Shop updated successfully'
                });
              }
            );
          }
        );
      }
    );
  } catch (error) {
    console.error('Shop update error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// Delete a shop
app.delete('/api/shops/:id', authenticateToken, async (req, res) => {
  try {
    const shopId = req.params.id;
    const userId = req.user.userId || req.user.id;
    
    console.log('=== DELETE SHOP REQUEST ===');
    console.log('Shop ID:', shopId);
    console.log('User ID:', userId);
    
    // Get user from auth_system database
    const authDb = mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: 'auth_system'
    });

    authDb.query(
      'SELECT id FROM users WHERE id = ?',
      [userId],
      (authError, authResults) => {
        authDb.end();
        
        if (authError || !authResults || authResults.length === 0) {
          return res.status(400).json({
            success: false,
            message: 'User not found'
          });
        }

        const sellerId = authResults[0].id;

        // Connect to seller_portal database
        const sellerDb = mysql.createConnection({
          host: process.env.DB_HOST || 'localhost',
          user: process.env.DB_USER || 'root',
          password: process.env.DB_PASSWORD || '',
          database: 'seller_portal'
        });

        // Check if shop belongs to this seller and get its data
        sellerDb.query(
          'SELECT * FROM shops WHERE id = ? AND seller_id = ?',
          [shopId, sellerId],
          (checkError, checkResults) => {
            if (checkError) {
              console.error('Database check error:', checkError);
              sellerDb.end();
              return res.status(500).json({
                success: false,
                message: 'Database error: ' + checkError.message
              });
            }

            if (!checkResults || checkResults.length === 0) {
              sellerDb.end();
              return res.status(404).json({
                success: false,
                message: 'Shop not found or you do not have permission to delete it'
              });
            }

            const shop = checkResults[0];
            const logoPath = shop.logo;

            // Delete the shop
            sellerDb.query(
              'DELETE FROM shops WHERE id = ? AND seller_id = ?',
              [shopId, sellerId],
              (deleteError, deleteResult) => {
                sellerDb.end();
                
                if (deleteError) {
                  console.error('Error deleting shop:', deleteError);
                  return res.status(500).json({
                    success: false,
                    message: 'Failed to delete shop: ' + deleteError.message
                  });
                }

                if (deleteResult.affectedRows === 0) {
                  return res.status(404).json({
                    success: false,
                    message: 'Shop not found'
                  });
                }

                // Delete shop logo file if it exists
                if (logoPath) {
                  const logoFullPath = path.join(__dirname, logoPath);
                  fs.unlink(logoFullPath, (unlinkErr) => {
                    if (unlinkErr) console.error('Error deleting shop logo:', unlinkErr);
                  });
                }

                res.json({
                  success: true,
                  message: 'Shop deleted successfully'
                });
              }
            );
          }
        );
      }
    );
  } catch (error) {
    console.error('Shop deletion error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
});

// ==================== PRODUCT ENDPOINTS ====================

// Create a new product
app.post('/api/products', authenticateToken, async (req, res) => {
  try {
    const {
      name,
      description,
      category_id,
      purchasing_price,
      selling_price,
      sku,
      size,
      weight_grams,
      creative_link,
      landing_page_link,
      status = 'active',
      images = [],
      variants = []
    } = req.body;

    // Validation
    if (!name || !purchasing_price || !selling_price) {
      return res.status(400).json({
        success: false,
        message: 'Name, purchasing price, and selling price are required'
      });
    }

    const userId = req.user.userId || req.user.id; // Support both formats
    
    console.log('Creating product for user:', userId);
    console.log('Request user object:', req.user);
    
    // Get user's seller_id and shop_id from auth_system database
    const authDb = mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: 'auth_system'
    });

    authDb.query(
      'SELECT id FROM users WHERE id = ?',
      [userId],
      (authError, authResults) => {
        authDb.end();
        
        if (authError || !authResults || authResults.length === 0) {
          console.error('Error fetching user:', authError);
          console.error('User ID attempted:', userId);
          return res.status(400).json({
            success: false,
            message: 'User not found'
          });
        }

        const sellerId = authResults[0].id;

        // Connect to seller_portal database
        const sellerDb = mysql.createConnection({
          host: process.env.DB_HOST || 'localhost',
          user: process.env.DB_USER || 'root',
          password: process.env.DB_PASSWORD || '',
          database: 'seller_portal'
        });

        // Check if user has a shop
        sellerDb.query(
          'SELECT id FROM shops WHERE seller_id = ? AND status = ? LIMIT 1',
          [sellerId, 'active'],
          (shopError, shopResults) => {
            if (shopError) {
              sellerDb.end();
              console.error('Error fetching shop:', shopError);
              return res.status(500).json({
                success: false,
                message: 'Failed to fetch shop information'
              });
            }

            if (!shopResults || shopResults.length === 0) {
              sellerDb.end();
              return res.status(400).json({
                success: false,
                message: 'No active shop found. Please create a shop first.'
              });
            }

            const shopId = shopResults[0].id;
            const productId = generateProductId();

            // Insert product
            const productData = {
              id: productId,
              seller_id: sellerId,
              shop_id: shopId,
              name,
              description: description || null,
              category_id: category_id || null,
              purchasing_price: parseFloat(purchasing_price),
              selling_price: parseFloat(selling_price),
              sku: sku || null,
              size: size || null,
              weight_grams: weight_grams ? parseFloat(weight_grams) : null,
              creative_link: creative_link || null,
              landing_page_link: landing_page_link || null,
              status: status || 'active',
              created_by: userId,
              updated_by: userId
            };

            sellerDb.query(
              'INSERT INTO products SET ?',
              productData,
              (insertError, insertResults) => {
                if (insertError) {
                  sellerDb.end();
                  console.error('Error creating product:', insertError);
                  return res.status(500).json({
                    success: false,
                    message: 'Failed to create product',
                    error: insertError.message
                  });
                }

                // Insert images if provided
                console.log('Images received:', images);
                console.log('Images type:', typeof images);
                console.log('Images is array:', Array.isArray(images));
                
                if (images && images.length > 0) {
                  console.log('Processing', images.length, 'images for product', productId);
                  
                  const imageValues = images.map((img, index) => {
                    // Handle both string paths and object format
                    const imageUrl = typeof img === 'string' ? img : (img.url || img.image_url);
                    const isPrimary = typeof img === 'object' ? (img.is_primary || (index === 0 ? 1 : 0)) : (index === 0 ? 1 : 0);
                    const displayOrder = typeof img === 'object' ? (img.display_order || index) : index;
                    
                    console.log(`Image ${index}:`, { imageUrl, isPrimary, displayOrder });
                    return [productId, imageUrl, isPrimary, displayOrder];
                  });

                  console.log('Image values to insert:', imageValues);
                  
                  sellerDb.query(
                    'INSERT INTO product_images (product_id, image_url, is_primary, display_order) VALUES ?',
                    [imageValues],
                    (imgError, imgResult) => {
                      if (imgError) {
                        console.error('Error inserting images:', imgError);
                      } else {
                        console.log('Images inserted successfully:', imgResult.affectedRows, 'rows');
                      }
                    }
                  );
                } else {
                  console.log('No images to insert - images array is empty or undefined');
                }

                // Insert variants if provided
                if (variants && variants.length > 0) {
                  variants.forEach((variant, index) => {
                    const variantId = `${productId}-V${index + 1}`;
                    const variantData = {
                      id: variantId,
                      parent_product_id: productId,
                      name: variant.name || null,
                      purchasing_price: parseFloat(variant.purchasing_price),
                      selling_price: parseFloat(variant.selling_price),
                      sku: variant.sku || null,
                      size: variant.size || null,
                      weight_grams: variant.weight_grams ? parseFloat(variant.weight_grams) : null,
                      status: variant.status || 'active'
                    };

                    sellerDb.query(
                      'INSERT INTO product_variants SET ?',
                      variantData,
                      (variantError) => {
                        if (variantError) {
                          console.error('Error inserting variant:', variantError);
                        }
                      }
                    );
                  });
                }

                sellerDb.end();

                res.status(201).json({
                  success: true,
                  message: 'Product created successfully',
                  product: {
                    id: productId,
                    ...productData
                  }
                });
              }
            );
          }
        );
      }
    );
  } catch (error) {
    console.error('Product creation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// Get all products for the authenticated seller
app.get('/api/products', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId || req.user.id;
    console.log('Fetching products for user:', userId);
    console.log('Request user object:', req.user);
    
    // Get seller's products with category and shop information
    const sellerDb = mysql.createConnection({
      host: process.env.SELLER_DB_HOST,
      user: process.env.SELLER_DB_USER,
      password: process.env.SELLER_DB_PASSWORD,
      database: process.env.SELLER_DB_NAME
    });

    sellerDb.connect((err) => {
      if (err) {
        console.error('Error connecting to seller database:', err);
        return res.status(500).json({
          success: false,
          message: 'Database connection error',
          error: err.message
        });
      }

      console.log('Connected to seller database, executing query...');

      // Check if shop_id filter is provided
      const shopId = req.query.shop_id;
      console.log('===== FETCHING PRODUCTS =====');
      console.log('Shop filter from query:', shopId);
      console.log('User ID:', userId);

      // Query to get products with joined data
      let query = `
        SELECT 
          p.id,
          p.name,
          p.description,
          p.purchasing_price,
          p.selling_price,
          p.sku,
          p.size,
          p.weight_grams,
          p.creative_link,
          p.landing_page_link,
          p.fulfillment_type,
          p.confirmation_type,
          p.status,
          p.created_at,
          p.updated_at,
          s.name as shop_name,
          s.id as shop_id,
          pc.name as category_name,
          pc.id as category_id,
          COALESCE(i.quantity, 0) as inventory_quantity
        FROM products p
        LEFT JOIN shops s ON p.shop_id = s.id
        LEFT JOIN product_categories pc ON p.category_id = pc.id
        LEFT JOIN inventory i ON p.id = i.product_id AND p.shop_id = i.shop_id
        WHERE p.seller_id = ?
      `;

      const queryParams = [userId];

      // Add shop filter if provided
      if (shopId) {
        // Handle both numeric and string shop IDs by converting both to strings for comparison
        query += ' AND CAST(p.shop_id AS CHAR) = CAST(? AS CHAR)';
        queryParams.push(shopId);
        console.log('Added shop filter to query. Params:', queryParams);
      } else {
        console.log('No shop filter applied - showing all products');
      }

      query += ' ORDER BY p.created_at DESC';
      console.log('Final query:', query);

      sellerDb.query(query, queryParams, (error, results) => {
        sellerDb.end();

        if (error) {
          console.error('Error fetching products:', error);
          return res.status(500).json({
            success: false,
            message: 'Error fetching products',
            error: error.message
          });
        }

        console.log(`Found ${results.length} products for user ${userId}`);
        if (results.length > 0) {
          console.log('Product details:', results.map(p => ({ 
            id: p.id, 
            name: p.name, 
            shop_id: p.shop_id, 
            shop_name: p.shop_name 
          })));
        }
        console.log('=============================');
        res.json({
          success: true,
          products: results,
          count: results.length
        });
      });
    });
  } catch (error) {
    console.error('Products fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// Get a single product by ID
app.get('/api/products/:productId', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId || req.user.id;
    const { productId } = req.params;
    
    const sellerDb = mysql.createConnection({
      host: process.env.SELLER_DB_HOST,
      user: process.env.SELLER_DB_USER,
      password: process.env.SELLER_DB_PASSWORD,
      database: process.env.SELLER_DB_NAME
    });

    sellerDb.connect((err) => {
      if (err) {
        console.error('Error connecting to seller database:', err);
        return res.status(500).json({
          success: false,
          message: 'Database connection error',
          error: err.message
        });
      }

      const query = `
        SELECT 
          p.*,
          s.name as shop_name,
          pc.name as category_name
        FROM products p
        LEFT JOIN shops s ON p.shop_id = s.id
        LEFT JOIN product_categories pc ON p.category_id = pc.id
        WHERE p.id = ? AND p.seller_id = ?
      `;

      sellerDb.query(query, [productId, userId], (error, results) => {
        if (error) {
          sellerDb.end();
          console.error('Error fetching product:', error);
          return res.status(500).json({
            success: false,
            message: 'Error fetching product',
            error: error.message
          });
        }

        if (results.length === 0) {
          sellerDb.end();
          return res.status(404).json({
            success: false,
            message: 'Product not found'
          });
        }

        const product = results[0];

        // Fetch product images
        const imagesQuery = `
          SELECT id, product_id, image_url, is_primary, display_order, created_at
          FROM product_images
          WHERE product_id = ?
          ORDER BY display_order ASC, is_primary DESC
        `;

        sellerDb.query(imagesQuery, [productId], (imagesError, images) => {
          sellerDb.end();

          if (imagesError) {
            console.error('Error fetching product images:', imagesError);
            // Still return product data even if images fail
            return res.json({
              success: true,
              product: {
                ...product,
                images: []
              }
            });
          }

          res.json({
            success: true,
            product: {
              ...product,
              images: images || []
            }
          });
        });
      });
    });
  } catch (error) {
    console.error('Product fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// Get product images
app.get('/api/products/:productId/images', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId || req.user.id;
    const { productId } = req.params;

    const sellerDb = mysql.createConnection({
      host: process.env.SELLER_DB_HOST,
      user: process.env.SELLER_DB_USER,
      password: process.env.SELLER_DB_PASSWORD,
      database: process.env.SELLER_DB_NAME
    });

    sellerDb.connect(err => {
      if (err) {
        console.error('Seller DB connection error:', err);
        return res.status(500).json({
          success: false,
          message: 'Database connection error'
        });
      }

      // First verify the product belongs to the user
      const verifyQuery = 'SELECT seller_id FROM products WHERE id = ?';
      sellerDb.query(verifyQuery, [productId], (verifyError, verifyResults) => {
        if (verifyError || verifyResults.length === 0) {
          sellerDb.end();
          return res.status(404).json({
            success: false,
            message: 'Product not found'
          });
        }

        if (verifyResults[0].seller_id !== userId) {
          sellerDb.end();
          return res.status(403).json({
            success: false,
            message: 'Access denied'
          });
        }

        // Get images
        const imagesQuery = `
          SELECT id, product_id, image_url, is_primary, display_order, created_at
          FROM product_images
          WHERE product_id = ?
          ORDER BY display_order ASC, is_primary DESC
        `;

        sellerDb.query(imagesQuery, [productId], (imagesError, images) => {
          sellerDb.end();

          if (imagesError) {
            console.error('Error fetching images:', imagesError);
            return res.status(500).json({
              success: false,
              message: 'Error fetching images'
            });
          }

          res.json({
            success: true,
            images: images || []
          });
        });
      });
    });
  } catch (error) {
    console.error('Images fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// Update a product
app.put('/api/products/:productId', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId || req.user.id;
    const { productId } = req.params;
    const {
      name,
      description,
      category_id,
      purchasing_price,
      selling_price,
      sku,
      size,
      weight_grams,
      creative_link,
      landing_page_link,
      status,
      images = []
    } = req.body;

    // Validation
    if (!name || !purchasing_price || !selling_price) {
      return res.status(400).json({
        success: false,
        message: 'Name, purchasing price, and selling price are required'
      });
    }

    console.log('Updating product:', productId, 'for user:', userId);
    console.log('Images received:', images);

    const sellerDb = mysql.createConnection({
      host: process.env.SELLER_DB_HOST,
      user: process.env.SELLER_DB_USER,
      password: process.env.SELLER_DB_PASSWORD,
      database: process.env.SELLER_DB_NAME
    });

    sellerDb.connect((err) => {
      if (err) {
        console.error('Error connecting to seller database:', err);
        return res.status(500).json({
          success: false,
          message: 'Database connection error',
          error: err.message
        });
      }

      // First, verify the product belongs to this seller
      sellerDb.query(
        'SELECT id, seller_id FROM products WHERE id = ?',
        [productId],
        (error, results) => {
          if (error) {
            sellerDb.end();
            console.error('Error checking product ownership:', error);
            return res.status(500).json({
              success: false,
              message: 'Error checking product',
              error: error.message
            });
          }

          if (results.length === 0) {
            sellerDb.end();
            return res.status(404).json({
              success: false,
              message: 'Product not found'
            });
          }

          if (results[0].seller_id !== userId) {
            sellerDb.end();
            return res.status(403).json({
              success: false,
              message: 'You do not have permission to edit this product'
            });
          }

          // Update the product
          const updateData = {
            name,
            description: description || null,
            category_id: category_id || null,
            purchasing_price: parseFloat(purchasing_price),
            selling_price: parseFloat(selling_price),
            sku: sku || null,
            size: size || null,
            weight_grams: weight_grams ? parseFloat(weight_grams) : null,
            creative_link: creative_link || null,
            landing_page_link: landing_page_link || null,
            status: status || 'active',
            updated_by: userId
          };

          sellerDb.query(
            'UPDATE products SET ? WHERE id = ?',
            [updateData, productId],
            (updateError) => {
              if (updateError) {
                sellerDb.end();
                console.error('Error updating product:', updateError);
                return res.status(500).json({
                  success: false,
                  message: 'Error updating product',
                  error: updateError.message
                });
              }

              console.log(`Product ${productId} updated successfully`);

              // Handle images update if provided
              if (images && images.length > 0) {
                console.log('Updating images for product', productId);
                
                // Delete existing images first
                sellerDb.query(
                  'DELETE FROM product_images WHERE product_id = ?',
                  [productId],
                  (deleteError) => {
                    if (deleteError) {
                      sellerDb.end();
                      console.error('Error deleting old images:', deleteError);
                      return res.status(500).json({
                        success: false,
                        message: 'Error updating product images',
                        error: deleteError.message
                      });
                    }

                    // Insert new images
                    const imageValues = images.map((img, index) => {
                      const imageUrl = typeof img === 'string' ? img : (img.url || img.image_url);
                      const isPrimary = typeof img === 'object' ? (img.is_primary || (index === 0 ? 1 : 0)) : (index === 0 ? 1 : 0);
                      const displayOrder = typeof img === 'object' ? (img.display_order || index) : index;
                      return [productId, imageUrl, isPrimary, displayOrder];
                    });

                    sellerDb.query(
                      'INSERT INTO product_images (product_id, image_url, is_primary, display_order) VALUES ?',
                      [imageValues],
                      (imageError) => {
                        sellerDb.end();

                        if (imageError) {
                          console.error('Error inserting images:', imageError);
                          return res.status(500).json({
                            success: false,
                            message: 'Product updated but images failed',
                            error: imageError.message
                          });
                        }

                        console.log(`Product ${productId} and images updated successfully`);
                        res.json({
                          success: true,
                          message: 'Product and images updated successfully',
                          product: {
                            id: productId,
                            ...updateData,
                            images: images
                          }
                        });
                      }
                    );
                  }
                );
              } else {
                // No images to update
                sellerDb.end();
                res.json({
                  success: true,
                  message: 'Product updated successfully',
                  product: {
                    id: productId,
                    ...updateData
                  }
                });
              }
            }
          );
        }
      );
    });
  } catch (error) {
    console.error('Product update error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// Delete a product
app.delete('/api/products/:productId', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId || req.user.id;
    const { productId } = req.params;
    
    console.log('Deleting product:', productId, 'for user:', userId);
    
    const sellerDb = mysql.createConnection({
      host: process.env.SELLER_DB_HOST,
      user: process.env.SELLER_DB_USER,
      password: process.env.SELLER_DB_PASSWORD,
      database: process.env.SELLER_DB_NAME
    });

    sellerDb.connect((err) => {
      if (err) {
        console.error('Error connecting to seller database:', err);
        return res.status(500).json({
          success: false,
          message: 'Database connection error',
          error: err.message
        });
      }

      // First, verify the product belongs to this seller
      sellerDb.query(
        'SELECT id, seller_id, name FROM products WHERE id = ?',
        [productId],
        (error, results) => {
          if (error) {
            sellerDb.end();
            console.error('Error checking product ownership:', error);
            return res.status(500).json({
              success: false,
              message: 'Error checking product',
              error: error.message
            });
          }

          if (results.length === 0) {
            sellerDb.end();
            return res.status(404).json({
              success: false,
              message: 'Product not found'
            });
          }

          const product = results[0];
          
          if (product.seller_id !== userId) {
            sellerDb.end();
            return res.status(403).json({
              success: false,
              message: 'You do not have permission to delete this product'
            });
          }

          // Delete all associated records first (to avoid foreign key constraints)
          
          // 1. Delete product images
          sellerDb.query(
            'DELETE FROM product_images WHERE product_id = ?',
            [productId],
            (imgError) => {
              if (imgError) {
                console.error('Error deleting product images:', imgError);
              }
            }
          );

          // 2. Delete product variants
          sellerDb.query(
            'DELETE FROM product_variants WHERE parent_product_id = ?',
            [productId],
            (variantError) => {
              if (variantError) {
                console.error('Error deleting product variants:', variantError);
              }
            }
          );

          // 3. Delete inventory records (CRITICAL - prevents foreign key constraint error)
          sellerDb.query(
            'DELETE FROM inventory WHERE product_id = ?',
            [productId],
            (invError) => {
              if (invError) {
                console.error('Error deleting product inventory:', invError);
              }
            }
          );

          // 4. Delete Shopify product mappings
          sellerDb.query(
            'DELETE FROM shopify_product_mappings WHERE local_product_id = ?',
            [productId],
            (mappingError) => {
              if (mappingError) {
                console.error('Error deleting product mappings:', mappingError);
              }
            }
          );

          // Finally, delete the product itself
          sellerDb.query(
            'DELETE FROM products WHERE id = ?',
            [productId],
            (deleteError) => {
              sellerDb.end();

              if (deleteError) {
                console.error('Error deleting product:', deleteError);
                return res.status(500).json({
                  success: false,
                  message: 'Error deleting product',
                  error: deleteError.message
                });
              }

              console.log(`Product ${productId} (${product.name}) deleted successfully`);
              res.json({
                success: true,
                message: 'Product deleted successfully'
              });
            }
          );
        }
      );
    });
  } catch (error) {
    console.error('Product deletion error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// ==================== INVENTORY MANAGEMENT ENDPOINTS ====================

// Get inventory for all shops (when "All Stores" selected)
app.get('/api/inventory/all', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId || req.user.id;

    const db = mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: 'seller_portal'
    });

    // Get all products for this seller across all shops with inventory data
    const query = `
      SELECT 
        p.id,
        p.name,
        p.description,
        p.sku,
        p.selling_price,
        p.purchasing_price,
        p.fulfillment_type,
        p.warehouse_status,
        p.status as product_status,
        s.name as shop_name,
        s.id as shop_id,
        COALESCE(i.quantity, 0) as quantity,
        i.low_stock_threshold,
        i.updated_at as inventory_updated_at,
        (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as image_url
      FROM products p
      JOIN shops s ON p.shop_id = s.id
      LEFT JOIN inventory i ON p.id = i.product_id AND i.shop_id = p.shop_id
      WHERE s.seller_id = ? AND p.status != 'discontinued'
      ORDER BY s.name, p.created_at DESC
    `;

    db.query(query, [userId], (error, results) => {
      db.end();

      if (error) {
        console.error('Error fetching all inventory:', error);
        return res.status(500).json({
          success: false,
          message: 'Error fetching inventory data'
        });
      }

      res.json({
        success: true,
        inventory: results
      });
    });
  } catch (error) {
    console.error('Inventory fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// Get inventory for a specific shop
app.get('/api/inventory/:shopId', authenticateToken, async (req, res) => {
  try {
    const { shopId } = req.params;
    const userId = req.user.userId || req.user.id;

    const db = mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: 'seller_portal'
    });

    // Verify shop ownership
    db.query(
      'SELECT id FROM shops WHERE id = ? AND seller_id = ?',
      [shopId, userId],
      (shopError, shopResults) => {
        if (shopError) {
          db.end();
          console.error('Error verifying shop:', shopError);
          return res.status(500).json({
            success: false,
            message: 'Error verifying shop ownership'
          });
        }

        if (!shopResults || shopResults.length === 0) {
          db.end();
          return res.status(403).json({
            success: false,
            message: 'Shop not found or access denied'
          });
        }

        // Get all products for this shop with inventory data
        const query = `
          SELECT 
            p.id,
            p.shop_id,
            p.name,
            p.description,
            p.sku,
            p.selling_price,
            p.purchasing_price,
            p.fulfillment_type,
            p.warehouse_status,
            p.status as product_status,
            COALESCE(i.quantity, 0) as quantity,
            i.low_stock_threshold,
            i.updated_at as inventory_updated_at,
            (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as image_url
          FROM products p
          LEFT JOIN inventory i ON p.id = i.product_id AND i.shop_id = ?
          WHERE p.shop_id = ? AND p.status != 'discontinued'
          ORDER BY p.created_at DESC
        `;

        db.query(query, [shopId, shopId], (error, results) => {
          db.end();

          if (error) {
            console.error('Error fetching inventory:', error);
            return res.status(500).json({
              success: false,
              message: 'Error fetching inventory data'
            });
          }

          res.json({
            success: true,
            inventory: results
          });
        });
      }
    );
  } catch (error) {
    console.error('Inventory fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// Update inventory quantity for a product
app.put('/api/inventory/:productId', authenticateToken, async (req, res) => {
  try {
    const { productId } = req.params;
    const { shopId, quantity, low_stock_threshold } = req.body;
    const userId = req.user.userId || req.user.id;

    if (!shopId || quantity === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Shop ID and quantity are required'
      });
    }

    const db = mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: 'seller_portal'
    });

    // Verify product and shop ownership
    db.query(
      `SELECT p.id, p.fulfillment_type, s.seller_id 
       FROM products p 
       JOIN shops s ON p.shop_id = s.id 
       WHERE p.id = ? AND p.shop_id = ? AND s.seller_id = ?`,
      [productId, shopId, userId],
      (verifyError, verifyResults) => {
        if (verifyError) {
          db.end();
          console.error('Error verifying product:', verifyError);
          return res.status(500).json({
            success: false,
            message: 'Error verifying product ownership'
          });
        }

        if (!verifyResults || verifyResults.length === 0) {
          db.end();
          return res.status(403).json({
            success: false,
            message: 'Product not found or access denied'
          });
        }

        const product = verifyResults[0];

        // Check if inventory record exists
        db.query(
          'SELECT id FROM inventory WHERE product_id = ? AND shop_id = ?',
          [productId, shopId],
          (checkError, checkResults) => {
            if (checkError) {
              db.end();
              console.error('Error checking inventory:', checkError);
              return res.status(500).json({
                success: false,
                message: 'Error checking inventory'
              });
            }

            const inventoryData = {
              quantity: parseInt(quantity),
              low_stock_threshold: low_stock_threshold !== undefined ? parseInt(low_stock_threshold) : 5
            };

            if (checkResults && checkResults.length > 0) {
              // Update existing inventory
              db.query(
                'UPDATE inventory SET ? WHERE product_id = ? AND shop_id = ?',
                [inventoryData, productId, shopId],
                (updateError) => {
                  if (updateError) {
                    db.end();
                    console.error('Error updating inventory:', updateError);
                    return res.status(500).json({
                      success: false,
                      message: 'Error updating inventory'
                    });
                  }

                  // Log inventory transaction
                  db.query(
                    `INSERT INTO inventory_transactions 
                     (product_id, shop_id, transaction_type, quantity, notes) 
                     VALUES (?, ?, 'adjustment', ?, 'Manual inventory update')`,
                    [productId, shopId, quantity],
                    (transError) => {
                      db.end();
                      if (transError) {
                        console.error('Error logging transaction:', transError);
                      }
                    }
                  );

                  res.json({
                    success: true,
                    message: 'Inventory updated successfully'
                  });
                }
              );
            } else {
              // Insert new inventory record
              inventoryData.product_id = productId;
              inventoryData.shop_id = shopId;

              db.query(
                'INSERT INTO inventory SET ?',
                inventoryData,
                (insertError) => {
                  if (insertError) {
                    db.end();
                    console.error('Error inserting inventory:', insertError);
                    return res.status(500).json({
                      success: false,
                      message: 'Error creating inventory record'
                    });
                  }

                  // Log inventory transaction
                  db.query(
                    `INSERT INTO inventory_transactions 
                     (product_id, shop_id, transaction_type, quantity, notes) 
                     VALUES (?, ?, 'adjustment', ?, 'Initial inventory')`,
                    [productId, shopId, quantity],
                    (transError) => {
                      db.end();
                      if (transError) {
                        console.error('Error logging transaction:', transError);
                      }
                    }
                  );

                  res.json({
                    success: true,
                    message: 'Inventory created successfully'
                  });
                }
              );
            }
          }
        );
      }
    );
  } catch (error) {
    console.error('Inventory update error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// Update product fulfillment type
app.put('/api/products/:productId/fulfillment-type', authenticateToken, async (req, res) => {
  try {
    const { productId } = req.params;
    const { fulfillment_type } = req.body;
    const userId = req.user.userId || req.user.id;

    if (!fulfillment_type || !['self_managed', 'platform_warehouse'].includes(fulfillment_type)) {
      return res.status(400).json({
        success: false,
        message: 'Valid fulfillment_type is required (self_managed or platform_warehouse)'
      });
    }

    const db = mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: 'seller_portal'
    });

    // Verify product ownership
    db.query(
      `SELECT p.id, s.seller_id 
       FROM products p 
       JOIN shops s ON p.shop_id = s.id 
       WHERE p.id = ? AND s.seller_id = ?`,
      [productId, userId],
      (verifyError, verifyResults) => {
        if (verifyError) {
          db.end();
          console.error('Error verifying product:', verifyError);
          return res.status(500).json({
            success: false,
            message: 'Error verifying product ownership'
          });
        }

        if (!verifyResults || verifyResults.length === 0) {
          db.end();
          return res.status(403).json({
            success: false,
            message: 'Product not found or access denied'
          });
        }

        // Update fulfillment type
        db.query(
          'UPDATE products SET fulfillment_type = ?, warehouse_status = ? WHERE id = ?',
          [
            fulfillment_type,
            fulfillment_type === 'platform_warehouse' ? 'pending_validation' : 'not_applicable',
            productId
          ],
          (updateError) => {
            if (updateError) {
              db.end();
              console.error('Error updating fulfillment type:', updateError);
              return res.status(500).json({
                success: false,
                message: 'Error updating fulfillment type'
              });
            }

            // If changing to platform_warehouse, reset inventory to 0 for all shops
            if (fulfillment_type === 'platform_warehouse') {
              db.query(
                'UPDATE inventory SET quantity = 0 WHERE product_id = ?',
                [productId],
                (inventoryError) => {
                  db.end();
                  
                  if (inventoryError) {
                    console.error('Error resetting inventory:', inventoryError);
                    return res.status(500).json({
                      success: false,
                      message: 'Fulfillment type updated but failed to reset inventory'
                    });
                  }

                  res.json({
                    success: true,
                    message: 'Fulfillment type updated and inventory reset to 0'
                  });
                }
              );
            } else {
              db.end();
              res.json({
                success: true,
                message: 'Fulfillment type updated successfully'
              });
            }
          }
        );
      }
    );
  } catch (error) {
    console.error('Fulfillment type update error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// Sync inventory from Shopify (for self_managed products)
app.post('/api/inventory/sync-shopify/:shopId', authenticateToken, async (req, res) => {
  try {
    const { shopId } = req.params;
    const userId = req.user.userId || req.user.id;

    const db = mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: 'seller_portal'
    });

    // Verify shop ownership and get Shopify credentials
    db.query(
      `SELECT s.id, sc.store_url, sc.access_token 
       FROM shops s
       LEFT JOIN shopify_connections sc ON s.id = sc.shop_id
       WHERE s.id = ? AND s.seller_id = ?`,
      [shopId, userId],
      async (shopError, shopResults) => {
        if (shopError) {
          db.end();
          console.error('Error verifying shop:', shopError);
          return res.status(500).json({
            success: false,
            message: 'Error verifying shop ownership'
          });
        }

        if (!shopResults || shopResults.length === 0) {
          db.end();
          return res.status(403).json({
            success: false,
            message: 'Shop not found or access denied'
          });
        }

        const shop = shopResults[0];

        if (!shop.store_url || !shop.access_token) {
          db.end();
          return res.status(400).json({
            success: false,
            message: 'Shopify credentials not configured for this shop. Please connect your Shopify store first.'
          });
        }

        // Get all self_managed products for this shop
        db.query(
          `SELECT id, shopify_product_id, name 
           FROM products 
           WHERE shop_id = ? AND fulfillment_type = 'self_managed' AND shopify_product_id IS NOT NULL`,
          [shopId],
          async (prodError, products) => {
            if (prodError) {
              db.end();
              console.error('Error fetching products:', prodError);
              return res.status(500).json({
                success: false,
                message: 'Error fetching products'
              });
            }

            if (!products || products.length === 0) {
              db.end();
              return res.json({
                success: true,
                message: 'No products to sync',
                synced: 0
              });
            }

            let syncedCount = 0;
            let errors = [];

            // Sync each product's inventory from Shopify
            for (const product of products) {
              try {
                console.log(`🔄 Syncing product ${product.name} (Shopify ID: ${product.shopify_product_id})`);
                
                // Fetch inventory levels from Shopify
                const response = await fetch(
                  `https://${shop.store_url}/admin/api/2024-01/products/${product.shopify_product_id}.json`,
                  {
                    headers: {
                      'X-Shopify-Access-Token': shop.access_token,
                      'Content-Type': 'application/json'
                    }
                  }
                );

                if (!response.ok) {
                  const errorText = await response.text();
                  console.error(`Shopify API error for ${product.name}:`, response.status, errorText);
                  errors.push(`${product.name}: Failed to fetch from Shopify (${response.status})`);
                  continue;
                }

                const data = await response.json();
                const shopifyProduct = data.product;

                if (shopifyProduct && shopifyProduct.variants && shopifyProduct.variants.length > 0) {
                  // Get total inventory across all variants and the inventory_item_id
                  const totalInventory = shopifyProduct.variants.reduce((sum, variant) => {
                    return sum + (variant.inventory_quantity || 0);
                  }, 0);
                  
                  // Get the inventory_item_id from the first variant (for webhook matching)
                  const inventoryItemId = shopifyProduct.variants[0]?.inventory_item_id;

                  // Update product with inventory_item_id for webhook integration
                  if (inventoryItemId) {
                    await new Promise((resolve, reject) => {
                      db.query(
                        `UPDATE products SET shopify_inventory_item_id = ? WHERE id = ?`,
                        [inventoryItemId, product.id],
                        (updateError) => {
                          if (updateError) {
                            console.error(`Failed to update inventory_item_id for ${product.name}:`, updateError);
                          }
                          resolve(); // Don't fail sync if this fails
                        }
                      );
                    });
                  }

                  // Update or insert inventory record
                  await new Promise((resolve, reject) => {
                    db.query(
                      `INSERT INTO inventory (product_id, shop_id, quantity) 
                       VALUES (?, ?, ?) 
                       ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)`,
                      [product.id, shopId, totalInventory],
                      (invError) => {
                        if (invError) {
                          errors.push(`${product.name}: Database update failed`);
                          reject(invError);
                        } else {
                          syncedCount++;
                          resolve();
                        }
                      }
                    );
                  });
                }
              } catch (error) {
                console.error(`❌ Error syncing product ${product.id} (${product.name}):`, error);
                errors.push(`${product.name}: ${error.message}`);
              }
            }

            db.end();

            console.log(`✅ Sync complete: ${syncedCount}/${products.length} products synced`);
            
            res.json({
              success: true,
              message: `Synced ${syncedCount} of ${products.length} products`,
              synced: syncedCount,
              total: products.length,
              errors: errors.length > 0 ? errors : undefined
            });
          }
        );
      }
    );
  } catch (error) {
    console.error('Shopify sync error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// ============================================
// WEBHOOK MANAGEMENT API ENDPOINTS
// ============================================

// Generic Incoming Webhooks API Routes
const genericWebhooksRouter = require('./routes/generic-webhooks');
const incomingWebhooksRouter = require('./routes/incoming-webhooks');

app.use('/api/webhooks/generic', genericWebhooksRouter);
app.use('/webhooks/incoming', incomingWebhooksRouter);

// Get all webhook subscriptions for a user
app.get('/api/webhooks/subscriptions', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId || req.user.id;
    const userRole = req.user.role_name || req.user.role;

    const db = mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: 'seller_portal'
    });

    db.connect(async (err) => {
      if (err) {
        console.error('Database connection error:', err);
        return res.status(500).json({ success: false, message: 'Database connection failed' });
      }

      // Super Admin can see all webhooks, others see only their shop's webhooks
      let query, params;
      
      if (userRole === 'Super Admin') {
        query = `
          SELECT 
            ws.*,
            s.name as shop_name,
            s.id as shop_id
          FROM webhook_subscriptions ws
          INNER JOIN shops s ON ws.shop_id = s.id
          ORDER BY ws.created_at DESC
        `;
        params = [];
      } else {
        query = `
          SELECT 
            ws.*,
            s.name as shop_name,
            s.id as shop_id
          FROM webhook_subscriptions ws
          INNER JOIN shops s ON ws.shop_id = s.id
          WHERE s.seller_id = ?
          ORDER BY ws.created_at DESC
        `;
        params = [userId];
      }

      db.query(query, params, (queryError, webhooks) => {
        db.end();
        
        if (queryError) {
          console.error('Error fetching webhooks:', queryError);
          return res.status(500).json({ success: false, message: 'Error fetching webhooks' });
        }

        res.json({ success: true, webhooks });
      });
    });
  } catch (error) {
    console.error('Webhook fetch error:', error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// Create new webhook subscription with secure URL
app.post('/api/webhooks/subscriptions', authenticateToken, async (req, res) => {
  try {
    const { shop_id, webhook_title, description, shopify_topic, filters } = req.body;
    const userId = req.user.userId || req.user.id;

    console.log('🔍 Webhook creation request:', { shop_id, userId, webhook_title, shopify_topic });

    if (!shop_id || !webhook_title || !shopify_topic) {
      return res.status(400).json({ 
        success: false, 
        message: 'Missing required fields: shop_id, webhook_title, shopify_topic' 
      });
    }

    const db = mysql.createConnection({ host: process.env.DB_HOST || 'localhost', user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '', database: 'seller_portal' });

    db.connect(async (err) => {
      if (err) {
        console.error('Database connection error:', err);
        return res.status(500).json({ success: false, message: 'Database connection failed' });
      }

      // Verify user has access to this shop
      db.query(
        'SELECT id, name FROM shops WHERE id = ? AND seller_id = ?',
        [shop_id, userId],
        (shopError, shopResults) => {
          if (shopError) {
            console.error('❌ Shop verification error:', shopError);
            db.end();
            return res.status(500).json({ success: false, message: 'Error verifying shop' });
          }

          console.log('🔍 Shop verification results:', shopResults);

          if (shopResults.length === 0) {
            console.log('❌ Shop not found - shop_id:', shop_id, 'userId:', userId);
            db.end();
            return res.status(404).json({ success: false, message: 'Shop not found or access denied' });
          }

          // Generate secure webhook slug (URL-safe unique identifier)
          const crypto = require('crypto');
          const randomBytes = crypto.randomBytes(16).toString('hex');
          const timestamp = Date.now();
          const webhook_slug = `wh_${timestamp}_${randomBytes}`;

          // Insert webhook subscription
          const insertQuery = `
            INSERT INTO webhook_subscriptions 
            (shop_id, webhook_title, webhook_slug, shopify_topic, description, filters, created_by, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, TRUE)
          `;

          const filterJson = filters ? JSON.stringify(filters) : null;

          db.query(
            insertQuery,
            [shop_id, webhook_title, webhook_slug, shopify_topic, description, filterJson, userId],
            (insertError, result) => {
              db.end();

              if (insertError) {
                console.error('Error creating webhook:', insertError);
                return res.status(500).json({ 
                  success: false, 
                  message: 'Error creating webhook',
                  error: insertError.message 
                });
              }

              // Generate the secure webhook URL
              const webhookUrl = `${req.protocol}://${req.get('host')}/api/webhooks/receive/${webhook_slug}`;

              res.json({
                success: true,
                message: 'Webhook created successfully',
                webhook: {
                  id: result.insertId,
                  shop_id,
                  webhook_title,
                  webhook_slug,
                  webhook_url: webhookUrl,
                  shopify_topic,
                  description,
                  filters,
                  is_active: true,
                  created_at: new Date()
                }
              });
            }
          );
        }
      );
    });
  } catch (error) {
    console.error('Webhook creation error:', error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// Delete webhook subscription
app.delete('/api/webhooks/subscriptions/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId || req.user.id;
    const userRole = req.user.role_name || req.user.role;

    const db = mysql.createConnection({ host: process.env.DB_HOST || 'localhost', user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '', database: 'seller_portal' });

    db.connect(async (err) => {
      if (err) {
        console.error('Database connection error:', err);
        return res.status(500).json({ success: false, message: 'Database connection failed' });
      }

      // Verify ownership (unless Super Admin)
      let deleteQuery, params;
      
      if (userRole === 'Super Admin') {
        deleteQuery = 'DELETE FROM webhook_subscriptions WHERE id = ?';
        params = [id];
      } else {
        deleteQuery = 'DELETE FROM webhook_subscriptions WHERE id = ? AND created_by = ?';
        params = [id, userId];
      }

      db.query(deleteQuery, params, (deleteError, result) => {
        db.end();

        if (deleteError) {
          console.error('Error deleting webhook:', deleteError);
          return res.status(500).json({ success: false, message: 'Error deleting webhook' });
        }

        if (result.affectedRows === 0) {
          return res.status(404).json({ success: false, message: 'Webhook not found or access denied' });
        }

        res.json({ success: true, message: 'Webhook deleted successfully' });
      });
    });
  } catch (error) {
    console.error('Webhook deletion error:', error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// Toggle webhook active status
app.patch('/api/webhooks/subscriptions/:id/toggle', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.userId || req.user.id;
    const userRole = req.user.role_name || req.user.role;

    const db = mysql.createConnection({ host: process.env.DB_HOST || 'localhost', user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '', database: 'seller_portal' });

    db.connect(async (err) => {
      if (err) {
        console.error('Database connection error:', err);
        return res.status(500).json({ success: false, message: 'Database connection failed' });
      }

      // Verify ownership (unless Super Admin)
      let updateQuery, params;
      
      if (userRole === 'Super Admin') {
        updateQuery = 'UPDATE webhook_subscriptions SET is_active = NOT is_active WHERE id = ?';
        params = [id];
      } else {
        updateQuery = 'UPDATE webhook_subscriptions SET is_active = NOT is_active WHERE id = ? AND created_by = ?';
        params = [id, userId];
      }

      db.query(updateQuery, params, (updateError, result) => {
        if (updateError) {
          db.end();
          console.error('Error toggling webhook:', updateError);
          return res.status(500).json({ success: false, message: 'Error toggling webhook' });
        }

        if (result.affectedRows === 0) {
          db.end();
          return res.status(404).json({ success: false, message: 'Webhook not found or access denied' });
        }

        // Get updated webhook
        db.query('SELECT * FROM webhook_subscriptions WHERE id = ?', [id], (selectError, webhooks) => {
          db.end();

          if (selectError || webhooks.length === 0) {
            return res.status(500).json({ success: false, message: 'Error fetching updated webhook' });
          }

          res.json({ success: true, webhook: webhooks[0] });
        });
      });
    });
  } catch (error) {
    console.error('Webhook toggle error:', error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// Receive webhook from Shopify (public endpoint with HMAC verification)
app.post('/api/webhooks/receive/:webhook_slug', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const { webhook_slug } = req.params;
    
    // Handle both raw buffer and already-parsed body
    let rawBody, payload;
    if (Buffer.isBuffer(req.body)) {
      rawBody = req.body.toString('utf8');
      payload = JSON.parse(rawBody);
    } else if (typeof req.body === 'object') {
      payload = req.body;
      rawBody = JSON.stringify(req.body);
    } else {
      rawBody = req.body;
      payload = JSON.parse(rawBody);
    }
    
    // Get Shopify headers
    const hmacHeader = req.get('X-Shopify-Hmac-SHA256');
    const shopDomain = req.get('X-Shopify-Shop-Domain');
    const webhookTopic = req.get('X-Shopify-Topic');
    const webhookId = req.get('X-Shopify-Webhook-Id');

    const db = mysql.createConnection({ host: process.env.DB_HOST || 'localhost', user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '', database: 'seller_portal' });

    db.connect(async (err) => {
      if (err) {
        console.error('Database connection error:', err);
        return res.status(500).json({ success: false, message: 'Database connection failed' });
      }

      // Find webhook subscription by slug
      db.query(
        `SELECT ws.*, sc.webhook_secret 
         FROM webhook_subscriptions ws
         LEFT JOIN shopify_connections sc ON ws.shop_id = sc.shop_id
         WHERE ws.webhook_slug = ? AND ws.is_active = TRUE`,
        [webhook_slug],
        (queryError, subscriptions) => {
          if (queryError || subscriptions.length === 0) {
            db.end();
            console.error('Webhook subscription not found:', webhook_slug);
            return res.status(404).json({ success: false, message: 'Webhook not found' });
          }

          const subscription = subscriptions[0];
          const webhookSecret = subscription.webhook_secret;

          // Verify HMAC if secret is available
          let hmacVerified = false;
          if (webhookSecret && hmacHeader) {
            const crypto = require('crypto');
            const hash = crypto
              .createHmac('sha256', webhookSecret)
              .update(rawBody)
              .digest('base64');
            hmacVerified = hash === hmacHeader;
          } else {
            // If no secret configured, accept webhook (you may want to change this in production)
            hmacVerified = true;
          }

          // Log webhook event
          const logQuery = `
            INSERT INTO webhook_event_logs 
            (subscription_id, connection_id, webhook_topic, shopify_id, payload, 
             shopify_webhook_id, shop_domain, client_ip, hmac_verified, processed, filter_matched)
            VALUES (?, 
                    (SELECT id FROM shopify_connections WHERE shop_id = ? LIMIT 1),
                    ?, ?, ?, ?, ?, ?, ?, FALSE, TRUE)
          `;

          const shopifyId = payload.id || null;
          const clientIp = req.ip || req.connection.remoteAddress;

          db.query(
            logQuery,
            [
              subscription.id,
              subscription.shop_id,
              webhookTopic || subscription.shopify_topic,
              shopifyId,
              JSON.stringify(payload),
              webhookId,
              shopDomain,
              clientIp,
              hmacVerified
            ],
            (logError, logResult) => {
              if (logError) {
                console.error('❌ Error logging webhook event:', logError);
                console.error('SQL Error details:', logError.sqlMessage);
                // Don't return here - continue processing even if logging fails
              } else {
                console.log('✅ Webhook event logged successfully');
              }

              // Process inventory updates if topic is inventory_levels/update
              const processInventoryUpdate = (callback) => {
                const topic = webhookTopic || subscription.shopify_topic;
                if (topic === 'inventory_levels/update' && payload && hmacVerified) {
                  console.log('🔄 Processing inventory update from Shopify webhook...');
                  console.log('📦 Payload:', JSON.stringify(payload, null, 2));
                  
                  // Shopify inventory webhook payload structure:
                  // { inventory_item_id, location_id, available, updated_at }
                  const inventoryItemId = payload.inventory_item_id;
                  const availableQuantity = payload.available;

                  if (!inventoryItemId || availableQuantity === undefined) {
                    console.warn('Invalid inventory webhook payload:', payload);
                    return callback();
                  }

                  // First try: Find product by shopify_inventory_item_id (if populated)
                  db.query(
                    `SELECT p.id as product_id, p.shop_id, p.shopify_product_id
                     FROM products p
                     WHERE p.shopify_inventory_item_id = ? 
                     AND p.shop_id = ?
                     LIMIT 1`,
                    [inventoryItemId, subscription.shop_id],
                    async (findError, products) => {
                      if (findError) {
                        console.error('Error finding product:', findError);
                        return callback();
                      }

                      // If not found by inventory_item_id, try fetching from Shopify to find the product
                      if (!products || products.length === 0) {
                        console.log(`⚠️ Product not found by inventory_item_id: ${inventoryItemId}`);
                        console.log('🔍 Fetching from Shopify to match product...');
                        
                        // Get Shopify credentials for this shop
                        db.query(
                          `SELECT store_url, access_token FROM shopify_connections WHERE shop_id = ? LIMIT 1`,
                          [subscription.shop_id],
                          async (connError, connections) => {
                            if (connError || !connections || connections.length === 0) {
                              console.log('⚠️ No Shopify API connection for shop:', subscription.shop_id);
                              console.log('🔧 Attempting to match product by stored inventory_item_id or creating pending update...');
                              
                              // Strategy for stores WITHOUT Shopify API:
                              // 1. Store the inventory_item_id update in a pending table
                              // 2. When seller adds/links the product, we'll apply the update
                              
                              db.query(
                                `INSERT INTO pending_inventory_updates 
                                 (shop_id, inventory_item_id, quantity, webhook_payload, created_at)
                                 VALUES (?, ?, ?, ?, NOW())
                                 ON DUPLICATE KEY UPDATE 
                                 quantity = VALUES(quantity), 
                                 webhook_payload = VALUES(webhook_payload),
                                 updated_at = NOW()`,
                                [subscription.shop_id, inventoryItemId, availableQuantity, JSON.stringify(payload)],
                                (insertError) => {
                                  if (insertError) {
                                    console.error('❌ Error storing pending inventory update:', insertError);
                                  } else {
                                    console.log(`✅ Stored pending inventory update: inventory_item_id=${inventoryItemId}, quantity=${availableQuantity}`);
                                    console.log('💡 This will be applied when the product is linked to this inventory_item_id');
                                  }
                                  
                                  // Mark webhook as processed with note
                                  db.query(
                                    'UPDATE webhook_event_logs SET processed = TRUE, notes = ? WHERE subscription_id = ? ORDER BY created_at DESC LIMIT 1',
                                    [`Pending: No product match for inventory_item_id ${inventoryItemId}. Update stored for later.`, subscription.id],
                                    (noteError) => {
                                      if (noteError) console.error('Error updating webhook log:', noteError);
                                    }
                                  );
                                }
                              );
                              
                              return callback();
                            }

                            const connection = connections[0];
                            
                            try {
                              // Fetch inventory item details from Shopify to get the product_id
                              const response = await fetch(
                                `https://${connection.store_url}/admin/api/2024-01/inventory_items/${inventoryItemId}.json`,
                                {
                                  headers: {
                                    'X-Shopify-Access-Token': connection.access_token,
                                    'Content-Type': 'application/json'
                                  }
                                }
                              );

                              if (!response.ok) {
                                console.error('❌ Failed to fetch inventory item from Shopify:', response.status);
                                return callback();
                              }

                              const data = await response.json();
                              console.log('📦 Inventory item response:', JSON.stringify(data, null, 2));
                              
                              // Inventory items don't have product_id directly
                              // We need to search through products with this SKU or find via variants
                              const sku = data.inventory_item?.sku;
                              
                              if (!sku) {
                                console.error('❌ No SKU in inventory item');
                                
                                // Fallback: Get all products from this shop and check variants
                                db.query(
                                  `SELECT id, shopify_product_id, name FROM products WHERE shop_id = ? AND shopify_product_id IS NOT NULL`,
                                  [subscription.shop_id],
                                  async (prodError, allProducts) => {
                                    if (prodError || !allProducts || allProducts.length === 0) {
                                      console.error('❌ No products with Shopify ID found');
                                      return callback();
                                    }

                                    console.log(`🔍 Checking ${allProducts.length} products for inventory_item_id match...`);

                                    // Check each product's variants
                                    for (const prod of allProducts) {
                                      try {
                                        const prodResponse = await fetch(
                                          `https://${connection.store_url}/admin/api/2024-01/products/${prod.shopify_product_id}.json`,
                                          {
                                            headers: {
                                              'X-Shopify-Access-Token': connection.access_token,
                                              'Content-Type': 'application/json'
                                            }
                                          }
                                        );

                                        if (prodResponse.ok) {
                                          const prodData = await prodResponse.json();
                                          const matchingVariant = prodData.product?.variants?.find(
                                            v => v.inventory_item_id === inventoryItemId
                                          );

                                          if (matchingVariant) {
                                            console.log(`✅ Found matching product: ${prod.name}`);
                                            
                                            // Save inventory_item_id for future
                                            db.query(
                                              'UPDATE products SET shopify_inventory_item_id = ? WHERE id = ?',
                                              [inventoryItemId, prod.id],
                                              (updateError) => {
                                                if (!updateError) {
                                                  console.log(`✅ Saved inventory_item_id for future webhooks`);
                                                }
                                              }
                                            );

                                            // Update inventory
                                            updateProductInventory(prod.id, prod.shop_id, availableQuantity, callback);
                                            return;
                                          }
                                        }
                                      } catch (err) {
                                        console.error(`Error checking product ${prod.name}:`, err.message);
                                      }
                                    }

                                    console.error('❌ No matching product found after checking all products');
                                    callback();
                                  }
                                );
                                return;
                              }

                              console.log(`✅ Found SKU: ${sku}`);

                              // Find product by SKU
                              db.query(
                                `SELECT p.id as product_id, p.shop_id, p.name
                                 FROM products p
                                 WHERE p.sku = ?
                                 AND p.shop_id = ?
                                 LIMIT 1`,
                                [sku, subscription.shop_id],
                                (findError2, products2) => {
                                  if (findError2 || !products2 || products2.length === 0) {
                                    console.error('❌ Product not found by SKU:', sku);
                                    return callback();
                                  }

                                  const product = products2[0];
                                  
                                  // Update the product with inventory_item_id for future webhooks
                                  db.query(
                                    'UPDATE products SET shopify_inventory_item_id = ? WHERE id = ?',
                                    [inventoryItemId, product.product_id],
                                    (updateError) => {
                                      if (updateError) {
                                        console.error('Failed to update inventory_item_id:', updateError);
                                      } else {
                                        console.log(`✅ Saved inventory_item_id for future webhooks`);
                                      }
                                    }
                                  );

                                  // Update inventory
                                  updateProductInventory(product.product_id, product.shop_id, availableQuantity, callback);
                                }
                              );
                            } catch (fetchError) {
                              console.error('❌ Error fetching from Shopify:', fetchError);
                              return callback();
                            }
                          }
                        );
                        return;
                      }

                      const product = products[0];
                      updateProductInventory(product.product_id, product.shop_id, availableQuantity, callback);
                    }
                  );
                } else {
                  callback();
                }
              };

              // Helper function to update inventory
              const updateProductInventory = (productId, shopId, quantity, callback) => {
                // First check if product is self-fulfilled
                db.query(
                  'SELECT fulfillment_type FROM products WHERE id = ?',
                  [productId],
                  (typeError, productData) => {
                    if (typeError || !productData || productData.length === 0) {
                      console.error('❌ Error checking fulfillment type:', typeError);
                      return callback();
                    }

                    const fulfillmentType = productData[0].fulfillment_type;
                    
                    // Only allow automatic updates for self-managed products
                    // Warehouse products need manual seller confirmation when stock arrives
                    if (fulfillmentType === 'platform_warehouse') {
                      console.log(`⚠️ Skipping webhook inventory update for product ${productId} - fulfillment type is "platform_warehouse"`);
                      console.log(`💡 Seller must manually confirm stock received from warehouse`);
                      return callback();
                    }

                    console.log(`✅ Product is "${fulfillmentType}" - allowing webhook inventory update`);

                    // Proceed with inventory update for self-managed products
                    db.query(
                      'SELECT id FROM inventory WHERE product_id = ? AND shop_id = ?',
                      [productId, shopId],
                      (checkError, existing) => {
                    if (checkError) {
                      console.error('Error checking inventory:', checkError);
                      return callback();
                    }

                    if (existing && existing.length > 0) {
                      // Update existing inventory
                      db.query(
                        'UPDATE inventory SET quantity = ? WHERE product_id = ? AND shop_id = ?',
                        [quantity, productId, shopId],
                        (updateError) => {
                          if (updateError) {
                            console.error('Error updating inventory:', updateError);
                          } else {
                            console.log(`✅ Updated inventory for product ${productId}: ${quantity}`);
                            
                            // Broadcast real-time inventory update via WebSocket
                            // shopId is already the tracking_id (STR-XXXXXX format)
                            if (wss) {
                              wss.broadcastToChannel(`inventory:${shopId}`, {
                                type: 'inventory_updated',
                                timestamp: new Date().toISOString(),
                                data: {
                                  productId,
                                  shopId,
                                  quantity,
                                  source: 'shopify_webhook'
                                }
                              });
                              console.log(`📡 Broadcasted inventory update to channel: inventory:${shopId}`);
                            }
                            
                            // Log transaction
                            db.query(
                              `INSERT INTO inventory_transactions 
                               (product_id, shop_id, quantity_change, transaction_type, notes) 
                               VALUES (?, ?, ?, 'adjustment', 'Shopify webhook sync')`,
                              [productId, shopId, quantity],
                              (transError) => {
                                if (transError) console.error('Error logging transaction:', transError);
                              }
                            );
                          }
                          callback();
                        }
                      );
                    } else {
                      // Insert new inventory record
                      db.query(
                        'INSERT INTO inventory (product_id, shop_id, quantity, low_stock_threshold) VALUES (?, ?, ?, 5)',
                        [productId, shopId, quantity],
                        (insertError) => {
                          if (insertError) {
                            console.error('Error inserting inventory:', insertError);
                          } else {
                            console.log(`✅ Created inventory for product ${productId}: ${quantity}`);
                            
                            // Broadcast real-time inventory update via WebSocket
                            // shopId is already the tracking_id (STR-XXXXXX format)
                            if (wss) {
                              wss.broadcastToChannel(`inventory:${shopId}`, {
                                type: 'inventory_created',
                                timestamp: new Date().toISOString(),
                                data: {
                                  productId,
                                  shopId,
                                  quantity,
                                  source: 'shopify_webhook'
                                }
                              });
                              console.log(`📡 Broadcasted inventory creation to channel: inventory:${shopId}`);
                            }
                            
                            // Log transaction
                            db.query(
                              `INSERT INTO inventory_transactions 
                               (product_id, shop_id, quantity_change, transaction_type, notes) 
                               VALUES (?, ?, ?, 'adjustment', 'Shopify webhook sync - initial')`,
                              [productId, shopId, quantity],
                              (transError) => {
                                if (transError) console.error('Error logging transaction:', transError);
                              }
                            );
                          }
                          callback();
                        }
                      );
                    }
                  }
                );
              }); // Close fulfillment_type check query
            }; // Close updateProductInventory function

              // Process inventory then update stats
              processInventoryUpdate(() => {
                // Update subscription stats
                db.query(
                  `UPDATE webhook_subscriptions 
                   SET events_received = events_received + 1,
                       events_processed = events_processed + ${hmacVerified ? 1 : 0},
                       events_failed = events_failed + ${hmacVerified ? 0 : 1},
                       last_triggered_at = NOW()
                   WHERE id = ?`,
                  [subscription.id],
                  (updateError) => {
                    db.end();

                    if (updateError) {
                      console.error('Error updating webhook stats:', updateError);
                    }

                    // Return success to Shopify
                    res.status(200).json({ 
                      success: true, 
                      message: 'Webhook received and processed',
                      event_id: logResult ? logResult.insertId : null,
                      hmac_verified: hmacVerified,
                      inventory_updated: (webhookTopic || subscription.shopify_topic) === 'inventory_levels/update'
                    });
                  }
                );
              });
            }
          );
        }
      );
    });
  } catch (error) {
    console.error('Webhook receive error:', error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

server.listen(PORT, () => {
  console.log(`HTTP Server running on port ${PORT}`);
  console.log(`WebSocket Server running at ws://localhost:${PORT}/ws`);
});
