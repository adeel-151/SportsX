import { Server } from 'socket.io'
import { User } from '../models/index.js'
import { verifyAccessToken } from '../utils/jwt.js'

let ioInstance = null

function extractHandshakeToken(socket) {
  const authToken = socket.handshake?.auth?.token
  if (typeof authToken === 'string' && authToken.trim()) {
    return authToken.trim()
  }
  const header = socket.handshake?.headers?.authorization || ''
  const [scheme, token] = String(header).split(' ')
  if (scheme === 'Bearer' && token) {
    return token.trim()
  }
  return ''
}

export function initSocketServer(httpServer, { corsOrigin = 'http://localhost:5173' } = {}) {
  if (ioInstance) {
    return ioInstance
  }

  ioInstance = new Server(httpServer, {
    cors: {
      origin: corsOrigin,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  })

  ioInstance.use(async (socket, next) => {
    const token = extractHandshakeToken(socket)
    if (!token) {
      return next(new Error('Authentication required.'))
    }

    try {
      const payload = verifyAccessToken(token)
      const user = await User.findById(payload.sub).select('role accountStatus tokenVersion fullName')
      if (!user || user.accountStatus !== 'active') {
        return next(new Error('Account inactive or not found.'))
      }
      if ((user.tokenVersion ?? 0) !== (payload.tv ?? 0)) {
        return next(new Error('Session revoked.'))
      }
      socket.data.userId = user._id.toString()
      socket.data.role = user.role
      socket.data.fullName = user.fullName || 'Member'
      return next()
    } catch {
      return next(new Error('Invalid or expired session token.'))
    }
  })

  ioInstance.on('connection', (socket) => {
    const { userId, role } = socket.data
    if (userId) {
      socket.join(`user:${userId}`)
    }
    if (role === 'admin') {
      socket.join('role:admin')
    }
  })

  return ioInstance
}

export function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return false
  ioInstance.to(`user:${String(userId)}`).emit(event, payload)
  return true
}

export function emitToAdmins(event, payload) {
  if (!ioInstance) return false
  ioInstance.to('role:admin').emit(event, payload)
  return true
}

export function getConnectedSocketCount() {
  if (!ioInstance) return 0
  return ioInstance.engine?.clientsCount || 0
}

export async function closeSocketServer() {
  if (!ioInstance) return
  const instance = ioInstance
  ioInstance = null
  await new Promise((resolve) => {
    instance.close(() => resolve())
  })
}
