import { Router } from 'express'
import {
  classifyProductImage,
  createProduct,
  deleteProduct,
  estimateProductPrice,
  getMyListings,
  getProductById,
  getProductConditions,
  getRecommendedProducts,
  getSimilarProducts,
  listProducts,
  parseSearchQuery,
  updateProduct,
  updateProductStatus,
  uploadProductImages,
} from '../controllers/product.controller.js'
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.middleware.js'
import { createRateLimiter } from '../middleware/rateLimit.middleware.js'
import { uploadProductImagesMiddleware } from '../middleware/upload.middleware.js'

const router = Router()

const uploadLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 30,
  keyPrefix: 'products:upload',
  message: 'Too many image upload requests. Please try again shortly.',
})

const estimateLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 60,
  keyPrefix: 'products:estimate',
  message: 'Too many price estimation requests. Please try again shortly.',
})

// Static / utility routes must be defined before "/:id"
router.get('/conditions', getProductConditions)
router.get('/recommendations', optionalAuth, getRecommendedProducts)
router.post('/parse-search', optionalAuth, parseSearchQuery)
router.post('/estimate-price', estimateLimiter, optionalAuth, estimateProductPrice)
router.post(
  '/classify-image',
  requireAuth,
  requireRole('seller', 'admin'),
  uploadLimiter,
  uploadProductImagesMiddleware,
  classifyProductImage,
)
router.get('/me/listings', requireAuth, requireRole('seller', 'admin'), getMyListings)
router.post(
  '/upload-images',
  requireAuth,
  requireRole('seller', 'admin'),
  uploadLimiter,
  uploadProductImagesMiddleware,
  uploadProductImages,
)

// Public browse, search, filter, and detail routes
router.get('/', optionalAuth, listProducts)
router.get('/:id/similar', optionalAuth, getSimilarProducts)
router.get('/:id', optionalAuth, getProductById)

// Seller / Admin CRUD routes
router.post('/', requireAuth, requireRole('seller', 'admin'), createProduct)
router.put('/:id', requireAuth, requireRole('seller', 'admin'), updateProduct)
router.patch('/:id/status', requireAuth, requireRole('seller', 'admin'), updateProductStatus)
router.delete('/:id', requireAuth, requireRole('seller', 'admin'), deleteProduct)

export default router
