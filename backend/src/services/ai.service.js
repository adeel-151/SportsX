const CONDITION_FACTORS = {
  new: 1.0,
  like_new: 0.82,
  good: 0.65,
  fair: 0.48,
}

const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'size',
  'new',
  'used',
  'original',
  'edition',
  'pro',
  'pack',
  'set',
  'item',
  'sports',
  'gear',
  'equipment',
])

export function getAiServiceConfig() {
  const baseUrl = (process.env.AI_SERVICE_URL || '').trim().replace(/\/+$/, '')
  const apiKey = (process.env.AI_SERVICE_API_KEY || '').trim()
  return { baseUrl, apiKey, enabled: Boolean(baseUrl) }
}

export function tokenizeText(text) {
  if (!text) return []
  const matches = String(text).toLowerCase().match(/[a-z0-9]+/g) || []
  return matches.filter((tok) => tok.length >= 2 && !STOPWORDS.has(tok))
}

function buildTokenCounts(tokens) {
  const counts = new Map()
  for (const tok of tokens) {
    counts.set(tok, (counts.get(tok) || 0) + 1)
  }
  return counts
}

export function cosineSimilarityMaps(a, b) {
  if (!a?.size || !b?.size) return 0
  let dot = 0
  let normA = 0
  let normB = 0
  for (const [key, val] of a.entries()) {
    normA += val * val
    if (b.has(key)) {
      dot += val * b.get(key)
    }
  }
  for (const val of b.values()) {
    normB += val * val
  }
  if (!normA || !normB || !dot) return 0
  return dot / (Math.sqrt(normA) * Math.sqrt(normB))
}

function roundPkr(value) {
  if (value <= 0) return 0
  const step = value >= 1000 ? 50 : 10
  return Math.max(step, Math.round(value / step) * step)
}

function productTokenCounts(item) {
  return buildTokenCounts(
    tokenizeText(
      [item.title || '', item.brand || '', item.categorySlug || '', item.description || ''].join(' '),
    ),
  )
}

export function toAiCandidate(product) {
  return {
    id: String(product._id || product.id || ''),
    title: String(product.title || ''),
    description: String(product.description || '').slice(0, 600),
    brand: String(product.brand || ''),
    categorySlug: String(product.categorySlug || product.categoryId?.slug || ''),
    categoryName: String(product.categoryId?.name || product.categorySlug || ''),
    condition: String(product.condition || 'good'),
    price: Number(product.price || 0),
    city: String(product.location?.city || product.city || ''),
    viewsCount: Number(product.viewsCount || 0),
    wishlistCount: Number(product.wishlistCount || 0),
  }
}

