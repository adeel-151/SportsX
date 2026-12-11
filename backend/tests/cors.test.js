import assert from 'node:assert/strict'
import { once } from 'node:events'
import { describe, it } from 'node:test'

process.env.FRONTEND_ORIGIN = 'https://sports-x-five.vercel.app/'

const { default: app } = await import('../src/app.js')

describe('CORS configuration', () => {
  it('normalizes a trailing slash from the configured frontend origin', async () => {
    const server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')

    try {
      const { port } = server.address()
      const response = await fetch(`http://127.0.0.1:${port}/api/auth/login`, {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://sports-x-five.vercel.app',
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'content-type',
        },
      })

      assert.equal(response.status, 204)
      assert.equal(
        response.headers.get('access-control-allow-origin'),
        'https://sports-x-five.vercel.app',
      )
    } finally {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      })
    }
  })
})
