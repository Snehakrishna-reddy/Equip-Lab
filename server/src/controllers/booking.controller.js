const bookingService = require('../services/booking.service');
const asyncHandler = require('../utils/asyncHandler');

const create = asyncHandler(async (req, res) => {
  res.status(201).json({ booking: await bookingService.create(req.body, req.user._id) });
});

const list = asyncHandler(async (req, res) => {
  res.status(200).json({ bookings: await bookingService.list(req.user) });
});

const approve = asyncHandler(async (req, res) => {
  res.status(200).json({
    booking: await bookingService.decide(req.params.id, 'approved', req.user._id),
  });
});

const reject = asyncHandler(async (req, res) => {
  res.status(200).json({
    booking: await bookingService.decide(req.params.id, 'rejected', req.user._id),
  });
});

const cancel = asyncHandler(async (req, res) => {
  res.status(200).json({ booking: await bookingService.cancel(req.params.id, req.user._id) });
});

const availability = asyncHandler(async (req, res) => {
  const { equipmentId, startTime, endTime } = req.validatedQuery;
  res.status(200).json(await bookingService.checkAvailability(equipmentId, startTime, endTime));
});

module.exports = { create, list, approve, reject, cancel, availability };
