import http from 'node:http'
import dotenv from 'dotenv'
import app from './app.js'
import { connectDatabase, disconnectDatabase } from './config/db.js'
import { closeSocketServer, initSocketServer } from './services/socket.service.js'
import { cleanupOrphanedProductImages } from './services/storage.service.js'
import { startRenderKeepAlive } from './utils/renderKeepAlive.js'

dotenv.config({ path: new URL('../.env', import.meta.url) })

const port = Number(process.env.PORT) || 5000
const configuredFrontendOrigin = process.env.FRONTEND_ORIGIN?.trim().replace(/\/+$/, '')
const frontendOrigin = configuredFrontendOrigin || 'http://localhost:5173'
const uploadCleanupIntervalMs = 24 * 60 * 60 * 1000
let uploadCleanupTimer
let keepAliveTimer

const server = http.createServer(app)
initSocketServer(server, { corsOrigin: frontendOrigin })

server.listen(port, () => {
  console.log(`SportX API + Socket.IO listening on http://localhost:${port}`)
  keepAliveTimer = startRenderKeepAlive()
  if (keepAliveTimer) {
    console.log('Render keep-alive health requests scheduled every 10 minutes.')
  }

  connectDatabase()
    .then(() => {
      console.log('MongoDB connected successfully.')
      const cleanupUploads = () => {
        cleanupOrphanedProductImages()
          .then((deletedCount) => {
            if (deletedCount > 0) {
              console.log(`Removed ${deletedCount} expired orphaned product image(s).`)
            }
          })
          .catch((error) => {
            console.error('Could not clean orphaned product images:', error.message)
          })
      }

      cleanupUploads()
      uploadCleanupTimer = setInterval(cleanupUploads, uploadCleanupIntervalMs)
      uploadCleanupTimer.unref()
    })
    .catch((error) => {
      console.error('Could not connect to MongoDB:', error.message)
    })
})

async function shutdown(signal) {
  console.log(`\n${signal} received. Shutting down SportX API gracefully...`)
  clearInterval(uploadCleanupTimer)
  clearInterval(keepAliveTimer)
  await closeSocketServer().catch(() => {})
  server.close(async () => {
    await disconnectDatabase()
    process.exit(0)
  })
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
