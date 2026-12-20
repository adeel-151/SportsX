import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import { User } from '../models/index.js'
import { extractClientIp, recordLoginActivity } from '../services/activity.service.js'
import { sendAuthEmail } from '../services/email.service.js'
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
const RESET_TTL_MS = 15 * 60 * 1000
const RESEND_COOLDOWN_MS = 60 * 1000
const TRUSTED_DEVICE_TTL_MS = 30 * 24 * 60 * 60 * 1000
const MAX_OTP_ATTEMPTS = 5
const MAX_TRUSTED_DEVICES = 5

function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex')
}

function safeHashEqual(expectedHex, actualHex) {
  if (!expectedHex || !actualHex || expectedHex.length !== actualHex.length) {
    return false
  }
  return crypto.timingSafeEqual(Buffer.from(expectedHex, 'hex'), Buffer.from(actualHex, 'hex'))
}

function generateSignupLinkArtifacts() {
  const token = crypto.randomBytes(24).toString('hex')
  const now = Date.now()
  return {
    token,
    fields: {
      otpHash: '',
      otpPurpose: '',
      otpExpiresAt: null,
      otpAttempts: 0,
      otpResendAfter: new Date(now + RESEND_COOLDOWN_MS),
      verifyTokenHash: sha256Hex(token),
      verifyTokenExpiresAt: new Date(now + VERIFY_TOKEN_TTL_MS),
    },
  }
}

function generateLoginOtpArtifacts() {
  const otp = String(crypto.randomInt(100000, 1000000))
  const now = Date.now()
  return {
    otp,
    fields: {
      otpHash: sha256Hex(otp),
      otpPurpose: 'login',
      otpExpiresAt: new Date(now + OTP_TTL_MS),
      otpAttempts: 0,
      otpResendAfter: new Date(now + RESEND_COOLDOWN_MS),
    },
  }
}

function generateResetArtifacts() {
  const otp = String(crypto.randomInt(100000, 1000000))
  const token = crypto.randomBytes(24).toString('hex')
  const now = Date.now()
  return {
    otp,
    token,
    fields: {
      resetOtpHash: sha256Hex(otp),
      resetTokenHash: sha256Hex(token),
      resetExpiresAt: new Date(now + RESET_TTL_MS),
      resetAttempts: 0,
      resetResendAfter: new Date(now + RESEND_COOLDOWN_MS),
    },
  }
}

function clearVerificationFields(user) {
  user.otpHash = ''
  user.otpPurpose = ''
  user.otpExpiresAt = null
  user.otpAttempts = 0
  user.otpResendAfter = null
  user.verifyTokenHash = ''
  user.verifyTokenExpiresAt = null
}

function clearResetFields(user) {
  user.resetOtpHash = ''
  user.resetTokenHash = ''
  user.resetExpiresAt = null
  user.resetAttempts = 0
  user.resetResendAfter = null
}

function pruneExpiredTrustedDevices(user) {
  const now = Date.now()
  const existing = Array.isArray(user.trustedDevices) ? user.trustedDevices : []
  const active = existing.filter(
    (item) => item && item.tokenHash && item.expiresAt && new Date(item.expiresAt).getTime() > now,
  )
  const changed = active.length !== existing.length
  if (changed) {
    user.trustedDevices = active
  }
  return { active, changed }
}

function hasValidTrustedDevice(user, rawDeviceToken) {
  if (!rawDeviceToken || typeof rawDeviceToken !== 'string') {
    return { valid: false, prunedChanged: false }
  }
  const incomingHash = sha256Hex(rawDeviceToken.trim())
  const { active, changed } = pruneExpiredTrustedDevices(user)
  const valid = active.some((entry) => safeHashEqual(entry.tokenHash, incomingHash))
  return { valid, prunedChanged: changed }
}

function issueTrustedDeviceToken(user) {
  const { active } = pruneExpiredTrustedDevices(user)
  const deviceToken = crypto.randomBytes(24).toString('hex')
  const updated = [
    ...active,
    {
      tokenHash: sha256Hex(deviceToken),
      expiresAt: new Date(Date.now() + TRUSTED_DEVICE_TTL_MS),
    },
  ].slice(-MAX_TRUSTED_DEVICES)
  user.trustedDevices = updated
  return deviceToken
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
  const { token: verifyToken, fields } = generateSignupLinkArtifacts()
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
    await sendAuthEmail({
      to: user.email,
      fullName: user.fullName,
      token: verifyToken,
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
    message: 'Account created! Open the activation link we sent to your email to verify your account.',
    data: {
      requiresEmailVerification: true,
      email: user.email,
      purpose: 'register',
      resendCooldownSeconds: RESEND_COOLDOWN_MS / 1000,
    },
  })
})

