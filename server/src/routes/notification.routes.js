const express = require('express');
const notificationController = require('../controllers/notification.controller');
const authenticate = require('../middleware/authenticate');
const validateRequest = require('../middleware/validateRequest');
const { notificationIdParamSchema } = require('../validators/notification.validator');

const router = express.Router();

router.use(authenticate);
router.get('/', notificationController.list);
router.patch(
  '/:id/read',
  validateRequest(notificationIdParamSchema, 'params'),
  notificationController.markRead,
);

module.exports = router;
