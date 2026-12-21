const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Equipment = require('../models/Equipment');
const Transaction = require('../models/Transaction');
const ConditionReport = require('../models/ConditionReport');
const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

function getReturnEquipmentState(hasIssue) {
  return hasIssue
    ? {
        availabilityStatus: 'inspection_required',
        studentReportedCondition: 'issue_reported',
        inspectionStatus: 'pending',
      }
    : {
        availabilityStatus: 'returned_pending_inspection',
        studentReportedCondition: 'no_issue',
        inspectionStatus: 'pending',
      };
}

async function checkout(input, studentId) {
  const session = await mongoose.startSession();
  let transaction;

  try {
    await session.withTransaction(async () => {
      const booking = await Booking.findOne({
        _id: input.bookingId,
        student: studentId,
        status: 'approved',
      }).session(session);
      if (!booking) {
        throw new ApiError(404, 'Approved booking not found for this student.');
      }

      const allowedStatuses = ['available'];
      const equipmentBeforeUpdate = await Equipment.findById(booking.equipment).session(session);
      if (!equipmentBeforeUpdate) throw new ApiError(404, 'Equipment not found.');

      if (equipmentBeforeUpdate.availabilityStatus === 'returned_pending_inspection') {
        if (
          equipmentBeforeUpdate.requireInspectionBeforeCheckout ||
          !input.acknowledgePendingInspection
        ) {
          throw new ApiError(409, 'Pending inspection must be acknowledged before checkout.');
        }
        allowedStatuses.push('returned_pending_inspection');
      } else if (
        ['maintenance', 'unavailable', 'inspection_required'].includes(
          equipmentBeforeUpdate.availabilityStatus,
        )
      ) {
        throw new ApiError(409, 'Equipment is not available for checkout.');
      }

      const equipment = await Equipment.findOneAndUpdate(
        {
          _id: booking.equipment,
          availabilityStatus: { $in: allowedStatuses },
          ...(allowedStatuses.includes('returned_pending_inspection') && {
            requireInspectionBeforeCheckout: false,
          }),
        },
        { $set: { availabilityStatus: 'checked_out' } },
        { new: true, session, runValidators: true },
      );
      if (!equipment) {
        throw new ApiError(409, 'Equipment state changed; retry checkout.');
      }

      [transaction] = await Transaction.create(
        [
          {
            equipment: equipment._id,
            student: studentId,
            booking: booking._id,
            expectedReturnAt: booking.endTime,
            status: 'active',
          },
        ],
        { session, ordered: true },
      );

      const [report] = await ConditionReport.create(
        [
          {
            equipment: equipment._id,
            transaction: transaction._id,
            reportedBy: studentId,
            reportType: 'initial',
            ...input.initialReport,
          },
        ],
        { session, ordered: true },
      );
      transaction.initialReport = report._id;
      await transaction.save({ session });

      await ActivityLog.create(
        [
          {
            equipment: equipment._id,
            actor: studentId,
            action: 'equipment_checked_out',
            details: { transaction: transaction._id, booking: booking._id, report: report._id },
          },
        ],
        { session, ordered: true },
      );
    });

    return transaction;
  } finally {
    await session.endSession();
  }
}

async function returnEquipment(input, studentId) {
  const session = await mongoose.startSession();
  let transaction;

  try {
    await session.withTransaction(async () => {
      transaction = await Transaction.findOneAndUpdate(
        {
          _id: input.transactionId,
          student: studentId,
          status: { $in: ['active', 'overdue'] },
        },
        { $set: { status: 'returned', returnedAt: new Date() } },
        { new: true, session, runValidators: true },
      );
      if (!transaction) {
        throw new ApiError(404, 'Active transaction not found for this student.');
      }

      const equipmentUpdate = getReturnEquipmentState(input.returnReport.hasIssue);
      const equipment = await Equipment.findOneAndUpdate(
        { _id: transaction.equipment, availabilityStatus: 'checked_out' },
        { $set: equipmentUpdate },
        { new: true, session, runValidators: true },
      );
      if (!equipment) {
        throw new ApiError(409, 'Equipment state changed; return could not be completed.');
      }

      const [report] = await ConditionReport.create(
        [
          {
            equipment: equipment._id,
            transaction: transaction._id,
            reportedBy: studentId,
            reportType: 'return',
            ...input.returnReport,
          },
        ],
        { session, ordered: true },
      );
      transaction.returnReport = report._id;
      await transaction.save({ session });

      await ActivityLog.create(
        [
          {
            equipment: equipment._id,
            actor: studentId,
            action: 'equipment_returned',
            details: {
              transaction: transaction._id,
              report: report._id,
              hasIssue: report.hasIssue,
            },
          },
        ],
        { session, ordered: true },
      );

      if (report.hasIssue) {
        const incharges = await User.find({ role: 'incharge' }).select('_id').session(session);
        if (incharges.length) {
          await Notification.create(
            incharges.map(({ _id }) => ({
              recipient: _id,
              type: 'equipment_issue_reported',
              message: `A student reported an issue with ${equipment.name}.`,
              relatedEquipment: equipment._id,
            })),
            { session, ordered: true },
          );
        }
      }
    });

    return transaction;
  } finally {
    await session.endSession();
  }
}

async function listMine(studentId) {
  return Transaction.find({ student: studentId })
    .populate('equipment', 'equipmentCode name category location availabilityStatus')
    .populate('initialReport')
    .populate('returnReport')
    .sort({ checkedOutAt: -1 });
}

async function listActive() {
  const now = new Date();
  const transactions = await Transaction.find({ status: { $in: ['active', 'overdue'] } })
    .populate('equipment', 'equipmentCode name category location')
    .populate('student', 'name email department rollNumber')
    .sort({ expectedReturnAt: 1 });

  return transactions.map((transaction) => {
    const item = transaction.toObject();
    item.isOverdue = item.expectedReturnAt < now;
    return item;
  });
}

module.exports = { checkout, returnEquipment, listMine, listActive, getReturnEquipmentState };
