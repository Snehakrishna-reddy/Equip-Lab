const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    equipment: { type: mongoose.Schema.Types.ObjectId, ref: 'Equipment', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    startTime: { type: Date, required: true },
    endTime: {
      type: Date,
      required: true,
      validate: {
        validator(endTime) {
          return !this.startTime || endTime > this.startTime;
        },
        message: 'endTime must be later than startTime.',
      },
    },
    purpose: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'cancelled', 'completed'],
      default: 'pending',
      required: true,
      index: true,
    },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

bookingSchema.index({ equipment: 1, startTime: 1, endTime: 1 });
bookingSchema.index({ student: 1, startTime: 1 });

module.exports = mongoose.model('Booking', bookingSchema);
