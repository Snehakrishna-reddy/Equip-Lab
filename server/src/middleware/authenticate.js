const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

async function authenticate(req, res, next) {
  const authorization = req.get('authorization');
  const match = authorization && authorization.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    return next(new ApiError(401, 'A Bearer token is required.'));
  }

  if (!process.env.JWT_SECRET) {
    return next(new Error('JWT_SECRET is not configured.'));
  }

  let payload;
  try {
    payload = jwt.verify(match[1], process.env.JWT_SECRET);
  } catch (error) {
    return next(new ApiError(401, 'Invalid or expired token.'));
  }

  if (!payload.sub) {
    return next(new ApiError(401, 'Invalid or expired token.'));
  }

  try {
    const user = await User.findById(payload.sub);
    if (!user) {
      return next(new ApiError(401, 'Invalid or expired token.'));
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = authenticate;
