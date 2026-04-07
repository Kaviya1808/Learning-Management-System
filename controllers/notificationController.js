// controllers/notificationController.js
const Notification = require('../models/Notification');

// GET /notifications — render page
exports.getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({ recipient: req.user._id })
      .sort('-createdAt').limit(50);

    // Mark all as read on page visit
    await Notification.updateMany(
      { recipient: req.user._id, read: false },
      { read: true, readAt: new Date() }
    );

    res.render('notifications', {
      title: 'Notifications',
      notifications
    });
  } catch (err) {
    req.flash('error', 'Error loading notifications');
    res.redirect('/dashboard');
  }
};

// GET /notifications/count — API for badge
exports.getCount = async (req, res) => {
  try {
    const count = await Notification.countDocuments({ recipient: req.user._id, read: false });
    res.json({ count });
  } catch (err) {
    res.json({ count: 0 });
  }
};

// POST /notifications/:id/read
exports.markRead = async (req, res) => {
  try {
    await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { read: true, readAt: new Date() }
    );
    res.json({ success: true });
  } catch (err) {
    res.json({ success: false });
  }
};

// DELETE /notifications/clear
exports.clearAll = async (req, res) => {
  try {
    await Notification.deleteMany({ recipient: req.user._id });
    req.flash('success', 'All notifications cleared');
    res.redirect('/notifications');
  } catch (err) {
    req.flash('error', 'Error clearing notifications');
    res.redirect('/notifications');
  }
};
