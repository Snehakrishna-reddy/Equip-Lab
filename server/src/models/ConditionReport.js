const mongoose = require('mongoose');
const appendOnlyPlugin = require('../utils/appendOnlyPlugin');

const checklistResultSchema = new mongoose.Schema(
  {
    item: { type: String, required: true, trim: true },
    result: { type: String, required: true, trim: true },
    notes: { type: String, trim: true },
  },
  { _id: false },
);

const conditionReportSchema = new mongoose.Schema(
  {
    equipment: { type: mongoose.Schema.Types.ObjectId, ref: 'Equipment', required: true },
    transaction: { type: mongoose.Schema.Types.ObjectId, ref: 'Transaction', required: true },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reportType: {
      type: String,
      enum: ['initial', 'return', 'issue'],
      required: true,
    },
    checklistResults: { type: [checklistResultSchema], default: [] },
    hasIssue: { type: Boolean, required: true },
    description: { type: String, trim: true },
    evidenceUrl: { type: String, trim: true },
    evidenceImage: {
      type: String,
      validate: {
        validator(value) {
          if (!value) return true;
          const match = value.match(/^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
          return Boolean(match) && Buffer.from(match[1], 'base64').length <= 5 * 1024 * 1024;
        },
        message: 'Evidence image must be a supported image no larger than 5 MB.',
      },
    },
  },
  { timestamps: true },
);

conditionReportSchema.index({ equipment: 1, createdAt: -1 });
conditionReportSchema.index({ transaction: 1, createdAt: 1 });
conditionReportSchema.plugin(appendOnlyPlugin);

module.exports = mongoose.model('ConditionReport', conditionReportSchema);
