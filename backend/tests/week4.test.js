import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { PassThrough } from 'node:stream'
import { describe, it } from 'node:test'
import mongoose from 'mongoose'
import sharp from 'sharp'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'sportx-test-secret-key-at-least-32-chars'
process.env.NODE_ENV = 'test'

const { default: app } = await import('../src/app.js')
const { slugifyCategoryName } = await import('../src/controllers/category.controller.js')
const { validateImageFile } = await import('../src/middleware/upload.middleware.js')
const { buildAnalyticsWindow, mergeDailyActivity } = await import('../src/utils/adminAnalytics.js')
const { buildReportAgeFilter } = await import('../src/utils/reportQuery.js')
const {
  deleteStoredImage,
  cleanupOrphanedProductImages,
  getExtensionForMime,
  ORPHAN_IMAGE_RETENTION_MS,
  sanitizeProductImages,
  saveProductImages,
  UPLOADS_ROOT_DIR,
} = await import('../src/services/storage.service.js')
const {
  buildProductBrowseQuery,
  escapeRegex,
  PRODUCT_CONDITION_OPTIONS,
} = await import('../src/utils/productQuery.js')

function invokeApp(expressApp, { method = 'GET', url = '/', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough()
    socket.remoteAddress = '127.0.0.1'

    const req = new http.IncomingMessage(socket)
    req.method = method
    req.url = url
    req.headers = { host: 'localhost:5000', ...headers }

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

    if (rawBody) {
      req.push(rawBody)
    }
    req.push(null)
  })
}

describe('Week 4.1: Product Query & Multi-Criteria Filter Builder', () => {
  it('builds default active query with newest sort and sensible pagination', () => {
    const result = buildProductBrowseQuery({})
    assert.deepEqual(result.filter, { status: 'active' })
    assert.deepEqual(result.sort, { createdAt: -1 })
    assert.equal(result.page, 1)
    assert.equal(result.limit, 12)
    assert.equal(result.skip, 0)
  })

  it('supports full-text search, category slug, multi-condition, price range, brand, city & caps limit at 50', () => {
    const result = buildProductBrowseQuery({
      q: 'english willow bat',
      category: 'Cricket',
      brand: 'CA+',
      condition: 'new,like_new',
      minPrice: '5000',
      maxPrice: '25000',
      city: 'Lahore',
      page: '2',
      limit: '100',
    })

    assert.deepEqual(result.filter.$text, { $search: 'english willow bat' })
    assert.equal(result.filter.categorySlug, 'cricket')
    assert.deepEqual(result.filter.condition, { $in: ['new', 'like_new'] })
    assert.deepEqual(result.filter.price, { $gte: 5000, $lte: 25000 })
    assert.equal(result.filter.brand.$regex, 'CA\\+')
    assert.equal(result.filter['location.city'].$regex, 'Lahore')
    assert.deepEqual(result.sort, { score: { $meta: 'textScore' }, createdAt: -1 })
    assert.equal(result.page, 2)
    assert.equal(result.limit, 50)
    assert.equal(result.skip, 50)
  })

  it('supports category by ObjectId and price_asc / price_desc / popular sorting', () => {
    const catId = new mongoose.Types.ObjectId().toString()
    const r1 = buildProductBrowseQuery({ category: catId, sort: 'price_asc' })
    assert.equal(r1.filter.categoryId.toString(), catId)
    assert.deepEqual(r1.sort, { price: 1, createdAt: -1 })

    const r2 = buildProductBrowseQuery({ sort: 'popular' })
    assert.deepEqual(r2.sort, { viewsCount: -1, wishlistCount: -1, createdAt: -1 })
  })

  it('rejects invalid condition, negative or inverted price range, invalid sellerId, and bad pagination', () => {
    assert.throws(() => buildProductBrowseQuery({ condition: 'broken' }), /Invalid condition/i)
    assert.throws(() => buildProductBrowseQuery({ minPrice: '-10' }), /non-negative/i)
    assert.throws(() => buildProductBrowseQuery({ minPrice: '1000', maxPrice: '500' }), /greater than maxPrice/i)
    assert.throws(() => buildProductBrowseQuery({ sellerId: 'not-an-id' }), /Invalid sellerId/i)
    assert.throws(() => buildProductBrowseQuery({ page: '0' }), /positive integer/i)
    assert.throws(() => buildProductBrowseQuery({ limit: '-5' }), /positive integer/i)
  })

  it('escapes regex metacharacters safely', () => {
    assert.equal(escapeRegex('Pro (v2).*?'), 'Pro \\(v2\\)\\.\\*\\?')
  })
})

