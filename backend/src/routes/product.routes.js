import { Router } from 'express'
import {
  createProduct,
  deleteProduct,
  getMyListings,
  getProductById,
  getProductConditions,
  listProducts,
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

// Static / utility routes must be defined before "/:id"
router.get('/conditions', getProductConditions)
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
router.get('/:id', optionalAuth, getProductById)

// Seller / Admin CRUD routes
router.post('/', requireAuth, requireRole('seller', 'admin'), createProduct)
router.put('/:id', requireAuth, requireRole('seller', 'admin'), updateProduct)
router.patch('/:id/status', requireAuth, requireRole('seller', 'admin'), updateProductStatus)
router.delete('/:id', requireAuth, requireRole('seller', 'admin'), deleteProduct)

export default router
