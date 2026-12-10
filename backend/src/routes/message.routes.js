import { Router } from 'express'
import {
  getConversationMessages,
  listConversations,
  sendMessage,
} from '../controllers/message.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.use(requireAuth)

router.get('/conversations', listConversations)
router.get('/conversations/:conversationId', getConversationMessages)
router.post('/', sendMessage)

export default router
