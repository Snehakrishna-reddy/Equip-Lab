const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');

const REGISTRATION_PENDING_MESSAGE =
  'Registration submitted. Please wait for admin approval before logging in.';

function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    accountStatus: user.accountStatus || 'approved',
    department: user.department,
    rollNumber: user.rollNumber,
  };
}

function createToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured.');
  }

  return jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET, {
    expiresIn: '1d',
  });
}

async function register(input) {
  const passwordHash = await bcrypt.hash(input.password, 12);
  try {
    const user = await User.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'student',
      accountStatus: 'pending',
      department: input.department,
      rollNumber: input.rollNumber,
    });

    const admins = await User.find({ role: 'admin' }).select('_id');
    if (admins.length) {
      await Notification.create(
        admins.map(({ _id }) => ({
          recipient: _id,
          type: 'student_registration_pending',
          message: `${user.name} (${user.email}) submitted a student registration for approval.`,
        })),
      );
    }

    return { message: REGISTRATION_PENDING_MESSAGE, user: publicUser(user) };
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.email) {
      throw new ApiError(409, 'An account with this email already exists.');
    }
    throw error;
  }
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new ApiError(401, 'Invalid email or password.');
  }
  if (user.accountStatus === 'pending') {
    throw new ApiError(403, 'Your account is pending admin approval.');
  }
  if (user.accountStatus === 'rejected') {
    throw new ApiError(403, 'Your account registration was rejected.');
  }

  return { token: createToken(user), user: publicUser(user) };
}

function me(user) {
  return publicUser(user);
}

module.exports = { register, login, me, REGISTRATION_PENDING_MESSAGE };
