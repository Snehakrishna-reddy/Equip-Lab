const ApiError = require('../utils/ApiError');

function validateRequest(schema, property = 'body') {
  return function validate(req, res, next) {
    const result = schema.safeParse(req[property]);
    if (!result.success) {
      return next(
        new ApiError(
          400,
          'Request validation failed.',
          result.error.issues.map(({ path, message }) => ({ path, message })),
        ),
      );
    }

    if (property === 'query') {
      req.validatedQuery = result.data;
    } else {
      req[property] = result.data;
    }
    return next();
  };
}

module.exports = validateRequest;
