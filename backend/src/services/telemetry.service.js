import mongoose from 'mongoose'
import { Product, UserInteraction } from '../models/index.js'
import { getAiTelemetrySummary } from './ai.service.js'
import { getConnectedSocketCount } from './socket.service.js'

const MAX_SAMPLES = 1000
const requestSamples = []
const bootTime = Date.now()

function normalizeRouteLabel(req) {
  const rawUrl = String(req.originalUrl || req.url || '/').split('?')[0]
  // Normalize 24-hex ObjectIds cleanly so per-endpoint stats aggregate accurately
  const clean = rawUrl.replace(/\/[a-f0-9]{24}(?=\/|$)/gi, '/:id')
  return `${req.method} ${clean}`
}

export function telemetryMiddleware(req, res, next) {
  const start = process.hrtime.bigint()

  res.on('finish', () => {
    // Skip health checks from slowing or skewing business endpoint telemetry
    if (req.path === '/api/health') return

    const elapsedNs = process.hrtime.bigint() - start
    const durationMs = Number(elapsedNs) / 1e6
    const entry = {
      route: normalizeRouteLabel(req),
      statusCode: res.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
      timestamp: Date.now(),
    }

    requestSamples.push(entry)
    if (requestSamples.length > MAX_SAMPLES) {
      requestSamples.shift()
    }
  })

  next()
}

function percentile(sortedNumbers, pct) {
  if (sortedNumbers.length === 0) return 0
  const idx = Math.min(
    sortedNumbers.length - 1,
    Math.max(0, Math.ceil((pct / 100) * sortedNumbers.length) - 1),
  )
  return Math.round(sortedNumbers[idx] * 100) / 100
}

export function getTelemetrySummary() {
  const now = Date.now()
  const oneMinuteAgo = now - 60 * 1000
  const samples = requestSamples.slice()
  const totalRequests = samples.length

  if (totalRequests === 0) {
    return {
      totalSamples: 0,
      requestsLastMinute: 0,
      avgLatencyMs: 0,
      p50LatencyMs: 0,
      p95LatencyMs: 0,
      p99LatencyMs: 0,
      maxLatencyMs: 0,
      errorRatePct: 0,
      statusBreakdown: { s2xx: 0, s3xx: 0, s4xx: 0, s5xx: 0 },
      slowestEndpoints: [],
    }
  }

  const durations = samples.map((s) => s.durationMs).sort((a, b) => a - b)
  const sumMs = durations.reduce((acc, n) => acc + n, 0)
  const requestsLastMinute = samples.filter((s) => s.timestamp >= oneMinuteAgo).length

  let s2xx = 0
  let s3xx = 0
  let s4xx = 0
  let s5xx = 0
  const endpointBuckets = new Map()

  for (const sample of samples) {
    if (sample.statusCode >= 500) s5xx += 1
    else if (sample.statusCode >= 400) s4xx += 1
    else if (sample.statusCode >= 300) s3xx += 1
    else s2xx += 1

    const existing = endpointBuckets.get(sample.route) || {
      route: sample.route,
      hits: 0,
      totalMs: 0,
      maxMs: 0,
      errors: 0,
    }
    existing.hits += 1
    existing.totalMs += sample.durationMs
    if (sample.durationMs > existing.maxMs) existing.maxMs = sample.durationMs
    if (sample.statusCode >= 500) existing.errors += 1
    endpointBuckets.set(sample.route, existing)
  }

  const slowestEndpoints = Array.from(endpointBuckets.values())
    .map((item) => ({
      route: item.route,
      hits: item.hits,
      avgMs: Math.round((item.totalMs / item.hits) * 100) / 100,
      maxMs: Math.round(item.maxMs * 100) / 100,
      errors: item.errors,
    }))
    .sort((a, b) => b.avgMs - a.avgMs)
    .slice(0, 6)

  return {
    totalSamples: totalRequests,
    requestsLastMinute,
    avgLatencyMs: Math.round((sumMs / totalRequests) * 100) / 100,
    p50LatencyMs: percentile(durations, 50),
    p95LatencyMs: percentile(durations, 95),
    p99LatencyMs: percentile(durations, 99),
    maxLatencyMs: Math.round(durations[durations.length - 1] * 100) / 100,
    errorRatePct: Math.round(((s5xx / totalRequests) * 100) * 100) / 100,
    statusBreakdown: { s2xx, s3xx, s4xx, s5xx },
    slowestEndpoints,
  }
}

async function probeDatabase() {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return { status: 'disconnected', pingMs: null }
  }
  const start = process.hrtime.bigint()
  try {
    await mongoose.connection.db.admin().ping()
    const ms = Number(process.hrtime.bigint() - start) / 1e6
    return { status: 'connected', pingMs: Math.round(ms * 100) / 100 }
  } catch {
    return { status: 'error', pingMs: null }
  }
}

