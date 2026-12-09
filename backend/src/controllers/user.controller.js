import { User } from '../models/index.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const getMyProfile = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  })
})

export const updateMyProfile = asyncHandler(async (req, res) => {
  const { fullName, phone, avatarUrl, location, role } = req.body || {}
  const updates = {}

  if (fullName !== undefined) {
    const trimmed = String(fullName).trim()
    if (trimmed.length < 2) {
      throw new ApiError(400, 'Full name must be at least 2 characters.')
    }
    updates.fullName = trimmed
  }

  if (phone !== undefined) {
    updates.phone = String(phone).trim()
  }

  if (avatarUrl !== undefined) {
    updates.avatarUrl = String(avatarUrl).trim()
  }

  if (location !== undefined && typeof location === 'object' && location !== null) {
    updates.location = {
      city: location.city !== undefined ? String(location.city).trim() : req.user.location?.city || '',
      area: location.area !== undefined ? String(location.area).trim() : req.user.location?.area || '',
    }
  }

  if (role !== undefined && req.user.role !== 'admin') {
    if (!['buyer', 'seller'].includes(role)) {
      throw new ApiError(400, 'Role can only be switched between "buyer" and "seller".')
    }
    updates.role = role
  }

  const updatedUser = await User.findByIdAndUpdate(req.user._id, updates, {
    new: true,
    runValidators: true,
  })

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    data: {
      user: updatedUser,
    },
  })
})

export const getPublicUserProfile = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    _id: req.params.id,
    accountStatus: 'active',
  }).select('fullName avatarUrl role location ratingAvg ratingCount createdAt')

  if (!user) {
    throw new ApiError(404, 'User not found.')
  }

  res.status(200).json({
    success: true,
    data: { user },
  })
})
