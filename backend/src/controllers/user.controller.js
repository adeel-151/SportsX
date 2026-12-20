import { LoginActivity, User } from '../models/index.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import {
  optionalString,
  requireString,
  validatePhoneInput,
  validateSafeMediaUrl,
} from '../utils/validators.js'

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
    updates.fullName = requireString(fullName, 'fullName', { min: 2, max: 100 })
  }

  if (phone !== undefined) {
    updates.phone = validatePhoneInput(phone)
  }

  if (avatarUrl !== undefined) {
    updates.avatarUrl = validateSafeMediaUrl(avatarUrl, 'avatarUrl', { allowEmpty: true })
  }

  if (location !== undefined) {
    if (location === null || typeof location !== 'object' || Array.isArray(location)) {
      throw new ApiError(400, 'location must be an object.')
    }
    updates.location = {
      city:
        location.city !== undefined
          ? optionalString(location.city, 'city', { max: 80 })
          : req.user.location?.city || '',
      area:
        location.area !== undefined
          ? optionalString(location.area, 'area', { max: 120 })
          : req.user.location?.area || '',
    }
  }

  if (role !== undefined) {
    if (req.user.role === 'admin') {
      if (role !== 'admin') {
        throw new ApiError(400, 'Administrators cannot change their own role via profile settings.')
      }
    } else {
      if (typeof role !== 'string' || !['buyer', 'seller'].includes(role)) {
        throw new ApiError(400, 'Role can only be switched between "buyer" and "seller".')
      }
      updates.role = role
    }
  }

  const updatedUser = await User.findByIdAndUpdate(req.user._id, updates, {
    returnDocument: 'after',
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

export const getMyLoginHistory = asyncHandler(async (req, res) => {
  const logs = await LoginActivity.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(15)

  res.status(200).json({
    success: true,
    data: { logs },
  })
})
