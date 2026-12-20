const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    relatedEquipment: { type: mongoose.Schema.Types.ObjectId, ref: 'Equipment' },
    isRead: { type: Boolean, default: false, required: true },
  },
  { timestamps: true },
);

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
