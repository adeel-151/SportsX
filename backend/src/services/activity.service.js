import mongoose from 'mongoose'
import { AdminAuditLog, LoginActivity, Notification } from '../models/index.js'
import { emitToAdmins, emitToUser } from './socket.service.js'

export function extractClientIp(req) {
  if (!req) return ''
  const forwarded = req.headers?.['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 64)
  }
  const rawIp = req.ip || req.socket?.remoteAddress || ''
  return String(rawIp).replace(/^::ffff:/, '').slice(0, 64)
}

export function parseDeviceSummary(rawUserAgent = '') {
  const ua = String(rawUserAgent || '').trim()
  if (!ua) return 'Unknown device'

  let browser = 'Browser'
  if (/Edg\//i.test(ua)) browser = 'Edge'
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome'
  else if (/Firefox\//i.test(ua)) browser = 'Firefox'
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari'
  else if (/Playwright|HeadlessChrome/i.test(ua)) browser = 'Headless Browser'
  else if (/node|Postman/i.test(ua)) browser = 'API Client'

  let os = 'Desktop'
  if (/Android/i.test(ua)) os = 'Android'
  else if (/iPhone|iPad|iOS/i.test(ua)) os = 'iOS'
  else if (/Windows/i.test(ua)) os = 'Windows'
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS'
  else if (/Linux/i.test(ua)) os = 'Linux'

  return `${browser} on ${os}`
}

export async function recordLoginActivity({
  req,
  user = null,
  email = '',
  eventType,
  status,
  method = 'password',
  reason = '',
}) {
  const cleanEmail = String(user?.email || email || '').trim().toLowerCase()
  if (!cleanEmail) return null

  const ua = String(req?.headers?.['user-agent'] || '').slice(0, 300)
  const payload = {
    userId: user?._id || null,
    email: cleanEmail,
    fullName: user?.fullName || '',
    role: user?.role || '',
    eventType,
    status,
    method,
    ip: extractClientIp(req),
    userAgent: ua,
    deviceSummary: parseDeviceSummary(ua),
    reason: String(reason || '').slice(0, 240),
  }

  emitToAdmins('admin:login_event', {
    ...payload,
    createdAt: new Date().toISOString(),
  })

  if (mongoose.connection.readyState !== 1) return null

  try {
    return await LoginActivity.create(payload)
  } catch {
    return null
  }
}

export async function recordAdminAudit({ admin, action, targetType, targetId, summary }) {
  if (!admin?._id || !targetId) return null
  if (mongoose.connection.readyState !== 1) return null
  try {
    return await AdminAuditLog.create({
      adminId: admin._id,
      adminEmail: admin.email || 'admin@sportx',
      adminName: admin.fullName || 'Administrator',
      action,
      targetType,
      targetId,
      summary: String(summary || '').slice(0, 280),
    })
  } catch {
    return null
  }
}

export async function createAndPushNotification({
  userId,
  type,
  title,
  message,
  orderId = null,
  conversationId = null,
  linkHash = '#/',
  socketEvent = 'notification:new',
  socketData = null,
}) {
  if (!userId) return null

  let notificationPayload = {
    userId: String(userId),
    type,
    title: String(title || '').slice(0, 140),
    message: String(message || '').slice(0, 400),
    orderId,
    conversationId,
    linkHash,
    isRead: false,
    createdAt: new Date().toISOString(),
  }

  if (mongoose.connection.readyState === 1) {
    try {
      const notification = await Notification.create({
        userId,
        type,
        title: notificationPayload.title,
        message: notificationPayload.message,
        orderId,
        conversationId,
        linkHash,
      })
      notificationPayload = notification.toJSON ? notification.toJSON() : notification
    } catch {
      // Non-blocking fallback so real-time socket emit still succeeds
    }
  }

  emitToUser(userId, 'notification:new', notificationPayload)
  if (socketEvent && socketEvent !== 'notification:new') {
    emitToUser(userId, socketEvent, socketData || notificationPayload)
  }
  return notificationPayload
}
