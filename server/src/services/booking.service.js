const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Equipment = require('../models/Equipment');
const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');

const BLOCKED_EQUIPMENT_STATUSES = ['maintenance', 'inspection_required'];
const OVERLAP_STATUSES = ['pending', 'approved'];

function assertAvailableEquipment(equipment) {
  if (!equipment) throw new ApiError(404, 'Equipment not found.');
  if (BLOCKED_EQUIPMENT_STATUSES.includes(equipment.availabilityStatus)) {
    throw new ApiError(409, 'Equipment is not available for bookings in its current state.');
  }
}

function overlapFilter(equipmentId, startTime, endTime, excludeBookingId) {
  const filter = {
    equipment: equipmentId,
    status: { $in: OVERLAP_STATUSES },
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
  };
  if (excludeBookingId) filter._id = { $ne: excludeBookingId };
  return filter;
}

async function checkAvailability(equipmentId, startTime, endTime) {
  const equipment = await Equipment.findById(equipmentId);
  assertAvailableEquipment(equipment);
  const conflicts = await Booking.find(
    overlapFilter(equipmentId, startTime, endTime),
  ).select('_id startTime endTime status');
  return { available: conflicts.length === 0, conflicts };
}

async function create(input, studentId) {
  const session = await mongoose.startSession();
  let booking;
  try {
    await session.withTransaction(async () => {
      const equipment = await Equipment.findOneAndUpdate(
        { _id: input.equipment },
        { $inc: { bookingRevision: 1 } },
        { new: true, session },
      );
      assertAvailableEquipment(equipment);

      const conflict = await Booking.findOne(
        overlapFilter(input.equipment, input.startTime, input.endTime),
      ).session(session);
      if (conflict) throw new ApiError(409, 'The requested time overlaps another booking.');

      [booking] = await Booking.create(
        [
          {
            equipment: input.equipment,
            student: studentId,
            startTime: input.startTime,
            endTime: input.endTime,
            purpose: input.purpose,
            status: 'pending',
          },
        ],
        { session, ordered: true },
      );

      await ActivityLog.create(
        [
          {
            equipment: input.equipment,
            actor: studentId,
            action: 'booking_created',
            details: { booking: booking._id, startTime: input.startTime, endTime: input.endTime },
          },
        ],
        { session, ordered: true },
      );

      const staff = await mongoose.model('User')
        .find({ role: { $in: ['incharge', 'admin'] } })
        .select('_id')
        .session(session);
      if (staff.length) {
        await Notification.create(
          staff.map(({ _id }) => ({
            recipient: _id,
            type: 'booking_requested',
            message: `A booking was requested for ${equipment.name}.`,
            relatedEquipment: equipment._id,
          })),
          { session, ordered: true },
        );
      }
    });
    return booking;
  } finally {
    await session.endSession();
  }
}

async function list(user) {
  const filter = user.role === 'student' ? { student: user._id } : {};
  return Booking.find(filter)
    .populate('equipment', 'equipmentCode name category location')
    .populate('student', 'name email department rollNumber')
    .populate('approvedBy', 'name email')
    .sort({ startTime: -1 });
}

async function decide(id, decision, actorId) {
  const session = await mongoose.startSession();
  let booking;
  try {
    await session.withTransaction(async () => {
      booking = await Booking.findById(id).session(session);
      if (!booking) throw new ApiError(404, 'Booking not found.');
      if (booking.status !== 'pending') {
        throw new ApiError(409, 'Only pending bookings can be approved or rejected.');
      }

      if (decision === 'approved') {
        const equipment = await Equipment.findOneAndUpdate(
          { _id: booking.equipment },
          { $inc: { bookingRevision: 1 } },
          { new: true, session },
        );
        assertAvailableEquipment(equipment);
        const conflict = await Booking.findOne(
          overlapFilter(booking.equipment, booking.startTime, booking.endTime, booking._id),
        ).session(session);
        if (conflict) throw new ApiError(409, 'The requested time now overlaps another booking.');
      }

      booking.status = decision;
      booking.approvedBy = actorId;
      await booking.save({ session });

      await ActivityLog.create(
        [
          {
            equipment: booking.equipment,
            actor: actorId,
            action: `booking_${decision}`,
            details: { booking: booking._id },
          },
        ],
        { session, ordered: true },
      );
      await Notification.create(
        [
          {
            recipient: booking.student,
            type: `booking_${decision}`,
            message: `Your equipment booking was ${decision}.`,
            relatedEquipment: booking.equipment,
          },
        ],
        { session, ordered: true },
      );
    });
    return booking;
  } finally {
    await session.endSession();
  }
}

async function cancel(id, studentId) {
  const session = await mongoose.startSession();
  let booking;
  try {
    await session.withTransaction(async () => {
      booking = await Booking.findOne({ _id: id, student: studentId }).session(session);
      if (!booking) throw new ApiError(404, 'Booking not found.');
      if (!['pending', 'approved'].includes(booking.status)) {
        throw new ApiError(409, 'This booking can no longer be cancelled.');
      }

      booking.status = 'cancelled';
      await booking.save({ session });
      await ActivityLog.create(
        [
          {
            equipment: booking.equipment,
            actor: studentId,
            action: 'booking_cancelled',
            details: { booking: booking._id },
          },
        ],
        { session, ordered: true },
      );
      const staff = await mongoose.model('User')
        .find({ role: { $in: ['incharge', 'admin'] } })
        .select('_id')
        .session(session);
      if (staff.length) {
        await Notification.create(
          staff.map(({ _id }) => ({
            recipient: _id,
            type: 'booking_cancelled',
            message: 'A student cancelled an equipment booking.',
            relatedEquipment: booking.equipment,
          })),
          { session, ordered: true },
        );
      }
    });
    return booking;
  } finally {
    await session.endSession();
  }
}

module.exports = { checkAvailability, create, list, decide, cancel };