export function fallbackRankRecommendations({
  candidates = [],
  interactions = [],
  wishlistProductIds = [],
  preferredCity = '',
  limit = 8,
}) {
  const wishlistSet = new Set((wishlistProductIds || []).map((id) => String(id)))
  const cityNorm = String(preferredCity || '').trim().toLowerCase()
  const categoryWeights = new Map()
  const brandWeights = new Map()
  const tokenWeights = new Map()
  const interactedIds = new Set()
  const candidateById = new Map(candidates.map((item) => [String(item.id), item]))

  for (const ev of interactions || []) {
    const weight = Math.max(1, Number(ev.weight || 1))
    const cat = String(ev.categorySlug || '').trim().toLowerCase()
    if (cat) {
      categoryWeights.set(cat, (categoryWeights.get(cat) || 0) + weight)
    }
    for (const tok of tokenizeText(ev.searchQuery || '')) {
      tokenWeights.set(tok, (tokenWeights.get(tok) || 0) + weight)
    }
    if (ev.productId) {
      const pid = String(ev.productId)
      interactedIds.add(pid)
      const matched = candidateById.get(pid)
      if (matched) {
        const matchedCat = String(matched.categorySlug || '').trim().toLowerCase()
        if (matchedCat) {
          categoryWeights.set(matchedCat, (categoryWeights.get(matchedCat) || 0) + weight * 0.5)
        }
        const matchedBrand = String(matched.brand || '').trim().toLowerCase()
        if (matchedBrand && matchedBrand !== 'unbranded') {
          brandWeights.set(matchedBrand, (brandWeights.get(matchedBrand) || 0) + weight * 0.6)
        }
        for (const [tok, count] of productTokenCounts(matched).entries()) {
          tokenWeights.set(tok, (tokenWeights.get(tok) || 0) + weight * Math.min(count, 2) * 0.35)
        }
      }
    }
  }

  for (const pid of wishlistSet) {
    const matched = candidateById.get(pid)
    if (matched) {
      const cat = String(matched.categorySlug || '').trim().toLowerCase()
      if (cat) {
        categoryWeights.set(cat, (categoryWeights.get(cat) || 0) + 3)
      }
      const matchedBrand = String(matched.brand || '').trim().toLowerCase()
      if (matchedBrand && matchedBrand !== 'unbranded') {
        brandWeights.set(matchedBrand, (brandWeights.get(matchedBrand) || 0) + 2.5)
      }
      for (const [tok, count] of productTokenCounts(matched).entries()) {
        tokenWeights.set(tok, (tokenWeights.get(tok) || 0) + 1.5 * Math.min(count, 2))
      }
    }
  }

  const personalized = categoryWeights.size > 0 || brandWeights.size > 0 || tokenWeights.size > 0
  const scored = []

  for (const item of candidates) {
    const pid = String(item.id || '')
    if (!pid) continue
    if (personalized && (wishlistSet.has(pid) || interactedIds.has(pid))) continue

    const cat = String(item.categorySlug || '').trim().toLowerCase()
    const popularity =
      Math.log1p(Math.max(0, Number(item.viewsCount || 0))) * 0.4 +
      Math.log1p(Math.max(0, Number(item.wishlistCount || 0))) * 1.1
    const cityMatch = Boolean(cityNorm && String(item.city || '').trim().toLowerCase() === cityNorm)
    const cityBoost = cityMatch ? 0.8 : 0

    let score = 0
    let reason = 'Trending on SportX'

    if (personalized) {
      const catAffinity = categoryWeights.get(cat) || 0
      const itemBrand = String(item.brand || '').trim().toLowerCase()
      const brandAffinity = itemBrand ? brandWeights.get(itemBrand) || 0 : 0
      const tokSim = cosineSimilarityMaps(tokenWeights, productTokenCounts(item))
      score = catAffinity * 1.4 + brandAffinity * 1.1 + tokSim * 6.0 + popularity + cityBoost

      if (brandAffinity >= 2.0 && item.brand) {
        reason = `Matches your interest in ${item.brand}`
      } else if (catAffinity > 0) {
        reason = `Matches your interest in ${item.categoryName || cat || 'this sport'}`
      } else if (tokSim >= 0.12) {
        reason = 'Matches your recent searches'
      } else if (cityMatch) {
        reason = `Listed in ${item.city}`
      } else {
        reason = 'Popular with SportX players'
      }
    } else {
      score = popularity * 1.6 + cityBoost
      reason = cityMatch ? `Popular in ${item.city}` : 'Trending on SportX'
    }

    scored.push({ score, item, reason })
  }

  if (scored.length === 0 && personalized) {
    return fallbackRankRecommendations({
      candidates,
      interactions: [],
      wishlistProductIds: [],
      preferredCity,
      limit,
    })
  }

  scored.sort((a, b) => b.score - a.score || String(a.item.id).localeCompare(String(b.item.id)))

  const selected = []
  const seenIds = new Set()
  const categoryCounts = new Map()
  const maxPerCat = scored.length > limit ? 2 : limit

  for (const entry of scored) {
    const cat = String(entry.item.categorySlug || 'other').toLowerCase()
    const count = categoryCounts.get(cat) || 0
    if (count >= maxPerCat) continue
    categoryCounts.set(cat, count + 1)
    seenIds.add(entry.item.id)
    selected.push({
      id: entry.item.id,
      score: Number(entry.score.toFixed(4)),
      reason: entry.reason,
    })
    if (selected.length >= limit) break
  }

  if (selected.length < limit) {
    for (const entry of scored) {
      if (seenIds.has(entry.item.id)) continue
      selected.push({
        id: entry.item.id,
        score: Number(entry.score.toFixed(4)),
        reason: entry.reason,
      })
      if (selected.length >= limit) break
    }
  }

  return {
    mode: personalized ? 'personalized' : 'trending',
    items: selected,
  }
}

