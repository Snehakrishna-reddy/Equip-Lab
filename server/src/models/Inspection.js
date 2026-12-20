const mongoose = require('mongoose');
const appendOnlyPlugin = require('../utils/appendOnlyPlugin');

const inspectionSchema = new mongoose.Schema(
  {
    equipment: { type: mongoose.Schema.Types.ObjectId, ref: 'Equipment', required: true },
    previousReport: { type: mongoose.Schema.Types.ObjectId, ref: 'ConditionReport' },
    currentReport: { type: mongoose.Schema.Types.ObjectId, ref: 'ConditionReport' },
    inspectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    outcome: {
      type: String,
      enum: ['verified', 'issue_confirmed', 'issue_not_confirmed', 'sent_to_maintenance'],
      required: true,
    },
    notes: { type: String, trim: true },
    actionTaken: { type: String, trim: true },
  },
  { timestamps: true },
);

inspectionSchema.index({ equipment: 1, createdAt: -1 });
inspectionSchema.index({ inspectedBy: 1, createdAt: -1 });
inspectionSchema.plugin(appendOnlyPlugin);

module.exports = mongoose.model('Inspection', inspectionSchema);
