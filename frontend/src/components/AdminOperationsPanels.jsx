import { useCallback, useEffect, useState } from 'react'
import { adminApi } from '../api'
import { API_BASE_URL, getAuthToken } from '../api/client'
import {
  formatDate,
  formatPrice,
  formatTime,
  getStatusBadgeClasses,
  getStatusLabel,
} from '../utils/formatters'
import { TableSkeleton } from './Skeletons'

function formatUptime(seconds = 0) {
  const s = Math.max(0, Number(seconds) || 0)
  const hrs = Math.floor(s / 3600)
  const mins = Math.floor((s % 3600) / 60)
  const rem = s % 60
  if (hrs > 0) return `${hrs}h ${mins}m ${rem}s`
  if (mins > 0) return `${mins}m ${rem}s`
  return `${rem}s`
}

async function downloadProtectedExport(path, filename) {
  const token = getAuthToken()
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!response.ok) {
    throw new Error('Could not export system audit report.')
  }
  const blob = await response.blob()
  const objectUrl = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(objectUrl)
}

export function AdminSystemAuditPanel() {
  const [audit, setAudit] = useState(null)
  const [adminLogs, setAdminLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [autoRefresh, setAutoRefresh] = useState(false)
  const [runningDiagnostics, setRunningDiagnostics] = useState(false)
  const [diagnostics, setDiagnostics] = useState(null)
  const [error, setError] = useState('')

  const loadAudit = useCallback(async () => {
    setError('')
    try {
      const [auditRes, logsRes] = await Promise.all([
        adminApi.getSystemAudit(),
        adminApi.getAuditLogs({ limit: 15 }).catch(() => null),
      ])
      setAudit(auditRes?.data?.audit || null)
      if (logsRes?.data?.logs) {
        setAdminLogs(logsRes.data.logs)
      }
    } catch (err) {
      setError(err.message || 'Could not load live system audit.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) loadAudit()
    })
    return () => {
      cancelled = true
    }
  }, [loadAudit])

  useEffect(() => {
    if (!autoRefresh) return undefined
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      loadAudit()
    }, 10000)
    return () => clearInterval(timer)
  }, [autoRefresh, loadAudit])

  const handleExport = async (format) => {
    try {
      await downloadProtectedExport(
        `/api/admin/system-audit/export?format=${format}`,
        `sportx-system-audit.${format}`,
      )
    } catch (err) {
      setError(err.message || 'Export failed.')
    }
  }

  const handleRunAiDiagnostics = async () => {
    setRunningDiagnostics(true)
    setError('')
    try {
      const res = await adminApi.runAiDiagnostics()
      const diag = res?.data?.diagnostics || null
      setDiagnostics(diag)
      if (diag?.telemetry) {
        setAudit((prev) =>
          prev
            ? {
                ...prev,
                ai: {
                  ...(prev.ai || {}),
                  telemetry: diag.telemetry,
                },
              }
            : prev,
        )
      }
    } catch (err) {
      setError(err.message || 'Could not run AI smoke test.')
    } finally {
      setRunningDiagnostics(false)
    }
  }

  return (
    <div className="space-y-5 p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sx-border pb-4">
        <div>
          <h2 className="m-0 font-display text-lg font-bold text-sx-ink">
            Live System Audit &amp; Latency Monitor
          </h2>
          <p className="mt-1 text-xs text-sx-muted">
            Real-time API speed, p95/p99 latency, error rate, database ping, AI health, and admin audit trail.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="rounded-md inline-flex cursor-pointer items-center gap-1.5 border border-sx-border bg-sx-canvas px-3 py-1.5 text-xs font-semibold text-sx-ink">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="accent-sx-primary"
            />
            <span>Auto-refresh (10s)</span>
          </label>
          <button
            type="button"
            onClick={loadAudit}
            className="rounded-md border border-sx-border bg-white px-3 py-1.5 text-xs font-bold text-sx-ink hover:border-sx-primary hover:text-sx-primary-text"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={() => handleExport('csv')}
            className="rounded-md border border-sx-border bg-white px-3 py-1.5 text-xs font-bold text-sx-ink hover:border-sx-primary hover:text-sx-primary-text"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => handleExport('json')}
            className="rounded-md border border-sx-primary bg-sx-primary px-3 py-1.5 text-xs font-bold text-sx-ink hover:bg-sx-primary-hover"
          >
            Export JSON
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border-l-2 border-sx-danger bg-red-50 px-3.5 py-2.5 text-xs font-medium text-sx-danger" role="alert">
          {error}
        </p>
      )}

      {loading && !audit ? (
        <TableSkeleton rows={4} cols={4} label="Loading system telemetry" />
      ) : audit ? (
        <>
          {audit.alerts?.length > 0 && (
            <div className="space-y-2">
              {audit.alerts.map((alert) => (
                <div
                  key={alert.message}
                  role="alert"
                  className={`border-l-4 px-4 py-2.5 text-xs font-semibold ${
                    alert.level === 'critical'
                      ? 'border-sx-danger bg-red-50 text-sx-danger'
                      : 'border-amber-500 bg-amber-50 text-amber-900'
                  }`}
                >
                  {alert.message}
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-lg border border-sx-border bg-sx-canvas p-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                API Speed (Avg / P95)
              </span>
              <strong className="mt-2 block font-display text-2xl font-extrabold text-sx-ink">
                {audit.api.avgLatencyMs} ms
              </strong>
              <small className="mt-1 block text-xs text-sx-subtle">
                P50: {audit.api.p50LatencyMs}ms · P95: {audit.api.p95LatencyMs}ms · P99: {audit.api.p99LatencyMs}ms
              </small>
            </div>

            <div className="rounded-lg border border-sx-border bg-sx-canvas p-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                Traffic &amp; Errors
              </span>
              <strong className="mt-2 block font-display text-2xl font-extrabold text-sx-primary-text">
                {audit.api.requestsLastMinute} req/min
              </strong>
              <small className="mt-1 block text-xs text-sx-subtle">
                5xx Error Rate: {audit.api.errorRatePct}% ({audit.api.totalSamples} sampled)
              </small>
            </div>

            <div className="rounded-lg border border-sx-border bg-sx-canvas p-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                Database &amp; AI Ping
              </span>
              <strong className="mt-2 block font-display text-2xl font-extrabold text-sx-ink">
                {audit.dependencies.database.pingMs !== null
                  ? `${audit.dependencies.database.pingMs} ms`
                  : audit.dependencies.database.status}
              </strong>
              <small className="mt-1 block text-xs text-sx-subtle">
                MongoDB: {audit.dependencies.database.status} · AI: {audit.dependencies.aiService.status}
                {audit.dependencies.aiService.pingMs !== null ? ` (${audit.dependencies.aiService.pingMs}ms)` : ''}
              </small>
            </div>

            <div className="rounded-lg border border-sx-border bg-sx-canvas p-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                Runtime &amp; Sockets
              </span>
              <strong className="mt-2 block font-display text-2xl font-extrabold text-sx-ink">
                {formatUptime(audit.runtime.uptimeSeconds)}
              </strong>
                <small className="mt-1 block text-xs text-sx-subtle">
                Heap: {audit.runtime.heapUsedMb} MB · Live Sockets: {audit.runtime.connectedSockets}
              </small>
            </div>
          </div>

          {/* AI Engine & Intelligence Operations */}
          <section
            className="rounded-lg border border-sx-border bg-white p-4 sm:p-5"
            aria-label="AI Engine and Intelligence Operations"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sx-border pb-3.5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="m-0 font-display text-sm font-extrabold text-sx-ink">
                    AI Engine &amp; Intelligence Monitor
                  </h3>
                  <span className="rounded-full border border-sx-border bg-sx-canvas px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sx-ink">
                    {audit.dependencies.aiService.visionProvider === 'clip-external'
                      ? 'CLIP Vision AI'
                      : 'Heuristic Vision'}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      audit.ai?.telemetry?.circuitState === 'open'
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : 'border-sx-primary/40 bg-sx-primary-soft text-sx-primary-text'
                    }`}
                  >
                    Circuit: {audit.ai?.telemetry?.circuitState || 'closed'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-sx-muted">
                  Live Python FastAPI health, fallback rates, catalog AI metadata adoption, and on-demand smoke diagnostics.
                </p>
              </div>
              <button
                type="button"
                disabled={runningDiagnostics}
                onClick={handleRunAiDiagnostics}
                className="inline-flex h-9 items-center justify-center rounded-md border border-sx-ink bg-sx-ink px-3.5 text-xs font-bold text-white transition-colors hover:border-sx-primary hover:bg-sx-primary hover:text-sx-ink disabled:opacity-50"
              >
                {runningDiagnostics ? 'Running AI check...' : 'Run AI Smoke Test'}
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-lg border border-sx-border bg-sx-canvas p-3.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                  AI Invocations &amp; Fallback
                </span>
                <strong className="mt-1.5 block font-display text-xl font-extrabold text-sx-ink">
                  {audit.ai?.telemetry?.totalCalls ?? 0} calls
                </strong>
                <small className="mt-1 block text-xs text-sx-subtle">
                  Live Python: {audit.ai?.telemetry?.aiServiceCalls ?? 0} · Fallback:{' '}
                  {audit.ai?.telemetry?.fallbackRatePct ?? 0}%
                </small>
              </div>

              <div className="rounded-lg border border-sx-border bg-sx-canvas p-3.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                  Catalog AI Adoption
                </span>
                <strong className="mt-1.5 block font-display text-xl font-extrabold text-sx-ink">
                  {audit.ai?.adoption?.aiCategorizedListings ?? 0} /{' '}
                  {audit.ai?.adoption?.activeListings ?? 0}
                </strong>
                <small className="mt-1 block text-xs text-sx-subtle">
                  AI-categorized active listings · {audit.ai?.adoption?.aiPricedListings ?? 0} with price range
                </small>
              </div>

              <div className="rounded-lg border border-sx-border bg-sx-canvas p-3.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                  30-Day Learning Signals
                </span>
                <strong className="mt-1.5 block font-display text-xl font-extrabold text-sx-ink">
                  {audit.ai?.adoption?.interactions30d?.total ?? 0} events
                </strong>
                <small className="mt-1 block text-xs text-sx-subtle">
                  Views {audit.ai?.adoption?.interactions30d?.view ?? 0} · Searches{' '}
                  {audit.ai?.adoption?.interactions30d?.search ?? 0} · Saves{' '}
                  {audit.ai?.adoption?.interactions30d?.wishlist ?? 0} · Orders{' '}
                  {audit.ai?.adoption?.interactions30d?.order ?? 0}
                </small>
              </div>
            </div>

            {diagnostics?.checks?.length > 0 && (
              <div className="mt-4 rounded-lg border border-sx-primary/40 bg-sx-primary-soft/45 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-xs font-extrabold uppercase tracking-wider text-sx-ink">
                    Latest AI Smoke Test Results
                  </strong>
                  <span className="text-[11px] text-sx-muted">
                    Checked {formatTime(diagnostics.checkedAt)}
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-1 gap-2 md:grid-cols-3">
                  {diagnostics.checks.map((chk) => (
                    <div
                      key={chk.endpoint}
                      className="rounded-md border border-sx-border bg-white p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="font-bold text-sx-ink">{chk.module}</strong>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                            chk.ok
                              ? 'border-sx-primary/40 bg-sx-primary-soft text-sx-primary-text'
                              : 'border-red-200 bg-red-50 text-sx-danger'
                          }`}
                        >
                          {chk.ok ? chk.source : 'failed'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] text-sx-muted">{chk.detail}</p>
                      <span className="mt-1 block font-mono text-[10px] text-sx-subtle">
                        {chk.endpoint} · {chk.latencyMs} ms
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {audit.ai?.telemetry?.endpoints?.length > 0 && (
              <div className="mt-4 overflow-x-auto rounded-md border border-sx-border">
                <table className="w-full border-collapse text-left text-xs whitespace-nowrap">
                  <thead>
                    <tr className="border-b border-sx-border bg-sx-canvas text-[10px] font-bold uppercase tracking-wider text-sx-muted">
                      <th className="px-3.5 py-2">AI Endpoint</th>
                      <th className="px-3.5 py-2">Calls</th>
                      <th className="px-3.5 py-2">Live AI</th>
                      <th className="px-3.5 py-2">Fallback %</th>
                      <th className="px-3.5 py-2">Avg / Max</th>
                      <th className="px-3.5 py-2">Last Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sx-border">
                    {audit.ai.telemetry.endpoints.map((ep) => (
                      <tr key={ep.endpoint}>
                        <td className="px-3.5 py-2 font-mono text-[11px] text-sx-ink">
                          {ep.endpoint}
                        </td>
                        <td className="px-3.5 py-2 text-sx-muted">{ep.totalCalls}</td>
                        <td className="px-3.5 py-2 font-semibold text-sx-ink">
                          {ep.aiServiceCalls}
                        </td>
                        <td className="px-3.5 py-2 text-sx-muted">{ep.fallbackRatePct}%</td>
                        <td className="px-3.5 py-2 font-semibold text-sx-ink">
                          {ep.avgLatencyMs} / {ep.maxLatencyMs} ms
                        </td>
                        <td className="px-3.5 py-2 text-sx-muted">{ep.lastSource}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-md border border-sx-border bg-white">
              <div className="rounded-md border-b border-sx-border bg-sx-canvas px-4 py-3">
                <h3 className="m-0 font-display text-sm font-bold text-sx-ink">
                  Slowest Endpoints (Rolling Window)
                </h3>
              </div>
              {audit.api.slowestEndpoints?.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs whitespace-nowrap">
                    <thead>
                      <tr className="border-b border-sx-border text-[10px] font-bold uppercase tracking-wider text-sx-muted">
                        <th className="px-4 py-2.5">Route</th>
                        <th className="px-4 py-2.5">Hits</th>
                        <th className="px-4 py-2.5">Avg</th>
                        <th className="px-4 py-2.5">Max</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sx-border">
                      {audit.api.slowestEndpoints.map((ep) => (
                        <tr key={ep.route}>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-sx-ink">{ep.route}</td>
                          <td className="px-4 py-2.5 text-sx-muted">{ep.hits}</td>
                          <td className="px-4 py-2.5 font-bold text-sx-ink">{ep.avgMs} ms</td>
                          <td className="px-4 py-2.5 text-sx-muted">{ep.maxMs} ms</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="p-4 text-xs text-sx-muted">No endpoint samples collected yet.</p>
              )}
            </div>

            <div className="rounded-md border border-sx-border bg-white">
              <div className="rounded-md border-b border-sx-border bg-sx-canvas px-4 py-3">
                <h3 className="m-0 font-display text-sm font-bold text-sx-ink">
                  Admin Action Audit Trail
                </h3>
              </div>
              {adminLogs.length ? (
                <div className="max-h-72 divide-y divide-sx-border overflow-y-auto">
                  {adminLogs.map((entry) => (
                    <div key={entry._id} className="px-4 py-2.5 text-xs">
                      <p className="m-0 font-semibold text-sx-ink">{entry.summary}</p>
                      <small className="mt-0.5 block text-[11px] text-sx-muted">
                        By {entry.adminEmail} · {formatDate(entry.createdAt)} {formatTime(entry.createdAt)}
                      </small>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="p-4 text-xs text-sx-muted">No admin moderation actions recorded yet.</p>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}

export function AdminLoginLogsPanel() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchText, setSearchText] = useState('')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [roleFilter, setRoleFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [error, setError] = useState('')

  const loadLogs = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await adminApi.getLoginLogs({
        q: query,
        status: statusFilter,
        role: roleFilter,
        page,
        limit: 20,
      })
      setLogs(res?.data?.logs || [])
      setPagination(res?.data?.pagination || { page: 1, totalPages: 1, total: 0 })
    } catch (err) {
      setError(err.message || 'Could not load login logs.')
    } finally {
      setLoading(false)
    }
  }, [page, query, roleFilter, statusFilter])

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) loadLogs()
    })
    return () => {
      cancelled = true
    }
  }, [loadLogs])

  return (
    <div>
      <div className="border-b border-sx-border px-5 py-4 md:px-6">
        <h2 className="m-0 font-display text-lg font-bold text-sx-ink">
          Login Activity &amp; Security Log
        </h2>
        <p className="mt-1 text-xs text-sx-muted">
          Track who signed in, when they accessed SportX, method used (OTP / Trusted Device / Link), IP, and failed attempts.
        </p>

        <form
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault()
            setPage(1)
            setQuery(searchText.trim())
          }}
        >
          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search email, name, or IP…"
            className="rounded-md border border-sx-border bg-white px-3 py-2 text-xs text-sx-ink outline-none focus:border-sx-primary"
          />
          <select
            aria-label="Filter login status"
            value={statusFilter}
            onChange={(e) => {
              setPage(1)
              setStatusFilter(e.target.value)
            }}
            className="rounded-md border border-sx-border bg-white px-3 py-2 text-xs text-sx-ink outline-none focus:border-sx-primary"
          >
            <option value="all">All statuses</option>
            <option value="success">Success</option>
            <option value="failed">Failed</option>
            <option value="blocked">Blocked</option>
          </select>
          <select
            aria-label="Filter login role"
            value={roleFilter}
            onChange={(e) => {
              setPage(1)
              setRoleFilter(e.target.value)
            }}
            className="rounded-md border border-sx-border bg-white px-3 py-2 text-xs text-sx-ink outline-none focus:border-sx-primary"
          >
            <option value="all">All roles</option>
            <option value="buyer">Buyer</option>
            <option value="seller">Seller</option>
            <option value="admin">Admin</option>
          </select>
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-md flex-1 border border-sx-primary bg-sx-primary px-3 py-2 text-xs font-bold text-sx-ink hover:bg-sx-primary-hover"
            >
              Apply
            </button>
            <button
              type="button"
              onClick={loadLogs}
              className="rounded-md border border-sx-border bg-white px-3 py-2 text-xs font-bold text-sx-ink hover:border-sx-primary"
            >
              Refresh
            </button>
          </div>
        </form>
      </div>

      {error && (
        <p className="rounded-lg m-5 border-l-2 border-sx-danger bg-red-50 px-3.5 py-2.5 text-xs text-sx-danger" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <div className="p-5">
          <TableSkeleton rows={5} cols={5} label="Loading login logs" />
        </div>
      ) : logs.length ? (
        <>
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left whitespace-nowrap">
              <thead>
                <tr className="border-b border-sx-border bg-sx-canvas text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                  <th className="px-5 py-3.5">User / Email</th>
                  <th className="px-5 py-3.5">Event &amp; Method</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">IP &amp; Device</th>
                  <th className="px-5 py-3.5">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sx-border text-xs text-sx-muted">
                {logs.map((entry) => (
                  <tr key={entry._id || `${entry.email}-${entry.createdAt}`} className="hover:bg-sx-canvas/60">
                    <td className="px-5 py-3.5">
                      <strong className="text-sm font-bold text-sx-ink">{entry.email}</strong>
                      <small className="block text-[11px] text-sx-subtle">
                        {entry.fullName || 'Unregistered'} {entry.role ? `· ${entry.role}` : ''}
                      </small>
                    </td>
                    <td className="px-5 py-3.5 text-sx-ink">
                      <span className="font-semibold">{entry.eventType.replaceAll('_', ' ')}</span>
                      <small className="block text-[11px] text-sx-subtle">
                        {entry.method}{entry.reason ? ` · ${entry.reason}` : ''}
                      </small>
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center border px-2 py-0.5 text-[10px] font-bold uppercase ${getStatusBadgeClasses(entry.status)}`}
                      >
                        {entry.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="font-mono text-xs text-sx-ink">{entry.ip || '—'}</span>
                      <small className="block text-[11px] text-sx-subtle">{entry.deviceSummary || 'Browser'}</small>
                    </td>
                    <td className="px-5 py-3.5 text-sx-ink">
                      {formatDate(entry.createdAt)} {formatTime(entry.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-sx-border px-5 py-3 text-xs text-sx-muted">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} events)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-md border border-sx-border bg-white px-3 py-1 font-bold text-sx-ink disabled:opacity-45"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-md border border-sx-border bg-white px-3 py-1 font-bold text-sx-ink disabled:opacity-45"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="p-10 text-center text-sm text-sx-muted">No login activity logs match this filter.</div>
      )}
    </div>
  )
}

export function AdminOrdersPanel() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchText, setSearchText] = useState('')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await adminApi.listOrders({ status: statusFilter, q: query, limit: 30 })
      setOrders(res?.data?.orders || [])
    } catch (err) {
      setError(err.message || 'Could not load orders.')
    } finally {
      setLoading(false)
    }
  }, [query, statusFilter])

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) loadOrders()
    })
    return () => {
      cancelled = true
    }
  }, [loadOrders])

  return (
    <div>
      <div className="border-b border-sx-border px-5 py-4 md:px-6">
        <h2 className="m-0 font-display text-lg font-bold text-sx-ink">
          Platform Orders Oversight
        </h2>
        <p className="mt-1 text-xs text-sx-muted">
          Monitor recent buyer-seller orders across the marketplace.
        </p>
        <form
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault()
            setQuery(searchText.trim())
          }}
        >
          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search order #SX-... or item title"
            className="rounded-md border border-sx-border bg-white px-3 py-2 text-xs text-sx-ink outline-none focus:border-sx-primary"
          />
          <select
            aria-label="Filter order status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-sx-border bg-white px-3 py-2 text-xs text-sx-ink outline-none focus:border-sx-primary"
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <button
            type="submit"
            className="rounded-md border border-sx-primary bg-sx-primary px-4 py-2 text-xs font-bold text-sx-ink hover:bg-sx-primary-hover"
          >
            Filter Orders
          </button>
        </form>
      </div>

      {error && (
        <p className="rounded-lg m-5 border-l-2 border-sx-danger bg-red-50 px-3.5 py-2.5 text-xs text-sx-danger" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <div className="p-5">
          <TableSkeleton rows={5} cols={5} label="Loading platform orders" />
        </div>
      ) : orders.length ? (
        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-left whitespace-nowrap">
            <thead>
              <tr className="border-b border-sx-border bg-sx-canvas text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                <th className="px-5 py-3.5">Order</th>
                <th className="px-5 py-3.5">Buyer / Seller</th>
                <th className="px-5 py-3.5">Amount</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sx-border text-xs text-sx-muted">
              {orders.map((ord) => (
                <tr key={ord._id} className="hover:bg-sx-canvas/60">
                  <td className="px-5 py-4">
                    <strong className="font-mono text-xs font-bold text-sx-ink">{ord.orderNumber}</strong>
                    <small className="block text-[11px] text-sx-subtle">{ord.productSnapshot?.title}</small>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-sx-ink">Buyer: {ord.buyerId?.fullName || '—'}</span>
                    <small className="block text-[11px] text-sx-subtle">Seller: {ord.sellerId?.fullName || '—'}</small>
                  </td>
                  <td className="px-5 py-4 font-display text-sm font-bold text-sx-ink">
                    {formatPrice(ord.totalAmount)}
                  </td>
                  <td className="px-5 py-4">
                    <span className={`inline-flex items-center border px-2 py-0.5 text-[10px] font-bold uppercase ${getStatusBadgeClasses(ord.orderStatus)}`}>
                      {getStatusLabel(ord.orderStatus)}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <a
                      href={`#/orders/${ord._id}`}
                      className="rounded-md inline-flex border border-sx-border bg-white px-3 py-1.5 text-[11px] font-bold text-sx-ink hover:border-sx-primary hover:text-sx-primary-text"
                    >
                      Inspect
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="p-10 text-center text-sm text-sx-muted">No orders match this filter.</div>
      )}
    </div>
  )
}

export function AdminUserDetailsModal({ userId, currentAdminId, onClose, onUserChanged }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [suspendReason, setSuspendReason] = useState('')
  const [actionBusy, setActionBusy] = useState(false)
  const [notice, setNotice] = useState('')

  const loadDetails = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    try {
      const res = await adminApi.getUserDetails(userId)
      setData(res?.data || null)
    } catch (err) {
      setNotice(err.message || 'Could not load user profile.')
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) loadDetails()
    })
    return () => {
      cancelled = true
    }
  }, [loadDetails])

  if (!userId) return null

  const target = data?.user
  const isSelf = target && String(target._id) === String(currentAdminId)

  const runAction = async (fn, message) => {
    setActionBusy(true)
    setNotice('')
    try {
      await fn()
      setNotice(message)
      await loadDetails()
      onUserChanged?.()
    } catch (err) {
      setNotice(err.message || 'Action failed.')
    } finally {
      setActionBusy(false)
    }
  }

  return (
    <div
      className="rounded-lg fixed inset-0 z-50 flex items-center justify-center bg-sx-ink/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Manage user account"
      onClick={onClose}
    >
      <div
        className="rounded-lg max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-sx-border bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="rounded-lg flex items-start justify-between gap-4 border-b border-sx-border pb-4">
          <div>
            <p className="m-0 text-[11px] font-bold uppercase tracking-[0.14em] text-sx-primary-text">
              User Governance
            </p>
            <h3 className="mt-1 font-display text-xl font-extrabold text-sx-ink">
              {target?.fullName || 'Loading member…'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-sx-border px-3 py-1 text-xs font-bold text-sx-ink hover:border-sx-primary"
          >
            Close
          </button>
        </div>

        {notice && (
          <p className="rounded-lg mt-4 border-l-2 border-sx-primary bg-sx-primary-soft px-3.5 py-2 text-xs font-semibold text-sx-primary-text">
            {notice}
          </p>
        )}

        {loading || !target ? (
          <div className="py-6">
            <TableSkeleton rows={3} cols={3} label="Loading member details" />
          </div>
        ) : (
          <div className="mt-4 space-y-5 text-xs">
            <dl className="rounded-lg grid grid-cols-2 gap-3 border border-sx-border bg-sx-canvas p-4 sm:grid-cols-3">
              <div>
                <dt className="font-bold uppercase tracking-wider text-sx-muted">Email</dt>
                <dd className="mt-1 font-semibold text-sx-ink">{target.email}</dd>
              </div>
              <div>
                <dt className="font-bold uppercase tracking-wider text-sx-muted">Phone</dt>
                <dd className="mt-1 font-semibold text-sx-ink">{target.phone || '—'}</dd>
              </div>
              <div>
                <dt className="font-bold uppercase tracking-wider text-sx-muted">Email Verified</dt>
                <dd className="mt-1 font-semibold text-sx-ink">
                  {target.isEmailVerified === false ? 'Pending' : 'Verified'}
                </dd>
              </div>
              <div>
                <dt className="font-bold uppercase tracking-wider text-sx-muted">Activity</dt>
                <dd className="mt-1 text-sx-ink">
                  {data.stats.listingsCount} listings · {data.stats.buyerOrdersCount + data.stats.sellerOrdersCount} orders
                </dd>
              </div>
              <div>
                <dt className="font-bold uppercase tracking-wider text-sx-muted">Trusted Browsers</dt>
                <dd className="mt-1 font-semibold text-sx-ink">{data.stats.trustedDeviceCount} active</dd>
              </div>
              <div>
                <dt className="font-bold uppercase tracking-wider text-sx-muted">Last Login</dt>
                <dd className="mt-1 text-sx-ink">
                  {target.lastLoginAt ? `${formatDate(target.lastLoginAt)} (${target.lastLoginIp || '—'})` : 'Never recorded'}
                </dd>
              </div>
            </dl>

            {target.suspensionReason && (
              <p className="rounded-lg border-l-2 border-sx-danger bg-red-50 px-3.5 py-2 text-sx-danger">
                <strong>Suspension reason:</strong> {target.suspensionReason}
              </p>
            )}

            {!isSelf && (
              <div className="rounded-lg space-y-3 border border-sx-border p-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      runAction(
                        () => adminApi.revokeUserSessions(target._id),
                        'All active sessions & trusted devices revoked.',
                      )
                    }
                    className="rounded-md border border-sx-border bg-white px-3 py-1.5 font-bold text-sx-ink hover:border-sx-primary"
                  >
                    Revoke Sessions &amp; Devices
                  </button>
                  {target.isEmailVerified === false && (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() =>
                        runAction(
                          () => adminApi.verifyUserEmail(target._id),
                          'Account email marked verified.',
                        )
                      }
                      className="rounded-md border border-sx-primary bg-sx-primary px-3 py-1.5 font-bold text-sx-ink hover:bg-sx-primary-hover"
                    >
                      Verify Email Manually
                    </button>
                  )}
                </div>

                {target.accountStatus === 'active' ? (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={suspendReason}
                      onChange={(e) => setSuspendReason(e.target.value)}
                      placeholder="Optional suspension reason…"
                      className="rounded-md flex-1 border border-sx-border px-3 py-1.5 text-xs text-sx-ink outline-none focus:border-sx-primary"
                    />
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() =>
                        runAction(
                          () =>
                            adminApi.updateUserStatus(
                              target._id,
                              'suspended',
                              suspendReason.trim(),
                            ),
                          'Account suspended & sessions revoked.',
                        )
                      }
                      className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 font-bold text-sx-danger hover:bg-sx-danger hover:text-white"
                    >
                      Suspend Account
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      runAction(
                        () => adminApi.updateUserStatus(target._id, 'active'),
                        'Account reactivated.',
                      )
                    }
                    className="rounded-md border border-sx-primary/25 bg-sx-primary-soft px-3 py-1.5 font-bold text-sx-primary-text hover:bg-sx-primary hover:text-sx-ink"
                  >
                    Reactivate Account
                  </button>
                )}
              </div>
            )}

            <div>
              <h4 className="m-0 mb-2 font-display text-sm font-bold text-sx-ink">
                Recent Login Events
              </h4>
              {data.recentLogins?.length ? (
                <div className="max-h-48 divide-y divide-sx-border overflow-y-auto border border-sx-border">
                  {data.recentLogins.map((log) => (
                    <div key={log._id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <div>
                        <strong className="text-sx-ink">{log.eventType.replaceAll('_', ' ')}</strong>
                        <small className="block text-[11px] text-sx-subtle">
                          {log.ip || '—'} · {log.deviceSummary}
                        </small>
                      </div>
                      <span className="text-[11px] text-sx-muted">
                        {formatDate(log.createdAt)} {formatTime(log.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sx-muted">No recent sign-in logs for this member.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