export function fallbackRankSimilarProducts({ target, candidates = [], limit = 4 }) {
  const targetId = String(target.id || '')
  const targetCat = String(target.categorySlug || '').trim().toLowerCase()
  const targetBrand = String(target.brand || '').trim().toLowerCase()
  const targetPrice = Math.max(0, Number(target.price || 0))
  const targetTokens = productTokenCounts(target)

  const scored = []
  for (const item of candidates) {
    const pid = String(item.id || '')
    if (!pid || pid === targetId) continue
    const cat = String(item.categorySlug || '').trim().toLowerCase()
    const brand = String(item.brand || '').trim().toLowerCase()
    const price = Math.max(0, Number(item.price || 0))

    const sameCat = Boolean(targetCat && cat === targetCat)
    const sameBrand = Boolean(targetBrand && brand && targetBrand === brand)
    const textSim = cosineSimilarityMaps(targetTokens, productTokenCounts(item))

    let priceSim = 0
    if (targetPrice > 0 && price > 0) {
      const ratio = Math.abs(price - targetPrice) / Math.max(targetPrice, price)
      priceSim = Math.max(0, 1 - ratio)
    }

    const score =
      (sameCat ? 0.45 : 0) + (sameBrand ? 0.2 : 0) + textSim * 0.25 + priceSim * 0.1

    let reason = 'Similar listing'
    if (sameCat && sameBrand) {
      reason = 'Same sport & brand'
    } else if (sameCat && priceSim >= 0.65) {
      reason = 'Similar price in category'
    } else if (sameCat) {
      reason = 'Same sport category'
    } else if (textSim >= 0.25) {
      reason = 'Related sports gear'
    }

    scored.push({
      id: pid,
      score: Number(score.toFixed(4)),
      reason,
    })
  }

  scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
  return { items: scored.slice(0, limit) }
}

export function fallbackEstimatePrice({
  categorySlug = '',
  condition = 'good',
  brand = '',
  title = '',
  comparables = [],
}) {
  const catNorm = String(categorySlug || '').trim().toLowerCase()
  const condNorm = String(condition || 'good').trim().toLowerCase()
  const targetFactor = CONDITION_FACTORS[condNorm] || 0.65
  const brandNorm = String(brand || '').trim().toLowerCase()
  const titleTokens = buildTokenCounts(tokenizeText(title))

  const validCat = (comparables || []).filter((item) => {
    const price = Number(item.price || 0)
    if (price <= 0) return false
    const itemCat = String(item.categorySlug || '').trim().toLowerCase()
    return !(catNorm && itemCat && itemCat !== catNorm)
  })

  if (validCat.length < 2) {
    return {
      hasEstimate: false,
      suggestedPrice: null,
      minPrice: null,
      maxPrice: null,
      sampleSize: validCat.length,
      exactBrandMatches: 0,
      confidence: 'none',
      basis: 'At least 2 active listings in this sport category are needed to suggest a price range.',
    }
  }

  const brandMatches = brandNorm
    ? validCat.filter((item) => String(item.brand || '').trim().toLowerCase() === brandNorm)
    : []
  const tokenMatches =
    titleTokens.size > 0
      ? validCat.filter((item) => cosineSimilarityMaps(titleTokens, productTokenCounts(item)) >= 0.2)
      : []

  const pool =
    brandMatches.length >= 2
      ? brandMatches
      : tokenMatches.length >= 2
        ? tokenMatches
        : validCat

  const normalizedPrices = pool
    .map((item) => {
      const rawPrice = Number(item.price || 0)
      const itemFactor = CONDITION_FACTORS[String(item.condition || 'good').trim().toLowerCase()] || 0.65
      return rawPrice * (targetFactor / itemFactor)
    })
    .sort((a, b) => a - b)

  let trimmed = normalizedPrices
  if (normalizedPrices.length >= 4) {
    const q1 = normalizedPrices[Math.floor(normalizedPrices.length / 4)]
    const q3 = normalizedPrices[Math.floor((normalizedPrices.length * 3) / 4)]
    const iqr = Math.max(q3 - q1, normalizedPrices[0] * 0.15)
    const inliers = normalizedPrices.filter((p) => p >= q1 - 1.5 * iqr && p <= q3 + 1.5 * iqr)
    if (inliers.length >= 2) {
      trimmed = inliers
    }
  }

  const midIdx = Math.floor(trimmed.length / 2)
  const mid =
    trimmed.length % 2 === 1 ? trimmed[midIdx] : (trimmed[midIdx - 1] + trimmed[midIdx]) / 2

  const lowRaw = trimmed.length === 2 ? Math.min(trimmed[0], mid * 0.88) : Math.max(mid * 0.82, trimmed[0])
  const highRaw =
    trimmed.length === 2
      ? Math.max(trimmed[trimmed.length - 1], mid * 1.12)
      : Math.min(mid * 1.18, trimmed[trimmed.length - 1])

  const suggestedPrice = roundPkr(mid)
  let minPrice = roundPkr(Math.min(lowRaw, mid * 0.9))
  let maxPrice = roundPkr(Math.max(highRaw, mid * 1.1))
  if (maxPrice <= minPrice) {
    minPrice = roundPkr(suggestedPrice * 0.9)
    maxPrice = roundPkr(suggestedPrice * 1.1)
  }

  const confidence =
    brandMatches.length >= 3 || trimmed.length >= 5
      ? 'high'
      : trimmed.length >= 3 || brandMatches.length >= 2
        ? 'medium'
        : 'low'

  let basis = `Based on ${pool.length} active listings in ${catNorm || 'this sport'} adjusted for condition.`
  if (brandMatches.length >= 2) {
    basis = `Based on ${pool.length} active ${String(brand).trim()} listings adjusted for ${condNorm.replace('_', ' ')} condition.`
  } else if (pool === tokenMatches) {
    basis = `Based on ${pool.length} closely matching listings in ${catNorm || 'this sport'}.`
  }

  return {
    hasEstimate: true,
    suggestedPrice,
    minPrice,
    maxPrice,
    sampleSize: pool.length,
    exactBrandMatches: brandMatches.length,
    confidence,
    basis,
  }
}

