import assert from 'node:assert/strict'
import http from 'node:http'
import { PassThrough } from 'node:stream'
import { describe, it } from 'node:test'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'sportx-test-secret-key-at-least-32-chars'
process.env.NODE_ENV = 'test'

const { default: app } = await import('../src/app.js')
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
} = await import('../src/models/index.js')
const { getLastSentAuthEmailForTest, clearLastSentAuthEmailForTest } = await import(
  '../src/services/email.service.js'
)
const { DEFAULT_SPORT_CATEGORIES } = await import('../src/seeds/categories.seed.js')
const { signAccessToken, verifyAccessToken } = await import('../src/utils/jwt.js')
const { requireRole } = await import('../src/middleware/auth.middleware.js')
const { errorHandler, notFoundHandler } = await import('../src/middleware/error.middleware.js')
const { ApiError } = await import('../src/utils/ApiError.js')

const oid = () => new mongoose.Types.ObjectId()

describe('1. Mongoose Models — Schema Validation & Security', () => {
  it('User: hashes & compares passwords and strips passwordHash from JSON', async () => {
    const hash = await User.hashPassword('StrongPass123!')
    assert.notEqual(hash, 'StrongPass123!')

    const user = new User({
      fullName: 'Ali Khan',
      email: 'ALI@EXAMPLE.COM',
      passwordHash: hash,
      role: 'seller',
    })
    await user.validate()

    assert.equal(user.email, 'ali@example.com')
    assert.equal(await user.comparePassword('StrongPass123!'), true)
    assert.equal(await user.comparePassword('WrongPass'), false)

    const serialized = user.toJSON()
    assert.equal('passwordHash' in serialized, false)
    assert.equal('__v' in serialized, false)
  })

  it('User: rejects invalid email and invalid role', async () => {
    const badUser = new User({
      fullName: 'A',
      email: 'not-an-email',
      passwordHash: 'hash',
      role: 'superadmin',
    })
    await assert.rejects(() => badUser.validate(), /ValidationError|validation failed/i)
  })

  it('Category: validates valid sport category and has active/sort index', async () => {
    const cat = new Category({ name: 'Cricket', slug: 'cricket', sortOrder: 1 })
    await cat.validate()
    assert.equal(cat.isActive, true)
    assert.equal(DEFAULT_SPORT_CATEGORIES.length, 10)
  })

  it('Product: validates required fields, enums, and has compound + text indexes', async () => {
    const product = new Product({
      sellerId: oid(),
      categoryId: oid(),
      categorySlug: 'cricket',
      title: 'CA Plus 15000 Cricket Bat',
      description: 'Grade 1 English Willow bat in great condition.',
      brand: 'CA',
      price: 18500,
      condition: 'like_new',
      images: [{ url: 'https://example.com/bat.jpg', isPrimary: true }],
    })
    await product.validate()

    const indexes = Product.schema.indexes()
    const hasTextIndex = indexes.some(([fields]) => fields.title === 'text' && fields.brand === 'text')
    const hasBrowseIndex = indexes.some(
      ([fields]) => fields.status === 1 && fields.categoryId === 1 && fields.price === 1,
    )
    assert.equal(hasTextIndex, true, 'Product should have a weighted text search index')
    assert.equal(hasBrowseIndex, true, 'Product should have a primary browse compound index')

    const badProduct = new Product({ title: 'Hi', price: -50, condition: 'broken' })
    await assert.rejects(() => badProduct.validate())
  })

  it('Wishlist: enforces unique compound index on (userId, productId)', async () => {
    const w = new Wishlist({ userId: oid(), productId: oid() })
    await w.validate()
    const indexes = Wishlist.schema.indexes()
    const hasUniquePair = indexes.some(
      ([fields, opts]) => fields.userId === 1 && fields.productId === 1 && opts.unique === true,
    )
    assert.equal(hasUniquePair, true)
  })

  it('Conversation & Message: validate and define scalable inbox/thread indexes', async () => {
    const convo = new Conversation({ productId: oid(), buyerId: oid(), sellerId: oid() })
    await convo.validate()
    const convoIndexes = Conversation.schema.indexes()
    assert.equal(
      convoIndexes.some(
        ([fields, opts]) =>
          fields.productId === 1 && fields.buyerId === 1 && fields.sellerId === 1 && opts.unique === true,
      ),
      true,
    )

    const msg = new Message({
      conversationId: convo._id,
      senderId: oid(),
      receiverId: oid(),
      productId: oid(),
      messageText: 'Is this bat still available?',
    })
    await msg.validate()
    const msgIndexes = Message.schema.indexes()
    assert.equal(
      msgIndexes.some(([fields]) => fields.conversationId === 1 && fields.createdAt === -1),
      true,
    )
  })

  it('Order: validates productSnapshot, shippingAddress, and v1.0 payment methods', async () => {
    const order = new Order({
      orderNumber: 'SX-20261209-1001',
      buyerId: oid(),
      sellerId: oid(),
      productId: oid(),
      productSnapshot: {
        title: 'Adidas Football',
        price: 4500,
        condition: 'good',
        brand: 'Adidas',
        imageUrl: 'https://example.com/ball.jpg',
      },
      totalAmount: 4500,
      paymentMethod: 'meetup_cash',
      shippingAddress: {
        fullName: 'Usman Tariq',
        phone: '+923001234567',
        city: 'Lahore',
        addressLine: 'Model Town Block C',
      },
    })
    await order.validate()
    assert.equal(order.orderStatus, 'pending')

    const badOrder = new Order({
      orderNumber: 'SX-BAD',
      paymentMethod: 'stripe_card',
    })
    await assert.rejects(() => badOrder.validate())
  })

  it('Review: enforces integer 1–5 rating and unique (orderId, reviewerId) index', async () => {
    const validReview = new Review({
      orderId: oid(),
      reviewerId: oid(),
      reviewedUserId: oid(),
      productId: oid(),
      rating: 5,
      comment: 'Genuine product, smooth meetup!',
    })
    await validReview.validate()

    const fractionalReview = new Review({
      orderId: oid(),
      reviewerId: oid(),
      reviewedUserId: oid(),
      productId: oid(),
      rating: 4.5,
    })
    await assert.rejects(() => fractionalReview.validate())

    const indexes = Review.schema.indexes()
    assert.equal(
      indexes.some(([fields, opts]) => fields.orderId === 1 && fields.reviewerId === 1 && opts.unique === true),
      true,
    )
  })

  it('Report: validates moderation report schema', async () => {
    const report = new Report({
      reporterId: oid(),
      targetType: 'product',
      targetId: oid(),
      reason: 'misleading_condition',
      details: 'Listed as new but visibly damaged.',
    })
    await report.validate()
    assert.equal(report.status, 'open')
  })

  it('UserInteraction: sets implicit feedback weight and defines 180-day TTL index', async () => {
    const event = new UserInteraction({
      userId: oid(),
      productId: oid(),
      categorySlug: 'football',
      eventType: 'order',
      weight: undefined,
    })
    event.weight = undefined
    await event.validate()
    assert.equal(event.weight, 5)

    const indexes = UserInteraction.schema.indexes()
    assert.equal(
      indexes.some(([fields, opts]) => fields.createdAt === 1 && opts.expireAfterSeconds === 15552000),
      true,
    )
  })
})

