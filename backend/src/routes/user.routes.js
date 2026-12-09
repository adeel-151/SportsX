import { Router } from 'express'
import {
  getMyProfile,
  getPublicUserProfile,
  updateMyProfile,
} from '../controllers/user.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.get('/me', requireAuth, getMyProfile)
router.put('/me', requireAuth, updateMyProfile)
router.get('/:id', getPublicUserProfile)

export default router
