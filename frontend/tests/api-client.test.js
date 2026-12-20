import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  ApiClientError,
  buildQueryString,
  clearAllTrustedDeviceTokens,
  getAuthToken,
  getStaySignedInPreference,
  getTrustedDeviceToken,
  setAuthToken,
  setTrustedDeviceToken,
} from '../src/api/client.js'
import * as apiModules from '../src/api/index.js'

describe('Frontend API Client', () => {
  it('exposes ApiClientError with status, message, and validation details', () => {
    const details = { field: 'Select a valid condition.' }
    const error = new ApiClientError(422, 'Validation failed.', details)

    assert.equal(error.name, 'ApiClientError')
    assert.equal(error instanceof Error, true)
    assert.equal(error.status, 422)
    assert.equal(error.message, 'Validation failed.')
    assert.equal(error.details, details)
  })

  it('degrades gracefully when localStorage is unavailable (Node test runtime)', () => {
    assert.equal(getAuthToken(), '')
    assert.doesNotThrow(() => setAuthToken('token'))
    assert.doesNotThrow(() => setAuthToken(''))
    assert.equal(getStaySignedInPreference(), true)
    assert.equal(getTrustedDeviceToken('user@sportx.test'), '')
    assert.doesNotThrow(() => setTrustedDeviceToken('user@sportx.test', 'dev-token'))
    assert.doesNotThrow(() => clearAllTrustedDeviceTokens())
  })

  it('builds query strings while skipping null, undefined, and empty values', () => {
    assert.equal(buildQueryString(), '')
    assert.equal(buildQueryString({ role: 'seller', status: '', page: null }), '?role=seller')
    assert.equal(
      buildQueryString({ status: 'completed', limit: 50 }),
      '?status=completed&limit=50',
    )
  })

  it('keeps every documented backend endpoint reachable from the shared API module', () => {
    assert.equal(typeof apiModules.authApi.verifyOtp, 'function')
    assert.equal(typeof apiModules.authApi.verifyEmail, 'function')
    assert.equal(typeof apiModules.authApi.resendOtp, 'function')
    assert.equal(typeof apiModules.authApi.forgotPassword, 'function')
    assert.equal(typeof apiModules.authApi.resetPassword, 'function')
    assert.equal(typeof apiModules.authApi.changePassword, 'function')
    assert.equal(typeof apiModules.authApi.logoutAll, 'function')
    assert.equal(typeof apiModules.usersApi.getPublicProfile, 'function')
    assert.equal(typeof apiModules.usersApi.getLoginHistory, 'function')
    assert.equal(typeof apiModules.productsApi.updateStatus, 'function')
    assert.equal(typeof apiModules.wishlistApi.check, 'function')
    assert.equal(typeof apiModules.messagesApi.getMessages, 'function')
    assert.equal(typeof apiModules.notificationsApi.list, 'function')
    assert.equal(typeof apiModules.notificationsApi.markRead, 'function')
    assert.equal(typeof apiModules.notificationsApi.markAllRead, 'function')
    assert.equal(typeof apiModules.ordersApi.updateStatus, 'function')
    assert.equal(typeof apiModules.reviewsApi.getForUser, 'function')
    assert.equal(typeof apiModules.reportsApi.getMine, 'function')
    assert.equal(typeof apiModules.adminApi.getAnalytics, 'function')
    assert.equal(typeof apiModules.adminApi.getSystemAudit, 'function')
    assert.equal(typeof apiModules.adminApi.getLoginLogs, 'function')
    assert.equal(typeof apiModules.adminApi.getUserDetails, 'function')
    assert.equal(typeof apiModules.adminApi.revokeUserSessions, 'function')
    assert.equal(typeof apiModules.adminApi.featureListing, 'function')
    assert.equal(typeof apiModules.adminApi.listOrders, 'function')
  })
})
