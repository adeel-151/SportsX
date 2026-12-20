import { Router } from 'express'
import {
  getMyLoginHistory,
  getMyProfile,
  getPublicUserProfile,
  updateMyProfile,
} from '../controllers/user.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.get('/me', requireAuth, getMyProfile)
router.put('/me', requireAuth, updateMyProfile)
router.get('/me/login-history', requireAuth, getMyLoginHistory)
router.get('/:id', getPublicUserProfile)

export default router
