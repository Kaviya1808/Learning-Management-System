// routes/admin.js
const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

// Apply auth middleware to all admin routes
router.use(protect, authorize('admin'));

router.get('/dashboard', adminController.getDashboard);

// User management
router.get('/users', adminController.getUsers);
router.post('/users', adminController.createUser);
router.post('/users/:id/toggle', adminController.toggleUserStatus);
router.delete('/users/:id', adminController.deleteUser);

// Course management
router.get('/courses', adminController.getCourses);
router.post('/courses/:id/assign', adminController.assignInstructor);

// Course status toggle + delete
router.post('/courses/:id/toggle-status', adminController.toggleCourseStatus);
router.delete('/courses/:id', adminController.deleteCourse);

// Reports + Announcements
router.get('/reports', adminController.getReports);
router.post('/announce', adminController.sendAnnouncement);

// User edit
router.get('/users/:id/edit', adminController.getEditUser);
router.post('/users/:id/edit', adminController.updateUser);

module.exports = router;
