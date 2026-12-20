import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { isDatabaseConnected } from './config/db.js'
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js'
import adminRoutes from './routes/admin.routes.js'
import authRoutes from './routes/auth.routes.js'
import categoryRoutes from './routes/category.routes.js'
import messageRoutes from './routes/message.routes.js'
import notificationRoutes from './routes/notification.routes.js'
import orderRoutes from './routes/order.routes.js'
import productRoutes from './routes/product.routes.js'
import reportRoutes from './routes/report.routes.js'
import reviewRoutes from './routes/review.routes.js'
import userRoutes from './routes/user.routes.js'
import wishlistRoutes from './routes/wishlist.routes.js'
import { UPLOADS_ROOT_DIR } from './services/storage.service.js'
import { telemetryMiddleware } from './services/telemetry.service.js'

const app = express()
const defaultTrustProxyHops = process.env.NODE_ENV === 'production' ? 1 : 0
const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS ?? defaultTrustProxyHops)
if (!Number.isSafeInteger(trustProxyHops) || trustProxyHops < 0) {
  throw new Error('TRUST_PROXY_HOPS must be a non-negative integer.')
}
app.set('trust proxy', trustProxyHops)

const configuredFrontendOrigin = process.env.FRONTEND_ORIGIN?.trim().replace(/\/+$/, '')
const frontendOrigin = configuredFrontendOrigin || 'http://localhost:5173'

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
)
app.use(
  cors({
    origin: frontendOrigin,
    credentials: true,
  }),
)
app.use(express.json({ limit: '2mb' }))
app.use(express.urlencoded({ extended: true }))
app.use(telemetryMiddleware)

// Keep serving existing local uploads while new production uploads use Cloudinary.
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
app.use('/api/wishlist', wishlistRoutes)
app.use('/api/messages', messageRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/orders', orderRoutes)
app.use('/api/reviews', reviewRoutes)
app.use('/api/reports', reportRoutes)
app.use('/api/admin', adminRoutes)

app.use(notFoundHandler)
app.use(errorHandler)

export default app
