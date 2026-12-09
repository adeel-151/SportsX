import { User } from '../models/index.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { signAccessToken } from '../utils/jwt.js'

const SELF_REGISTER_ROLES = new Set(['buyer', 'seller'])

export const register = asyncHandler(async (req, res) => {
  const { fullName, email, password, phone, role = 'buyer', location } = req.body || {}

  if (!fullName || !email || !password) {
    throw new ApiError(400, 'fullName, email, and password are required.')
  }

  if (typeof password !== 'string' || password.length < 8) {
    throw new ApiError(400, 'Password must be at least 8 characters long.')
  }

  if (!SELF_REGISTER_ROLES.has(role)) {
    throw new ApiError(400, 'Role must be either "buyer" or "seller".')
  }

  const normalizedEmail = String(email).trim().toLowerCase()
  const existingUser = await User.findOne({ email: normalizedEmail })
  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists.')
  }

  const passwordHash = await User.hashPassword(password)
  const user = await User.create({
    fullName: String(fullName).trim(),
    email: normalizedEmail,
    passwordHash,
    phone: phone ? String(phone).trim() : '',
    role,
    location: location && typeof location === 'object' ? {
      city: location.city ? String(location.city).trim() : '',
      area: location.area ? String(location.area).trim() : '',
    } : undefined,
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

  const normalizedEmail = String(email).trim().toLowerCase()
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash')

  if (!user) {
    throw new ApiError(401, 'Invalid email or password.')
  }

  if (user.accountStatus !== 'active') {
    throw new ApiError(403, `Account is currently ${user.accountStatus}. Contact support.`)
  }

  const isPasswordValid = await user.comparePassword(String(password))
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid email or password.')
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
