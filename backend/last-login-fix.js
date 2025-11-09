// Fix for server.js to update last_login during login

// This code should be added to the login endpoint in server.js
// around line 456, just before generating the JWT token

// Update last_login timestamp
await pool.query(
  'UPDATE users SET last_login = NOW() WHERE id = ?',
  [user.id]
);

console.log(`Updated last_login timestamp for user ${user.email}`);

// Generate JWT token
const token = jwt.sign(
  { userId: user.id, email: user.email, role: userRole },
  process.env.JWT_SECRET,
  { expiresIn: '24h' }
);