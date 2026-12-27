const TOKEN_STORAGE_KEY = 'sportx_token'
const TRUSTED_DEVICES_STORAGE_KEY = 'sportx_trusted_devices'
const REMEMBERED_EMAIL_KEY = 'sportx_remembered_email'
const STAY_SIGNED_IN_KEY = 'sportx_stay_signed_in'

export const DEFAULT_PROD_API_URL = 'https://sportsx-8dvv.onrender.com'

export const API_BASE_URL = (
  import.meta.env?.VITE_API_BASE_URL ||
  (import.meta.env?.PROD ? DEFAULT_PROD_API_URL : '')
).replace(/\/+$/, '')

let unauthorizedHandler = null

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler
}

export function getStaySignedInPreference() {
  try {
    const raw = window.localStorage.getItem(STAY_SIGNED_IN_KEY)
    return raw === null ? true : raw === 'true'
  } catch {
    return true
  }
}

export function setStaySignedInPreference(enabled) {
  try {
    window.localStorage.setItem(STAY_SIGNED_IN_KEY, enabled ? 'true' : 'false')
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function getAuthToken() {
  try {
    return (
      window.sessionStorage?.getItem(TOKEN_STORAGE_KEY) ||
      window.localStorage.getItem(TOKEN_STORAGE_KEY) ||
      ''
    )
  } catch {
    return ''
  }
}

export function setAuthToken(token, { persistent } = {}) {
  const persist = persistent === undefined ? getStaySignedInPreference() : Boolean(persistent)
  try {
    if (token) {
      if (persist) {
        window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
        window.sessionStorage?.removeItem(TOKEN_STORAGE_KEY)
      } else {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY)
        window.sessionStorage?.setItem(TOKEN_STORAGE_KEY, token)
      }
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY)
      window.sessionStorage?.removeItem(TOKEN_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

function readTrustedDevicesMap() {
  try {
    const raw = window.localStorage.getItem(TRUSTED_DEVICES_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

export function getTrustedDeviceToken(email) {
  const cleanEmail = String(email || '').trim().toLowerCase()
  if (!cleanEmail) return ''
  const map = readTrustedDevicesMap()
  const value = map[cleanEmail]
  return typeof value === 'string' ? value : ''
}

export function setTrustedDeviceToken(email, deviceToken) {
  const cleanEmail = String(email || '').trim().toLowerCase()
  if (!cleanEmail) return
  try {
    const map = readTrustedDevicesMap()
    if (deviceToken) {
      delete map[cleanEmail]
      map[cleanEmail] = String(deviceToken)
      const entries = Object.entries(map).slice(-5)
      window.localStorage.setItem(TRUSTED_DEVICES_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)))
    } else {
      delete map[cleanEmail]
      window.localStorage.setItem(TRUSTED_DEVICES_STORAGE_KEY, JSON.stringify(map))
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function clearAllTrustedDeviceTokens() {
  try {
    window.localStorage.removeItem(TRUSTED_DEVICES_STORAGE_KEY)
    window.localStorage.removeItem(REMEMBERED_EMAIL_KEY)
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function getRememberedEmail() {
  try {
    return window.localStorage.getItem(REMEMBERED_EMAIL_KEY) || ''
  } catch {
    return ''
  }
}

export function setRememberedEmail(email) {
  try {
    const clean = String(email || '').trim().toLowerCase()
    if (clean) {
      window.localStorage.setItem(REMEMBERED_EMAIL_KEY, clean)
    } else {
      window.localStorage.removeItem(REMEMBERED_EMAIL_KEY)
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export class ApiClientError extends Error {
  constructor(status, message, details = null) {
    super(message)
    this.name = 'ApiClientError'
    this.status = status
    this.details = details
  }
}

export function buildQueryString(params = {}) {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value))
    }
  })
  const str = search.toString()
  return str ? `?${str}` : ''
}

export async function apiFetch(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers = {},
    auth = true,
    signal,
  } = options

  const finalHeaders = { ...headers }
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData

  if (!isFormData && body !== undefined && !finalHeaders['Content-Type']) {
    finalHeaders['Content-Type'] = 'application/json'
  }

  if (auth) {
    const token = getAuthToken()
    if (token) {
      finalHeaders.Authorization = `Bearer ${token}`
    }
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: finalHeaders,
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    })
  } catch (networkErr) {
    console.error(`[SportX API Error] ${method} ${path} -> Network request failed:`, networkErr)
    throw new ApiClientError(0, 'Unable to reach SportX API server. Make sure the backend is running.')
  }

  let payload = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
    if (response.status === 401 && auth && getAuthToken()) {
      setAuthToken('')
      if (typeof unauthorizedHandler === 'function') {
        unauthorizedHandler()
      }
    }

    const message = payload?.message || `Request failed with status ${response.status}`
    console.error(`[SportX API Error] ${method} ${path} (${response.status}): ${message}`, payload?.details || '')
    throw new ApiClientError(response.status, message, payload?.details || null)
  }

  return payload
}
