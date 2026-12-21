const mongoose = require('mongoose');
const appendOnlyPlugin = require('../utils/appendOnlyPlugin');

const activityLogSchema = new mongoose.Schema(
  {
    equipment: { type: mongoose.Schema.Types.ObjectId, ref: 'Equipment' },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    subjectUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    action: { type: String, required: true, trim: true },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    timestamp: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true },
);

activityLogSchema.index({ equipment: 1, timestamp: -1 });
activityLogSchema.index({ actor: 1, timestamp: -1 });
activityLogSchema.plugin(appendOnlyPlugin);

module.exports = mongoose.model('ActivityLog', activityLogSchema);
