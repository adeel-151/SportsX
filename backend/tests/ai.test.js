import assert from 'node:assert/strict'
import http from 'node:http'
import { PassThrough } from 'node:stream'
import { afterEach, describe, it } from 'node:test'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'sportx-test-secret-key-at-least-32-chars'
process.env.NODE_ENV = 'test'

const { default: app } = await import('../src/app.js')
const { User } = await import('../src/models/index.js')
const { signAccessToken } = await import('../src/utils/jwt.js')
const { default: sharp } = await import('sharp')
const {
  classifyImageWithAi,
  estimatePriceFromAi,
  fallbackClassifyImage,
  fallbackEstimatePrice,
  fallbackParseSearch,
  fallbackRankRecommendations,
  fallbackRankSimilarProducts,
  getAiTelemetrySummary,
  getRecommendationsFromAi,
  parseSearchWithAi,
  resetAiTelemetryForTest,
} = await import('../src/services/ai.service.js')
const { extractImageVisualSummary } = await import('../src/services/storage.service.js')

function invokeApp(expressApp, { method = 'GET', url = '/', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough()
    socket.remoteAddress = '127.0.0.1'

    const normalizedHeaders = {}
    for (const [key, value] of Object.entries(headers)) {
      normalizedHeaders[key.toLowerCase()] = value
    }

    const req = new http.IncomingMessage(socket)
    req.method = method
    req.url = url
    req.headers = { host: 'localhost:5000', ...normalizedHeaders }

    const rawBody = body ? JSON.stringify(body) : null
    if (rawBody) {
      req.headers['content-type'] = 'application/json'
      req.headers['content-length'] = String(Buffer.byteLength(rawBody))
    }

    const res = new http.ServerResponse(req)
    const chunks = []
    const outStream = new PassThrough()
    outStream.on('data', (chunk) => chunks.push(chunk))
    res.assignSocket(outStream)

    res.on('finish', () => {
      const raw = Buffer.concat(chunks).toString('utf8')
      const separatorIdx = raw.indexOf('\r\n\r\n')
      const payloadText = separatorIdx >= 0 ? raw.slice(separatorIdx + 4) : raw
      let json = null
      try {
        json = JSON.parse(payloadText)
      } catch {
        json = payloadText
      }
      resolve({ status: res.statusCode, body: json })
    })

    res.on('error', reject)
    expressApp(req, res)
    if (rawBody) req.push(rawBody)
    req.push(null)
  })
}

const originalFindById = User.findById
const originalAiUrl = process.env.AI_SERVICE_URL
const fakeId = () => new mongoose.Types.ObjectId().toString()

