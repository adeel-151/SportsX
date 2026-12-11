import dotenv from 'dotenv'
import app from './app.js'
import { connectDatabase, disconnectDatabase } from './config/db.js'

dotenv.config({ path: new URL('../.env', import.meta.url) })

const port = Number(process.env.PORT) || 5000

const server = app.listen(port, () => {
  console.log(`SportX API listening on http://localhost:${port}`)

  connectDatabase()
    .then(() => {
      console.log('MongoDB connected successfully.')
    })
    .catch((error) => {
      console.error('Could not connect to MongoDB:', error.message)
    })
})

async function shutdown(signal) {
  console.log(`\n${signal} received. Shutting down SportX API gracefully...`)
  server.close(async () => {
    await disconnectDatabase()
    process.exit(0)
  })
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
