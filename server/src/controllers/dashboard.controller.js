const dashboardService = require('../services/dashboard.service');
const asyncHandler = require('../utils/asyncHandler');

const summary = asyncHandler(async (req, res) => {
  res.status(200).json({ role: req.user.role, summary: await dashboardService.summary(req.user) });
});

module.exports = { summary };
