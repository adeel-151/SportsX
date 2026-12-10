import { Router } from 'express'
import {
  createCategory,
  deactivateCategory,
  getCategory,
  listCategories,
  updateCategory,
} from '../controllers/category.controller.js'
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.middleware.js'

const router = Router()

router.get('/', optionalAuth, listCategories)
router.get('/:slugOrId', optionalAuth, getCategory)

router.post('/', requireAuth, requireRole('admin'), createCategory)
router.put('/:id', requireAuth, requireRole('admin'), updateCategory)
router.delete('/:id', requireAuth, requireRole('admin'), deactivateCategory)

export default router
