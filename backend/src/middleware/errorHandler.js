/**
 * 404 Not Found middleware
 */
const notFound = (req, res, next) => {
  const err = new Error('Route Not Found');
  err.status = 404;
  next(err);
};

/**
 * Global error handling middleware
 * Should be last in middleware chain
 */
const errorHandler = (err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  res.status(status).json({
    error: message,
    status
  });
};

module.exports = { notFound, errorHandler };