async function probeAiService() {
  const baseUrl = String(process.env.AI_SERVICE_URL || '').trim().replace(/\/+$/, '')
  if (!baseUrl) {
    return {
      status: 'fallback-mode',
      pingMs: null,
      configured: false,
      version: null,
      visionProvider: 'heuristic-vision',
      authProtected: false,
    }
  }
  const start = process.hrtime.bigint()
  try {
    const res = await fetch(`${baseUrl}/health`, {
      signal: AbortSignal.timeout(1800),
    })
    const ms = Math.round((Number(process.hrtime.bigint() - start) / 1e6) * 100) / 100
    let meta = {}
    if (res.ok) {
      meta = await res.json().catch(() => ({}))
    }
    return {
      status: res.ok ? 'online' : `http-${res.status}`,
      pingMs: ms,
      configured: true,
      version: meta.version || null,
      uptimeSeconds: typeof meta.uptimeSeconds === 'number' ? meta.uptimeSeconds : null,
      visionProvider: meta.visionProvider || 'heuristic-vision',
      authProtected: Boolean(meta.authProtected),
      requestCounts: meta.requestCounts || null,
    }
  } catch {
    return {
      status: 'unreachable',
      pingMs: null,
      configured: true,
      version: null,
      visionProvider: 'heuristic-vision',
      authProtected: false,
    }
  }
}

async function collectCatalogAiAdoption() {
  const empty = {
    activeListings: 0,
    aiCategorizedListings: 0,
    aiPricedListings: 0,
    interactions30d: { total: 0, view: 0, search: 0, wishlist: 0, order: 0 },
  }
  if (mongoose.connection.readyState !== 1) return empty

  try {
    const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const [activeListings, aiCategorizedListings, aiPricedListings, interactionRows] =
      await Promise.all([
        Product.countDocuments({ status: 'active' }),
        Product.countDocuments({
          status: 'active',
          'aiMetadata.suggestedCategory': { $exists: true, $nin: ['', null] },
        }),
        Product.countDocuments({
          status: 'active',
          'aiMetadata.estimatedPriceMin': { $gt: 0 },
        }),
        UserInteraction.aggregate([
          { $match: { createdAt: { $gte: since30d } } },
          { $group: { _id: '$eventType', count: { $sum: 1 } } },
        ]),
      ])

    const interactions30d = { total: 0, view: 0, search: 0, wishlist: 0, order: 0 }
    for (const row of interactionRows || []) {
      const key = String(row._id || '').toLowerCase()
      const count = Number(row.count || 0)
      interactions30d.total += count
      if (key in interactions30d) {
        interactions30d[key] = count
      }
    }

    return {
      activeListings,
      aiCategorizedListings,
      aiPricedListings,
      interactions30d,
    }
  } catch {
    return empty
  }
}

export async function getSystemAuditSnapshot() {
  const api = getTelemetrySummary()
  const aiTelemetry = getAiTelemetrySummary()
  const [database, aiService, aiAdoption] = await Promise.all([
    probeDatabase(),
    probeAiService(),
    collectCatalogAiAdoption(),
  ])
  const mem = process.memoryUsage()

  const emailProviders = {
    brevoConfigured: Boolean(String(process.env.BREVO_API_KEY || '').trim()),
    resendConfigured: Boolean(String(process.env.RESEND_API_KEY || '').trim()),
  }

  const alerts = []
  if (database.status !== 'connected') {
    alerts.push({
      level: 'critical',
      message: 'MongoDB connection is not active.',
    })
  } else if (database.pingMs !== null && database.pingMs > 300) {
    alerts.push({
      level: 'warning',
      message: `High database ping detected (${database.pingMs} ms).`,
    })
  }
  if (aiService.configured && aiService.status !== 'online') {
    alerts.push({
      level: 'warning',
      message: `AI service health check status is "${aiService.status}" (running Node fallback).`,
    })
  }
  if (aiTelemetry.circuitState === 'open') {
    alerts.push({
      level: 'warning',
      message: 'AI service circuit breaker is temporarily open; requests are serving from deterministic Node fallback.',
    })
  }
  if (api.p95LatencyMs > 800) {
    alerts.push({
      level: 'warning',
      message: `Elevated p95 API latency (${api.p95LatencyMs} ms).`,
    })
  }
  if (api.errorRatePct > 5) {
    alerts.push({
      level: 'critical',
      message: `5xx server error rate reached ${api.errorRatePct}%.`,
    })
  }

  return {
    capturedAt: new Date().toISOString(),
    runtime: {
      nodeVersion: process.version,
      environment: process.env.NODE_ENV || 'development',
      uptimeSeconds: Math.floor((Date.now() - bootTime) / 1000),
      rssMb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
      heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
      heapTotalMb: Math.round((mem.heapTotal / 1024 / 1024) * 10) / 10,
      connectedSockets: getConnectedSocketCount(),
    },
    dependencies: {
      database,
      aiService,
      emailProviders,
    },
    ai: {
      telemetry: aiTelemetry,
      adoption: aiAdoption,
    },
    api,
    alerts,
  }
}

export function clearTelemetryForTest() {
  requestSamples.length = 0
}
