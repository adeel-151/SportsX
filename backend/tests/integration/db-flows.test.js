import assert from 'node:assert/strict'
import http from 'node:http'
import { PassThrough } from 'node:stream'
import { after, before, beforeEach, describe, it } from 'node:test'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'sportx-ci-integration-secret-at-least-32-chars'
process.env.NODE_ENV = 'test'

const { default: app } = await import('../../src/app.js')
const { connectDatabase, disconnectDatabase } = await import('../../src/config/db.js')
const { getLastSentAuthEmailForTest } = await import('../../src/services/email.service.js')
const {
  Category,
  Conversation,
  Message,
  Order,
  Product,
  Report,
  Review,
  User,
  UserInteraction,
  Wishlist,
} = await import('../../src/models/index.js')

const TEST_URI = (process.env.TEST_MONGODB_URI || '').trim()

function isSafeIsolatedTestUri(uri) {
  if (!uri) return false
  return /127\.0\.0\.1|localhost/.test(uri) && /test|ci/i.test(uri)
}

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

async function clearAllCollections() {
  await Promise.all([
    User.deleteMany({}),
    Category.deleteMany({}),
    Product.deleteMany({}),
    Wishlist.deleteMany({}),
    Conversation.deleteMany({}),
    Message.deleteMany({}),
    Order.deleteMany({}),
    Review.deleteMany({}),
    Report.deleteMany({}),
    UserInteraction.deleteMany({}),
  ])
}

const skipReason = isSafeIsolatedTestUri(TEST_URI)
  ? false
  : 'Set TEST_MONGODB_URI pointing to an isolated local/test replica-set MongoDB instance'

