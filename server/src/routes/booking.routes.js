const express = require('express');
const bookingController = require('../controllers/booking.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validateRequest = require('../middleware/validateRequest');
const {
  createBookingSchema,
  availabilityQuerySchema,
  bookingIdParamSchema,
} = require('../validators/booking.validator');

const router = express.Router();

router.use(authenticate);
router.get(
  '/availability',
  validateRequest(availabilityQuerySchema, 'query'),
  bookingController.availability,
);
router.get('/', bookingController.list);
router.post(
  '/',
  authorize('student'),
  validateRequest(createBookingSchema),
  bookingController.create,
);
router.post(
  '/:id/approve',
  authorize('incharge', 'admin'),
  validateRequest(bookingIdParamSchema, 'params'),
  bookingController.approve,
);
router.post(
  '/:id/reject',
  authorize('incharge', 'admin'),
  validateRequest(bookingIdParamSchema, 'params'),
  bookingController.reject,
);
router.post(
  '/:id/cancel',
  authorize('student'),
  validateRequest(bookingIdParamSchema, 'params'),
  bookingController.cancel,
);

module.exports = router;
