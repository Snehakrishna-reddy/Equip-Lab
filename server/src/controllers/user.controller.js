const userService = require('../services/user.service');
const asyncHandler = require('../utils/asyncHandler');

const listPending = asyncHandler(async (req, res) => {
  res.status(200).json({ users: await userService.listPending() });
});

const updateAccountStatus = asyncHandler(async (req, res) => {
  const user = await userService.updateAccountStatus(
    req.params.id,
    req.body.accountStatus,
    req.user._id,
  );
  res.status(200).json({ user });
});

module.exports = { listPending, updateAccountStatus };
