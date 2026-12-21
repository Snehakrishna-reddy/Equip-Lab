const express = require('express');
const userController = require('../controllers/user.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validateRequest = require('../middleware/validateRequest');
const { userIdParamSchema, accountStatusSchema } = require('../validators/user.validator');

const router = express.Router();

router.use(authenticate, authorize('admin'));
router.get('/pending', userController.listPending);
router.patch(
  '/:id/status',
  validateRequest(userIdParamSchema, 'params'),
  validateRequest(accountStatusSchema),
  userController.updateAccountStatus,
);

module.exports = router;
