import assert from 'node:assert/strict'
import http from 'node:http'
import { PassThrough } from 'node:stream'
import { afterEach, describe, it } from 'node:test'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'sportx-test-secret-key-at-least-32-chars'
process.env.NODE_ENV = 'test'

const { default: app } = await import('../src/app.js')
const { User } = await import('../src/models/index.js')
const { signAccessToken, verifyAccessToken } = await import('../src/utils/jwt.js')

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

    if (rawBody) {
      req.push(rawBody)
    }
    req.push(null)
  })
}

const originalFindById = User.findById
const fakeId = () => new mongoose.Types.ObjectId().toString()

function mockUsersById(userMap) {
  User.findById = (id) => {
    const doc = userMap.get(String(id)) || null
    const queryLike = Promise.resolve(doc)
    queryLike.select = () => Promise.resolve(doc)
    return queryLike
  }
}

describe('QA Matrix: Change Password & Endpoint-by-Role Guards', () => {
  afterEach(() => {
    User.findById = originalFindById
  })

  it('requires authentication and validates inputs for PUT /api/auth/change-password', async () => {
    const unauth = await invokeApp(app, {
      method: 'PUT',
      url: '/api/auth/change-password',
      body: { currentPassword: 'OldPassword1', newPassword: 'NewPassword2' },
    })
    assert.equal(unauth.status, 401)

    const buyerId = fakeId()
    const passwordHash = await User.hashPassword('CurrentPass1')
    const buyer = new User({
      _id: buyerId,
      fullName: 'Matrix Buyer',
      email: 'matrix-buyer@example.com',
      passwordHash,
      role: 'buyer',
      accountStatus: 'active',
      tokenVersion: 0,
    })
    let savedCount = 0
    buyer.save = async () => {
      savedCount += 1
      return buyer
    }

    mockUsersById(new Map([[buyerId, buyer]]))
    const token = signAccessToken(buyer)

    const missing = await invokeApp(app, {
      method: 'PUT',
      url: '/api/auth/change-password',
      headers: { Authorization: `Bearer ${token}` },
      body: { currentPassword: 'CurrentPass1' },
    })
    assert.equal(missing.status, 400)

    const weak = await invokeApp(app, {
      method: 'PUT',
      url: '/api/auth/change-password',
      headers: { Authorization: `Bearer ${token}` },
      body: { currentPassword: 'CurrentPass1', newPassword: 'weak' },
    })
    assert.equal(weak.status, 400)

    const same = await invokeApp(app, {
      method: 'PUT',
      url: '/api/auth/change-password',
      headers: { Authorization: `Bearer ${token}` },
      body: { currentPassword: 'CurrentPass1', newPassword: 'CurrentPass1' },
    })
    assert.equal(same.status, 400)

    const wrongCurrent = await invokeApp(app, {
      method: 'PUT',
      url: '/api/auth/change-password',
      headers: { Authorization: `Bearer ${token}` },
      body: { currentPassword: 'WrongPassword1', newPassword: 'NewPassword2' },
    })
    assert.equal(wrongCurrent.status, 401)

    const success = await invokeApp(app, {
      method: 'PUT',
      url: '/api/auth/change-password',
      headers: { Authorization: `Bearer ${token}` },
      body: { currentPassword: 'CurrentPass1', newPassword: 'UpdatedPass9' },
    })
    assert.equal(success.status, 200)
    assert.equal(success.body.success, true)
    assert.equal(savedCount, 1)
    assert.equal(buyer.tokenVersion, 1)
    assert.ok(success.body.data.token)
    assert.equal(verifyAccessToken(success.body.data.token).tv, 1)

    // Old token with tv=0 is now rejected after password rotation
    const staleAttempt = await invokeApp(app, {
      method: 'GET',
      url: '/api/users/me',
      headers: { Authorization: `Bearer ${token}` },
    })
    assert.equal(staleAttempt.status, 401)

    // New token with tv=1 is accepted
    const freshAttempt = await invokeApp(app, {
      method: 'GET',
      url: '/api/users/me',
      headers: { Authorization: `Bearer ${success.body.data.token}` },
    })
    assert.equal(freshAttempt.status, 200)
    assert.equal(freshAttempt.body.data.user.email, 'matrix-buyer@example.com')
  })

  it('enforces guest 401 and buyer/seller 403 across all role-restricted routes', async () => {
    const buyer = new User({
      _id: fakeId(),
      fullName: 'Buyer Account',
      email: 'buyer-matrix@example.com',
      passwordHash: 'hash',
      role: 'buyer',
      accountStatus: 'active',
    })
    const seller = new User({
      _id: fakeId(),
      fullName: 'Seller Account',
      email: 'seller-matrix@example.com',
      passwordHash: 'hash',
      role: 'seller',
      accountStatus: 'active',
    })

    mockUsersById(
      new Map([
        [String(buyer._id), buyer],
        [String(seller._id), seller],
      ]),
    )

    const buyerToken = signAccessToken(buyer)
    const sellerToken = signAccessToken(seller)
    const sampleId = fakeId()

    const sellerOrAdminRoutes = [
      ['GET', '/api/products/me/listings'],
      ['POST', '/api/products/estimate-price'],
      ['POST', '/api/products/classify-image'],
      ['POST', '/api/products/upload-images'],
      ['POST', '/api/products'],
      ['PUT', `/api/products/${sampleId}`],
      ['PATCH', `/api/products/${sampleId}/status`],
      ['DELETE', `/api/products/${sampleId}`],
    ]

    const adminOnlyRoutes = [
      ['POST', '/api/categories'],
      ['PUT', `/api/categories/${sampleId}`],
      ['DELETE', `/api/categories/${sampleId}`],
      ['GET', '/api/admin/overview'],
      ['GET', '/api/admin/analytics'],
      ['GET', '/api/admin/users'],
      ['PATCH', `/api/admin/users/${sampleId}/status`],
      ['PATCH', `/api/admin/users/${sampleId}/role`],
      ['GET', '/api/admin/listings'],
      ['PATCH', `/api/admin/listings/${sampleId}/moderate`],
      ['GET', '/api/admin/reports'],
      ['PATCH', `/api/admin/reports/${sampleId}/resolve`],
    ]

    const authenticatedAnyRoleRoutes = [
      ['POST', '/api/auth/logout-all'],
      ['PUT', '/api/auth/change-password'],
      ['GET', '/api/users/me'],
      ['PUT', '/api/users/me'],
      ['GET', '/api/wishlist'],
      ['GET', `/api/wishlist/check/${sampleId}`],
      ['POST', `/api/wishlist/${sampleId}`],
      ['DELETE', `/api/wishlist/${sampleId}`],
      ['GET', '/api/messages/conversations'],
      ['GET', `/api/messages/conversations/${sampleId}`],
      ['POST', '/api/messages'],
      ['POST', '/api/orders'],
      ['GET', '/api/orders'],
      ['GET', `/api/orders/${sampleId}`],
      ['PATCH', `/api/orders/${sampleId}/status`],
      ['POST', '/api/reviews'],
      ['POST', '/api/reports'],
      ['GET', '/api/reports/me'],
    ]

    // 1. Unauthenticated caller must receive 401 on every protected route
    for (const [method, url] of [
      ...authenticatedAnyRoleRoutes,
      ...sellerOrAdminRoutes,
      ...adminOnlyRoutes,
    ]) {
      const res = await invokeApp(app, { method, url })
      assert.equal(res.status, 401, `Expected 401 for guest on ${method} ${url}`)
    }

    // 2. Buyer must receive 403 on every seller-only and admin-only route
    for (const [method, url] of [...sellerOrAdminRoutes, ...adminOnlyRoutes]) {
      const res = await invokeApp(app, {
        method,
        url,
        headers: { Authorization: `Bearer ${buyerToken}` },
      })
      assert.equal(res.status, 403, `Expected 403 for buyer on ${method} ${url}`)
    }

    // 3. Seller must receive 403 on every admin-only route
    for (const [method, url] of adminOnlyRoutes) {
      const res = await invokeApp(app, {
        method,
        url,
        headers: { Authorization: `Bearer ${sellerToken}` },
      })
      assert.equal(res.status, 403, `Expected 403 for seller on ${method} ${url}`)
    }
  })

  it('passes admin RBAC and rejects malformed IDs/parameters with 400', async () => {
    const admin = new User({
      _id: fakeId(),
      fullName: 'Matrix Admin',
      email: 'admin-matrix@example.com',
      passwordHash: 'hash',
      role: 'admin',
      accountStatus: 'active',
    })
    mockUsersById(new Map([[String(admin._id), admin]]))
    const adminToken = signAccessToken(admin)

    const invalidAdminRequests = [
      ['GET', '/api/admin/analytics?period=invalid', null],
      ['PATCH', '/api/admin/users/bad-id/status', { accountStatus: 'suspended' }],
      ['PATCH', '/api/admin/users/bad-id/role', { role: 'seller' }],
      ['PATCH', '/api/admin/listings/bad-id/moderate', { status: 'flagged' }],
      ['PATCH', '/api/admin/reports/bad-id/resolve', { status: 'resolved', resolutionNote: 'Reviewed' }],
      ['POST', '/api/categories', { name: 'A' }],
      ['PUT', '/api/categories/bad-id', { name: 'Cricket' }],
      ['DELETE', '/api/categories/bad-id', null],
    ]

    for (const [method, url, body] of invalidAdminRequests) {
      const res = await invokeApp(app, {
        method,
        url,
        headers: { Authorization: `Bearer ${adminToken}` },
        body,
      })
      assert.equal(res.status, 400, `Expected 400 for admin on ${method} ${url}`)
    }
  })
})
