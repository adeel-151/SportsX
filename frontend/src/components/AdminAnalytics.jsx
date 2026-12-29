import { useEffect, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { adminApi } from '../api'
import { AnalyticsSkeleton } from './Skeletons'

const ORDER_STATUS_LABELS = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

function formatDateTick(date) {
  return new Date(`${date}T00:00:00.000Z`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

function formatMetric(value) {
  return Number(value || 0).toLocaleString()
}

export default function AdminAnalytics({ active, refreshKey }) {
  const [period, setPeriod] = useState('30d')
  const [analytics, setAnalytics] = useState(null)
  const [loadedKey, setLoadedKey] = useState('')
  const [requestError, setRequestError] = useState({ key: '', message: '' })
  const [retryCount, setRetryCount] = useState(0)
  const requestKey = `${period}:${refreshKey}:${retryCount}`

  useEffect(() => {
    if (!active) return undefined

    let currentRequest = true
    adminApi
      .getAnalytics(period)
      .then((response) => {
        const result = response?.data?.analytics
        if (!result) throw new Error('The analytics response was empty.')
        if (currentRequest) setAnalytics(result)
      })
      .catch((err) => {
        if (currentRequest) {
          setRequestError({
            key: requestKey,
            message: err.message || 'Could not load analytics.',
          })
        }
      })
      .finally(() => {
        if (currentRequest) setLoadedKey(requestKey)
      })

    return () => {
      currentRequest = false
    }
  }, [active, period, refreshKey, requestKey])

  const loading = active && loadedKey !== requestKey
  const error = requestError.key === requestKey ? requestError.message : ''

  return (
    <section
      className="rounded-lg mb-6 overflow-hidden border border-sx-border bg-white shadow-sm"
      hidden={!active}
      aria-label="Marketplace analytics"
    >
      <div className="rounded-lg flex flex-col justify-between gap-4 border-b border-sx-border px-5 py-4 sm:flex-row sm:items-center md:px-6">
        <div>
          <h2 className="m-0 font-display text-lg font-bold text-sx-ink">
            Marketplace analytics
          </h2>
          <p className="mt-1 text-xs text-sx-muted">
            Platform activity and moderation signals from recorded data.
          </p>
        </div>
        <label
          htmlFor="analytics-period"
          className="flex flex-col gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sx-muted"
        >
          Time range
          <select
            id="analytics-period"
            className="rounded-md h-10 min-w-[160px] border border-sx-border bg-white px-3 text-xs font-bold text-sx-ink outline-none focus:border-sx-primary focus:ring-1 focus:ring-sx-primary"
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </select>
        </label>
      </div>

      {loading ? (
        <div className="p-5">
          <AnalyticsSkeleton />
        </div>
      ) : error ? (
        <div
          className="flex min-h-[210px] flex-col items-center justify-center gap-3 p-6 text-center text-sm text-sx-danger"
          role="alert"
        >
          <p className="m-0">{error}</p>
          <button
            type="button"
            className="rounded-md inline-flex h-10 items-center justify-center border border-sx-border bg-white px-4 text-xs font-bold text-sx-ink hover:border-sx-primary"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Try again
          </button>
        </div>
      ) : !analytics ? (
        <div className="flex min-h-[210px] items-center justify-center p-6 text-sm text-sx-muted">
          Analytics are not available yet.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
            <article className="rounded-lg min-w-0 border border-sx-border bg-white p-4 md:col-span-2 shadow-sm">
              <div>
                <h3 className="m-0 font-display text-sm font-bold text-sx-ink">
                  New users, listings &amp; orders
                </h3>
                <p className="mt-1 text-xs text-sx-muted">Created per day · UTC</p>
              </div>
              {analytics.activity.some((day) => day.users || day.listings || day.orders) ? (
                <div className="mt-3 h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      accessibilityLayer
                      data={analytics.activity}
                      margin={{ top: 10, right: 12, bottom: 0, left: -18 }}
                    >
                      <CartesianGrid stroke="#DFE6E1" strokeDasharray="3 3" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tickFormatter={formatDateTick}
                        minTickGap={24}
                        tick={{ fill: '#687580', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        width={40}
                        tick={{ fill: '#687580', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        labelFormatter={(date) => formatDateTick(date)}
                        formatter={(value, name) => [formatMetric(value), name]}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="users"
                        name="Users"
                        stroke="#84CC16"
                        strokeWidth={2.5}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="listings"
                        name="Listings"
                        stroke="#D28A2E"
                        strokeWidth={2.5}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="orders"
                        name="Orders"
                        stroke="#0B1120"
                        strokeWidth={2.5}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="rounded-lg mt-3 grid min-h-[180px] place-items-center bg-sx-canvas text-xs text-sx-muted">
                  No activity data for this period.
                </p>
              )}
            </article>

            <article className="rounded-lg min-w-0 border border-sx-border bg-white p-4 shadow-sm">
              <div>
                <h3 className="m-0 font-display text-sm font-bold text-sx-ink">
                  Orders by status
                </h3>
                <p className="mt-1 text-xs text-sx-muted">All recorded orders</p>
              </div>
              {analytics.orderStatuses.some((item) => item.count > 0) ? (
                <div className="mt-3 h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      accessibilityLayer
                      data={analytics.orderStatuses}
                      layout="vertical"
                      margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
                    >
                      <CartesianGrid stroke="#DFE6E1" strokeDasharray="3 3" horizontal={false} />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fill: '#687580', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        dataKey="status"
                        type="category"
                        width={88}
                        tickFormatter={(status) => ORDER_STATUS_LABELS[status] || status}
                        tick={{ fill: '#0B1120', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        formatter={(value) => [formatMetric(value), 'Orders']}
                        labelFormatter={(status) => ORDER_STATUS_LABELS[status] || status}
                      />
                      <Bar dataKey="count" name="Orders" fill="#A3E635" radius={[0, 3, 3, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="rounded-lg mt-3 grid min-h-[180px] place-items-center bg-sx-canvas text-xs text-sx-muted">
                  No orders have been recorded yet.
                </p>
              )}
            </article>

            <article className="rounded-lg min-w-0 border border-sx-border bg-white p-4 shadow-sm">
              <div>
                <h3 className="m-0 font-display text-sm font-bold text-sx-ink">
                  Active listings by sport
                </h3>
                <p className="mt-1 text-xs text-sx-muted">Currently active listings</p>
              </div>
              {analytics.activeListingsByCategory.length ? (
                <div className="mt-3 h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      accessibilityLayer
                      data={analytics.activeListingsByCategory}
                      layout="vertical"
                      margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
                    >
                      <CartesianGrid stroke="#DFE6E1" strokeDasharray="3 3" horizontal={false} />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fill: '#687580', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        dataKey="category"
                        type="category"
                        width={100}
                        tick={{ fill: '#0B1120', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip formatter={(value) => [formatMetric(value), 'Active listings']} />
                      <Bar
                        dataKey="count"
                        name="Active listings"
                        fill="#0B1120"
                        radius={[0, 3, 3, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="rounded-lg mt-3 grid min-h-[180px] place-items-center bg-sx-canvas text-xs text-sx-muted">
                  No active listings to show.
                </p>
              )}
            </article>

            <article className="rounded-lg min-w-0 border border-sx-border bg-white p-4 md:col-span-2 shadow-sm">
              <div>
                <h3 className="m-0 font-display text-sm font-bold text-sx-ink">
                  Open reports by age
                </h3>
                <p className="mt-1 text-xs text-sx-muted">
                  Prioritize older reports for review
                </p>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg flex min-h-[92px] flex-col justify-center gap-1 border border-sx-border bg-sx-canvas p-4">
                  <strong className="font-display text-2xl font-extrabold text-sx-ink">
                    {formatMetric(analytics.openReportsByAge.last24Hours)}
                  </strong>
                  <span className="text-xs text-sx-muted">Last 24 hours</span>
                </div>
                <div className="rounded-lg flex min-h-[92px] flex-col justify-center gap-1 border border-sx-border bg-sx-canvas p-4">
                  <strong className="font-display text-2xl font-extrabold text-sx-ink">
                    {formatMetric(analytics.openReportsByAge.oneToSevenDays)}
                  </strong>
                  <span className="text-xs text-sx-muted">1–7 days</span>
                </div>
                <div className="rounded-lg flex min-h-[92px] flex-col justify-center gap-1 border border-amber-300 bg-amber-50 p-4">
                  <strong className="font-display text-2xl font-extrabold text-amber-800">
                    {formatMetric(analytics.openReportsByAge.overSevenDays)}
                  </strong>
                  <span className="text-xs text-amber-900">Over 7 days</span>
                </div>
              </div>
            </article>
          </div>
          <p className="mx-5 mb-5 text-xs leading-5 text-sx-muted">
            Order counts reflect records only. SportX does not verify cash or COD payment.
          </p>
        </>
      )}
    </section>
  )
}
