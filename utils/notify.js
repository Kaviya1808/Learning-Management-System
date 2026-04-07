// utils/notify.js — helper to push notifications without crashing main flow
const Notification = require('../models/Notification');

const notify = async (recipientId, { type = 'system', title, message, link, senderId } = {}) => {
  try {
    if (!recipientId) return;
    await Notification.create({ recipient: recipientId, sender: senderId, type, title, message, link });
  } catch (e) {
    console.error('Notify error:', e.message);
  }
};

module.exports = notify;
