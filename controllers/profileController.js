// controllers/profileController.js
const User = require('../models/User');
const Enrollment = require('../models/Enrollment');
const Certificate = require('../models/Certificate');
const bcrypt = require('bcryptjs');

// GET /profile
exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    let stats = {};

    if (user.role === 'student') {
      const [enrollments, certs] = await Promise.all([
        Enrollment.find({ student: user._id }),
        Certificate.countDocuments({ student: user._id })
      ]);
      stats = {
        enrolled: enrollments.length,
        completed: enrollments.filter(e => e.status === 'completed').length,
        certificates: certs,
        avgProgress: enrollments.length
          ? Math.round(enrollments.reduce((s, e) => s + e.progress, 0) / enrollments.length)
          : 0
      };
    } else if (user.role === 'instructor') {
      const Course = require('../models/Course');
      const courses = await Course.find({ instructor: user._id });
      const totalStudents = await Enrollment.countDocuments({ course: { $in: courses.map(c => c._id) } });
      stats = {
        courses: courses.length,
        published: courses.filter(c => c.status === 'published').length,
        students: totalStudents
      };
    }

    res.render('profile', { title: 'My Profile', user, stats });
  } catch (err) {
    req.flash('error', 'Error loading profile');
    res.redirect('/dashboard');
  }
};

// POST /profile — update profile info
exports.updateProfile = async (req, res) => {
  try {
    const { name, bio, phone, expertise, qualifications } = req.body;
    const updates = { name: name?.trim(), bio: bio?.trim(), phone: phone?.trim() };

    if (req.user.role === 'instructor') {
      updates.expertise = expertise ? expertise.split(',').map(e => e.trim()).filter(Boolean) : [];
      updates.qualifications = qualifications?.trim();
    }

    await User.findByIdAndUpdate(req.user._id, updates, { runValidators: true });
    req.flash('success', 'Profile updated successfully');
    res.redirect('/profile');
  } catch (err) {
    req.flash('error', err.message || 'Error updating profile');
    res.redirect('/profile');
  }
};

// POST /profile/password — change password
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (newPassword !== confirmPassword) {
      req.flash('error', 'New passwords do not match');
      return res.redirect('/profile');
    }
    if (newPassword.length < 6) {
      req.flash('error', 'Password must be at least 6 characters');
      return res.redirect('/profile');
    }

    const user = await User.findById(req.user._id).select('+password');
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      req.flash('error', 'Current password is incorrect');
      return res.redirect('/profile');
    }

    user.password = newPassword;
    await user.save();
    req.flash('success', 'Password changed successfully');
    res.redirect('/profile');
  } catch (err) {
    req.flash('error', 'Error changing password');
    res.redirect('/profile');
  }
};
