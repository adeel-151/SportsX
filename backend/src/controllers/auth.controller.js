import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import { User } from '../models/index.js'
import { sendAuthOtpEmail } from '../services/email.service.js'
import { ApiError } from '../utils/ApiError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { signAccessToken } from '../utils/jwt.js'
import {
  optionalString,
  requireString,
  validateEmailInput,
  validateOtpCode,
  validatePasswordStrength,
  validatePhoneInput,
} from '../utils/validators.js'

const SELF_REGISTER_ROLES = new Set(['buyer', 'seller'])
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('sportx_constant_time_dummy_password_123', 12)
const OTP_TTL_MS = 10 * 60 * 1000
const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000
const RESEND_COOLDOWN_MS = 60 * 1000
const MAX_OTP_ATTEMPTS = 5

function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex')
}

function safeHashEqual(expectedHex, actualHex) {
  if (!expectedHex || !actualHex || expectedHex.length !== actualHex.length) {
    return false
  }
  return crypto.timingSafeEqual(Buffer.from(expectedHex, 'hex'), Buffer.from(actualHex, 'hex'))
}

function generateVerificationArtifacts(purpose) {
  const otp = String(crypto.randomInt(100000, 1000000))
  const now = Date.now()
  const verifyToken = purpose === 'register' ? crypto.randomBytes(24).toString('hex') : ''
  return {
    otp,
    verifyToken,
    fields: {
      otpHash: sha256Hex(otp),
      otpPurpose: purpose,
      otpExpiresAt: new Date(now + OTP_TTL_MS),
      otpAttempts: 0,
      otpResendAfter: new Date(now + RESEND_COOLDOWN_MS),
      verifyTokenHash: verifyToken ? sha256Hex(verifyToken) : '',
      verifyTokenExpiresAt: verifyToken ? new Date(now + VERIFY_TOKEN_TTL_MS) : null,
    },
  }
}

function clearOtpFields(user) {
  user.otpHash = ''
  user.otpPurpose = ''
  user.otpExpiresAt = null
  user.otpAttempts = 0
  user.otpResendAfter = null
  user.verifyTokenHash = ''
  user.verifyTokenExpiresAt = null
}

