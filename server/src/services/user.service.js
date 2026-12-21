const mongoose = require('mongoose');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');

async function listPending() {
  return User.find({ role: 'student', accountStatus: 'pending' })
    .select('name email department rollNumber accountStatus createdAt')
    .sort({ createdAt: 1 });
}

async function updateAccountStatus(id, accountStatus, actorId) {
  const session = await mongoose.startSession();
  let user;

  try {
    await session.withTransaction(async () => {
      user = await User.findById(id).session(session);
      if (!user || user.role !== 'student') {
        throw new ApiError(404, 'Pending student registration not found.');
      }
      if (user.accountStatus !== 'pending') {
        throw new ApiError(409, 'Only pending student registrations can be updated.');
      }

      user.accountStatus = accountStatus;
      await user.save({ session });
      await ActivityLog.create(
        [
          {
            actor: actorId,
            subjectUser: user._id,
            action: `student_account_${accountStatus}`,
            details: { accountStatus },
          },
        ],
        { session, ordered: true },
      );
      await Notification.create(
        [
          {
            recipient: user._id,
            type: `student_account_${accountStatus}`,
            message:
              accountStatus === 'approved'
                ? 'Your student account has been approved. You can now sign in.'
                : 'Your student account registration was rejected.',
          },
        ],
        { session, ordered: true },
      );
    });

    return user;
  } finally {
    await session.endSession();
  }
}

module.exports = { listPending, updateAccountStatus };
