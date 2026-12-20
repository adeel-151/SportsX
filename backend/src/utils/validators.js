import { ApiError } from './ApiError.js'

export const MAX_PRODUCT_PRICE = 100_000_000 // 100 Million PKR
export const MAX_PRODUCT_QUANTITY = 10_000

const PHONE_REGEX = /^[+\d][\d\s()-]{6,24}$/
const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/
const OTP_REGEX = /^\d{6}$/
const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com',
  '10minutemail.com',
  'tempmail.com',
  'guerrillamail.com',
  'yopmail.com',
  'trashmail.com',
  'sharklasers.com',
  'throwawaymail.com',
])
const HTML_TAG_CHARS_REGEX = /[<>]/
const LOCAL_UPLOAD_PATH_REGEX = /^\/uploads\/products\/[a-zA-Z0-9._-]+$/

export function validateEmailInput(email, { blockDisposable = false } = {}) {
  if (typeof email !== 'string') {
    throw new ApiError(400, 'Please enter a valid email address.')
  }
  const normalized = email.trim().toLowerCase()
  if (!normalized || normalized.length > 254 || !EMAIL_REGEX.test(normalized)) {
    throw new ApiError(400, 'Please provide a valid email address.')
  }
  if (blockDisposable) {
    const domain = normalized.split('@')[1] || ''
    if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
      throw new ApiError(400, 'Please use a permanent personal or work email address.')
    }
  }
  return normalized
}

export function validateOtpCode(otp) {
  if (typeof otp !== 'string' && typeof otp !== 'number') {
    throw new ApiError(400, 'Enter a valid 6-digit verification code.')
  }
  const cleaned = String(otp).trim()
  if (!OTP_REGEX.test(cleaned)) {
    throw new ApiError(400, 'Verification code must be a 6-digit number.')
  }
  return cleaned
}

export function requireString(value, fieldName, { min = 1, max = 5000, allowHtml = false } = {}) {
  if (typeof value !== 'string') {
    throw new ApiError(400, `${fieldName} must be a string.`)
  }
  const trimmed = value.trim()
  if (trimmed.length < min) {
    throw new ApiError(
      400,
      min === 1
        ? `${fieldName} is required.`
        : `${fieldName} must be at least ${min} characters.`,
    )
  }
  if (trimmed.length > max) {
    throw new ApiError(400, `${fieldName} cannot exceed ${max} characters.`)
  }
  if (!allowHtml && HTML_TAG_CHARS_REGEX.test(trimmed)) {
    throw new ApiError(400, `${fieldName} cannot contain HTML tags ("<" or ">").`)
  }
  return trimmed
}

export function optionalString(value, fieldName, { min = 0, max = 5000, allowHtml = false } = {}) {
  if (value === undefined) {
    return undefined
  }
  if (typeof value !== 'string') {
    throw new ApiError(400, `${fieldName} must be a string.`)
  }
  const trimmed = value.trim()
  if (trimmed.length > 0 && trimmed.length < min) {
    throw new ApiError(400, `${fieldName} must be at least ${min} characters.`)
  }
  if (trimmed.length > max) {
    throw new ApiError(400, `${fieldName} cannot exceed ${max} characters.`)
  }
  if (!allowHtml && HTML_TAG_CHARS_REGEX.test(trimmed)) {
    throw new ApiError(400, `${fieldName} cannot contain HTML tags ("<" or ">").`)
  }
  return trimmed
}

export function validatePhoneInput(phone) {
  if (phone === undefined || phone === '') {
    return phone === undefined ? undefined : ''
  }
  if (typeof phone !== 'string') {
    throw new ApiError(400, 'phone must be a string.')
  }
  const trimmed = phone.trim()
  if (trimmed === '') {
    return ''
  }
  if (!PHONE_REGEX.test(trimmed)) {
    throw new ApiError(400, 'Please provide a valid phone number (7–25 digits, optional +, spaces, or dashes).')
  }
  return trimmed
}

export function validatePasswordStrength(password) {
  if (typeof password !== 'string') {
    throw new ApiError(400, 'Password must be a string.')
  }
  if (password.length < 8 || password.trim().length < 8) {
    throw new ApiError(400, 'Password must be at least 8 non-whitespace characters long.')
  }
  if (password.length > 128) {
    throw new ApiError(400, 'Password cannot exceed 128 characters.')
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new ApiError(400, 'Password must include at least one letter and one number.')
  }
}

export function validateSafeMediaUrl(url, fieldName = 'URL', { allowEmpty = false } = {}) {
  if (typeof url !== 'string') {
    throw new ApiError(400, `${fieldName} must be a string.`)
  }
  const trimmed = url.trim()
  if (trimmed === '') {
    if (allowEmpty) return ''
    throw new ApiError(400, `${fieldName} cannot be empty.`)
  }
  if (LOCAL_UPLOAD_PATH_REGEX.test(trimmed)) {
    return trimmed
  }
  let parsed
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new ApiError(400, `${fieldName} must be a valid http(s) URL or /uploads/products/ path.`)
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ApiError(400, `${fieldName} must use http:// or https:// protocol.`)
  }
  return trimmed
}