describe('AI Recommendations, Similar Gear & Price Estimator', () => {
  afterEach(() => {
    User.findById = originalFindById
    if (originalAiUrl === undefined) {
      delete process.env.AI_SERVICE_URL
    } else {
      process.env.AI_SERVICE_URL = originalAiUrl
    }
  })

  const sampleCatalog = [
    {
      id: 'p1',
      title: 'CA Plus 15000 English Willow Cricket Bat',
      brand: 'CA',
      categorySlug: 'cricket',
      categoryName: 'Cricket',
      condition: 'good',
      price: 18500,
      city: 'Lahore',
      viewsCount: 25,
      wishlistCount: 4,
    },
    {
      id: 'p2',
      title: 'Gray-Nicolls Club Cricket Bat',
      brand: 'Gray-Nicolls',
      categorySlug: 'cricket',
      categoryName: 'Cricket',
      condition: 'like_new',
      price: 24000,
      city: 'Karachi',
      viewsCount: 18,
      wishlistCount: 2,
    },
    {
      id: 'p3',
      title: 'Yonex Astrox Carbon Badminton Racket',
      brand: 'Yonex',
      categorySlug: 'badminton',
      categoryName: 'Badminton',
      condition: 'new',
      price: 14000,
      city: 'Lahore',
      viewsCount: 60,
      wishlistCount: 10,
    },
  ]

  it('ranks personalized recommendations using weighted UserInteraction signals and cold-start fallback', () => {
    const personalized = fallbackRankRecommendations({
      candidates: sampleCatalog,
      interactions: [
        { categorySlug: 'cricket', eventType: 'search', searchQuery: 'willow bat', weight: 2 },
        { categorySlug: 'cricket', eventType: 'order', weight: 5 },
      ],
      preferredCity: 'Lahore',
      limit: 2,
    })
    assert.equal(personalized.mode, 'personalized')
    assert.equal(personalized.items[0].id, 'p1')
    assert.match(personalized.items[0].reason, /Cricket/)

    const coldStart = fallbackRankRecommendations({ candidates: sampleCatalog, limit: 2 })
    assert.equal(coldStart.mode, 'trending')
    assert.equal(coldStart.items[0].id, 'p3')
  })

  it('ranks similar products excluding the target listing and prioritizing same category', () => {
    const similar = fallbackRankSimilarProducts({
      target: sampleCatalog[0],
      candidates: sampleCatalog,
      limit: 2,
    })
    assert.equal(similar.items.length, 2)
    assert.equal(similar.items[0].id, 'p2')
    assert.ok(!similar.items.some((item) => item.id === 'p1'))
  })

  it('estimates condition-adjusted PKR price range and rejects sparse catalogs honestly', () => {
    const comparables = [
      { id: 'c1', categorySlug: 'cricket', brand: 'CA', condition: 'new', price: 30000, title: 'CA Bat' },
      { id: 'c2', categorySlug: 'cricket', brand: 'CA', condition: 'like_new', price: 24500, title: 'CA Bat' },
      { id: 'c3', categorySlug: 'cricket', brand: 'Gray-Nicolls', condition: 'good', price: 18500, title: 'Willow Bat' },
    ]
    const estimated = fallbackEstimatePrice({
      categorySlug: 'cricket',
      condition: 'good',
      brand: 'CA',
      title: 'CA Cricket Bat',
      comparables,
    })
    assert.equal(estimated.hasEstimate, true)
    assert.ok(estimated.suggestedPrice > 15000 && estimated.suggestedPrice < 25000)
    assert.ok(estimated.minPrice <= estimated.suggestedPrice)
    assert.ok(estimated.maxPrice >= estimated.suggestedPrice)

    const sparse = fallbackEstimatePrice({
      categorySlug: 'swimming',
      condition: 'good',
      comparables: [comparables[0]],
    })
    assert.equal(sparse.hasEstimate, false)
    assert.equal(sparse.confidence, 'none')
  })

  it('delegates to AI_SERVICE_URL when configured and falls back cleanly on service errors', async () => {
    process.env.AI_SERVICE_URL = 'http://127.0.0.1:8000'

    const remoteRes = await getRecommendationsFromAi(
      { candidates: sampleCatalog, limit: 2 },
      async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          mode: 'personalized',
          items: [{ id: 'p2', score: 9.1, reason: 'FastAPI match' }],
        }),
      }),
    )
    assert.equal(remoteRes.source, 'ai-service')
    assert.equal(remoteRes.items[0].id, 'p2')

    const fallbackEstimate = await estimatePriceFromAi(
      {
        categorySlug: 'cricket',
        condition: 'good',
        comparables: [sampleCatalog[0], sampleCatalog[1]],
      },
      async () => {
        throw new Error('connect ECONNREFUSED')
      },
    )
    assert.equal(fallbackEstimate.source, 'catalog-fallback')
    assert.equal(fallbackEstimate.hasEstimate, true)
  })

  it('validates recommendation query limits, similar product IDs, and price-estimate inputs over HTTP', async () => {
    const seller = new User({
      _id: fakeId(),
      fullName: 'Seller User',
      email: 'ai-seller@example.com',
      passwordHash: 'hash',
      role: 'seller',
      accountStatus: 'active',
    })
    User.findById = (id) => {
      const doc = String(id) === String(seller._id) ? seller : null
      const q = Promise.resolve(doc)
      q.select = () => Promise.resolve(doc)
      return q
    }
    const sellerToken = signAccessToken(seller)

    const badLimit = await invokeApp(app, {
      method: 'GET',
      url: '/api/products/recommendations?limit=0',
    })
    assert.equal(badLimit.status, 400)

    const badSimilarId = await invokeApp(app, {
      method: 'GET',
      url: '/api/products/not-an-id/similar',
    })
    assert.equal(badSimilarId.status, 400)

    const badCondition = await invokeApp(app, {
      method: 'POST',
      url: '/api/products/estimate-price',
      body: { categorySlug: 'cricket', condition: 'mint_condition' },
    })
    assert.equal(badCondition.status, 400)

    const missingCategory = await invokeApp(app, {
      method: 'POST',
      url: '/api/products/estimate-price',
      headers: { Authorization: `Bearer ${sellerToken}` },
      body: { condition: 'good' },
    })
    assert.equal(missingCategory.status, 400)

    const emptyParseQuery = await invokeApp(app, {
      method: 'POST',
      url: '/api/products/parse-search',
      headers: { Authorization: `Bearer ${sellerToken}` },
      body: { query: '   ' },
    })
    assert.equal(emptyParseQuery.status, 400)
  })

  it('parses natural-language search queries and classifies valid sports equipment images', async () => {
    const categories = [
      { id: 'c1', slug: 'cricket', name: 'Cricket' },
      { id: 'c2', slug: 'badminton', name: 'Badminton' },
      { id: 'c3', slug: 'swimming', name: 'Swimming' },
    ]

    const nl = fallbackParseSearch({
      query: 'used cricket bat under 15k in Lahore',
      categories,
    })
    assert.equal(nl.isNaturalLanguage, true)
    assert.equal(nl.filters.category, 'cricket')
    assert.equal(nl.filters.condition, 'good')
    assert.equal(nl.filters.maxPrice, '15000')
    assert.equal(nl.filters.city, 'Lahore')

    const nlAlias = fallbackParseSearch({
      query: 'most expensive badminton racket in isb',
      categories,
    })
    assert.equal(nlAlias.isNaturalLanguage, true)
    assert.equal(nlAlias.filters.category, 'badminton')
    assert.equal(nlAlias.filters.city, 'Islamabad')
    assert.equal(nlAlias.filters.sort, 'price_desc')

    const pngBuffer = await sharp({
      create: {
        width: 120,
        height: 200,
        channels: 3,
        background: { r: 30, g: 130, b: 60 },
      },
    })
      .png()
      .toBuffer()

    const summary = await extractImageVisualSummary({
      originalname: 'english-willow-cricket-bat.png',
      mimetype: 'image/png',
      buffer: pngBuffer,
    })
    assert.equal(summary.width, 120)
    assert.equal(summary.height, 200)
    assert.ok(summary.imageBase64.length > 20)

    const cls = fallbackClassifyImage({ ...summary, categories })
    assert.equal(cls.hasSuggestion, true)
    assert.equal(cls.suggestedCategorySlug, 'cricket')
    assert.equal(cls.provider, 'heuristic-vision')
    assert.ok(Array.isArray(cls.detectedSignals))
    assert.ok(cls.detectedSignals.length > 0)

    const spoofed = classifyImageWithAi(
      await parseSearchWithAi({ query: 'cricket', categories }).then(() => ({
        filename: 'generic.png',
        width: 100,
        height: 100,
        dominantRgb: [128, 128, 128],
        categories,
      })),
    )
    const awaitedSpoof = await spoofed
    assert.equal(awaitedSpoof.source, 'catalog-fallback')
    assert.equal(awaitedSpoof.hasSuggestion, false)
  })

  it('tracks per-endpoint AI telemetry, trips circuit breaker on repeated failures, and serves Admin AI diagnostics', async () => {
    resetAiTelemetryForTest()
    const origUrl = process.env.AI_SERVICE_URL
    const origFindById = User.findById
    try {
      process.env.AI_SERVICE_URL = 'https://ai.example.test'

      const failingFetch = async () => {
        throw new Error('upstream timeout')
      }
      await parseSearchWithAi({ query: 'cricket bat under 15k', categories: [] }, failingFetch)
      await parseSearchWithAi({ query: 'cricket bat under 15k', categories: [] }, failingFetch)
      await parseSearchWithAi({ query: 'cricket bat under 15k', categories: [] }, failingFetch)

      const tripped = getAiTelemetrySummary()
      assert.equal(tripped.configured, true)
      assert.equal(tripped.circuitState, 'open')
      assert.equal(tripped.totalCalls, 3)
      assert.equal(tripped.fallbackCalls, 3)
      assert.equal(tripped.fallbackRatePct, 100)
      assert.equal(tripped.endpoints[0].endpoint, '/parse-search')
      assert.match(tripped.endpoints[0].lastError, /upstream timeout/)

      // Recover circuit on successful live response
      const okFetch = async () => ({
        ok: true,
        json: async () => ({
          originalQuery: 'cricket',
          filters: { q: 'cricket', category: 'cricket', condition: '', city: '', minPrice: '', maxPrice: '', sort: 'relevance' },
          summary: ['Cricket'],
          isNaturalLanguage: true,
        }),
      })
      const liveRes = await parseSearchWithAi({ query: 'cricket', categories: [] }, okFetch)
      assert.equal(liveRes.source, 'ai-service')
      assert.equal(getAiTelemetrySummary().circuitState, 'closed')

      // Admin-only guard + live smoke diagnostics HTTP contract
      delete process.env.AI_SERVICE_URL
      const adminId = new mongoose.Types.ObjectId()
      const buyerId = new mongoose.Types.ObjectId()
      const adminToken = signAccessToken({ _id: adminId, role: 'admin', tokenVersion: 0 })
      const buyerToken = signAccessToken({ _id: buyerId, role: 'buyer', tokenVersion: 0 })

      User.findById = (id) => {
        const doc =
          String(id) === String(adminId)
            ? { _id: adminId, email: 'admin@sportx.test', role: 'admin', accountStatus: 'active', tokenVersion: 0 }
            : String(id) === String(buyerId)
              ? { _id: buyerId, email: 'buyer@sportx.test', role: 'buyer', accountStatus: 'active', tokenVersion: 0 }
              : null
        const q = Promise.resolve(doc)
        q.select = () => Promise.resolve(doc)
        return q
      }

      const forbidden = await invokeApp(app, {
        method: 'POST',
        url: '/api/admin/ai/diagnostics',
        headers: { Authorization: `Bearer ${buyerToken}` },
      })
      assert.equal(forbidden.status, 403)

      const diag = await invokeApp(app, {
        method: 'POST',
        url: '/api/admin/ai/diagnostics',
        headers: { Authorization: `Bearer ${adminToken}` },
      })
      assert.equal(diag.status, 200)
      assert.equal(diag.body.success, true)
      assert.equal(diag.body.data.diagnostics.checks.length, 3)
      assert.ok(diag.body.data.diagnostics.checks.every((c) => c.ok === true))
      assert.ok(diag.body.data.diagnostics.telemetry.totalCalls >= 3)

      const auditRes = await invokeApp(app, {
        method: 'GET',
        url: '/api/admin/system-audit',
        headers: { Authorization: `Bearer ${adminToken}` },
      })
      assert.equal(auditRes.status, 200)
      assert.ok(auditRes.body.data.audit.ai)
      assert.ok(auditRes.body.data.audit.ai.telemetry.totalCalls >= 3)
      assert.ok(auditRes.body.data.audit.ai.adoption)
    } finally {
      User.findById = origFindById
      if (origUrl === undefined) delete process.env.AI_SERVICE_URL
      else process.env.AI_SERVICE_URL = origUrl
      resetAiTelemetryForTest()
    }
  })
})
