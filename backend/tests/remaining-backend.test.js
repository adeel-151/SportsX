import assert from 'node:assert/strict'
import http from 'node:http'
import { PassThrough } from 'node:stream'
import { describe, it } from 'node:test'
import mongoose from 'mongoose'

process.env.JWT_SECRET = process.env.JWT_SECRET || 'sportx-test-secret-key-at-least-32-chars'
process.env.NODE_ENV = 'test'

const { default: app } = await import('../src/app.js')
const {
  generateOrderNumber,
  validateOrderTransition,
} = await import('../src/utils/orderWorkflow.js')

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

const oid = () => new mongoose.Types.ObjectId().toString()

describe('Remaining Backend 1: Order State Machine & Number Generator', () => {
  it('generates SX-YYYYMMDD-XXXXXX formatted order numbers', () => {
    const orderNum = generateOrderNumber(new Date('2026-12-10T10:00:00Z'))
    assert.match(orderNum, /^SX-20261210-\d{6}$/)
  })

  it('allows valid state transitions with proper stock/sold flags', () => {
    const confirm = validateOrderTransition({
      currentStatus: 'pending',
      nextStatus: 'confirmed',
      actorRole: 'seller',
    })
    assert.equal(confirm.allowed, true)
    assert.equal(confirm.shouldRestoreStock, false)

    const complete = validateOrderTransition({
      currentStatus: 'confirmed',
      nextStatus: 'completed',
      actorRole: 'buyer',
    })
    assert.equal(complete.shouldMarkSoldIfOutOfStock, true)

    const cancel = validateOrderTransition({
      currentStatus: 'confirmed',
      nextStatus: 'cancelled',
      actorRole: 'buyer',
    })
    assert.equal(cancel.shouldRestoreStock, true)
  })

  it('blocks unauthorized buyer confirmation and terminal state transitions', () => {
    assert.throws(
      () =>
        validateOrderTransition({
          currentStatus: 'pending',
          nextStatus: 'confirmed',
          actorRole: 'buyer',
        }),
      (err) => err.statusCode === 403,
    )

    assert.throws(
      () =>
        validateOrderTransition({
          currentStatus: 'pending',
          nextStatus: 'completed',
          actorRole: 'seller',
        }),
      (err) => err.statusCode === 400,
    )

    assert.throws(
      () =>
        validateOrderTransition({
          currentStatus: 'completed',
          nextStatus: 'cancelled',
          actorRole: 'admin',
        }),
      (err) => err.statusCode === 400,
    )

    assert.throws(
      () =>
        validateOrderTransition({
          currentStatus: 'cancelled',
          nextStatus: 'pending',
          actorRole: 'admin',
        }),
      (err) => err.statusCode === 400,
    )
  })
})

describe('Remaining Backend 2: Express HTTP Pipeline — Auth, RBAC & Validation Guards', () => {
  it('protects /api/wishlist endpoints with 401 when unauthenticated', async () => {
    const r1 = await invokeApp(app, { method: 'GET', url: '/api/wishlist' })
    const r2 = await invokeApp(app, { method: 'POST', url: `/api/wishlist/${oid()}` })
    const r3 = await invokeApp(app, { method: 'DELETE', url: `/api/wishlist/${oid()}` })
    assert.equal(r1.status, 401)
    assert.equal(r2.status, 401)
    assert.equal(r3.status, 401)
  })

  it('protects /api/messages endpoints with 401 when unauthenticated', async () => {
    const r1 = await invokeApp(app, { method: 'GET', url: '/api/messages/conversations' })
    const r2 = await invokeApp(app, {
      method: 'POST',
      url: '/api/messages',
      body: { productId: oid(), messageText: 'Hi' },
    })
    assert.equal(r1.status, 401)
    assert.equal(r2.status, 401)
  })

  it('protects /api/orders endpoints with 401 when unauthenticated', async () => {
    const r1 = await invokeApp(app, { method: 'POST', url: '/api/orders', body: {} })
    const r2 = await invokeApp(app, { method: 'GET', url: '/api/orders' })
    const r3 = await invokeApp(app, {
      method: 'PATCH',
      url: `/api/orders/${oid()}/status`,
      body: { status: 'confirmed' },
    })
    assert.equal(r1.status, 401)
    assert.equal(r2.status, 401)
    assert.equal(r3.status, 401)
  })

  it('validates public /api/reviews ObjectId params and protects POST /api/reviews', async () => {
    const badProduct = await invokeApp(app, { method: 'GET', url: '/api/reviews/product/bad-id' })
    const badUser = await invokeApp(app, { method: 'GET', url: '/api/reviews/user/bad-id' })
    const unauthPost = await invokeApp(app, {
      method: 'POST',
      url: '/api/reviews',
      body: { orderId: oid(), rating: 5 },
    })
    assert.equal(badProduct.status, 400)
    assert.equal(badUser.status, 400)
    assert.equal(unauthPost.status, 401)
  })

  it('protects /api/reports and /api/admin endpoints with 401 when unauthenticated', async () => {
    const r1 = await invokeApp(app, { method: 'POST', url: '/api/reports', body: {} })
    const r2 = await invokeApp(app, { method: 'GET', url: '/api/reports/me' })
    const r3 = await invokeApp(app, { method: 'GET', url: '/api/admin/overview' })
    const r4 = await invokeApp(app, { method: 'GET', url: '/api/admin/analytics' })
    const r5 = await invokeApp(app, { method: 'GET', url: '/api/admin/users' })
    const r6 = await invokeApp(app, { method: 'PATCH', url: `/api/admin/listings/${oid()}/moderate` })
    const r7 = await invokeApp(app, { method: 'PATCH', url: `/api/admin/reports/${oid()}/resolve` })

    assert.equal(r1.status, 401)
    assert.equal(r2.status, 401)
    assert.equal(r3.status, 401)
    assert.equal(r4.status, 401)
    assert.equal(r5.status, 401)
    assert.equal(r6.status, 401)
    assert.equal(r7.status, 401)
  })
})
