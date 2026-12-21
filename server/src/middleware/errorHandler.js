function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  const isProduction = process.env.NODE_ENV === 'production';
  const response = {
    error: {
      message: statusCode >= 500 && isProduction
        ? 'Internal server error'
        : error.message || 'Internal server error',
    },
  };

  if (error.details !== undefined && statusCode < 500) {
    response.error.details = error.details;
  }

  if (statusCode >= 500) {
    if (isProduction) {
      console.error(error.message || error);
    } else {
      console.error(error.stack || error);
    }
  }

  return res.status(statusCode).json(response);
}

module.exports = errorHandler;
