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
      for (const [tok, count] of productTokenCounts(matched).entries()) {
        tokenWeights.set(tok, (tokenWeights.get(tok) || 0) + 1.5 * Math.min(count, 2))
      }
    }
  }

  const personalized = categoryWeights.size > 0 || tokenWeights.size > 0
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
      const tokSim = cosineSimilarityMaps(tokenWeights, productTokenCounts(item))
      score = catAffinity * 1.4 + tokSim * 6.0 + popularity + cityBoost

      if (catAffinity > 0) {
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

async function invokeAiEndpoint(endpointPath, payload, fallbackFn, fetchImpl = globalThis.fetch) {
  const { baseUrl, apiKey, enabled } = getAiServiceConfig()
  if (!enabled || typeof fetchImpl !== 'function') {
    return { ...fallbackFn(payload), source: 'catalog-fallback' }
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 2500)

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
    return { ...data, source: 'ai-service' }
  } catch (err) {
    console.warn(`AI service fallback triggered for ${endpointPath}: ${err.message}`)
    return { ...fallbackFn(payload), source: 'catalog-fallback' }
  } finally {
    clearTimeout(timer)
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
