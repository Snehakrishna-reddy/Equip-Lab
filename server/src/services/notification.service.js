const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');

async function list(recipientId) {
  return Notification.find({ recipient: recipientId }).sort({ createdAt: -1 });
}

async function markRead(id, recipientId) {
  const notification = await Notification.findOneAndUpdate(
    { _id: id, recipient: recipientId },
    { $set: { isRead: true } },
    { new: true, runValidators: true },
  );
  if (!notification) throw new ApiError(404, 'Notification not found.');
  return notification;
}

module.exports = { list, markRead };