describe('2. JWT & Middleware Tests', () => {
  it('signs and verifies JWT with sub, role, and tokenVersion', () => {
    const fakeUser = { _id: oid(), role: 'seller', tokenVersion: 2 }
    const token = signAccessToken(fakeUser)
    const decoded = verifyAccessToken(token)

    assert.equal(decoded.sub, fakeUser._id.toString())
    assert.equal(decoded.role, 'seller')
    assert.equal(decoded.tv, 2)

    assert.throws(() => verifyAccessToken(`${token}tampered`))
  })

  it('requireRole enforces RBAC properly', () => {
    const guard = requireRole('admin', 'seller')

    let capturedErr = null
    guard({ user: { role: 'buyer' } }, {}, (err) => {
      capturedErr = err
    })
    assert.equal(capturedErr?.statusCode, 403)

    capturedErr = null
    guard({ user: { role: 'seller' } }, {}, (err) => {
      capturedErr = err
    })
    assert.equal(capturedErr, undefined)
  })

  it('errorHandler maps ApiError, CastError, and duplicate key (11000) cleanly', () => {
    const makeRes = () => {
      const res = { statusCode: 200, body: null }
      res.status = (code) => {
        res.statusCode = code
        return res
      }
      res.json = (payload) => {
        res.body = payload
        return res
      }
      return res
    }

    const res1 = makeRes()
    errorHandler(new ApiError(422, 'Custom error'), {}, res1, () => {})
    assert.equal(res1.statusCode, 422)
    assert.equal(res1.body.message, 'Custom error')

    const res2 = makeRes()
    errorHandler({ code: 11000, keyValue: { email: 'a@b.com' } }, {}, res2, () => {})
    assert.equal(res2.statusCode, 409)
    assert.match(res2.body.message, /email/i)

    const res3 = makeRes()
    notFoundHandler({ method: 'GET', originalUrl: '/api/missing' }, {}, (err) => {
      errorHandler(err, {}, res3, () => {})
    })
    assert.equal(res3.statusCode, 404)
  })
})

