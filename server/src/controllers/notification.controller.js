const notificationService = require('../services/notification.service');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  res.status(200).json({ notifications: await notificationService.list(req.user._id) });
});

const markRead = asyncHandler(async (req, res) => {
  res.status(200).json({
    notification: await notificationService.markRead(req.params.id, req.user._id),
  });
});

module.exports = { list, markRead };
