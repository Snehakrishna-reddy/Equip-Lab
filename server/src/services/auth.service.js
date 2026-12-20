const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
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
      department: input.department,
      rollNumber: input.rollNumber,
    });

    return { token: createToken(user), user: publicUser(user) };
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

  return { token: createToken(user), user: publicUser(user) };
}

function me(user) {
  return publicUser(user);
}

module.exports = { register, login, me };
