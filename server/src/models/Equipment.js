const mongoose = require('mongoose');

const checklistItemSchema = new mongoose.Schema(
  {
    item: { type: String, required: true, trim: true },
    required: { type: Boolean, default: true },
  },
  { _id: false },
);

const equipmentSchema = new mongoose.Schema(
  {
    equipmentCode: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, index: true },
    location: { type: String, required: true, trim: true, index: true },
    description: { type: String, trim: true },
    checklistTemplate: { type: [checklistItemSchema], default: [] },
    requireInspectionBeforeCheckout: { type: Boolean, default: false },
    bookingRevision: { type: Number, default: 0, select: false },
    availabilityStatus: {
      type: String,
      enum: [
        'available',
        'checked_out',
        'returned_pending_inspection',
        'inspection_required',
        'maintenance',
        'unavailable',
      ],
      default: 'available',
      required: true,
      index: true,
    },
    studentReportedCondition: {
      type: String,
      enum: ['no_issue', 'issue_reported', 'not_reported'],
      default: 'not_reported',
      required: true,
    },
    inspectionStatus: {
      type: String,
      enum: ['pending', 'verified', 'issue_confirmed', 'issue_not_confirmed'],
      default: 'pending',
      required: true,
      index: true,
    },
  },
  { timestamps: true },
);

equipmentSchema.index({ category: 1, availabilityStatus: 1 });

module.exports = mongoose.model('Equipment', equipmentSchema);