describe('Report queue age filters', () => {
  const now = new Date('2025-01-30T12:00:00.000Z')

  it('builds rolling age windows and the older-than-seven-days boundary', () => {
    assert.deepEqual(buildReportAgeFilter('24h', now), {
      createdAt: { $gte: new Date('2025-01-29T12:00:00.000Z') },
    })
    assert.deepEqual(buildReportAgeFilter('7d', now), {
      createdAt: { $gte: new Date('2025-01-23T12:00:00.000Z') },
    })
    assert.deepEqual(buildReportAgeFilter('older_7d', now), {
      createdAt: { $lt: new Date('2025-01-23T12:00:00.000Z') },
    })
    assert.deepEqual(buildReportAgeFilter('1-7d', now), {
      createdAt: {
        $gte: new Date('2025-01-23T12:00:00.000Z'),
        $lt: new Date('2025-01-29T12:00:00.000Z'),
      },
    })
    assert.equal(buildReportAgeFilter('any', now), null)
  })

  it('rejects unknown report age filters', () => {
    assert.throws(() => buildReportAgeFilter('today', now), (error) => error.statusCode === 400)
  })
})

describe('Admin analytics helpers', () => {
  it('creates UTC daily buckets for the selected period, including today', () => {
    const window = buildAnalyticsWindow('7d', new Date('2025-01-30T12:00:00.000Z'))

    assert.equal(window.start.toISOString(), '2025-01-24T00:00:00.000Z')
    assert.equal(window.end.toISOString(), '2025-01-30T12:00:00.000Z')
    assert.equal(window.dates.length, 7)
    assert.equal(window.dates[0], '2025-01-24')
    assert.equal(window.dates[6], '2025-01-30')
    assert.equal(buildAnalyticsWindow('30d', window.end).dates.length, 30)
    assert.equal(buildAnalyticsWindow('90d', window.end).dates.length, 90)
    assert.throws(() => buildAnalyticsWindow('365d'), (error) => error.statusCode === 400)
  })

  it('merges daily metrics and fills missing days with zeroes', () => {
    assert.deepEqual(
      mergeDailyActivity(
        ['2025-01-01', '2025-01-02'],
        [{ _id: '2025-01-01', count: 2 }],
        [{ _id: '2025-01-02', count: 3 }],
        [],
      ),
      [
        { date: '2025-01-01', users: 2, listings: 0, orders: 0 },
        { date: '2025-01-02', users: 0, listings: 3, orders: 0 },
      ],
    )
  })
})

describe('Week 4.2: Categories Helper & Upload/Storage Service', () => {
  it('slugifies category names cleanly', () => {
    assert.equal(slugifyCategoryName('Gym & Fitness'), 'gym-fitness')
    assert.equal(slugifyCategoryName('  Running / Footwear!! '), 'running-footwear')
  })

  it('validates allowed image MIME types and rejects unsupported files', () => {
    assert.equal(validateImageFile({ mimetype: 'image/jpeg' }), null)
    assert.equal(validateImageFile({ mimetype: 'image/png' }), null)
    assert.equal(validateImageFile({ mimetype: 'image/webp' }), null)
    assert.equal(getExtensionForMime('image/webp'), '.webp')
    assert.equal(getExtensionForMime('application/pdf'), null)

    const err = validateImageFile({ mimetype: 'application/pdf' })
    assert.equal(err?.statusCode, 400)
  })

  it('decodes and sanitizes images and rejects MIME-spoofed or invalid image data', async () => {
    const png = await sharp({
      create: { width: 2, height: 2, channels: 3, background: { r: 10, g: 20, b: 30 } },
    })
      .png()
      .toBuffer()
    const [sanitized] = await sanitizeProductImages([{ mimetype: 'image/png', buffer: png }])
    assert.equal((await sharp(sanitized.buffer).metadata()).format, 'png')
    assert.ok(sanitized.buffer.length > 0)

    await assert.rejects(
      () => sanitizeProductImages([{ mimetype: 'image/png', buffer: Buffer.from('not an image') }]),
      (error) => error.statusCode === 400,
    )
    await assert.rejects(
      () => sanitizeProductImages([{ mimetype: 'image/jpeg', buffer: png }]),
      (error) => error.statusCode === 400,
    )
  })

  it('rejects decoded images exceeding the 20-megapixel limit', async () => {
    const oversizedPng = await sharp({
      create: {
        width: 5000,
        height: 4001,
        channels: 3,
        background: { r: 0, g: 0, b: 0 },
      },
    })
      .png()
      .toBuffer()

    await assert.rejects(
      () => sanitizeProductImages([{ mimetype: 'image/png', buffer: oversizedPng }]),
      (error) => error.statusCode === 400,
    )
  })

  it('saves and deletes product images locally and blocks path traversal', async () => {
    const imageBuffer = await sharp({
      create: { width: 1, height: 1, channels: 3, background: { r: 10, g: 20, b: 30 } },
    })
      .jpeg()
      .toBuffer()
    const saved = await saveProductImages(
      [{ mimetype: 'image/jpeg', buffer: imageBuffer }],
      'http://localhost:5000',
    )

    assert.equal(saved.length, 1)
    assert.equal(saved[0].isPrimary, true)
    assert.match(saved[0].url, /^http:\/\/localhost:5000\/uploads\/products\/prod_.*\.jpg$/)

    const diskPath = path.resolve(UPLOADS_ROOT_DIR, saved[0].publicId)
    const stat = await fs.stat(diskPath)
    assert.equal(stat.size, imageBuffer.length)

    // Path traversal must be rejected
    assert.equal(await deleteStoredImage('../package.json'), false)

    // Legitimate cleanup succeeds
    assert.equal(await deleteStoredImage(saved[0].publicId), true)
    assert.equal(await deleteStoredImage(saved[0].publicId), false)
  })

  it('cleans expired unreferenced uploads while retaining product and order media', async () => {
    const makeFileName = (index) => `prod_${Date.now()}_${index.toString(16).padStart(12, '0')}.png`
    const orphanName = makeFileName(1)
    const productImageName = makeFileName(2)
    const orderImageName = makeFileName(3)
    const filenames = [orphanName, productImageName, orderImageName]
    const uploadsDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sportx-upload-cleanup-'))
    const expiredAt = new Date(Date.now() - ORPHAN_IMAGE_RETENTION_MS - 1000)
    await Promise.all(
      filenames.map(async (filename) => {
        const filePath = path.join(uploadsDir, filename)
        await fs.writeFile(filePath, 'qa')
        await fs.utimes(filePath, expiredAt, expiredAt)
      }),
    )

    const modelWithRows = (rows) => ({
      find() {
        return {
          select() {
            return { lean: async () => rows }
          },
        }
      },
    })

    try {
      const deletedCount = await cleanupOrphanedProductImages({
        now: Date.now() + ORPHAN_IMAGE_RETENTION_MS + 1,
        productModel: modelWithRows([{ images: [{ publicId: `products/${productImageName}` }] }]),
        orderModel: modelWithRows([
          { productSnapshot: { imageUrl: `https://example.test/uploads/products/${orderImageName}` } },
        ]),
        uploadsDir,
        deleteImage: async (publicId) => {
          await fs.unlink(path.join(uploadsDir, path.basename(publicId)))
          return true
        },
      })

      assert.equal(deletedCount, 1)
      assert.equal(
        await fs.access(path.join(uploadsDir, orphanName)).then(
          () => true,
          () => false,
        ),
        false,
      )
      for (const filename of [productImageName, orderImageName]) {
        await fs.access(path.join(uploadsDir, filename))
      }
    } finally {
      await fs.rm(uploadsDir, { recursive: true, force: true })
    }
  })
})

