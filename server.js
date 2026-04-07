// server.js
// Main application entry point - Express.js LMS server
// Suppress legacy deprecation warnings from transitive dependencies
process.noDeprecation = true;
 
require('dotenv').config();
const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const flash = require('connect-flash');
const methodOverride = require('method-override');
const connectDB = require('./config/database');
const { globalErrorHandler, notFound } = require('./middleware/error');
const { optionalAuth } = require('./middleware/auth');
 
// Initialize express
const app = express();
 
// Connect to MongoDB
connectDB();
 
// ═══════════════════════════════════════
// VIEW ENGINE SETUP
// ═══════════════════════════════════════
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
 
// ═══════════════════════════════════════
// MIDDLEWARE
// ═══════════════════════════════════════
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());
app.use(methodOverride('_method'));
 
// Session for flash messages
app.use(session({
  secret: process.env.SESSION_SECRET || 'lms-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));
 
app.use(flash());
 
// Make flash messages and user available in all templates
app.use(optionalAuth);
app.use(async (req, res, next) => {
  res.locals.success = req.flash('success');
  res.locals.error   = req.flash('error');
  res.locals.info    = req.flash('info');
  res.locals.currentPath = req.originalUrl.split('?')[0];
  // Unread notification count for all authenticated users
  if (req.user) {
    try {
      const Notification = require('./models/Notification');
      res.locals.unreadNotifications = await Notification.countDocuments({ recipient: req.user._id, read: false });
    } catch(e) { res.locals.unreadNotifications = 0; }
  } else {
    res.locals.unreadNotifications = 0;
  }
  next();
});
 
// ═══════════════════════════════════════
// ROUTES
// ═══════════════════════════════════════
const authRoutes       = require('./routes/auth');
const adminRoutes      = require('./routes/admin');
const instructorRoutes = require('./routes/instructor');
const studentRoutes    = require('./routes/student');
 
// Home page
app.get('/', (req, res) => {
  if (req.user) {
    const redirectMap = {
      admin:      '/admin/dashboard',
      instructor: '/instructor/dashboard',
      student:    '/student/dashboard'
    };
    return res.redirect(redirectMap[req.user.role] || '/student/dashboard');
  }
  res.render('home', { title: 'EduLearn LMS - Learn Without Limits' });
});
 
// Dashboard redirect based on role
app.get('/dashboard', (req, res) => {
  if (!req.user) return res.redirect('/auth/login');
  const redirectMap = {
    admin:      '/admin/dashboard',
    instructor: '/instructor/dashboard',
    student:    '/student/dashboard'
  };
  res.redirect(redirectMap[req.user.role] || '/student/dashboard');
});
 
// Mount route groups
app.use('/auth',       authRoutes);
app.use('/admin',      adminRoutes);
app.use('/instructor', instructorRoutes);
app.use('/student',    studentRoutes);
 
// Public certificate verification
app.get('/verify/:certificateNumber', async (req, res) => {
  try {
    const Certificate = require('./models/Certificate');
    const cert = await Certificate.findOne({ certificateNumber: req.params.certificateNumber })
      .populate('student',    'name')
      .populate('course',     'title category')
      .populate('instructor', 'name');
    res.render('verify-certificate', { title: 'Verify Certificate', cert });
  } catch (error) {
    res.render('verify-certificate', { title: 'Verify Certificate', cert: null });
  }
});
 
// ─── PROFILE ROUTES (all authenticated roles) ────────────────────────────────
const profileController     = require('./controllers/profileController');
const notificationController = require('./controllers/notificationController');
const { protect } = require('./middleware/auth');
 
app.get('/profile',              protect, profileController.getProfile);
app.post('/profile',             protect, profileController.updateProfile);
app.post('/profile/password',    protect, profileController.changePassword);
 
app.get('/notifications',            protect, notificationController.getNotifications);
app.get('/notifications/count',      protect, notificationController.getCount);
app.post('/notifications/:id/read',  protect, notificationController.markRead);
app.post('/notifications/clear',     protect, notificationController.clearAll);
 
// ═══════════════════════════════════════
// ERROR HANDLING
// ═══════════════════════════════════════
app.use(notFound);
app.use(globalErrorHandler);
 
// ═══════════════════════════════════════
// START SERVER
// ═══════════════════════════════════════
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════╗
║     🎓 EduLearn LMS is running!        ║
║     http://localhost:${PORT}             ║
╚════════════════════════════════════════╝
  `);
});
 
// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('Unhandled Rejection:', err.message);
  process.exit(1);
});
 
module.exports = app;