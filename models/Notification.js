// models/Notification.js
const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  type: {
    type: String,
    enum: ['enrollment', 'assignment', 'quiz', 'grade', 'certificate', 'announcement', 'system'],
    default: 'system'
  },
  title: { type: String, required: true },
  message: { type: String, required: true },
  link: String,       // Optional URL to navigate to
  read: { type: Boolean, default: false },
  readAt: Date
}, { timestamps: true });

// Static helper to push a notification
notificationSchema.statics.push = async function(recipientId, { type, title, message, link, senderId }) {
  return this.create({ recipient: recipientId, sender: senderId, type, title, message, link });
};

module.exports = mongoose.model('Notification', notificationSchema);
