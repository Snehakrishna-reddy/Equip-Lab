const ApiError = require('../utils/ApiError');

function authorize(...roles) {
  return function authorizeRoles(req, res, next) {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication is required.'));
    }

    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'You are not authorized to perform this action.'));
    }

    return next();
  };
}

module.exports = authorize;
