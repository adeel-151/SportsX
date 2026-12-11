import { ApiError } from './ApiError.js'

const REPORT_AGE_WINDOWS_MS = {
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
  older_7d: 7 * 24 * 60 * 60 * 1000,
}

export function buildReportAgeFilter(age, now = new Date()) {
  if (age === 'any') return null

  const windowMs = REPORT_AGE_WINDOWS_MS[age]
  if (!windowMs) {
    throw new ApiError(400, 'age must be one of: 24h, 7d, 30d, older_7d, any.')
  }

  const cutoff = new Date(now.getTime() - windowMs)
  return age === 'older_7d' ? { createdAt: { $lt: cutoff } } : { createdAt: { $gte: cutoff } }
}
