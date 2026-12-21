const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['student', 'incharge', 'admin'],
      required: true,
      index: true,
    },
    accountStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'approved',
      required: true,
      index: true,
    },
    department: { type: String, trim: true },
    rollNumber: { type: String, trim: true },
  },
  { timestamps: true },
);

userSchema.index({ department: 1, rollNumber: 1 });

module.exports = mongoose.model('User', userSchema);