const AI_ENDPOINT_TIMEOUT_MS = {
  '/classify-image': 7500,
}
const DEFAULT_AI_TIMEOUT_MS = 2500
const CIRCUIT_FAILURE_THRESHOLD = 3
const CIRCUIT_COOLDOWN_MS = 30_000

const aiEndpointStats = new Map()
let consecutiveAiFailures = 0
let aiCircuitOpenUntil = 0

function recordAiCall(endpointPath, { source, durationMs, errorMessage = '' }) {
  const bucket = aiEndpointStats.get(endpointPath) || {
    endpoint: endpointPath,
    totalCalls: 0,
    aiServiceCalls: 0,
    fallbackCalls: 0,
    totalLatencyMs: 0,
    maxLatencyMs: 0,
    lastSource: source,
    lastError: '',
    lastErrorAt: null,
  }

  bucket.totalCalls += 1
  if (source === 'ai-service') {
    bucket.aiServiceCalls += 1
  } else {
    bucket.fallbackCalls += 1
  }
  const cleanMs = Math.round(Math.max(0, durationMs) * 100) / 100
  bucket.totalLatencyMs += cleanMs
  if (cleanMs > bucket.maxLatencyMs) bucket.maxLatencyMs = cleanMs
  bucket.lastSource = source
  if (errorMessage) {
    bucket.lastError = String(errorMessage).slice(0, 180)
    bucket.lastErrorAt = new Date().toISOString()
  }

  aiEndpointStats.set(endpointPath, bucket)
}

export function getAiTelemetrySummary() {
  const { enabled } = getAiServiceConfig()
  const now = Date.now()
  const circuitOpen = enabled && aiCircuitOpenUntil > now
  const endpoints = Array.from(aiEndpointStats.values())
    .map((entry) => ({
      endpoint: entry.endpoint,
      totalCalls: entry.totalCalls,
      aiServiceCalls: entry.aiServiceCalls,
      fallbackCalls: entry.fallbackCalls,
      fallbackRatePct:
        entry.totalCalls > 0
          ? Math.round((entry.fallbackCalls / entry.totalCalls) * 10000) / 100
          : 0,
      avgLatencyMs:
        entry.totalCalls > 0
          ? Math.round((entry.totalLatencyMs / entry.totalCalls) * 100) / 100
          : 0,
      maxLatencyMs: entry.maxLatencyMs,
      lastSource: entry.lastSource,
      lastError: entry.lastError,
      lastErrorAt: entry.lastErrorAt,
    }))
    .sort((a, b) => b.totalCalls - a.totalCalls)

  const totalCalls = endpoints.reduce((sum, item) => sum + item.totalCalls, 0)
  const aiServiceCalls = endpoints.reduce((sum, item) => sum + item.aiServiceCalls, 0)
  const fallbackCalls = endpoints.reduce((sum, item) => sum + item.fallbackCalls, 0)

  return {
    configured: enabled,
    circuitState: circuitOpen ? 'open' : 'closed',
    circuitRemainingMs: circuitOpen ? aiCircuitOpenUntil - now : 0,
    consecutiveFailures: consecutiveAiFailures,
    totalCalls,
    aiServiceCalls,
    fallbackCalls,
    fallbackRatePct:
      totalCalls > 0 ? Math.round((fallbackCalls / totalCalls) * 10000) / 100 : 0,
    endpoints,
  }
}