export const login = asyncHandler(async (req, res) => {
  const { email, password, rememberMe = false, trustedDeviceToken = '' } = req.body || {}

  if (!email || !password) {
    throw new ApiError(400, 'Email and password are required.')
  }

  if (typeof email !== 'string' || typeof password !== 'string') {
    throw new ApiError(401, 'Invalid email or password.')
  }

  const normalizedEmail = validateEmailInput(email)
  const user = await User.findOne({ email: normalizedEmail }).select(
    '+passwordHash +otpResendAfter +trustedDevices',
  )

  if (!user) {
    await bcrypt.compare(password.slice(0, 128), DUMMY_PASSWORD_HASH)
    await recordLoginActivity({
      req,
      email: normalizedEmail,
      eventType: 'failed_password',
      status: 'failed',
      method: 'password',
      reason: 'Unknown email address',
    })
    throw new ApiError(401, 'Invalid email or password.')
  }

  const isPasswordValid = await user.comparePassword(password.slice(0, 128))
  if (!isPasswordValid) {
    await recordLoginActivity({
      req,
      user,
      eventType: 'failed_password',
      status: 'failed',
      method: 'password',
      reason: 'Incorrect password',
    })
    throw new ApiError(401, 'Invalid email or password.')
  }

  if (user.accountStatus !== 'active') {
    await recordLoginActivity({
      req,
      user,
      eventType: 'blocked_suspended',
      status: 'blocked',
      method: 'password',
      reason: `Account status: ${user.accountStatus}`,
    })
    throw new ApiError(403, `Account is currently ${user.accountStatus}. Contact support.`)
  }

  if (user.isEmailVerified === false) {
    if (!user.otpResendAfter || user.otpResendAfter.getTime() <= Date.now()) {
      const { token: verifyToken, fields } = generateSignupLinkArtifacts()
      Object.assign(user, fields)
      await user.save()
      await sendAuthEmail({
        to: user.email,
        fullName: user.fullName,
        token: verifyToken,
        purpose: 'register',
      })
    }
    await recordLoginActivity({
      req,
      user,
      eventType: 'blocked_unverified',
      status: 'blocked',
      method: 'password',
      reason: 'Email not verified',
    })
    throw new ApiError(
      403,
      'Your email is not verified yet. Check your inbox for your activation link.',
      { code: 'EMAIL_NOT_VERIFIED', email: user.email },
    )
  }

  const wantsRemember = Boolean(rememberMe)
  const cleanDeviceToken = typeof trustedDeviceToken === 'string' ? trustedDeviceToken.trim() : ''
  const { valid: isTrustedDevice, prunedChanged } = hasValidTrustedDevice(user, cleanDeviceToken)
  if (isTrustedDevice) {
    user.lastLoginAt = new Date()
    user.lastLoginIp = extractClientIp(req)
    await user.save()
    await recordLoginActivity({
      req,
      user,
      eventType: 'trusted_device_login',
      status: 'success',
      method: 'trusted_device',
    })
    const authToken = signAccessToken(user, { rememberMe: wantsRemember })
    return res.status(200).json({
      success: true,
      message: 'Signed in from your remembered device.',
      data: {
        token: authToken,
        user,
        trustedDevice: true,
        trustedDeviceDays: 30,
      },
    })
  }
  if (prunedChanged) {
    await user.save()
  }

  const { otp, fields } = generateLoginOtpArtifacts()
  Object.assign(user, fields)
  await user.save()

  await sendAuthEmail({
    to: user.email,
    fullName: user.fullName,
    otp,
    purpose: 'login',
  })

  await recordLoginActivity({
    req,
    user,
    eventType: 'otp_requested',
    status: 'success',
    method: 'otp',
  })

  res.status(200).json({
    success: true,
    message: 'Enter the 6-digit OTP sent to your email to finish signing in.',
    data: {
      requiresOtp: true,
      email: user.email,
      purpose: 'login',
      expiresInSeconds: OTP_TTL_MS / 1000,
      resendCooldownSeconds: RESEND_COOLDOWN_MS / 1000,
    },
  })
})

