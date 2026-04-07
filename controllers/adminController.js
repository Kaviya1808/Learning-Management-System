// controllers/adminController.js
const User = require('../models/User');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Assignment = require('../models/Assignment');
const Quiz = require('../models/Quiz');
const Certificate = require('../models/Certificate');
const bcrypt = require('bcryptjs');

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
exports.getDashboard = async (req, res) => {
  try {
    const [totalUsers, totalCourses, totalEnrollments, totalCertificates] = await Promise.all([
      User.countDocuments(),
      Course.countDocuments(),
      Enrollment.countDocuments(),
      Certificate.countDocuments()
    ]);

    const usersByRole = await User.aggregate([
      { $group: { _id: '$role', count: { $sum: 1 } } }
    ]);

    const coursesByCategory = await Course.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } }
    ]);

    const recentUsers = await User.find().sort('-createdAt').limit(5).select('name email role createdAt isActive');
    const recentCourses = await Course.find().sort('-createdAt').limit(5).populate('instructor', 'name');

    // Monthly enrollment trend
    const sixMonthsAgo = new Date(); sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const enrollmentTrend = await Enrollment.aggregate([
      { $match: { enrolledAt: { $gte: sixMonthsAgo } } },
      { $group: { _id: { year: { $year: '$enrolledAt' }, month: { $month: '$enrolledAt' } }, count: { $sum: 1 } } },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    res.render('admin/dashboard', {
      title: 'Admin Dashboard',
      stats: { totalUsers, totalCourses, totalEnrollments, totalCertificates },
      usersByRole,
      coursesByCategory,
      recentUsers,
      recentCourses,
      enrollmentTrend
    });
  } catch (err) {
    console.error('getDashboard error:', err);
    req.flash('error', 'Error loading dashboard: ' + err.message);
    return res.redirect('/');
  }
};

// ─── USERS ────────────────────────────────────────────────────────────────────
exports.getUsers = async (req, res) => {
  try {
    const { role, search, page = 1 } = req.query;
    const limit = 15;
    const skip = (page - 1) * limit;

    const filter = {};
    if (role) filter.role = role;
    if (search) filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } }
    ];

    const [users, total] = await Promise.all([
      User.find(filter).sort('-createdAt').skip(skip).limit(limit),
      User.countDocuments(filter)
    ]);

    res.render('admin/users', {
      title: 'User Management',
      users,
      filters: { role, search },
      pagination: { page: parseInt(page), total, pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    req.flash('error', 'Error loading users');
    res.redirect('/admin/dashboard');
  }
};

exports.createUser = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    const existing = await User.findOne({ email });
    if (existing) { req.flash('error', 'Email already exists'); return res.redirect('/admin/users'); }

    await User.create({ name, email, password, role: role || 'student' });
    req.flash('success', 'User created successfully');
    res.redirect('/admin/users');
  } catch (err) {
    req.flash('error', err.message || 'Error creating user');
    res.redirect('/admin/users');
  }
};

exports.toggleUserStatus = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) { req.flash('error', 'User not found'); return res.redirect('/admin/users'); }
    if (user._id.toString() === req.user._id.toString()) { req.flash('error', 'Cannot deactivate yourself'); return res.redirect('/admin/users'); }

    user.isActive = !user.isActive;
    await user.save();
    req.flash('success', `User ${user.isActive ? 'activated' : 'deactivated'}`);
    res.redirect('/admin/users');
  } catch (err) {
    req.flash('error', 'Error updating user');
    res.redirect('/admin/users');
  }
};

exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) { req.flash('error', 'User not found'); return res.redirect('/admin/users'); }
    if (user._id.toString() === req.user._id.toString()) { req.flash('error', 'Cannot delete yourself'); return res.redirect('/admin/users'); }

    await User.findByIdAndDelete(req.params.id);
    req.flash('success', 'User deleted');
    res.redirect('/admin/users');
  } catch (err) {
    req.flash('error', 'Error deleting user');
    res.redirect('/admin/users');
  }
};

// ─── COURSES ──────────────────────────────────────────────────────────────────
exports.getCourses = async (req, res) => {
  try {
    const status = req.query.status || '';
    const category = req.query.category || '';
    const filter = {};
    if (status) filter.status = status;
    if (category) filter.category = category;

    const courses = await Course.find(filter).populate('instructor', 'name email').sort('-createdAt').lean();
    const instructors = await User.find({ role: 'instructor', isActive: true }).select('name email').lean();

    // Add student counts safely
    for (const c of courses) {
      try {
        c.studentCount = await Enrollment.countDocuments({ course: c._id });
      } catch(e) {
        c.studentCount = 0;
      }
    }

    const categories = ['Technology', 'Business', 'Design', 'Marketing', 'Science', 'Arts', 'Language', 'Other'];

    return res.render('admin/courses', {
      title: 'Course Management',
      courses,
      instructors,
      categories,
      filters: { status, category }
    });
  } catch (err) {
    console.error('getCourses error:', err);
    req.flash('error', 'Error loading courses: ' + err.message);
    return res.redirect('/admin/dashboard');
  }
};

