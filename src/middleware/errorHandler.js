module.exports = function errorHandler(err, req, res, next) {
  const status = Number.isInteger(err?.status) && err.status >= 400 ? err.status : 500;
  const isOperationalError = status >= 400 && status < 500;

  const message = isOperationalError
    ? (err.message || 'Request failed')
    : 'Something went wrong';

  const payload = {
    success: false,
    message
  };

  if (process.env.NODE_ENV !== 'production' && status >= 500 && err && err.stack) {
    payload.stack = err.stack;
  }

  res.status(status).json(payload);
};