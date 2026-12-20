import { Router } from 'express'
import {
  changePassword,
  forgotPassword,
  login,
  logoutAll,
  register,
  resendOtp,
  resetPassword,
  verifyOtp,
} from '../controllers/auth.controller.js'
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

const otpVerifyLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 12,
  keyPrefix: 'auth:verify-otp',
  message: 'Too many verification attempts. Please wait a minute before trying again.',
})

const otpResendLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 6,
  keyPrefix: 'auth:resend-otp',
  message: 'Too many resend requests. Please wait a minute before trying again.',
})

const forgotLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 5,
  keyPrefix: 'auth:forgot-password',
  message: 'Too many password reset requests. Please wait a minute before trying again.',
})

const resetLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 10,
  keyPrefix: 'auth:reset-password',
  message: 'Too many password reset attempts. Please wait a minute before trying again.',
})

const passwordLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 10,
  keyPrefix: 'auth:password',
  message: 'Too many password change attempts. Please wait a minute before trying again.',
})

router.post('/register', registerLimiter, register)
router.post('/login', loginLimiter, login)
router.post('/verify-otp', otpVerifyLimiter, verifyOtp)
router.post('/verify-email', otpVerifyLimiter, verifyOtp)
router.post('/resend-otp', otpResendLimiter, resendOtp)
router.post('/resend-verification', otpResendLimiter, resendOtp)
router.post('/forgot-password', forgotLimiter, forgotPassword)
router.post('/reset-password', resetLimiter, resetPassword)
router.put('/change-password', passwordLimiter, requireAuth, changePassword)
router.post('/logout-all', requireAuth, logoutAll)

export default router
