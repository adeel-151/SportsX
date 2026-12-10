import { User } from '../models/index.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { verifyAccessToken } from '../utils/jwt.js'

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || ''
  const [scheme, token] = authHeader.split(' ')

  if (scheme !== 'Bearer' || !token) {
    throw new ApiError(401, 'Authentication required. Provide a valid Bearer token.')
  }

  let payload
  try {
    payload = verifyAccessToken(token)
  } catch {
    throw new ApiError(401, 'Invalid or expired authentication token.')
  }

  const user = await User.findById(payload.sub)
  if (!user || user.accountStatus !== 'active') {
    throw new ApiError(401, 'Account is inactive or no longer exists.')
  }

  if ((user.tokenVersion ?? 0) !== (payload.tv ?? 0)) {
    throw new ApiError(401, 'Session has been revoked. Please log in again.')
  }

  req.user = user
  next()
})

export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || ''
  const [scheme, token] = authHeader.split(' ')

  if (scheme !== 'Bearer' || !token) {
    return next()
  }

  try {
    const payload = verifyAccessToken(token)
    const user = await User.findById(payload.sub)
    if (user && user.accountStatus === 'active' && (user.tokenVersion ?? 0) === (payload.tv ?? 0)) {
      req.user = user
    }
  } catch {
    // Ignore invalid/expired token on public endpoints; treat caller as guest.
  }

  return next()
})

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'))
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to perform this action.'))
    }

    return next()
  }
}
