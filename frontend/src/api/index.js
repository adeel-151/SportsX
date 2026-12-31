import { apiFetch, buildQueryString } from './client.js'

export const authApi = {
  register: (payload) => apiFetch('/api/auth/register', { method: 'POST', body: payload, auth: false }),
  login: (payload) => apiFetch('/api/auth/login', { method: 'POST', body: payload, auth: false }),
  verifyOtp: (payload) => apiFetch('/api/auth/verify-otp', { method: 'POST', body: payload, auth: false }),
  verifyEmail: (payload) => apiFetch('/api/auth/verify-email', { method: 'POST', body: payload, auth: false }),
  resendOtp: (payload) => apiFetch('/api/auth/resend-otp', { method: 'POST', body: payload, auth: false }),
  forgotPassword: (payload) =>
    apiFetch('/api/auth/forgot-password', { method: 'POST', body: payload, auth: false }),
  resetPassword: (payload) =>
    apiFetch('/api/auth/reset-password', { method: 'POST', body: payload, auth: false }),
  changePassword: (payload) => apiFetch('/api/auth/change-password', { method: 'PUT', body: payload }),
  logoutAll: () => apiFetch('/api/auth/logout-all', { method: 'POST' }),
}

export const usersApi = {
  getMe: () => apiFetch('/api/users/me'),
  updateMe: (payload) => apiFetch('/api/users/me', { method: 'PUT', body: payload }),
  getLoginHistory: () => apiFetch('/api/users/me/login-history'),
  getPublicProfile: (id) => apiFetch(`/api/users/${id}`, { auth: false }),
}

export const categoriesApi = {
  list: (params = {}) => apiFetch(`/api/categories${buildQueryString(params)}`),
  get: (slugOrId) => apiFetch(`/api/categories/${slugOrId}`),
  create: (payload) => apiFetch('/api/categories', { method: 'POST', body: payload }),
  update: (id, payload) => apiFetch(`/api/categories/${id}`, { method: 'PUT', body: payload }),
  deactivate: (id) => apiFetch(`/api/categories/${id}`, { method: 'DELETE' }),
}

export const productsApi = {
  getConditions: () => apiFetch('/api/products/conditions', { auth: false }),
  getRecommendations: (params = {}) =>
    apiFetch(`/api/products/recommendations${buildQueryString(params)}`),
  getSimilar: (id, params = {}) =>
    apiFetch(`/api/products/${id}/similar${buildQueryString(params)}`),
  parseSearch: (query) =>
    apiFetch('/api/products/parse-search', { method: 'POST', body: { query } }),
  estimatePrice: (payload) =>
    apiFetch('/api/products/estimate-price', { method: 'POST', body: payload }),
  classifyImage: (file, hintText = '') => {
    const formData = new FormData()
    formData.append('images', file)
    if (hintText) formData.append('hintText', hintText)
    return apiFetch('/api/products/classify-image', { method: 'POST', body: formData })
  },
  list: (params = {}) => apiFetch(`/api/products${buildQueryString(params)}`),
  getById: (id) => apiFetch(`/api/products/${id}`),
  getMyListings: (params = {}) => apiFetch(`/api/products/me/listings${buildQueryString(params)}`),
  uploadImages: (files) => {
    const formData = new FormData()
    files.forEach((file) => formData.append('images', file))
    return apiFetch('/api/products/upload-images', { method: 'POST', body: formData })
  },
  create: (payload) => apiFetch('/api/products', { method: 'POST', body: payload }),
  update: (id, payload) => apiFetch(`/api/products/${id}`, { method: 'PUT', body: payload }),
  updateStatus: (id, status) => apiFetch(`/api/products/${id}/status`, { method: 'PATCH', body: { status } }),
  remove: (id) => apiFetch(`/api/products/${id}`, { method: 'DELETE' }),
}

export const wishlistApi = {
  list: (params = {}) => apiFetch(`/api/wishlist${buildQueryString(params)}`),
  check: (productId) => apiFetch(`/api/wishlist/check/${productId}`),
  add: (productId) => apiFetch(`/api/wishlist/${productId}`, { method: 'POST' }),
  remove: (productId) => apiFetch(`/api/wishlist/${productId}`, { method: 'DELETE' }),
}

