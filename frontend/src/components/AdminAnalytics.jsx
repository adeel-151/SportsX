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
      .catch((requestError) => {
        if (currentRequest) {
          setRequestError({
            key: requestKey,
            message: requestError.message || 'Could not load analytics.',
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
    <section className="panel analytics-panel" hidden={!active} aria-label="Marketplace analytics">
      <div className="analytics-header">
        <div>
          <h2>Marketplace analytics</h2>
          <p>Platform activity and moderation signals from recorded data.</p>
        </div>
        <label htmlFor="analytics-period">
          Time range
          <select
            id="analytics-period"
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
        <div className="analytics-state" role="status">Loading analytics...</div>
      ) : error ? (
        <div className="analytics-state analytics-error" role="alert">
          <p>{error}</p>
          <button type="button" className="secondary-action" onClick={() => setRetryCount((count) => count + 1)}>
            Try again
          </button>
        </div>
      ) : !analytics ? (
        <div className="analytics-state">Analytics are not available yet.</div>
      ) : (
        <>
          <div className="analytics-chart-grid">
            <article className="analytics-card analytics-card-wide">
              <div className="analytics-card-heading">
                <h3>New users, listings &amp; orders</h3>
                <p>Created per day · UTC</p>
              </div>
              {analytics.activity.some((day) => day.users || day.listings || day.orders) ? (
                <div className="analytics-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      accessibilityLayer
                      data={analytics.activity}
                      margin={{ top: 10, right: 12, bottom: 0, left: -18 }}
                    >
                      <CartesianGrid stroke="#e8eeea" strokeDasharray="3 3" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tickFormatter={formatDateTick}
                        minTickGap={24}
                        tick={{ fill: '#78867d', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        width={40}
                        tick={{ fill: '#78867d', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        labelFormatter={(date) => formatDateTick(date)}
                        formatter={(value, name) => [formatMetric(value), name]}
                      />
                      <Legend />
                      <Line type="monotone" dataKey="users" name="Users" stroke="#0f8178" strokeWidth={2.5} dot={false} />
                      <Line type="monotone" dataKey="listings" name="Listings" stroke="#d28a2e" strokeWidth={2.5} dot={false} />
                      <Line type="monotone" dataKey="orders" name="Orders" stroke="#687ca8" strokeWidth={2.5} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="analytics-empty">No activity data for this period.</p>
              )}
            </article>

            <article className="analytics-card">
              <div className="analytics-card-heading">
                <h3>Orders by status</h3>
                <p>All recorded orders</p>
              </div>
              {analytics.orderStatuses.some((item) => item.count > 0) ? (
                <div className="analytics-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      accessibilityLayer
                      data={analytics.orderStatuses}
                      layout="vertical"
                      margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
                    >
                      <CartesianGrid stroke="#e8eeea" strokeDasharray="3 3" horizontal={false} />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fill: '#78867d', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        dataKey="status"
                        type="category"
                        width={88}
                        tickFormatter={(status) => ORDER_STATUS_LABELS[status] || status}
                        tick={{ fill: '#536158', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        formatter={(value) => [formatMetric(value), 'Orders']}
                        labelFormatter={(status) => ORDER_STATUS_LABELS[status] || status}
                      />
                      <Bar dataKey="count" name="Orders" fill="#0f8178" radius={[0, 5, 5, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="analytics-empty">No orders have been recorded yet.</p>
              )}
            </article>

            <article className="analytics-card">
              <div className="analytics-card-heading">
                <h3>Active listings by sport</h3>
                <p>Currently active listings</p>
              </div>
              {analytics.activeListingsByCategory.length ? (
                <div className="analytics-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      accessibilityLayer
                      data={analytics.activeListingsByCategory}
                      layout="vertical"
                      margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
                    >
                      <CartesianGrid stroke="#e8eeea" strokeDasharray="3 3" horizontal={false} />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fill: '#78867d', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        dataKey="category"
                        type="category"
                        width={100}
                        tick={{ fill: '#536158', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip formatter={(value) => [formatMetric(value), 'Active listings']} />
                      <Bar dataKey="count" name="Active listings" fill="#d28a2e" radius={[0, 5, 5, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="analytics-empty">No active listings to show.</p>
              )}
            </article>

            <article className="analytics-card">
              <div className="analytics-card-heading">
                <h3>Open reports by age</h3>
                <p>Prioritize older reports for review</p>
              </div>
              <div className="report-age-grid">
                <div>
                  <strong>{formatMetric(analytics.openReportsByAge.last24Hours)}</strong>
                  <span>Last 24 hours</span>
                </div>
                <div>
                  <strong>{formatMetric(analytics.openReportsByAge.oneToSevenDays)}</strong>
                  <span>1–7 days</span>
                </div>
                <div className="report-age-overdue">
                  <strong>{formatMetric(analytics.openReportsByAge.overSevenDays)}</strong>
                  <span>Over 7 days</span>
                </div>
              </div>
            </article>
          </div>
          <p className="analytics-disclaimer">
            Order counts reflect records only. SportX does not verify cash or COD payment.
          </p>
        </>
      )}
    </section>
  )
}
