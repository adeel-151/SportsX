import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { isDatabaseConnected } from './config/db.js'
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js'
import authRoutes from './routes/auth.routes.js'
import userRoutes from './routes/user.routes.js'

const app = express()

app.use(helmet())
app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
    credentials: true,
  }),
)
app.use(express.json({ limit: '2mb' }))
app.use(express.urlencoded({ extended: true }))

app.get('/api/health', (_req, res) => {
  const databaseConnected = isDatabaseConnected()
  res.status(databaseConnected ? 200 : 503).json({
    service: 'sportx-api',
    status: databaseConnected ? 'ok' : 'database-disconnected',
  })
})

app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)

app.use(notFoundHandler)
app.use(errorHandler)

export default app
