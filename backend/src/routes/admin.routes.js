import { Router } from 'express'
import {
  exportSystemAudit,
  featureListing,
  getAdminAuditLogs,
  getLoginLogs,
  getPlatformAnalytics,
  getPlatformOverview,
  getSystemAudit,
  getUserDetails,
  listListingsForModeration,
  listOrdersForAdmin,
  listReports,
  listUsers,
  moderateListing,
  resolveReport,
  revokeUserSessions,
  runAiDiagnostics,
  updateUserAccountStatus,
  updateUserRole,
  verifyUserEmailByAdmin,
} from '../controllers/admin.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.middleware.js'

const router = Router()

// All admin endpoints strictly require authenticated Admin role (Web Admin Dashboard)
router.use(requireAuth, requireRole('admin'))

router.get('/overview', getPlatformOverview)
router.get('/analytics', getPlatformAnalytics)
router.get('/system-audit', getSystemAudit)
router.get('/system-audit/export', exportSystemAudit)
router.post('/ai/diagnostics', runAiDiagnostics)
router.get('/audit-logs', getAdminAuditLogs)
router.get('/login-logs', getLoginLogs)

router.get('/users', listUsers)
router.get('/users/:id/details', getUserDetails)
router.patch('/users/:id/status', updateUserAccountStatus)
router.patch('/users/:id/role', updateUserRole)
router.post('/users/:id/revoke-sessions', revokeUserSessions)
router.patch('/users/:id/verify-email', verifyUserEmailByAdmin)

router.get('/listings', listListingsForModeration)
router.patch('/listings/:id/moderate', moderateListing)
router.patch('/listings/:id/feature', featureListing)

router.get('/orders', listOrdersForAdmin)

router.get('/reports', listReports)
router.patch('/reports/:id/resolve', resolveReport)

export default router