export const messagesApi = {
  listConversations: (params = {}) => apiFetch(`/api/messages/conversations${buildQueryString(params)}`),
  getMessages: (conversationId, params = {}) =>
    apiFetch(`/api/messages/conversations/${conversationId}${buildQueryString(params)}`),
  send: (payload) => apiFetch('/api/messages', { method: 'POST', body: payload }),
}

export const notificationsApi = {
  list: (params = {}) => apiFetch(`/api/notifications${buildQueryString(params)}`),
  markRead: (id) => apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => apiFetch('/api/notifications/read-all', { method: 'PATCH' }),
}

export const ordersApi = {
  place: (payload) => apiFetch('/api/orders', { method: 'POST', body: payload }),
  list: (params = {}) => apiFetch(`/api/orders${buildQueryString(params)}`),
  getById: (id) => apiFetch(`/api/orders/${id}`),
  updateStatus: (id, status, note = '') =>
    apiFetch(`/api/orders/${id}/status`, { method: 'PATCH', body: { status, note } }),
}

export const reviewsApi = {
  create: (payload) => apiFetch('/api/reviews', { method: 'POST', body: payload }),
  getForProduct: (productId, params = {}) =>
    apiFetch(`/api/reviews/product/${productId}${buildQueryString(params)}`, { auth: false }),
  getForUser: (userId, params = {}) =>
    apiFetch(`/api/reviews/user/${userId}${buildQueryString(params)}`, { auth: false }),
}

export const reportsApi = {
  create: (payload) => apiFetch('/api/reports', { method: 'POST', body: payload }),
  getMine: () => apiFetch('/api/reports/me'),
}

export const adminApi = {
  getOverview: () => apiFetch('/api/admin/overview'),
  getAnalytics: (period = '30d') =>
    apiFetch(`/api/admin/analytics${buildQueryString({ period })}`),
  getSystemAudit: () => apiFetch('/api/admin/system-audit'),
  runAiDiagnostics: () => apiFetch('/api/admin/ai/diagnostics', { method: 'POST' }),
  getAuditLogs: (params = {}) => apiFetch(`/api/admin/audit-logs${buildQueryString(params)}`),
  getLoginLogs: (params = {}) => apiFetch(`/api/admin/login-logs${buildQueryString(params)}`),
  listUsers: (params = {}) => apiFetch(`/api/admin/users${buildQueryString(params)}`),
  getUserDetails: (id) => apiFetch(`/api/admin/users/${id}/details`),
  updateUserStatus: (id, accountStatus, reason = '') =>
    apiFetch(`/api/admin/users/${id}/status`, {
      method: 'PATCH',
      body: { accountStatus, ...(reason ? { reason } : {}) },
    }),
  updateUserRole: (id, role) =>
    apiFetch(`/api/admin/users/${id}/role`, { method: 'PATCH', body: { role } }),
  revokeUserSessions: (id) =>
    apiFetch(`/api/admin/users/${id}/revoke-sessions`, { method: 'POST' }),
  verifyUserEmail: (id) =>
    apiFetch(`/api/admin/users/${id}/verify-email`, { method: 'PATCH' }),
  listListings: (params = {}) => apiFetch(`/api/admin/listings${buildQueryString(params)}`),
  moderateListing: (id, status) =>
    apiFetch(`/api/admin/listings/${id}/moderate`, { method: 'PATCH', body: { status } }),
  featureListing: (id, isFeatured) =>
    apiFetch(`/api/admin/listings/${id}/feature`, { method: 'PATCH', body: { isFeatured } }),
  listOrders: (params = {}) => apiFetch(`/api/admin/orders${buildQueryString(params)}`),
  listReports: (params = {}) => apiFetch(`/api/admin/reports${buildQueryString(params)}`),
  resolveReport: (id, payload) =>
    apiFetch(`/api/admin/reports/${id}/resolve`, { method: 'PATCH', body: payload }),
}
