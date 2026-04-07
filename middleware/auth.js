// middleware/auth.js
// JWT authentication and role-based access control middleware

const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Protect routes - verify JWT token
 * Supports both cookie-based and header-based tokens
 */
const protect = async (req, res, next) => {
  try {
    let token;

    // Check for token in cookies (browser sessions)
    if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
    }
    // Check Authorization header (API access)
    else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      // API request - return JSON error
      if (req.path.startsWith('/api/')) {
        return res.status(401).json({ success: false, message: 'Not authenticated. Please login.' });
      }
      // Browser request - redirect to login
      req.flash && req.flash('error', 'Please login to continue');
      return res.redirect('/auth/login');
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Get user from database
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      res.clearCookie('token');
      if (req.path.startsWith('/api/')) {
        return res.status(401).json({ success: false, message: 'User not found' });
      }
      return res.redirect('/auth/login');
    }

    if (!user.isActive) {
      res.clearCookie('token');
      if (req.path.startsWith('/api/')) {
        return res.status(403).json({ success: false, message: 'Account is deactivated' });
      }
      req.flash && req.flash('error', 'Your account has been deactivated');
      return res.redirect('/auth/login');
    }

    // Attach user to request
    req.user = user;
    res.locals.user = user; // Make available in templates
    next();
  } catch (error) {
    res.clearCookie('token');
    if (req.path.startsWith('/api/')) {
      return res.status(401).json({ success: false, message: 'Invalid or expired token' });
    }
    return res.redirect('/auth/login');
  }
};

/**
 * Restrict access to specific roles
 * @param {...string} roles - Allowed roles
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authenticated' });
    }

    if (!roles.includes(req.user.role)) {
      if (req.path.startsWith('/api/')) {
        return res.status(403).json({
          success: false,
          message: `Access denied. Required role: ${roles.join(' or ')}`
        });
      }
      req.flash && req.flash('error', 'You do not have permission to access this page');
      return res.redirect('/dashboard');
    }

    next();
  };
};

/**
 * Optional auth - attach user if logged in, but don't require it
 */
const optionalAuth = async (req, res, next) => {
  try {
    const token = req.cookies?.token;
    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      if (user && user.isActive) {
        req.user = user;
        res.locals.user = user;
      }
    }
  } catch (error) {
    // Silently ignore errors for optional auth
  }
  next();
};

/**
 * Generate JWT token
 */
const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: '7d'
  });
};

/**
 * Set JWT token in cookie
 */
const setTokenCookie = (res, token) => {
  const cookieOptions = {
    expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict'
  };
  res.cookie('token', token, cookieOptions);
};

module.exports = { protect, authorize, optionalAuth, generateToken, setTokenCookie };
