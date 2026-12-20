import jwt from 'jsonwebtoken'

const DEFAULT_EXPIRES_IN = '7d'
const DEFAULT_REMEMBER_EXPIRES_IN = '30d'

function getJwtSecret() {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    throw new Error('JWT_SECRET is not configured in environment variables.')
  }
  return secret
}

export function signAccessToken(user, { rememberMe = false } = {}) {
  const expiresIn = rememberMe
    ? process.env.JWT_REMEMBER_EXPIRES_IN || DEFAULT_REMEMBER_EXPIRES_IN
    : process.env.JWT_EXPIRES_IN || DEFAULT_EXPIRES_IN

  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      tv: user.tokenVersion ?? 0,
    },
    getJwtSecret(),
    {
      algorithm: 'HS256',
      expiresIn,
    },
  )
}

export function verifyAccessToken(token) {
  return jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] })
}