function invokeApp(expressApp, { method = 'GET', url = '/', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough()
    socket.remoteAddress = '127.0.0.1'

    const req = new http.IncomingMessage(socket)
    req.method = method
    req.url = url
    req.headers = { host: 'localhost', ...headers }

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

describe('3. Express HTTP API Pipeline Tests (In-Process)', () => {
  it('GET /api/health returns 503 when database is disconnected', async () => {
    const res = await invokeApp(app, { method: 'GET', url: '/api/health' })
    assert.equal(res.status, 503)
    assert.equal(res.body.service, 'sportx-api')
    assert.equal(res.body.status, 'database-disconnected')
  })

  it('GET /api/nonexistent returns 404 JSON', async () => {
    const res = await invokeApp(app, { method: 'GET', url: '/api/nonexistent' })
    assert.equal(res.status, 404)
    assert.equal(res.body.success, false)
  })

  it('POST /api/auth/register rejects missing fields, short password, and admin role', async () => {
    const res1 = await invokeApp(app, {
      method: 'POST',
      url: '/api/auth/register',
      body: { email: 'test@example.com' },
    })
    assert.equal(res1.status, 400)

    const res2 = await invokeApp(app, {
      method: 'POST',
      url: '/api/auth/register',
      body: { fullName: 'Test User', email: 'test@example.com', password: '123' },
    })
    assert.equal(res2.status, 400)

    const res3 = await invokeApp(app, {
      method: 'POST',
      url: '/api/auth/register',
      body: {
        fullName: 'Hacker',
        email: 'hacker@example.com',
        phone: '+92 300 0000000',
        password: 'ValidPassword123',
        role: 'admin',
      },
    })
    assert.equal(res3.status, 400)
    assert.match(res3.body.message, /buyer.*seller/i)

    const resDisposable = await invokeApp(app, {
      method: 'POST',
      url: '/api/auth/register',
      body: {
        fullName: 'Temp User',
        email: 'fake@mailinator.com',
        phone: '+92 300 0000000',
        password: 'ValidPassword123',
      },
    })
    assert.equal(resDisposable.status, 400)

    const resMissingPhone = await invokeApp(app, {
      method: 'POST',
      url: '/api/auth/register',
      body: {
        fullName: 'No Phone User',
        email: 'realplayer@example.com',
        password: 'ValidPassword123',
      },
    })
    assert.equal(resMissingPhone.status, 400)
    assert.match(resMissingPhone.body.message, /phone/i)
  })

  it('POST /api/auth/register sends activation link, /login enforces Email OTP, and /forgot-password resets password', async () => {
    clearLastSentAuthEmailForTest()
    const origFindOne = User.findOne
    const origCreate = User.create
    let storedUser = null

    User.findOne = (query) => {
      const match =
        storedUser &&
        ((query.email && storedUser.email === query.email) ||
          (query.verifyTokenHash && storedUser.verifyTokenHash === query.verifyTokenHash) ||
          (query.resetTokenHash && storedUser.resetTokenHash === query.resetTokenHash))
          ? storedUser
          : null
      const q = Promise.resolve(match)
      q.select = () => Promise.resolve(match)
      return q
    }

    User.create = async (payload) => {
      storedUser = new User({ ...payload, _id: oid() })
      storedUser.save = async () => storedUser
      return storedUser
    }

    try {
      const regRes = await invokeApp(app, {
        method: 'POST',
        url: '/api/auth/register',
        body: {
          fullName: 'Bilal Ahmed',
          email: 'bilal@sportx.test',
          phone: '+92 321 5556677',
          password: 'StrongPassword1',
          role: 'buyer',
        },
      })
      assert.equal(regRes.status, 201)
      assert.equal(regRes.body.data.requiresEmailVerification, true)
      assert.equal(regRes.body.data.token, undefined)
      assert.equal(storedUser.isEmailVerified, false)

      const sentReg = getLastSentAuthEmailForTest()
      assert.ok(sentReg && sentReg.verifyToken && sentReg.verifyToken.length >= 24)
      assert.match(sentReg.actionUrl, /#\/verify-email\?token=/)

      const unverifiedLogin = await invokeApp(app, {
        method: 'POST',
        url: '/api/auth/login',
        body: { email: 'bilal@sportx.test', password: 'StrongPassword1' },
      })
      assert.equal(unverifiedLogin.status, 403)
      assert.equal(unverifiedLogin.body.details.code, 'EMAIL_NOT_VERIFIED')

      const verifyRes = await invokeApp(app, {
        method: 'POST',
        url: '/api/auth/verify-email',
        body: { token: sentReg.verifyToken },
      })
      assert.equal(verifyRes.status, 200)
      assert.ok(verifyRes.body.data.token)
      assert.equal(storedUser.isEmailVerified, true)

      const loginRes = await invokeApp(app, {
        method: 'POST',
        url: '/api/auth/login',
        body: { email: 'bilal@sportx.test', password: 'StrongPassword1' },
      })
      assert.equal(loginRes.status, 200)
      assert.equal(loginRes.body.data.requiresOtp, true)
      assert.equal(loginRes.body.data.purpose, 'login')
      assert.equal(loginRes.body.data.token, undefined)

      const sentLogin = getLastSentAuthEmailForTest()
      assert.ok(sentLogin && /^\d{6}$/.test(sentLogin.otp))

      const wrongOtp = await invokeApp(app, {
        method: 'POST',
        url: '/api/auth/verify-otp',
        body: { email: 'bilal@sportx.test', otp: sentLogin.otp === '000000' ? '111111' : '000000' },
      })
      assert.equal(wrongOtp.status, 401)
      assert.match(wrongOtp.body.message, /4 attempts left/i)

      const finishLogin = await invokeApp(app, {
        method: 'POST',
        url: '/api/auth/verify-otp',
        body: { email: 'bilal@sportx.test', otp: sentLogin.otp, rememberMe: true },
      })
      assert.equal(finishLogin.status, 200)
      assert.ok(finishLogin.body.data.token)
      assert.ok(finishLogin.body.data.trustedDeviceToken)
      const rememberedPayload = verifyAccessToken(finishLogin.body.data.token)
      assert.ok(rememberedPayload.exp - rememberedPayload.iat >= 29 * 86400)

      clearLastSentAuthEmailForTest()
      const rememberedLogin = await invokeApp(app, {
        method: 'POST',
        url: '/api/auth/login',
        body: {
          email: 'bilal@sportx.test',
          password: 'StrongPassword1',
          rememberMe: true,
          trustedDeviceToken: finishLogin.body.data.trustedDeviceToken,
        },
      })
      assert.equal(rememberedLogin.status, 200)
      assert.equal(rememberedLogin.body.data.trustedDevice, true)
      assert.equal(rememberedLogin.body.data.requiresOtp, undefined)
      assert.ok(rememberedLogin.body.data.token)
      assert.equal(getLastSentAuthEmailForTest(), null)

      const prevTokenVersion = storedUser.tokenVersion
      const forgotUnknown = await invokeApp(app, {
        method: 'POST',
        url: '/api/auth/forgot-password',
        body: { email: 'nobody@sportx.test' },
      })
      assert.equal(forgotUnknown.status, 200)

      const forgotRes = await invokeApp(app, {
        method: 'POST',
        url: '/api/auth/forgot-password',
        body: { email: 'bilal@sportx.test' },
      })
      assert.equal(forgotRes.status, 200)
      const sentReset = getLastSentAuthEmailForTest()
      assert.equal(sentReset.purpose, 'reset')
      assert.ok(/^\d{6}$/.test(sentReset.otp) && sentReset.resetToken)

      const resetRes = await invokeApp(app, {
        method: 'POST',
        url: '/api/auth/reset-password',
        body: {
          email: 'bilal@sportx.test',
          otp: sentReset.otp,
          newPassword: 'BetterPassword2',
        },
      })
      assert.equal(resetRes.status, 200)
      assert.equal(storedUser.tokenVersion, prevTokenVersion + 1)
      assert.equal(storedUser.trustedDevices.length, 0)
      assert.equal(await storedUser.comparePassword('BetterPassword2'), true)
    } finally {
      User.findOne = origFindOne
      User.create = origCreate
    }
  })

  it('sendAuthEmail supports Brevo and Resend with automatic provider fallback', async () => {
    const origFetch = globalThis.fetch
    const origBrevo = process.env.BREVO_API_KEY
    const origResend = process.env.RESEND_API_KEY
    const origProvider = process.env.EMAIL_PROVIDER
    const calls = []

    process.env.BREVO_API_KEY = 'xkeysib-test-key'
    process.env.RESEND_API_KEY = 're_test_key'
    process.env.EMAIL_PROVIDER = 'brevo'

    globalThis.fetch = async (url) => {
      calls.push(String(url))
      if (String(url).includes('brevo.com')) {
        return new Response('rate limit', { status: 429 })
      }
      return new Response(JSON.stringify({ id: 'resend-ok' }), { status: 200 })
    }

    try {
      const { sendAuthEmail } = await import('../src/services/email.service.js')
      const result = await sendAuthEmail({
        to: 'fallback@sportx.test',
        fullName: 'Fallback Tester',
        otp: '654321',
        purpose: 'login',
      })
      assert.equal(result.delivered, true)
      assert.equal(result.provider, 'resend')
      assert.equal(calls.length, 2)
      assert.match(calls[0], /brevo\.com/)
      assert.match(calls[1], /resend\.com/)
    } finally {
      globalThis.fetch = origFetch
      if (origBrevo === undefined) delete process.env.BREVO_API_KEY
      else process.env.BREVO_API_KEY = origBrevo
      if (origResend === undefined) delete process.env.RESEND_API_KEY
      else process.env.RESEND_API_KEY = origResend
      if (origProvider === undefined) delete process.env.EMAIL_PROVIDER
      else process.env.EMAIL_PROVIDER = origProvider
    }
  })

  it('blocks self-service /forgot-password and /reset-password for admin accounts', async () => {
    clearLastSentAuthEmailForTest()
    const origFindOne = User.findOne
    const adminPasswordHash = await User.hashPassword('AdminStrong123')
    const adminUser = new User({
      _id: oid(),
      fullName: 'Root Admin',
      email: 'admin@sportx.test',
      phone: '+92 300 0000001',
      passwordHash: adminPasswordHash,
      role: 'admin',
      accountStatus: 'active',
      isEmailVerified: true,
    })
    adminUser.save = async () => adminUser

    User.findOne = () => {
      const q = Promise.resolve(adminUser)
      q.select = () => Promise.resolve(adminUser)
      return q
    }

    try {
      const forgotAdminRes = await invokeApp(app, {
        method: 'POST',
        url: '/api/auth/forgot-password',
        body: { email: 'admin@sportx.test' },
      })
      assert.equal(forgotAdminRes.status, 200)
      assert.equal(getLastSentAuthEmailForTest(), null)
      assert.equal(adminUser.resetOtpHash, '')
      assert.equal(adminUser.resetTokenHash, '')

      const resetOtpRes = await invokeApp(app, {
        method: 'POST',
        url: '/api/auth/reset-password',
        body: {
          email: 'admin@sportx.test',
          otp: '123456',
          newPassword: 'HackedPassword1',
        },
      })
      assert.equal(resetOtpRes.status, 403)
      assert.match(resetOtpRes.body.message, /administrator/i)
      assert.equal(await adminUser.comparePassword('AdminStrong123'), true)

      const resetTokenRes = await invokeApp(app, {
        method: 'POST',
        url: '/api/auth/reset-password',
        body: {
          token: 'some-admin-reset-token-attempt',
          newPassword: 'HackedPassword1',
        },
      })
      assert.equal(resetTokenRes.status, 403)
      assert.equal(await adminUser.comparePassword('AdminStrong123'), true)
    } finally {
      User.findOne = origFindOne
    }
  })

  it('POST /api/auth/login rejects missing credentials with 400', async () => {
    const res = await invokeApp(app, {
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'only@email.com' },
    })
    assert.equal(res.status, 400)
  })

  it('GET /api/users/me rejects unauthenticated or invalid Bearer tokens with 401', async () => {
    const resNoToken = await invokeApp(app, { method: 'GET', url: '/api/users/me' })
    assert.equal(resNoToken.status, 401)

    const resBadToken = await invokeApp(app, {
      method: 'GET',
      url: '/api/users/me',
      headers: { authorization: 'Bearer invalid.jwt.token' },
    })
    assert.equal(resBadToken.status, 401)
  })

  it('collects live API latency telemetry, parses devices, filters featured listings, and guards admin/notification routes', async () => {
    const { clearTelemetryForTest, getSystemAuditSnapshot } = await import(
      '../src/services/telemetry.service.js'
    )
    const { parseDeviceSummary } = await import('../src/services/activity.service.js')
    const { buildProductBrowseQuery } = await import('../src/utils/productQuery.js')

    clearTelemetryForTest()
    await invokeApp(app, { method: 'GET', url: '/api/products/conditions' })
    await invokeApp(app, { method: 'GET', url: '/api/nonexistent-telemetry-check' })

    const snapshot = await getSystemAuditSnapshot()
    assert.ok(snapshot.api.totalSamples >= 2)
    assert.ok(snapshot.api.avgLatencyMs >= 0)
    assert.ok(snapshot.api.p95LatencyMs >= 0)
    assert.ok(snapshot.runtime.uptimeSeconds >= 0)
    assert.equal(snapshot.dependencies.database.status, 'disconnected')

    assert.equal(
      parseDeviceSummary('Mozilla/5.0 (Windows NT 10.0) Chrome/130.0.0.0 Safari/537.36'),
      'Chrome on Windows',
    )
    assert.equal(parseDeviceSummary('Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile'), 'Chrome on Android')

    const featuredQuery = buildProductBrowseQuery({ featured: 'true', sort: 'featured' })
    assert.equal(featuredQuery.filter.isFeatured, true)
    assert.deepEqual(featuredQuery.sort, { isFeatured: -1, featuredAt: -1, createdAt: -1 })

    const unauthNotif = await invokeApp(app, { method: 'GET', url: '/api/notifications' })
    assert.equal(unauthNotif.status, 401)
    const unauthAudit = await invokeApp(app, { method: 'GET', url: '/api/admin/system-audit' })
    assert.equal(unauthAudit.status, 401)
    const unauthLoginLogs = await invokeApp(app, { method: 'GET', url: '/api/admin/login-logs' })
    assert.equal(unauthLoginLogs.status, 401)
    const unauthUserHistory = await invokeApp(app, { method: 'GET', url: '/api/users/me/login-history' })
    assert.equal(unauthUserHistory.status, 401)

    const buyer = new User({
      _id: oid(),
      fullName: 'Buyer Guard',
      email: 'buyer-guard@sportx.test',
      passwordHash: 'hash',
      role: 'buyer',
      accountStatus: 'active',
    })
    const origFindById = User.findById
    User.findById = () => {
      const q = Promise.resolve(buyer)
      q.select = () => Promise.resolve(buyer)
      return q
    }
    try {
      const buyerToken = signAccessToken(buyer)
      const forbiddenAudit = await invokeApp(app, {
        method: 'GET',
        url: '/api/admin/system-audit',
        headers: { authorization: `Bearer ${buyerToken}` },
      })
      assert.equal(forbiddenAudit.status, 403)

      const forbiddenFeature = await invokeApp(app, {
        method: 'PATCH',
        url: `/api/admin/listings/${oid()}/feature`,
        headers: { authorization: `Bearer ${buyerToken}` },
        body: { isFeatured: true },
      })
      assert.equal(forbiddenFeature.status, 403)
    } finally {
      User.findById = origFindById
    }
  })
})
