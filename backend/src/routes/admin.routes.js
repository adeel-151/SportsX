import { Router } from 'express'
import {
  getPlatformAnalytics,
  getPlatformOverview,
  listListingsForModeration,
  listReports,
  listUsers,
  moderateListing,
  resolveReport,
  updateUserAccountStatus,
  updateUserRole,
} from '../controllers/admin.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.middleware.js'

const router = Router()

// All admin endpoints strictly require authenticated Admin role (Web Admin Dashboard)
router.use(requireAuth, requireRole('admin'))

router.get('/overview', getPlatformOverview)
router.get('/analytics', getPlatformAnalytics)

router.get('/users', listUsers)
router.patch('/users/:id/status', updateUserAccountStatus)
router.patch('/users/:id/role', updateUserRole)

router.get('/listings', listListingsForModeration)
router.patch('/listings/:id/moderate', moderateListing)

router.get('/reports', listReports)
router.patch('/reports/:id/resolve', resolveReport)

export default router
