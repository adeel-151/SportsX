import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { KEEP_ALIVE_INTERVAL_MS, startRenderKeepAlive } from '../src/utils/renderKeepAlive.js'

describe('Render keep-alive', () => {
  it('pings the public health endpoint every ten minutes without holding the process open', async () => {
    let ping
    let interval
    let unrefCalled = false
    let requestedUrl
    const timer = {
      unref() {
        unrefCalled = true
      },
    }

    const result = startRenderKeepAlive({
      baseUrl: 'https://sportsx-8dvv.onrender.com',
      fetchImpl: async (url) => {
        requestedUrl = url
        return { ok: true, status: 200 }
      },
      setIntervalImpl: (callback, intervalMs) => {
        ping = callback
        interval = intervalMs
        return timer
      },
      logger: { error: assert.fail, info() {} },
    })

    assert.equal(result, timer)
    assert.equal(interval, 10 * 60 * 1000)
    assert.equal(interval, KEEP_ALIVE_INTERVAL_MS)
    assert.equal(unrefCalled, true)

    await ping()

    assert.equal(requestedUrl, 'https://sportsx-8dvv.onrender.com/api/health')
  })

  it('does not schedule a ping when Render has not supplied a public URL', () => {
    let scheduled = false

    const result = startRenderKeepAlive({
      baseUrl: '',
      setIntervalImpl: () => {
        scheduled = true
      },
    })

    assert.equal(result, null)
    assert.equal(scheduled, false)
  })

  it('logs non-successful health responses', async () => {
    let ping
    const errors = []

    startRenderKeepAlive({
      baseUrl: 'https://sportsx-8dvv.onrender.com',
      fetchImpl: async () => ({ ok: false, status: 503 }),
      setIntervalImpl: (callback) => {
        ping = callback
        return { unref() {} }
      },
      logger: { error: (message) => errors.push(message), info() {} },
    })

    await ping()

    assert.deepEqual(errors, ['Render keep-alive health request returned HTTP 503.'])
  })

  it('also pings the AI service /health endpoint when aiServiceUrl is configured', async () => {
    let ping
    const visited = []

    startRenderKeepAlive({
      baseUrl: 'https://sportsx-8dvv.onrender.com',
      aiServiceUrl: 'https://sportx-ai.onrender.com',
      fetchImpl: async (url) => {
        visited.push(url)
        return { ok: true, status: 200 }
      },
      setIntervalImpl: (callback) => {
        ping = callback
        return { unref() {} }
      },
      logger: { error: assert.fail, info() {} },
    })

    await ping()

    assert.deepEqual(visited, [
      'https://sportsx-8dvv.onrender.com/api/health',
      'https://sportx-ai.onrender.com/health',
    ])
  })
})