export const register = asyncHandler(async (req, res) => {
  const { fullName, email, password, phone, role = 'buyer', location } = req.body || {}

  if (
    fullName === undefined ||
    fullName === null ||
    email === undefined ||
    email === null ||
    password === undefined ||
    password === null ||
    password === ''
  ) {
    throw new ApiError(400, 'fullName, email, and password are required.')
  }

  const validFullName = requireString(fullName, 'fullName', { min: 2, max: 100 })
  const validEmail = validateEmailInput(email, { blockDisposable: true })
  validatePasswordStrength(password)
  const validPhone = validatePhoneInput(phone)
  if (!validPhone) {
    throw new ApiError(400, 'A valid phone number is required to register.')
  }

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

  const existingUser = await User.findOne({ email: validEmail }).select('+otpResendAfter')
  if (existingUser && existingUser.isEmailVerified !== false) {
    throw new ApiError(409, 'An account with this email already exists.')
  }

  const passwordHash = await User.hashPassword(password)
  const { otp, verifyToken, fields } = generateVerificationArtifacts('register')
  let user
  let isBrandNew = false

  if (existingUser) {
    existingUser.fullName = validFullName
    existingUser.passwordHash = passwordHash
    existingUser.phone = validPhone
    existingUser.role = role
    existingUser.location = resolvedLocation || existingUser.location
    existingUser.isEmailVerified = false
    Object.assign(existingUser, fields)
    user = await existingUser.save()
  } else {
    isBrandNew = true
    user = await User.create({
      fullName: validFullName,
      email: validEmail,
      passwordHash,
      phone: validPhone,
      role,
      location: resolvedLocation,
      isEmailVerified: false,
      ...fields,
    })
  }

  try {
    await sendAuthOtpEmail({
      to: user.email,
      fullName: user.fullName,
      otp,
      verifyToken,
      purpose: 'register',
    })
  } catch (err) {
    if (isBrandNew) {
      await User.deleteOne({ _id: user._id }).catch(() => {})
    }
    throw err
  }

  res.status(201).json({
    success: true,
    message: 'Account created. Enter the 6-digit OTP or open the link sent to your email to verify.',
    data: {
      requiresOtp: true,
      email: user.email,
      purpose: 'register',
      expiresInSeconds: OTP_TTL_MS / 1000,
      resendCooldownSeconds: RESEND_COOLDOWN_MS / 1000,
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

  const normalizedEmail = validateEmailInput(email)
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

  const purpose = user.isEmailVerified === false ? 'register' : 'login'
  const { otp, verifyToken, fields } = generateVerificationArtifacts(purpose)
  Object.assign(user, fields)
  await user.save()

  await sendAuthOtpEmail({
    to: user.email,
    fullName: user.fullName,
    otp,
    verifyToken,
    purpose,
  })

  res.status(200).json({
    success: true,
    message: 'Enter the 6-digit verification code sent to your email to finish signing in.',
    data: {
      requiresOtp: true,
      email: user.email,
      purpose,
      expiresInSeconds: OTP_TTL_MS / 1000,
      resendCooldownSeconds: RESEND_COOLDOWN_MS / 1000,
    },
  })
})

export const verifyOtp = asyncHandler(async (req, res) => {
  const { email, otp, token: rawVerifyToken } = req.body || {}
  const verifyToken = typeof rawVerifyToken === 'string' ? rawVerifyToken.trim() : ''

  let user = null
  if (verifyToken) {
    const tokenHash = sha256Hex(verifyToken)
    user = await User.findOne({ verifyTokenHash: tokenHash }).select(
      '+otpHash +otpPurpose +otpExpiresAt +otpAttempts +otpResendAfter +verifyTokenHash +verifyTokenExpiresAt',
    )
    if (!user || !user.verifyTokenExpiresAt || user.verifyTokenExpiresAt.getTime() < Date.now()) {
      throw new ApiError(400, 'This verification link is invalid or has expired. Request a new code.')
    }
  } else {
    const normalizedEmail = validateEmailInput(email)
    const cleanOtp = validateOtpCode(otp)

    user = await User.findOne({ email: normalizedEmail }).select(
      '+otpHash +otpPurpose +otpExpiresAt +otpAttempts +otpResendAfter +verifyTokenHash +verifyTokenExpiresAt',
    )

    if (!user || !user.otpHash || !user.otpExpiresAt) {
      throw new ApiError(400, 'No active verification code found. Please request a new OTP.')
    }

    if (user.otpExpiresAt.getTime() < Date.now()) {
      clearOtpFields(user)
      await user.save()
      throw new ApiError(400, 'Your verification code has expired. Please request a new OTP.')
    }

    if ((user.otpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
      clearOtpFields(user)
      await user.save()
      throw new ApiError(429, 'Too many invalid OTP attempts. Request a fresh verification code.')
    }

    const incomingHash = sha256Hex(cleanOtp)
    if (!safeHashEqual(user.otpHash, incomingHash)) {
      user.otpAttempts = (user.otpAttempts || 0) + 1
      const attemptsLeft = MAX_OTP_ATTEMPTS - user.otpAttempts
      if (attemptsLeft <= 0) {
        clearOtpFields(user)
        await user.save()
        throw new ApiError(429, 'Too many invalid OTP attempts. Request a fresh verification code.')
      }
      await user.save()
      throw new ApiError(
        401,
        `Incorrect verification code (${attemptsLeft} ${attemptsLeft === 1 ? 'attempt' : 'attempts'} left).`,
      )
    }
  }

  if (user.accountStatus !== 'active') {
    throw new ApiError(403, `Account is currently ${user.accountStatus}. Contact support.`)
  }

  user.isEmailVerified = true
  clearOtpFields(user)
  await user.save()

  const authToken = signAccessToken(user)
  res.status(200).json({
    success: true,
    message: 'Verification successful.',
    data: {
      token: authToken,
      user,
    },
  })
})

export const resendOtp = asyncHandler(async (req, res) => {
  const { email } = req.body || {}
  const normalizedEmail = validateEmailInput(email)

  const user = await User.findOne({ email: normalizedEmail }).select(
    '+otpPurpose +otpResendAfter +verifyTokenHash',
  )
  if (!user || user.accountStatus !== 'active') {
    throw new ApiError(404, 'No active account found for this email address.')
  }

  if (user.otpResendAfter && user.otpResendAfter.getTime() > Date.now()) {
    const secondsLeft = Math.max(1, Math.ceil((user.otpResendAfter.getTime() - Date.now()) / 1000))
    throw new ApiError(429, `Please wait ${secondsLeft}s before requesting another code.`)
  }

  const purpose = user.isEmailVerified === false ? 'register' : user.otpPurpose || 'login'
  const { otp, verifyToken, fields } = generateVerificationArtifacts(purpose)
  Object.assign(user, fields)
  await user.save()

  await sendAuthOtpEmail({
    to: user.email,
    fullName: user.fullName,
    otp,
    verifyToken,
    purpose,
  })

  res.status(200).json({
    success: true,
    message: 'A new 6-digit verification code has been sent to your email.',
    data: {
      requiresOtp: true,
      email: user.email,
      purpose,
      expiresInSeconds: OTP_TTL_MS / 1000,
      resendCooldownSeconds: RESEND_COOLDOWN_MS / 1000,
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
