const mongoose = require('mongoose');
const Equipment = require('../models/Equipment');
const ConditionReport = require('../models/ConditionReport');
const Inspection = require('../models/Inspection');
const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');

function getEquipmentInspectionState(outcome) {
  return {
    inspectionStatus:
      outcome === 'sent_to_maintenance' ? 'issue_confirmed' : outcome,
    availabilityStatus:
      outcome === 'verified' || outcome === 'issue_not_confirmed'
        ? 'available'
        : outcome === 'sent_to_maintenance'
          ? 'maintenance'
          : 'inspection_required',
  };
}

async function listPending() {
  const equipment = await Equipment.find({
    $or: [{ inspectionStatus: 'pending' }, { availabilityStatus: 'inspection_required' }],
  })
    .sort({ updatedAt: 1 })
    .lean();

  const rows = await Promise.all(
    equipment.map(async (item) => {
      const latestReports = await ConditionReport.find({ equipment: item._id })
        .sort({ createdAt: -1 })
        .limit(2)
        .populate('reportedBy', 'name email role')
        .lean();
      return {
        equipment: item,
        latestConditionReport: latestReports[0] || null,
        previousConditionReport: latestReports[1] || null,
      };
    }),
  );
  return rows;
}

async function submit(input, inspectorId) {
  const session = await mongoose.startSession();
  let inspection;

  try {
    await session.withTransaction(async () => {
      const equipment = await Equipment.findById(input.equipment).session(session);
      if (!equipment) throw new ApiError(404, 'Equipment not found.');

      const reportIds = [input.previousReport, input.currentReport].filter(Boolean);
      for (const reportId of reportIds) {
        const report = await ConditionReport.findOne({
          _id: reportId,
          equipment: equipment._id,
        }).session(session);
        if (!report) {
          throw new ApiError(400, 'Condition report does not belong to this equipment.');
        }
      }

      [inspection] = await Inspection.create(
        [
          {
            ...input,
            inspectedBy: inspectorId,
          },
        ],
        { session, ordered: true },
      );

      const equipmentState = getEquipmentInspectionState(input.outcome);
      const updatedEquipment = await Equipment.findOneAndUpdate(
        {
          _id: equipment._id,
          availabilityStatus: { $ne: 'checked_out' },
        },
        { $set: equipmentState },
        { new: true, session, runValidators: true },
      );
      if (!updatedEquipment) {
        throw new ApiError(409, 'Equipment cannot be inspected while checked out.');
      }

      await ActivityLog.create(
        [
          {
            equipment: equipment._id,
            actor: inspectorId,
            action: 'equipment_inspected',
            details: {
              inspection: inspection._id,
              outcome: input.outcome,
              previousReport: input.previousReport,
              currentReport: input.currentReport,
            },
          },
        ],
        { session, ordered: true },
      );

      const reportId = input.currentReport || input.previousReport;
      if (reportId) {
        const studentReport = await ConditionReport.findById(reportId)
          .select('reportedBy')
          .session(session);
        if (studentReport) {
          await Notification.create(
            [
              {
                recipient: studentReport.reportedBy,
                type: 'equipment_inspected',
                message: `Your condition report for ${equipment.name} has been inspected.`,
                relatedEquipment: equipment._id,
              },
            ],
            { session, ordered: true },
          );
        }
      }
    });

    return inspection;
  } finally {
    await session.endSession();
  }
}

module.exports = { listPending, submit, getEquipmentInspectionState };
