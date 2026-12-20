import mongoose from 'mongoose'
import { Notification } from '../models/index.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const listMyNotifications = asyncHandler(async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 25))
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(limit),
    Notification.countDocuments({ userId: req.user._id, isRead: false }),
  ])

  res.status(200).json({
    success: true,
    data: {
      notifications,
      unreadCount,
    },
  })
})

export const markNotificationRead = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid notification ID.')
  }

  const notification = await Notification.findOneAndUpdate(
    { _id: id, userId: req.user._id },
    { $set: { isRead: true, readAt: new Date() } },
    { returnDocument: 'after' },
  )
  if (!notification) {
    throw new ApiError(404, 'Notification not found.')
  }

  const unreadCount = await Notification.countDocuments({ userId: req.user._id, isRead: false })
  res.status(200).json({
    success: true,
    data: { notification, unreadCount },
  })
})

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { userId: req.user._id, isRead: false },
    { $set: { isRead: true, readAt: new Date() } },
  )

  res.status(200).json({
    success: true,
    message: 'All notifications marked as read.',
    data: { unreadCount: 0 },
  })
})
