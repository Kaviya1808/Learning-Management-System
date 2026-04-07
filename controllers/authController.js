// controllers/authController.js
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const { generateToken, setTokenCookie } = require('../middleware/auth');

const setCookieAndRedirect = (res, user, redirectUrl) => {
  const token = generateToken(user._id);
  setTokenCookie(res, token);
  res.redirect(redirectUrl);
};

exports.getLogin = (req, res) => {
  if (req.user) return res.redirect('/dashboard');
  res.render('auth/login', { title: 'Sign In' });
};

exports.getRegister = (req, res) => {
  if (req.user) return res.redirect('/dashboard');
  res.render('auth/register', { title: 'Create Account' });
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      req.flash('error', 'Please provide email and password');
      return res.redirect('/auth/login');
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      req.flash('error', 'Invalid email or password');
      return res.redirect('/auth/login');
    }

    if (!user.isActive) {
      req.flash('error', 'Your account has been deactivated. Contact support.');
      return res.redirect('/auth/login');
    }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const redirectMap = { admin: '/admin/dashboard', instructor: '/instructor/dashboard', student: '/student/dashboard' };
    setCookieAndRedirect(res, user, redirectMap[user.role] || '/student/dashboard');
  } catch (err) {
    console.error(err);
    req.flash('error', 'Login failed. Please try again.');
    res.redirect('/auth/login');
  }
};

exports.register = async (req, res) => {
  try {
    const { name, email, password, confirmPassword, role } = req.body;

    if (!name || !email || !password) {
      req.flash('error', 'All fields are required');
      return res.redirect('/auth/register');
    }

    if (password !== confirmPassword) {
      req.flash('error', 'Passwords do not match');
      return res.redirect('/auth/register');
    }

    if (password.length < 6) {
      req.flash('error', 'Password must be at least 6 characters');
      return res.redirect('/auth/register');
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      req.flash('error', 'Email already registered');
      return res.redirect('/auth/register');
    }

    const safeRole = ['student', 'instructor'].includes(role) ? role : 'student';
    const user = await User.create({ name, email: email.toLowerCase(), password, role: safeRole });

    const redirectMap = { instructor: '/instructor/dashboard', student: '/student/dashboard' };
    req.flash('success', `Welcome, ${user.name}! Your account has been created.`);
    setCookieAndRedirect(res, user, redirectMap[user.role] || '/student/dashboard');
  } catch (err) {
    console.error(err);
    req.flash('error', err.message || 'Registration failed');
    res.redirect('/auth/register');
  }
};

exports.logout = (req, res) => {
  res.clearCookie('token');
  req.flash('success', 'Logged out successfully');
  res.redirect('/auth/login');
};

exports.apiLogin = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email?.toLowerCase() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    const token = generateToken(user._id);
    res.json({ success: true, token, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};