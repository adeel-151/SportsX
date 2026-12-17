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
const {
  estimatePriceFromAi,
  fallbackEstimatePrice,
  fallbackRankRecommendations,
  fallbackRankSimilarProducts,
  getRecommendationsFromAi,
} = await import('../src/services/ai.service.js')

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
      headers: { Authorization: `Bearer ${sellerToken}` },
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
  })
})
