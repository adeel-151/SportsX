import { Router } from 'express'
import {
  createReview,
  getProductReviews,
  getUserReviews,
} from '../controllers/review.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.get('/product/:productId', getProductReviews)
router.get('/user/:userId', getUserReviews)
router.post('/', requireAuth, createReview)

export default router