describe('Week 4.3: Express HTTP Pipeline — Categories & Products Routes', () => {
  it('GET /api/products/conditions returns standardized condition grades', async () => {
    const res = await invokeApp(app, { method: 'GET', url: '/api/products/conditions' })
    assert.equal(res.status, 200)
    assert.equal(res.body.success, true)
    assert.equal(res.body.data.conditions.length, PRODUCT_CONDITION_OPTIONS.length)
  })

  it('GET /api/products rejects invalid query parameters with 400 before hitting DB', async () => {
    const res = await invokeApp(app, {
      method: 'GET',
      url: '/api/products?minPrice=5000&maxPrice=1000',
    })
    assert.equal(res.status, 400)
    assert.equal(res.body.success, false)
    assert.match(res.body.message, /minPrice cannot be greater than maxPrice/i)
  })

  it('GET /api/products/:id rejects malformed ObjectId with 400', async () => {
    const res = await invokeApp(app, { method: 'GET', url: '/api/products/not-a-valid-id' })
    assert.equal(res.status, 400)
    assert.match(res.body.message, /Invalid product ID/i)
  })

  it('protects Admin category write routes with 401 when unauthenticated', async () => {
    const resCreate = await invokeApp(app, {
      method: 'POST',
      url: '/api/categories',
      body: { name: 'Hockey' },
    })
    assert.equal(resCreate.status, 401)

    const resDelete = await invokeApp(app, {
      method: 'DELETE',
      url: `/api/categories/${new mongoose.Types.ObjectId()}`,
    })
    assert.equal(resDelete.status, 401)
  })

  it('protects Seller product write, upload, and my-listings routes with 401 when unauthenticated', async () => {
    const resMyListings = await invokeApp(app, { method: 'GET', url: '/api/products/me/listings' })
    assert.equal(resMyListings.status, 401)

    const resUpload = await invokeApp(app, { method: 'POST', url: '/api/products/upload-images' })
    assert.equal(resUpload.status, 401)

    const resCreate = await invokeApp(app, {
      method: 'POST',
      url: '/api/products',
      body: { title: 'Tennis Racket' },
    })
    assert.equal(resCreate.status, 401)

    const resStatus = await invokeApp(app, {
      method: 'PATCH',
      url: `/api/products/${new mongoose.Types.ObjectId()}/status`,
      body: { status: 'sold' },
    })
    assert.equal(resStatus.status, 401)
  })
})
