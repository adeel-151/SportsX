import { ApiError } from '../utils/ApiError.js'

export function notFoundHandler(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`))
}

export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500
  let message = err.message || 'Internal server error'
  let details = err.details || null

  if (err.name === 'ValidationError') {
    statusCode = 400
    message = 'Validation failed'
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }))
  } else if (err.name === 'CastError') {
    statusCode = 400
    message = `Invalid ${err.path}: ${err.value}`
  } else if (err.code === 11000) {
    statusCode = 409
    const duplicateField = Object.keys(err.keyValue || {})[0] || 'field'
    message = `A record with this ${duplicateField} already exists.`
  }

  const responseBody = {
    success: false,
    message,
  }

  if (details) {
    responseBody.details = details
  }

  if (process.env.NODE_ENV !== 'production' && statusCode === 500) {
    responseBody.stack = err.stack
  }

  res.status(statusCode).json(responseBody)
}
