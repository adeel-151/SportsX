import cors from 'cors'
import dotenv from 'dotenv'
import express from 'express'
import helmet from 'helmet'
import mongoose from 'mongoose'

dotenv.config()

const app = express()
const port = Number(process.env.PORT) || 5000

app.use(helmet())
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173' }))
app.use(express.json())

app.get('/api/health', (_request, response) => {
  const databaseConnected = mongoose.connection.readyState === 1
  response.status(databaseConnected ? 200 : 503).json({
    service: 'sportx-api',
    status: databaseConnected ? 'ok' : 'database-disconnected',
  })
})

app.listen(port, () => {
  console.log(`SportX API listening on http://localhost:${port}`)

  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI is not configured; database-backed routes will be unavailable.')
    return
  }

  mongoose.connect(process.env.MONGODB_URI).catch((error) => {
    console.error('Could not connect to MongoDB:', error.message)
  })
})
