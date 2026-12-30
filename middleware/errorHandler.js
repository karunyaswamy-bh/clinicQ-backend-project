const fs = require('fs');
const path = require('path');

const errorLogPath = path.join(__dirname, '..', 'logs', 'error.log');

class AppError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
  }
}

function asyncHandler(fn) {
  return function (req, res, next) {
    return Promise.resolve()
      .then(() => fn(req, res, next))
      .catch(next);
  };
}

function notFound(req, res, next) {
  return res.status(404).json({ success: false, message: 'Route not found' });
}

async function errorHandler(error, req, res, next) {
  const statusCode = error.statusCode || 500;
  const errorMessage = error.message || 'Request failed';
  const logMessage = String(errorMessage).replace(/[\r\n]+/g, ' ');
  const url = String(req.originalUrl || req.url).replace(/[\r\n]+/g, ' ');
  const logEntry = `${new Date().toISOString()} ${req.method} ${url} ${statusCode} ${logMessage}\n`;

  try {
    await fs.promises.mkdir(path.dirname(errorLogPath), { recursive: true });
    await fs.promises.appendFile(errorLogPath, logEntry, 'utf8');
  } catch (logError) {
    console.error('Failed to append error log:', logError);
  }

  if (res.headersSent) {
    return next(error);
  }

  const message = statusCode === 500 ? 'Something went wrong' : errorMessage;
  return res.status(statusCode).json({ success: false, message });
}

module.exports = { AppError, asyncHandler, notFound, errorHandler };
