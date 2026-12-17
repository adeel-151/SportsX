import { ApiError } from './ApiError.js'

const ANALYTICS_PERIOD_DAYS = Object.freeze({ '7d': 7, '30d': 30, '90d': 90 })

export function buildAnalyticsWindow(period, now = new Date()) {
  const days = ANALYTICS_PERIOD_DAYS[period]
  if (!days) {
    throw new ApiError(400, 'period must be one of: 7d, 30d, 90d.')
  }

  const end = new Date(now)
  const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()))
  start.setUTCDate(start.getUTCDate() - days + 1)

  const dates = []
  const cursor = new Date(start)
  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }

  return { period, start, end, dates }
}

export function mergeDailyActivity(dates, users, listings, orders) {
  const toCounts = (rows) => new Map(rows.map((row) => [row._id, row.count]))
  const userCounts = toCounts(users)
  const listingCounts = toCounts(listings)
  const orderCounts = toCounts(orders)

  return dates.map((date) => ({
    date,
    users: userCounts.get(date) || 0,
    listings: listingCounts.get(date) || 0,
    orders: orderCounts.get(date) || 0,
  }))
}
