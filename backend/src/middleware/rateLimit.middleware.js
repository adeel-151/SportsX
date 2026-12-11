const buckets = new Map()

// Periodic cleanup of expired rate-limit windows (unref'd so tests never hang)
const cleanupTimer = setInterval(() => {
  const now = Date.now()
  for (const [key, entry] of buckets.entries()) {
    if (entry.resetAt <= now) {
      buckets.delete(key)
    }
  }
}, 60_000)
cleanupTimer.unref?.()

export function createRateLimiter({
  windowMs = 60_000,
  max = 20,
  keyPrefix = 'rl',
  message = 'Too many requests. Please try again later.',
} = {}) {
  return (req, res, next) => {
    if (process.env.DISABLE_RATE_LIMIT === 'true') {
      return next()
    }

    const clientIp =
      req.ip ||
      req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() ||
      req.socket?.remoteAddress ||
      'unknown'

    const key = `${keyPrefix}:${clientIp}`
    const now = Date.now()
    let entry = buckets.get(key)

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs }
      buckets.set(key, entry)
    }

    entry.count += 1

    const remaining = Math.max(0, max - entry.count)
    res.setHeader('X-RateLimit-Limit', String(max))
    res.setHeader('X-RateLimit-Remaining', String(remaining))

    if (entry.count > max) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000))
      res.setHeader('Retry-After', String(retryAfterSec))
      return res.status(429).json({
        success: false,
        message,
      })
    }

    return next()
  }
}

export function resetRateLimiters() {
  buckets.clear()
}
