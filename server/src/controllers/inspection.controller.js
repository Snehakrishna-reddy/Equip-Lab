const inspectionService = require('../services/inspection.service');
const asyncHandler = require('../utils/asyncHandler');

const listPending = asyncHandler(async (req, res) => {
  res.status(200).json({ pending: await inspectionService.listPending() });
});

const submit = asyncHandler(async (req, res) => {
  res.status(201).json({
    inspection: await inspectionService.submit(req.body, req.user._id),
  });
});

module.exports = { listPending, submit };
