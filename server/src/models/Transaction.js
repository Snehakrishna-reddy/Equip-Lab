const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    equipment: { type: mongoose.Schema.Types.ObjectId, ref: 'Equipment', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
    checkedOutAt: { type: Date, required: true, default: Date.now },
    expectedReturnAt: { type: Date, required: true },
    returnedAt: { type: Date },
    initialReport: { type: mongoose.Schema.Types.ObjectId, ref: 'ConditionReport' },
    returnReport: { type: mongoose.Schema.Types.ObjectId, ref: 'ConditionReport' },
    status: {
      type: String,
      enum: ['active', 'returned', 'overdue'],
      default: 'active',
      required: true,
      index: true,
    },
  },
  { timestamps: true },
);

transactionSchema.index({ equipment: 1, status: 1 });
transactionSchema.index({ student: 1, status: 1 });
transactionSchema.index({ expectedReturnAt: 1, status: 1 });

module.exports = mongoose.model('Transaction', transactionSchema);
