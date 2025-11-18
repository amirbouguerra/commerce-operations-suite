const jwt = require('jsonwebtoken');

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

module.exports = authenticateToken;
