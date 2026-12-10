import { Router } from 'express'
import { createReport, getMyReports } from '../controllers/report.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.use(requireAuth)

router.post('/', createReport)
router.get('/me', getMyReports)

export default router
