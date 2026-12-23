const multer = require('multer');
const logger = require('../utils/logger');

function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || err.status || 500;
  if (err instanceof multer.MulterError) statusCode = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;

  if (statusCode >= 500) {
    logger.error('Unhandled error', {
      message: err.message,
      path: req.path,
      method: req.method,
      stack: process.env.NODE_ENV === 'production' ? undefined : err.stack
    });
  }

  // Don't leak internal details
  res.status(statusCode).json({
    error: statusCode === 500 ? 'Internal server error' : err.message
  });
}

module.exports = errorHandler;
