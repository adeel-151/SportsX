import { Router } from 'express'
import { createReport, getMyReports } from '../controllers/report.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { createRateLimiter } from '../middleware/rateLimit.middleware.js'

const router = Router()

const reportLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 15,
  keyPrefix: 'reports:create',
  message: 'Too many report submissions. Please try again shortly.',
})

router.use(requireAuth)

router.post('/', reportLimiter, createReport)
router.get('/me', getMyReports)

export default router
