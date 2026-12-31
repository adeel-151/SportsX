export const KEEP_ALIVE_INTERVAL_MS = 10 * 60 * 1000
const KEEP_ALIVE_TIMEOUT_MS = 10_000

export function startRenderKeepAlive({
  baseUrl = process.env.RENDER_EXTERNAL_URL,
  aiServiceUrl = process.env.AI_SERVICE_URL,
  fetchImpl = globalThis.fetch,
  setIntervalImpl = setInterval,
  logger = console,
} = {}) {
  if (!baseUrl) {
    return null
  }

  if (typeof fetchImpl !== 'function') {
    throw new Error('A fetch implementation is required to start the Render keep-alive.')
  }

  const healthUrl = new URL('/api/health', baseUrl).toString()
  const cleanAiBase = String(aiServiceUrl || '').trim()
  const aiHealthUrl = cleanAiBase ? new URL('/health', cleanAiBase).toString() : ''

  const timer = setIntervalImpl(async () => {
    try {
      const response = await fetchImpl(healthUrl, {
        signal: AbortSignal.timeout(KEEP_ALIVE_TIMEOUT_MS),
      })

      if (!response.ok) {
        logger.error(`Render keep-alive health request returned HTTP ${response.status}.`)
      } else {
        logger.info('Render keep-alive health request succeeded.')
      }
    } catch (error) {
      logger.error('Render keep-alive health request failed:', error)
    }

    if (aiHealthUrl) {
      try {
        const aiRes = await fetchImpl(aiHealthUrl, {
          signal: AbortSignal.timeout(KEEP_ALIVE_TIMEOUT_MS),
        })
        if (!aiRes.ok) {
          logger.error(`Render keep-alive AI health request returned HTTP ${aiRes.status}.`)
        }
      } catch (error) {
        logger.error('Render keep-alive AI health request failed:', error)
      }
    }
  }, KEEP_ALIVE_INTERVAL_MS)

  timer.unref?.()
  return timer
}
