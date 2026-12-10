import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { isDatabaseConnected } from './config/db.js'
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js'
import authRoutes from './routes/auth.routes.js'
import categoryRoutes from './routes/category.routes.js'
import productRoutes from './routes/product.routes.js'
import userRoutes from './routes/user.routes.js'
import { UPLOADS_ROOT_DIR } from './services/storage.service.js'

const app = express()

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
)
app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
    credentials: true,
  }),
)
app.use(express.json({ limit: '2mb' }))
app.use(express.urlencoded({ extended: true }))

// Serve locally stored product images (replaced by CDN URLs in production)
app.use('/uploads', express.static(UPLOADS_ROOT_DIR))

app.get('/api/health', (_req, res) => {
  const databaseConnected = isDatabaseConnected()
  res.status(databaseConnected ? 200 : 503).json({
    service: 'sportx-api',
    status: databaseConnected ? 'ok' : 'database-disconnected',
  })
})

app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/categories', categoryRoutes)
app.use('/api/products', productRoutes)

app.use(notFoundHandler)
app.use(errorHandler)

export default app
