import bcrypt from 'bcryptjs'
import { User } from '../models/index.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { signAccessToken } from '../utils/jwt.js'
import {
  optionalString,
  requireString,
  validatePasswordStrength,
  validatePhoneInput,
} from '../utils/validators.js'

const SELF_REGISTER_ROLES = new Set(['buyer', 'seller'])
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('sportx_constant_time_dummy_password_123', 12)

export const register = asyncHandler(async (req, res) => {
  const { fullName, email, password, phone, role = 'buyer', location } = req.body || {}

  if (fullName === undefined || fullName === null || email === undefined || email === null || password === undefined || password === null || password === '') {
    throw new ApiError(400, 'fullName, email, and password are required.')
  }

  const validFullName = requireString(fullName, 'fullName', { min: 2, max: 100 })
  const validEmail = requireString(email, 'email', { min: 3, max: 254, allowHtml: true }).toLowerCase()
  validatePasswordStrength(password)
  const validPhone = validatePhoneInput(phone) ?? ''

  if (typeof role !== 'string' || !SELF_REGISTER_ROLES.has(role)) {
    throw new ApiError(400, 'Role must be either "buyer" or "seller".')
  }

  let resolvedLocation
  if (location !== undefined && location !== null) {
    if (typeof location !== 'object' || Array.isArray(location)) {
      throw new ApiError(400, 'location must be an object.')
    }
    resolvedLocation = {
      city: optionalString(location.city, 'city', { max: 80 }) ?? '',
      area: optionalString(location.area, 'area', { max: 120 }) ?? '',
    }
  }

  const existingUser = await User.findOne({ email: validEmail })
  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists.')
  }

  const passwordHash = await User.hashPassword(password)
  const user = await User.create({
    fullName: validFullName,
    email: validEmail,
    passwordHash,
    phone: validPhone,
    role,
    location: resolvedLocation,
  })

  const token = signAccessToken(user)

  res.status(201).json({
    success: true,
    message: 'Account created successfully.',
    data: {
      token,
      user,
    },
  })
})

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {}

  if (!email || !password) {
    throw new ApiError(400, 'Email and password are required.')
  }

  if (typeof email !== 'string' || typeof password !== 'string') {
    throw new ApiError(401, 'Invalid email or password.')
  }

  const normalizedEmail = email.trim().toLowerCase()
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash')

  if (!user) {
    await bcrypt.compare(password.slice(0, 128), DUMMY_PASSWORD_HASH)
    throw new ApiError(401, 'Invalid email or password.')
  }

  const isPasswordValid = await user.comparePassword(password.slice(0, 128))
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid email or password.')
  }

  if (user.accountStatus !== 'active') {
    throw new ApiError(403, `Account is currently ${user.accountStatus}. Contact support.`)
  }

  const token = signAccessToken(user)

  res.status(200).json({
    success: true,
    message: 'Login successful.',
    data: {
      token,
      user,
    },
  })
})

export const logoutAll = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, { $inc: { tokenVersion: 1 } })

  res.status(200).json({
    success: true,
    message: 'All active sessions have been revoked.',
  })
})

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {}

  if (!currentPassword || !newPassword) {
    throw new ApiError(400, 'Current password and new password are required.')
  }

  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
    throw new ApiError(400, 'Passwords must be strings.')
  }

  validatePasswordStrength(newPassword)

  if (currentPassword === newPassword) {
    throw new ApiError(400, 'New password must be different from your current password.')
  }

  const user = await User.findById(req.user._id).select('+passwordHash')
  if (!user || user.accountStatus !== 'active') {
    throw new ApiError(401, 'Account is inactive or no longer exists.')
  }

  const isCurrentValid = await user.comparePassword(currentPassword.slice(0, 128))
  if (!isCurrentValid) {
    throw new ApiError(401, 'Current password is incorrect.')
  }

  user.passwordHash = await User.hashPassword(newPassword)
  user.tokenVersion = (user.tokenVersion ?? 0) + 1
  await user.save()

  const token = signAccessToken(user)

  res.status(200).json({
    success: true,
    message: 'Password updated successfully.',
    data: {
      token,
      user,
    },
  })
})
