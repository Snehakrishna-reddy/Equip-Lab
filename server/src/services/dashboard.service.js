const Booking = require('../models/Booking');
const Equipment = require('../models/Equipment');
const Transaction = require('../models/Transaction');
const Notification = require('../models/Notification');

async function studentDashboard(userId) {
  const [bookings, activeTransactions, overdueTransactions, unreadNotifications] =
    await Promise.all([
      Booking.countDocuments({ student: userId, status: { $in: ['pending', 'approved'] } }),
      Transaction.countDocuments({ student: userId, status: 'active' }),
      Transaction.countDocuments({
        student: userId,
        status: { $in: ['active', 'overdue'] },
        expectedReturnAt: { $lt: new Date() },
      }),
      Notification.countDocuments({ recipient: userId, isRead: false }),
    ]);

  return { bookings, activeTransactions, overdueTransactions, unreadNotifications };
}

async function staffDashboard() {
  const now = new Date();
  const [pendingBookings, activeTransactions, overdueTransactions, pendingInspections] =
    await Promise.all([
      Booking.countDocuments({ status: 'pending' }),
      Transaction.countDocuments({ status: { $in: ['active', 'overdue'] } }),
      Transaction.countDocuments({
        status: { $in: ['active', 'overdue'] },
        expectedReturnAt: { $lt: now },
      }),
      Equipment.countDocuments({
        $or: [{ inspectionStatus: 'pending' }, { availabilityStatus: 'inspection_required' }],
      }),
    ]);

  return { pendingBookings, activeTransactions, overdueTransactions, pendingInspections };
}

async function adminDashboard() {
  const [staffStats, totalEquipment, maintenanceEquipment, unavailableEquipment] =
    await Promise.all([
      staffDashboard(),
      Equipment.countDocuments(),
      Equipment.countDocuments({ availabilityStatus: 'maintenance' }),
      Equipment.countDocuments({ availabilityStatus: 'unavailable' }),
    ]);

  return { ...staffStats, totalEquipment, maintenanceEquipment, unavailableEquipment };
}

async function summary(user) {
  if (user.role === 'student') return studentDashboard(user._id);
  if (user.role === 'incharge') return staffDashboard();
  return adminDashboard();
}

module.exports = { summary, studentDashboard, staffDashboard, adminDashboard };