exports.assignInstructor = async (req, res) => {
  try {
    const { instructorId } = req.body;
    await Course.findByIdAndUpdate(req.params.id, { instructor: instructorId });
    req.flash('success', 'Instructor assigned successfully');
    res.redirect('/admin/courses');
  } catch (err) {
    req.flash('error', 'Error assigning instructor');
    res.redirect('/admin/courses');
  }
};

// ─── REPORTS ──────────────────────────────────────────────────────────────────
exports.getReports = async (req, res) => {
  try {
    const [
      totalUsers, totalCourses, totalEnrollments,
      activeStudents, completedEnrollments, totalCertificates
    ] = await Promise.all([
      User.countDocuments(),
      Course.countDocuments({ status: 'published' }),
      Enrollment.countDocuments(),
      User.countDocuments({ role: 'student', isActive: true }),
      Enrollment.countDocuments({ status: 'completed' }),
      Certificate.countDocuments()
    ]);

    const topCourses = await Course.find({ status: 'published' })
      .sort('-enrolledCount').limit(10).populate('instructor', 'name');

    const categoryStats = await Course.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 }, totalEnrolled: { $sum: '$enrolledCount' } } },
      { $sort: { totalEnrolled: -1 } }
    ]);

    const monthlyEnrollments = await Enrollment.aggregate([
      { $group: { _id: { year: { $year: '$enrolledAt' }, month: { $month: '$enrolledAt' } }, count: { $sum: 1 } } },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      { $limit: 12 }
    ]);

    const completionRate = totalEnrollments > 0 ? Math.round(completedEnrollments / totalEnrollments * 100) : 0;

    res.render('admin/reports', {
      title: 'Reports & Analytics',
      stats: { totalUsers, totalCourses, totalEnrollments, activeStudents, completedEnrollments, totalCertificates, completionRate },
      topCourses,
      categoryStats,
      monthlyEnrollments
    });
  } catch (err) {
    req.flash('error', 'Error loading reports');
    res.redirect('/admin/dashboard');
  }
};

// ─── USER EDIT ────────────────────────────────────────────────────────────────
exports.getEditUser = async (req, res) => {
  try {
    const editUser = await User.findById(req.params.id).select('-password');
    if (!editUser) { req.flash('error', 'User not found'); return res.redirect('/admin/users'); }
    res.render('admin/edit-user', { title: `Edit: ${editUser.name}`, editUser });
  } catch (err) {
    req.flash('error', 'Error loading user');
    res.redirect('/admin/users');
  }
};

exports.updateUser = async (req, res) => {
  try {
    const { name, email, role, bio, phone, isActive } = req.body;
    const updates = { name: name?.trim(), email: email?.toLowerCase().trim(), role, bio: bio?.trim(), phone: phone?.trim(), isActive: isActive === 'on' || isActive === 'true' };

    // Check email uniqueness (exclude current user)
    const existing = await User.findOne({ email: updates.email, _id: { $ne: req.params.id } });
    if (existing) { req.flash('error', 'Email already in use by another account'); return res.redirect(`/admin/users/${req.params.id}/edit`); }

    await User.findByIdAndUpdate(req.params.id, updates, { runValidators: true });
    req.flash('success', 'User updated successfully');
    res.redirect('/admin/users');
  } catch (err) {
    req.flash('error', err.message || 'Error updating user');
    res.redirect(`/admin/users/${req.params.id}/edit`);
  }
};

// ─── BROADCAST ANNOUNCEMENT ───────────────────────────────────────────────────
exports.sendAnnouncement = async (req, res) => {
  try {
    const { title, message, targetRole } = req.body;
    const Notification = require('../models/Notification');
    const filter = targetRole && targetRole !== 'all' ? { role: targetRole } : {};
    const users = await User.find(filter).select('_id');

    await Notification.insertMany(users.map(u => ({
      recipient: u._id,
      sender: req.user._id,
      type: 'announcement',
      title,
      message
    })));

    req.flash('success', `Announcement sent to ${users.length} users`);
    res.redirect('/admin/reports');
  } catch (err) {
    req.flash('error', 'Error sending announcement');
    res.redirect('/admin/reports');
  }
};

// ─── TOGGLE COURSE STATUS ──────────────────────────────────────────────────────
exports.toggleCourseStatus = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) { req.flash('error', 'Course not found'); return res.redirect('/admin/courses'); }
    course.status = course.status === 'published' ? 'archived' : 'published';
    await course.save();
    req.flash('success', `Course ${course.status}`);
    res.redirect('/admin/courses');
  } catch (err) {
    req.flash('error', 'Error updating course');
    res.redirect('/admin/courses');
  }
};

exports.deleteCourse = async (req, res) => {
  try {
    await Course.findByIdAndDelete(req.params.id);
    await Enrollment.deleteMany({ course: req.params.id });
    req.flash('success', 'Course deleted');
    res.redirect('/admin/courses');
  } catch (err) {
    req.flash('error', 'Error deleting course');
    res.redirect('/admin/courses');
  }
};
