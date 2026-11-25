const mongoose = require('mongoose');

function notFoundHandler(req, res, next) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}

function errorHandler(err, req, res, next) {
  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({
      error: { message: 'Validation failed', details: err.message },
    });
  }

  if (err.code === 11000) {
    return res.status(409).json({
      error: { message: 'A record with the same unique field already exists' },
    });
  }

  const statusCode = err.statusCode || 500;
  const message = statusCode === 500 ? 'Internal server error' : err.message;

  if (statusCode === 500) {
    console.error(err);
  }

  res.status(statusCode).json({
    error: { message, details: err.details },
  });
}

module.exports = { notFoundHandler, errorHandler };