export const verifyOtp = asyncHandler(async (req, res) => {
  const { email, otp, token: rawVerifyToken, rememberMe = false, rememberDevice = false } = req.body || {}
  const verifyToken = typeof rawVerifyToken === 'string' ? rawVerifyToken.trim() : ''
  const shouldRememberDevice = Boolean(rememberMe || rememberDevice)

  let user = null
  if (verifyToken) {
    const tokenHash = sha256Hex(verifyToken)
    user = await User.findOne({ verifyTokenHash: tokenHash }).select(
      '+otpHash +otpPurpose +otpExpiresAt +otpAttempts +otpResendAfter +verifyTokenHash +verifyTokenExpiresAt +trustedDevices',
    )
    if (!user || !user.verifyTokenExpiresAt || user.verifyTokenExpiresAt.getTime() < Date.now()) {
      throw new ApiError(400, 'This verification link is invalid or has expired. Request a new link.')
    }
  } else {
    const normalizedEmail = validateEmailInput(email)
    const cleanOtp = validateOtpCode(otp)

    user = await User.findOne({ email: normalizedEmail }).select(
      '+otpHash +otpPurpose +otpExpiresAt +otpAttempts +otpResendAfter +verifyTokenHash +verifyTokenExpiresAt +trustedDevices',
    )

    if (!user || !user.otpHash || !user.otpExpiresAt) {
      throw new ApiError(400, 'No active verification code found. Please sign in again to get a new OTP.')
    }

    if (user.otpExpiresAt.getTime() < Date.now()) {
      clearVerificationFields(user)
      await user.save()
      throw new ApiError(400, 'Your verification code has expired. Please request a new OTP.')
    }

    if ((user.otpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
      clearVerificationFields(user)
      await user.save()
      throw new ApiError(429, 'Too many invalid OTP attempts. Request a fresh verification code.')
    }

    const incomingHash = sha256Hex(cleanOtp)
    if (!safeHashEqual(user.otpHash, incomingHash)) {
      user.otpAttempts = (user.otpAttempts || 0) + 1
      const attemptsLeft = MAX_OTP_ATTEMPTS - user.otpAttempts
      if (attemptsLeft <= 0) {
        clearVerificationFields(user)
        await user.save()
        throw new ApiError(429, 'Too many invalid OTP attempts. Request a fresh verification code.')
      }
      await user.save()
      await recordLoginActivity({
        req,
        user,
        eventType: 'failed_otp',
        status: 'failed',
        method: 'otp',
        reason: `Incorrect OTP (${attemptsLeft} left)`,
      })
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
  user.lastLoginAt = new Date()
  user.lastLoginIp = extractClientIp(req)
  clearVerificationFields(user)
  const trustedDeviceToken = shouldRememberDevice ? issueTrustedDeviceToken(user) : ''
  await user.save()

  await recordLoginActivity({
    req,
    user,
    eventType: verifyToken ? 'activation_success' : 'login_success',
    status: 'success',
    method: verifyToken ? 'activation_link' : 'otp',
  })

  const authToken = signAccessToken(user, { rememberMe: shouldRememberDevice })
  res.status(200).json({
    success: true,
    message: verifyToken ? 'Account activated! Welcome to SportX.' : 'Sign-in verified.',
    data: {
      token: authToken,
      user,
      ...(trustedDeviceToken ? { trustedDeviceToken, trustedDeviceDays: 30 } : {}),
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
    throw new ApiError(429, `Please wait ${secondsLeft}s before requesting another email.`)
  }

  if (user.isEmailVerified === false) {
    const { token: verifyToken, fields } = generateSignupLinkArtifacts()
    Object.assign(user, fields)
    await user.save()

    await sendAuthEmail({
      to: user.email,
      fullName: user.fullName,
      token: verifyToken,
      purpose: 'register',
    })

    return res.status(200).json({
      success: true,
      message: 'A fresh activation link has been sent to your email.',
      data: {
        requiresEmailVerification: true,
        email: user.email,
        purpose: 'register',
        resendCooldownSeconds: RESEND_COOLDOWN_MS / 1000,
      },
    })
  }

  const { otp, fields } = generateLoginOtpArtifacts()
  Object.assign(user, fields)
  await user.save()

  await sendAuthEmail({
    to: user.email,
    fullName: user.fullName,
    otp,
    purpose: 'login',
  })

  return res.status(200).json({
    success: true,
    message: 'A new 6-digit OTP has been sent to your email.',
    data: {
      requiresOtp: true,
      email: user.email,
      purpose: 'login',
      expiresInSeconds: OTP_TTL_MS / 1000,
      resendCooldownSeconds: RESEND_COOLDOWN_MS / 1000,
    },
  })
})

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body || {}
  const normalizedEmail = validateEmailInput(email)

  const genericMessage =
    'If an active account exists for this email address, password reset instructions have been sent.'

  const user = await User.findOne({ email: normalizedEmail }).select('+resetResendAfter')
  // Silently ignore inactive accounts and administrator accounts so attackers
  // cannot trigger admin reset emails or enumerate which emails have admin privileges.
  if (!user || user.accountStatus !== 'active' || user.role === 'admin') {
    return res.status(200).json({
      success: true,
      message: genericMessage,
      data: { resendCooldownSeconds: RESEND_COOLDOWN_MS / 1000 },
    })
  }

  if (user.resetResendAfter && user.resetResendAfter.getTime() > Date.now()) {
    const secondsLeft = Math.max(1, Math.ceil((user.resetResendAfter.getTime() - Date.now()) / 1000))
    throw new ApiError(429, `Please wait ${secondsLeft}s before requesting another reset email.`)
  }

  const { otp, token: resetToken, fields } = generateResetArtifacts()
  Object.assign(user, fields)
  await user.save()

  await sendAuthEmail({
    to: user.email,
    fullName: user.fullName,
    otp,
    token: resetToken,
    purpose: 'reset',
  })

  return res.status(200).json({
    success: true,
    message: genericMessage,
    data: { resendCooldownSeconds: RESEND_COOLDOWN_MS / 1000 },
  })
})

export const resetPassword = asyncHandler(async (req, res) => {
  const { email, otp, token: rawResetToken, newPassword } = req.body || {}
  const resetToken = typeof rawResetToken === 'string' ? rawResetToken.trim() : ''

  if (!newPassword) {
    throw new ApiError(400, 'New password is required.')
  }
  validatePasswordStrength(newPassword)

  let user = null
  if (resetToken) {
    const tokenHash = sha256Hex(resetToken)
    user = await User.findOne({ resetTokenHash: tokenHash }).select(
      '+passwordHash +resetOtpHash +resetTokenHash +resetExpiresAt +resetAttempts +resetResendAfter',
    )
    if (user?.role === 'admin') {
      clearResetFields(user)
      await user.save()
      throw new ApiError(403, 'Administrator passwords cannot be reset through self-service recovery.')
    }
    if (!user || !user.resetExpiresAt || user.resetExpiresAt.getTime() < Date.now()) {
      throw new ApiError(400, 'This password reset link is invalid or has expired.')
    }
  } else {
    const normalizedEmail = validateEmailInput(email)
    const cleanOtp = validateOtpCode(otp)

    user = await User.findOne({ email: normalizedEmail }).select(
      '+passwordHash +resetOtpHash +resetTokenHash +resetExpiresAt +resetAttempts +resetResendAfter',
    )
    if (user?.role === 'admin') {
      clearResetFields(user)
      await user.save()
      throw new ApiError(403, 'Administrator passwords cannot be reset through self-service recovery.')
    }
    if (!user || !user.resetOtpHash || !user.resetExpiresAt) {
      throw new ApiError(400, 'No active password reset code found. Request a fresh reset email.')
    }

    if (user.resetExpiresAt.getTime() < Date.now()) {
      clearResetFields(user)
      await user.save()
      throw new ApiError(400, 'This reset code has expired. Please request a new password reset.')
    }

    if ((user.resetAttempts || 0) >= MAX_OTP_ATTEMPTS) {
      clearResetFields(user)
      await user.save()
      throw new ApiError(429, 'Too many invalid reset attempts. Request a fresh reset email.')
    }

    if (!safeHashEqual(user.resetOtpHash, sha256Hex(cleanOtp))) {
      user.resetAttempts = (user.resetAttempts || 0) + 1
      const left = MAX_OTP_ATTEMPTS - user.resetAttempts
      if (left <= 0) {
        clearResetFields(user)
        await user.save()
        throw new ApiError(429, 'Too many invalid reset attempts. Request a fresh reset email.')
      }
      await user.save()
      throw new ApiError(401, `Incorrect reset code (${left} ${left === 1 ? 'attempt' : 'attempts'} left).`)
    }
  }

  if (user.accountStatus !== 'active') {
    throw new ApiError(403, `Account is currently ${user.accountStatus}. Contact support.`)
  }

  user.passwordHash = await User.hashPassword(newPassword)
  user.tokenVersion = (user.tokenVersion ?? 0) + 1
  user.isEmailVerified = true
  user.trustedDevices = []
  clearResetFields(user)
  clearVerificationFields(user)
  await user.save()

  await recordLoginActivity({
    req,
    user,
    eventType: 'password_reset',
    status: 'success',
    method: resetToken ? 'activation_link' : 'otp',
  })

  return res.status(200).json({
    success: true,
    message: 'Password reset successfully. Sign in with your new password.',
  })
})

export const logoutAll = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, {
    $inc: { tokenVersion: 1 },
    $set: { trustedDevices: [] },
  })

  await recordLoginActivity({
    req,
    user: req.user,
    eventType: 'logout_all',
    status: 'success',
    method: 'system',
  })

  res.status(200).json({
    success: true,
    message: 'All active sessions and remembered devices have been revoked.',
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
  user.trustedDevices = []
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