describe('MongoDB Replica-Set Integration Flows (AUTO-DB)', { skip: skipReason }, () => {
  before(async () => {
    await connectDatabase(TEST_URI)
    await Promise.all([Product.syncIndexes(), User.syncIndexes(), Wishlist.syncIndexes()])
  })

  beforeEach(async () => {
    await clearAllCollections()
  })

  after(async () => {
    if (mongoose.connection.readyState === 1) {
      await clearAllCollections()
    }
    await disconnectDatabase()
  })

  it('executes full catalog, city filter, AI price guide, personalized recs, atomic order transactions, and password rotation', async () => {
    // 1. Seed admin + register seller & buyer with mandatory email OTP verification
    const adminRes = await invokeApp(app, {
      method: 'POST',
      url: '/api/auth/register',
      body: {
        fullName: 'Integration Seller',
        email: 'seller-int@example.com',
        phone: '+92 300 1112233',
        password: 'StrongPassword1',
        role: 'seller',
        location: { city: 'Lahore' },
      },
    })
    assert.equal(adminRes.status, 201)
    assert.equal(adminRes.body.data.requiresEmailVerification, true)
    const sellerVerifyToken = getLastSentAuthEmailForTest().verifyToken
    const sellerVerify = await invokeApp(app, {
      method: 'POST',
      url: '/api/auth/verify-email',
      body: { token: sellerVerifyToken },
    })
    assert.equal(sellerVerify.status, 200)
    const sellerToken = sellerVerify.body.data.token

    const buyerReg = await invokeApp(app, {
      method: 'POST',
      url: '/api/auth/register',
      body: {
        fullName: 'Integration Buyer',
        email: 'buyer-int@example.com',
        phone: '+92 300 4445566',
        password: 'StrongPassword1',
        role: 'buyer',
        location: { city: 'Lahore' },
      },
    })
    assert.equal(buyerReg.status, 201)
    assert.equal(buyerReg.body.data.requiresEmailVerification, true)
    const buyerVerifyToken = getLastSentAuthEmailForTest().verifyToken
    const buyerVerify = await invokeApp(app, {
      method: 'POST',
      url: '/api/auth/verify-email',
      body: { token: buyerVerifyToken },
    })
    assert.equal(buyerVerify.status, 200)
    let buyerToken = buyerVerify.body.data.token

    // Promote a test category directly so we test Seller -> Buyer -> Order transactions cleanly
    const cricketCategory = await Category.create({
      name: 'Cricket',
      slug: 'cricket',
      icon: 'cricket',
      sortOrder: 1,
      isActive: true,
    })

    // 2. Create two active Cricket listings in Lahore so AI price estimation has >= 2 comparables
    const p1Res = await invokeApp(app, {
      method: 'POST',
      url: '/api/products',
      headers: { Authorization: `Bearer ${sellerToken}` },
      body: {
        categoryId: cricketCategory._id.toString(),
        title: 'CA Plus 15000 English Willow Cricket Bat',
        description: 'Match-ready willow bat with fresh toe guard and grip.',
        brand: 'CA',
        price: 20000,
        condition: 'good',
        quantity: 2,
        location: { city: 'Lahore', area: 'Gulberg' },
      },
    })
    assert.equal(p1Res.status, 201)
    const batId = p1Res.body.data.product._id

    const p2Res = await invokeApp(app, {
      method: 'POST',
      url: '/api/products',
      headers: { Authorization: `Bearer ${sellerToken}` },
      body: {
        categoryId: cricketCategory._id.toString(),
        title: 'Gray-Nicolls Match Cricket Bat',
        description: 'Clean sweet spot and balanced pickup.',
        brand: 'Gray-Nicolls',
        price: 26000,
        condition: 'like_new',
        quantity: 1,
        location: { city: 'Karachi', area: 'Clifton' },
      },
    })
    assert.equal(p2Res.status, 201)

    // 3. City filter works natively on GET /api/products
    const cityBrowse = await invokeApp(app, {
      method: 'GET',
      url: '/api/products?category=cricket&city=Lahore',
    })
    assert.equal(cityBrowse.status, 200)
    assert.equal(cityBrowse.body.data.products.length, 1)
    assert.equal(cityBrowse.body.data.products[0]._id, batId)

    // 4. Seller AI price estimate against real DB comparables
    const estRes = await invokeApp(app, {
      method: 'POST',
      url: '/api/products/estimate-price',
      headers: { Authorization: `Bearer ${sellerToken}` },
      body: {
        categoryId: cricketCategory._id.toString(),
        condition: 'good',
        brand: 'CA',
        title: 'Cricket Bat',
      },
    })
    assert.equal(estRes.status, 200)
    assert.equal(estRes.body.data.estimate.hasEstimate, true)
    assert.ok(estRes.body.data.estimate.suggestedPrice > 10000)

    // 5. Buyer views bat & gets similar gear + recommendations
    const viewRes = await invokeApp(app, {
      method: 'GET',
      url: `/api/products/${batId}`,
      headers: { Authorization: `Bearer ${buyerToken}` },
    })
    assert.equal(viewRes.status, 200)

    const similarRes = await invokeApp(app, {
      method: 'GET',
      url: `/api/products/${batId}/similar`,
    })
    assert.equal(similarRes.status, 200)
    assert.equal(similarRes.body.data.products.length, 1)

    // 6. Atomic order placement decrements stock, and cancellation restores stock
    const orderRes = await invokeApp(app, {
      method: 'POST',
      url: '/api/orders',
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: {
        productId: batId,
        quantity: 1,
        paymentMethod: 'meetup_cash',
        shippingAddress: {
          fullName: 'Integration Buyer',
          phone: '+92 300 1234567',
          city: 'Lahore',
          addressLine: 'Liberty Market Gate 2',
        },
      },
    })
    assert.equal(orderRes.status, 201)
    const orderId = orderRes.body.data.order._id

    const afterOrderProduct = await Product.findById(batId).lean()
    assert.equal(afterOrderProduct.quantity, 1)

    const cancelRes = await invokeApp(app, {
      method: 'PATCH',
      url: `/api/orders/${orderId}/status`,
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: { status: 'cancelled', note: 'Testing rollback' },
    })
    assert.equal(cancelRes.status, 200)
    const afterCancelProduct = await Product.findById(batId).lean()
    assert.equal(afterCancelProduct.quantity, 2)

    // 7. Password change increments tokenVersion in MongoDB and invalidates prior JWT
    const pwRes = await invokeApp(app, {
      method: 'PUT',
      url: '/api/auth/change-password',
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: {
        currentPassword: 'StrongPassword1',
        newPassword: 'BetterPassword2',
      },
    })
    assert.equal(pwRes.status, 200)
    const rotatedToken = pwRes.body.data.token

    const staleAttempt = await invokeApp(app, {
      method: 'GET',
      url: '/api/users/me',
      headers: { Authorization: `Bearer ${buyerToken}` },
    })
    assert.equal(staleAttempt.status, 401)

    const freshAttempt = await invokeApp(app, {
      method: 'GET',
      url: '/api/users/me',
      headers: { Authorization: `Bearer ${rotatedToken}` },
    })
    assert.equal(freshAttempt.status, 200)
  })
})