export function resetAiTelemetryForTest() {
  aiEndpointStats.clear()
  consecutiveAiFailures = 0
  aiCircuitOpenUntil = 0
}

async function invokeAiEndpoint(endpointPath, payload, fallbackFn, fetchImpl = globalThis.fetch) {
  const startNs = process.hrtime.bigint()
  const elapsedMs = () => Number(process.hrtime.bigint() - startNs) / 1e6
  const { baseUrl, apiKey, enabled } = getAiServiceConfig()

  if (!enabled || typeof fetchImpl !== 'function') {
    const fallbackData = fallbackFn(payload)
    recordAiCall(endpointPath, { source: 'catalog-fallback', durationMs: elapsedMs() })
    return { ...fallbackData, source: 'catalog-fallback' }
  }

  // Short-circuit to fallback while cooldown is active (unless caller injects a custom fetchImpl in tests)
  if (fetchImpl === globalThis.fetch && aiCircuitOpenUntil > Date.now()) {
    const fallbackData = fallbackFn(payload)
    recordAiCall(endpointPath, {
      source: 'catalog-fallback',
      durationMs: elapsedMs(),
      errorMessage: 'Circuit breaker open after repeated AI service failures',
    })
    return { ...fallbackData, source: 'catalog-fallback' }
  }

  const timeoutMs = AI_ENDPOINT_TIMEOUT_MS[endpointPath] || DEFAULT_AI_TIMEOUT_MS
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const headers = { 'Content-Type': 'application/json' }
    if (apiKey) {
      headers['x-ai-service-key'] = apiKey
    }
    const response = await fetchImpl(`${baseUrl}${endpointPath}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new Error(`AI service returned HTTP ${response.status}`)
    }
    const data = await response.json()
    consecutiveAiFailures = 0
    aiCircuitOpenUntil = 0
    recordAiCall(endpointPath, { source: 'ai-service', durationMs: elapsedMs() })
    return { ...data, source: 'ai-service' }
  } catch (err) {
    consecutiveAiFailures += 1
    if (consecutiveAiFailures >= CIRCUIT_FAILURE_THRESHOLD) {
      aiCircuitOpenUntil = Date.now() + CIRCUIT_COOLDOWN_MS
    }
    console.warn(`AI service fallback triggered for ${endpointPath}: ${err.message}`)
    const fallbackData = fallbackFn(payload)
    recordAiCall(endpointPath, {
      source: 'catalog-fallback',
      durationMs: elapsedMs(),
      errorMessage: err.message,
    })
    return { ...fallbackData, source: 'catalog-fallback' }
  } finally {
    clearTimeout(timer)
  }
}

const PAKISTAN_CITIES = [
  'lahore',
  'karachi',
  'islamabad',
  'rawalpindi',
  'faisalabad',
  'peshawar',
  'multan',
  'quetta',
  'sialkot',
  'gujranwala',
  'hyderabad',
  'abbottabad',
  'bahawalpur',
]

const CITY_ALIASES = {
  lhr: 'Lahore',
  khi: 'Karachi',
  isb: 'Islamabad',
  rwp: 'Rawalpindi',
  pindi: 'Rawalpindi',
  fsd: 'Faisalabad',
  psh: 'Peshawar',
  pew: 'Peshawar',
  mux: 'Multan',
  mlt: 'Multan',
}

const CATEGORY_KEYWORDS = {
  cricket: ['cricket', 'bat', 'bats', 'willow', 'wicket', 'stumps', 'pads', 'gloves', 'helmet', 'ca', 'gray-nicolls', 'kookaburra'],
  football: ['football', 'soccer', 'futsal', 'cleats', 'studs', 'shin', 'goalkeeper', 'predator'],
  badminton: ['badminton', 'shuttle', 'shuttlecock', 'yonex', 'astrox', 'nanoray', 'racquet', 'racket'],
  tennis: ['tennis', 'wilson', 'babolat', 'squash', 'overgrip'],
  'gym-fitness': ['gym', 'fitness', 'dumbbell', 'dumbbells', 'barbell', 'kettlebell', 'weights', 'weight', 'bench', 'treadmill', 'yoga', 'resistance'],
  basketball: ['basketball', 'hoop', 'spalding', 'nba', 'backboard'],
  cycling: ['cycling', 'bicycle', 'bike', 'mtb', 'cycle'],
  'running-footwear': ['running', 'jogging', 'sneakers', 'trainers', 'footwear', 'shoes', 'shoe', 'marathon', 'pegasus', 'track'],
  swimming: ['swimming', 'swim', 'goggles', 'swimsuit', 'fins', 'kickboard', 'pool', 'speedo'],
  'other-sports': ['hockey', 'volleyball', 'table tennis', 'ping pong', 'boxing', 'archery', 'skate'],
}

const NL_FILLER_TOKENS = new Set([
  'a', 'an', 'the', 'in', 'at', 'near', 'around', 'for', 'with',
  'under', 'below', 'max', 'upto', 'above', 'over', 'min', 'between',
  'and', 'to', 'rs', 'pkr', 'rupees', 'price', 'less', 'than', 'more', 'from',
  'used', 'second', 'hand', 'secondhand', 'preowned', 'pre', 'owned',
  'new', 'brand', 'like', 'good', 'fair', 'condition', 'mint',
  'cheap', 'budget', 'affordable', 'best', 'find', 'looking', 'want', 'buy', 'show', 'me',
])

function parseNaturalAmount(numStr, suffix) {
  const clean = String(numStr || '').replace(/,/g, '').trim()
  let value = Number(clean)
  if (!Number.isFinite(value)) return 0
  if (suffix && suffix.toLowerCase() === 'k') value *= 1000
  return Math.max(0, Math.round(value))
}

function escapeRegexLiteral(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function fallbackParseSearch({ query = '', categories = [] }) {
  const original = String(query || '').trim()
  if (!original) {
    return {
      originalQuery: '',
      filters: { q: '', category: '', condition: '', city: '', minPrice: '', maxPrice: '', sort: 'newest' },
      summary: [],
      isNaturalLanguage: false,
    }
  }

  const text = original.toLowerCase()
  const summary = []
  const consumed = []
  let minPrice = ''
  let maxPrice = ''
  let condition = ''
  let city = ''
  let category = ''
  let sort = 'relevance'

  const betweenRe = /\b(?:between|from)?\s*(?:pkr|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?\s*(?:and|to|-)\s*(?:pkr|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?\b/i
  const betweenMatch = text.match(betweenRe)
  if (
    betweenMatch &&
    (/\b(?:between|from)\b/.test(betweenMatch[0]) ||
      betweenMatch[2] ||
      betweenMatch[4] ||
      betweenMatch[0].includes('-') ||
      betweenMatch[0].includes(' to '))
  ) {
    const v1 = parseNaturalAmount(betweenMatch[1], betweenMatch[2])
    const v2 = parseNaturalAmount(betweenMatch[3], betweenMatch[4])
    const lo = Math.min(v1, v2)
    const hi = Math.max(v1, v2)
    if (hi > 0) {
      minPrice = String(lo)
      maxPrice = String(hi)
      summary.push(`PKR ${lo.toLocaleString()}–${hi.toLocaleString()}`)
      consumed.push([betweenMatch.index, betweenMatch.index + betweenMatch[0].length])
    }
  } else {
    const maxMatch = text.match(/\b(?:under|below|less than|up to|upto|max|within|<=?)\s*(?:pkr|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?\b/i)
    if (maxMatch) {
      const val = parseNaturalAmount(maxMatch[1], maxMatch[2])
      if (val > 0) {
        maxPrice = String(val)
        summary.push(`Under PKR ${val.toLocaleString()}`)
        consumed.push([maxMatch.index, maxMatch.index + maxMatch[0].length])
      }
    }
    const minMatch = text.match(/\b(?:above|over|more than|min|at least|>=?)\s*(?:pkr|rs\.?)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?\b/i)
    if (minMatch) {
      const val = parseNaturalAmount(minMatch[1], minMatch[2])
      if (val > 0) {
        minPrice = String(val)
        summary.push(`Above PKR ${val.toLocaleString()}`)
        consumed.push([minMatch.index, minMatch.index + minMatch[0].length])
      }
    }
  }

  if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
    ;[minPrice, maxPrice] = [maxPrice, minPrice]
  }

  const condRules = [
    [/\b(?:like\s+new|almost\s+new|barely\s+used|mint)\b/, 'like_new', 'Like New'],
    [/\b(?:brand\s+new|unused|sealed|box\s+packed)\b/, 'new', 'Brand New'],
    [/\b(?:heavy\s+wear|fair\s+condition|worn)\b/, 'fair', 'Fair'],
    [/\b(?:used|second\s*-?\s*hand|pre\s*-?\s*owned|good\s+condition)\b/, 'good', 'Good'],
  ]
  for (const [pattern, value, label] of condRules) {
    const m = text.match(pattern)
    if (m) {
      condition = value
      summary.push(label)
      consumed.push([m.index, m.index + m[0].length])
      break
    }
  }

  if (/\b(?:cheap|cheapest|budget|affordable|lowest\s+price)\b/.test(text)) {
    sort = 'price_asc'
    summary.push('Lowest price first')
  } else if (/\b(?:highest\s+price|most\s+expensive|premium)\b/.test(text)) {
    sort = 'price_desc'
    summary.push('Highest price first')
  } else if (/\b(?:popular|trending|top\s+viewed)\b/.test(text)) {
    sort = 'popular'
    summary.push('Most popular')
  } else if (/\b(?:featured)\b/.test(text)) {
    sort = 'featured'
    summary.push('Featured first')
  } else if (/\b(?:newest|latest|recent|fresh)\b/.test(text)) {
    sort = 'newest'
    summary.push('Newest first')
  }

  for (const knownCity of PAKISTAN_CITIES) {
    const m = text.match(new RegExp(`\\b(?:in|near|from|at)?\\s*(${escapeRegexLiteral(knownCity)})\\b`))
    if (m) {
      city = knownCity.charAt(0).toUpperCase() + knownCity.slice(1)
      summary.push(city)
      consumed.push([m.index, m.index + m[0].length])
      break
    }
  }
  if (!city) {
    for (const [alias, canonical] of Object.entries(CITY_ALIASES)) {
      const m = text.match(new RegExp(`\\b(?:in|near|from|at)?\\s*(${escapeRegexLiteral(alias)})\\b`))
      if (m) {
        city = canonical
        summary.push(canonical)
        consumed.push([m.index, m.index + m[0].length])
        break
      }
    }
  }

  const activeMap = {}
  for (const cat of categories || []) {
    if (cat?.slug) {
      activeMap[String(cat.slug).toLowerCase()] = String(cat.name || cat.slug)
    }
  }
  const hasDynamic = Object.keys(activeMap).length > 0
  const keywordPool = {}
  const slugs = hasDynamic ? Object.keys(activeMap) : Object.keys(CATEGORY_KEYWORDS)
  for (const slug of slugs) {
    const terms = new Set(CATEGORY_KEYWORDS[slug] || [slug.replace(/-/g, ' ')])
    if (activeMap[slug]) terms.add(activeMap[slug].toLowerCase())
    keywordPool[slug] = Array.from(terms)
  }

  let bestSlug = ''
  let bestHits = 0
  for (const [slug, terms] of Object.entries(keywordPool)) {
    let hits = 0
    for (const term of terms) {
      if (new RegExp(`\\b${escapeRegexLiteral(term)}\\b`).test(text)) {
        hits += term.includes(' ') || term === slug.replace(/-/g, ' ') ? 2 : 1
      }
    }
    if (hits > bestHits) {
      bestHits = hits
      bestSlug = slug
    }
  }
  if (bestSlug) {
    category = bestSlug
    summary.push(activeMap[bestSlug] || bestSlug.replace(/-/g, ' '))
  }

  const chars = text.split('')
  for (const [start, end] of consumed) {
    for (let i = start; i < end && i < chars.length; i += 1) chars[i] = ' '
  }
  let kept = (chars.join('').match(/[a-z0-9-]+/g) || []).filter(
    (tok) => tok.length >= 2 && !NL_FILLER_TOKENS.has(tok),
  )
  if (category && kept.length > 0) {
    const catWords = new Set(category.split('-'))
    const remaining = kept.filter((tok) => !catWords.has(tok))
    if (remaining.length > 0) kept = remaining
  }

  const isNaturalLanguage = Boolean(
    minPrice || maxPrice || condition || city || category || sort !== 'relevance',
  )
  return {
    originalQuery: original,
    filters: {
      q: isNaturalLanguage ? kept.join(' ').trim() : original,
      category,
      condition,
      city,
      minPrice,
      maxPrice,
      sort,
    },
    summary,
    isNaturalLanguage,
  }
}

export function fallbackClassifyImage({
  filename = '',
  width = 0,
  height = 0,
  dominantRgb = [128, 128, 128],
  hintText = '',
  categories = [],
}) {
  const cats =
    categories && categories.length > 0
      ? categories.map((c) => ({
          _id: String(c._id || c.id || ''),
          slug: String(c.slug || '').toLowerCase(),
          name: String(c.name || c.slug || ''),
        }))
      : Object.keys(CATEGORY_KEYWORDS).map((slug) => ({
          _id: '',
          slug,
          name: slug.replace(/-/g, ' '),
        }))

  const combinedText = `${filename} ${hintText}`.toLowerCase().replace(/[_-]+/g, ' ')
  const [r, g, b] = dominantRgb
  const aspect = width > 0 && height > 0 ? width / height : 1

  const scored = cats.map((cat) => {
    const terms = Array.from(
      new Set([...(CATEGORY_KEYWORDS[cat.slug] || []), cat.name.toLowerCase(), cat.slug.replace(/-/g, ' ')]),
    )
    let score = 0.08
    const reasons = []
    const hits = terms.filter((t) => new RegExp(`\\b${escapeRegexLiteral(t)}\\b`).test(combinedText)).length
    if (hits > 0) {
      score += Math.min(0.68, 0.42 + (hits - 1) * 0.14)
      reasons.push('photo filename & listing keywords')
    }
    if (cat.slug === 'swimming' && b > r + 20 && b >= g) {
      score += 0.22
      reasons.push('pool-blue color profile')
    } else if ((cat.slug === 'football' || cat.slug === 'cricket') && g > r + 12 && g > b + 12) {
      score += 0.18
      reasons.push('pitch/turf green tones')
    } else if (['badminton', 'tennis', 'cricket'].includes(cat.slug) && (aspect < 0.78 || aspect > 1.45)) {
      score += 0.12
      reasons.push('elongated equipment aspect ratio')
    } else if (cat.slug === 'gym-fitness' && Math.abs(r - g) < 18 && Math.abs(g - b) < 18 && r < 110) {
      score += 0.15
      reasons.push('metallic/dark gym equipment palette')
    }
    return {
      score: Math.min(0.95, score),
      cat,
      reasons,
      reason: reasons.join(', ') || 'general visual similarity',
    }
  })

  scored.sort((a, b2) => b2.score - a.score || a.cat.slug.localeCompare(b2.cat.slug))
  const top = scored[0]
  const totalTop3 = scored.slice(0, 3).reduce((acc, s) => acc + s.score, 0) || 1
  const confidence = Number(Math.min(0.94, top.score / Math.max(totalTop3 * 0.65, 1)).toFixed(2))
  const hasSuggestion = top.score >= 0.25

  return {
    hasSuggestion,
    suggestedCategoryId: hasSuggestion ? top.cat._id : '',
    suggestedCategorySlug: hasSuggestion ? top.cat.slug : '',
    suggestedCategoryName: hasSuggestion ? top.cat.name : '',
    confidence: hasSuggestion ? confidence : Math.min(confidence, 0.34),
    alternatives: scored.slice(0, 3).map((item) => ({
      categoryId: item.cat._id,
      slug: item.cat.slug,
      name: item.cat.name,
      confidence: Number(Math.min(0.95, item.score / Math.max(totalTop3 * 0.65, 1)).toFixed(2)),
    })),
    detectedSignals: top.reasons.length
      ? top.reasons.map((sig) => sig.charAt(0).toUpperCase() + sig.slice(1))
      : ['General color & ratio check'],
    reason: hasSuggestion
      ? `Suggested from ${top.reason}. Review and override manually if needed.`
      : 'Low visual certainty from photo metadata alone — please verify or choose the sport category manually.',
    provider: 'heuristic-vision',
  }
}

export function getRecommendationsFromAi(payload, fetchImpl) {
  return invokeAiEndpoint('/recommendations', payload, fallbackRankRecommendations, fetchImpl)
}

export function getSimilarProductsFromAi(payload, fetchImpl) {
  return invokeAiEndpoint('/similar-products', payload, fallbackRankSimilarProducts, fetchImpl)
}

export function estimatePriceFromAi(payload, fetchImpl) {
  return invokeAiEndpoint('/estimate-price', payload, fallbackEstimatePrice, fetchImpl)
}

export function parseSearchWithAi(payload, fetchImpl) {
  return invokeAiEndpoint('/parse-search', payload, fallbackParseSearch, fetchImpl)
}

export function classifyImageWithAi(payload, fetchImpl) {
  return invokeAiEndpoint('/classify-image', payload, fallbackClassifyImage, fetchImpl)
}
