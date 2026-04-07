// middleware/error.js

class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

const handleCastError = (err) => new AppError(`Invalid ${err.path}: ${err.value}`, 400);
const handleDuplicateKeyError = (err) => {
  const field = Object.keys(err.keyValue || {})[0] || 'field';
  return new AppError(`${field} '${err.keyValue[field]}' already exists`, 400);
};
const handleValidationError = (err) => {
  const errors = Object.values(err.errors).map(e => e.message);
  return new AppError(`Validation failed: ${errors.join('. ')}`, 400);
};
const handleJWTError = () => new AppError('Invalid token. Please login again.', 401);
const handleJWTExpiredError = () => new AppError('Token expired. Please login again.', 401);

// Render an inline HTML error page — no view file needed
const sendErrorPage = (res, statusCode, message, stack) => {
  const isDev = process.env.NODE_ENV !== 'production';
  res.status(statusCode).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Error ${statusCode} | EduLearn LMS</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css">
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f1f5f9;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
    .card{background:#fff;border-radius:16px;padding:48px 40px;max-width:560px;width:100%;box-shadow:0 10px 40px rgba(0,0,0,.1);text-align:center}
    .icon{font-size:3.5rem;margin-bottom:16px;display:block}
    h1{font-size:1.6rem;color:#1e293b;margin-bottom:8px}
    p{color:#64748b;font-size:0.95rem;line-height:1.6;margin-bottom:24px}
    .code{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 16px;font-size:0.8rem;text-align:left;color:#475569;white-space:pre-wrap;word-break:break-all;margin-bottom:20px;max-height:180px;overflow-y:auto}
    .btn{display:inline-block;padding:10px 24px;background:#2563eb;color:#fff;border-radius:8px;text-decoration:none;font-size:0.9rem;margin:4px}
    .btn-outline{background:transparent;border:1px solid #e2e8f0;color:#475569}
    .badge{display:inline-block;padding:4px 10px;border-radius:99px;font-size:0.75rem;font-weight:700;background:#fee2e2;color:#dc2626;margin-bottom:12px}
  </style>
</head>
<body>
  <div class="card">
    <span class="icon">${statusCode === 404 ? '🔍' : statusCode >= 500 ? '⚠️' : '🚫'}</span>
    <span class="badge">Error ${statusCode}</span>
    <h1>${statusCode === 404 ? 'Page Not Found' : statusCode === 403 ? 'Access Denied' : 'Something went wrong'}</h1>
    <p>${message || 'An unexpected error occurred.'}</p>
    ${isDev && stack ? `<div class="code">${stack.replace(/</g,'&lt;').replace(/>/g,'&gt;')}</div>` : ''}
    <a href="javascript:history.back()" class="btn btn-outline">← Go Back</a>
    <a href="/dashboard" class="btn">🏠 Dashboard</a>
  </div>
</body>
</html>`);
};

const globalErrorHandler = (err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  // Always log to console for debugging
  if (err.statusCode >= 500) {
    console.error('🔴 ERROR:', err.message);
    if (process.env.NODE_ENV !== 'production') console.error(err.stack);
  }

  // API requests get JSON
  if (req.originalUrl.startsWith('/api')) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
    });
  }

  // Transform known Mongoose errors
  let error = err;
  if (error.name === 'CastError') error = handleCastError(error);
  if (error.code === 11000) error = handleDuplicateKeyError(error);
  if (error.name === 'ValidationError') error = handleValidationError(error);
  if (error.name === 'JsonWebTokenError') error = handleJWTError();
  if (error.name === 'TokenExpiredError') error = handleJWTExpiredError();

  sendErrorPage(
    res,
    error.statusCode || 500,
    error.message,
    process.env.NODE_ENV !== 'production' ? err.stack : null
  );
};

const notFound = (req, res, next) => {
  next(new AppError(`Page not found: ${req.originalUrl}`, 404));
};

module.exports = { AppError, globalErrorHandler, notFound };
