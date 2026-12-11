import { Router } from 'express'
import { login, logoutAll, register } from '../controllers/auth.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { createRateLimiter } from '../middleware/rateLimit.middleware.js'

const router = Router()

const registerLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 20,
  keyPrefix: 'auth:register',
  message: 'Too many registration attempts. Please try again in a minute.',
})

const loginLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 10,
  keyPrefix: 'auth:login',
  message: 'Too many login attempts. Please wait a minute before trying again.',
})

router.post('/register', registerLimiter, register)
router.post('/login', loginLimiter, login)
router.post('/logout-all', requireAuth, logoutAll)

export default router
