import { Router } from 'express'
import {
  getOrderById,
  listOrders,
  placeOrder,
  updateOrderStatus,
} from '../controllers/order.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.use(requireAuth)

router.post('/', placeOrder)
router.get('/', listOrders)
router.get('/:id', getOrderById)
router.patch('/:id/status', updateOrderStatus)

export default router
