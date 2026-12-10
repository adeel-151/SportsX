import { Router } from 'express'
import {
  addToWishlist,
  checkWishlistItem,
  getWishlist,
  removeFromWishlist,
} from '../controllers/wishlist.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.use(requireAuth)

router.get('/', getWishlist)
router.get('/check/:productId', checkWishlistItem)
router.post('/:productId', addToWishlist)
router.delete('/:productId', removeFromWishlist)

export default router
