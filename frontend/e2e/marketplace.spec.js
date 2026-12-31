import { expect, test } from '@playwright/test'

const CATEGORIES = [
  { _id: 'cat-cricket', name: 'Cricket', slug: 'cricket', icon: 'cricket', sortOrder: 1, isActive: true },
  { _id: 'cat-football', name: 'Football', slug: 'football', icon: 'football', sortOrder: 2, isActive: true },
  { _id: 'cat-badminton', name: 'Badminton', slug: 'badminton', icon: 'badminton', sortOrder: 3, isActive: true },
  { _id: 'cat-tennis', name: 'Tennis', slug: 'tennis', icon: 'tennis', sortOrder: 4, isActive: true },
  { _id: 'cat-fitness', name: 'Gym & Fitness', slug: 'gym-fitness', icon: 'dumbbell', sortOrder: 5, isActive: true },
  { _id: 'cat-basketball', name: 'Basketball', slug: 'basketball', icon: 'basketball', sortOrder: 6, isActive: true },
  { _id: 'cat-cycling', name: 'Cycling', slug: 'cycling', icon: 'bike', sortOrder: 7, isActive: true },
  { _id: 'cat-running', name: 'Running & Footwear', slug: 'running-footwear', icon: 'shoe', sortOrder: 8, isActive: true },
  { _id: 'cat-swimming', name: 'Swimming', slug: 'swimming', icon: 'swim', sortOrder: 9, isActive: true },
  { _id: 'cat-other', name: 'Other Sports', slug: 'other-sports', icon: 'trophy', sortOrder: 10, isActive: true },
]

const ADMIN_USER = {
  _id: 'user-admin-1',
  fullName: 'Amina Tariq',
  email: 'amina@sportx.test',
  phone: '+92 300 1112233',
  role: 'admin',
  accountStatus: 'active',
  ratingAvg: 4.9,
  ratingCount: 6,
  location: { city: 'Lahore', area: 'Gulberg' },
  createdAt: '2026-10-01T10:00:00.000Z',
}

const SELLER_USER = {
  _id: 'user-seller-1',
  fullName: 'Hamza Ali',
  email: 'hamza@sportx.test',
  role: 'seller',
  accountStatus: 'active',
  ratingAvg: 4.8,
  ratingCount: 5,
  location: { city: 'Lahore', area: 'Gulberg' },
  createdAt: '2026-09-15T10:00:00.000Z',
}

const PRODUCTS = [
  {
    _id: 'prod-1',
    title: 'English Willow Cricket Bat',
    description: 'Grade 1 English willow bat with fresh toe guard and grip.',
    brand: 'Gray-Nicolls',
    price: 18500,
    condition: 'good',
    quantity: 1,
    status: 'active',
    categorySlug: 'cricket',
    categoryId: CATEGORIES[0],
    sellerId: SELLER_USER,
    location: { city: 'Lahore', area: 'Gulberg' },
    images: [],
    isFeatured: true,
    viewsCount: 24,
    wishlistCount: 3,
    createdAt: '2026-12-10T10:00:00.000Z',
  },
  {
    _id: 'prod-2',
    title: 'Carbon Badminton Racket',
    description: 'Lightweight carbon frame strung at 24 lbs.',
    brand: 'Yonex',
    price: 9600,
    condition: 'new',
    quantity: 2,
    status: 'active',
    categorySlug: 'badminton',
    categoryId: CATEGORIES[2],
    sellerId: SELLER_USER,
    location: { city: 'Karachi', area: 'Clifton' },
    images: [],
    viewsCount: 41,
    wishlistCount: 7,
    createdAt: '2026-12-11T10:00:00.000Z',
  },
]

const SAMPLE_ORDER = {
  _id: 'ord-1',
  orderNumber: 'SX-20261215-100201',
  buyerId: ADMIN_USER,
  sellerId: SELLER_USER,
  productId: 'prod-2',
  productSnapshot: {
    title: 'Carbon Badminton Racket',
    brand: 'Yonex',
    condition: 'new',
    price: 9600,
  },
  quantity: 1,
  totalAmount: 9600,
  paymentMethod: 'meetup_cash',
  orderStatus: 'completed',
  shippingAddress: {
    fullName: 'Amina Tariq',
    phone: '+92 300 1112233',
    city: 'Lahore',
    addressLine: 'Liberty Market Gate 2',
  },
  statusHistory: [
    { status: 'pending', changedAt: '2026-12-14T10:00:00.000Z', note: 'Order submitted' },
    { status: 'confirmed', changedAt: '2026-12-14T12:00:00.000Z', note: 'Seller confirmed' },
    { status: 'completed', changedAt: '2026-12-15T15:00:00.000Z', note: 'Handover completed' },
  ],
  createdAt: '2026-12-14T10:00:00.000Z',
}

async function setupApiMocks(page, options = {}) {
  let changePasswordCalls = 0
  let sentMessages = [
    {
      _id: 'msg-1',
      senderId: SELLER_USER._id,
      messageText: 'Yes, the racket is available in Gulberg.',
      createdAt: '2026-12-15T11:00:00.000Z',
    },
  ]

  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' }),
  )
  await page.route('https://fonts.gstatic.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'font/woff2', body: '' }),
  )

  await page.route('**/socket.io/**', async (route) => {
    const reqUrl = route.request().url()
    if (route.request().method() === 'POST') {
      return route.fulfill({ status: 200, contentType: 'text/plain', body: 'ok' })
    }
    if (reqUrl.includes('sid=')) {
      return route.fulfill({ status: 200, contentType: 'text/plain', body: '6' })
    }
    return route.fulfill({
      status: 200,
      contentType: 'text/plain',
      body: '0{"sid":"mock-sid-1","upgrades":[],"pingInterval":25000,"pingTimeout":20000,"maxPayload":1000000}',
    })
  })

  await page.route('**/api/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname
    const method = request.method()

    const fulfillJson = (status, data) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(data),
      })

    if (path === '/api/health') {
      return fulfillJson(200, { service: 'sportx-api', status: 'ok' })
    }

    if (path === '/api/categories' && method === 'GET') {
      return fulfillJson(200, { success: true, data: { categories: CATEGORIES } })
    }

    if (path === '/api/products/conditions' && method === 'GET') {
      return fulfillJson(200, {
        success: true,
        data: {
          conditions: [
            { value: 'new', label: 'Brand New' },
            { value: 'like_new', label: 'Like New' },
            { value: 'good', label: 'Good' },
            { value: 'fair', label: 'Fair' },
          ],
        },
      })
    }

    if (path === '/api/products/recommendations' && method === 'GET') {
      return fulfillJson(200, {
        success: true,
        data: {
          mode: 'personalized',
          source: 'ai-service',
          products: [
            {
              _id: 'prod-rec-1',
              title: 'Adidas Predator Football Boots',
              description: 'Firm ground cleats in excellent match condition.',
              brand: 'Adidas',
              price: 11200,
              condition: 'like_new',
              quantity: 1,
              status: 'active',
              categorySlug: 'football',
              categoryId: CATEGORIES[1],
              sellerId: SELLER_USER,
              location: { city: 'Lahore', area: 'DHA' },
              images: [],
              recommendationReason: 'Matches your interest in Football',
            },
          ],
        },
      })
    }

    if (path === '/api/products/parse-search' && method === 'POST') {
      const body = request.postDataJSON() || {}
      const raw = String(body.query || '').trim()
      return fulfillJson(200, {
        success: true,
        data: {
          parsed: {
            isNaturalLanguage: true,
            originalQuery: raw,
            filters: {
              q: 'bat',
              category: 'cricket',
              condition: '',
              city: 'Lahore',
              minPrice: '',
              maxPrice: '20000',
              sort: 'newest',
            },
            summary: ['Sport: Cricket', 'City: Lahore', 'Max PKR 20,000'],
            confidence: 0.9,
            source: 'ai-service',
          },
        },
      })
    }

    if (path === '/api/products/classify-image' && method === 'POST') {
      return fulfillJson(200, {
        success: true,
        data: {
          classification: {
            hasSuggestion: true,
            suggestedCategoryId: 'cat-football',
            suggestedCategoryName: 'Football',
            suggestedCategorySlug: 'football',
            confidence: 0.86,
            reason: 'Matched visual footwear signals with Football equipment.',
            alternatives: [
              { name: 'Football', slug: 'football', categoryId: 'cat-football', confidence: 0.86 },
              { name: 'Running & Footwear', slug: 'running-footwear', categoryId: 'cat-running', confidence: 0.42 },
            ],
            source: 'ai-service',
          },
        },
      })
    }

    if (path === '/api/products/estimate-price' && method === 'POST') {
      return fulfillJson(200, {
        success: true,
        data: {
          estimate: {
            hasEstimate: true,
            suggestedPrice: 19500,
            minPrice: 17500,
            maxPrice: 22000,
            sampleSize: 3,
            exactBrandMatches: 2,
            confidence: 'medium',
            basis: 'Based on 3 active listings in cricket adjusted for like new condition.',
            source: 'ai-service',
          },
        },
      })
    }

    if (path === '/api/products/me/listings' && method === 'GET') {
      return fulfillJson(200, {
        success: true,
        data: {
          products: PRODUCTS,
          pagination: { total: PRODUCTS.length, page: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
        },
      })
    }

    if (path === '/api/products' && method === 'GET') {
      const q = (url.searchParams.get('q') || '').trim().toLowerCase()
      const category = (url.searchParams.get('category') || '').trim().toLowerCase()
      const condition = (url.searchParams.get('condition') || '').trim().toLowerCase()
      const city = (url.searchParams.get('city') || '').trim().toLowerCase()
      const minPrice = Number(url.searchParams.get('minPrice') || 0)
      const maxPrice = Number(url.searchParams.get('maxPrice') || 0)
      const filtered = PRODUCTS.filter((p) => {
        if (category && p.categorySlug !== category) return false
        if (condition && p.condition !== condition) return false
        if (city && !String(p.location?.city || '').toLowerCase().includes(city)) return false
        if (minPrice > 0 && p.price < minPrice) return false
        if (maxPrice > 0 && p.price > maxPrice) return false
        if (q && !`${p.title} ${p.brand} ${p.categorySlug}`.toLowerCase().includes(q)) return false
        return true
      })
      const reqPage = Math.max(1, Number(url.searchParams.get('page') || 1))
      const reqLimit = Math.max(1, Number(url.searchParams.get('limit') || 9))
      const total = filtered.length
      const totalPages = Math.max(1, Math.ceil(total / reqLimit))
      const paged = filtered.slice((reqPage - 1) * reqLimit, reqPage * reqLimit)
      return fulfillJson(200, {
        success: true,
        data: {
          products: paged,
          pagination: {
            total,
            page: reqPage,
            limit: reqLimit,
            totalPages,
            hasNextPage: reqPage < totalPages,
            hasPrevPage: reqPage > 1,
          },
        },
      })
    }

    if (path.startsWith('/api/products/') && path.endsWith('/similar') && method === 'GET') {
      return fulfillJson(200, {
        success: true,
        data: {
          source: 'ai-service',
          products: [
            {
              ...PRODUCTS[0],
              recommendationReason: 'Same sport category',
            },
          ],
        },
      })
    }

    if (path.startsWith('/api/products/') && method === 'GET') {
      const id = path.split('/').pop()
      const found = PRODUCTS.find((p) => p._id === id) || PRODUCTS[0]
      return fulfillJson(200, { success: true, data: { product: found } })
    }

    if (path === '/api/auth/register' && method === 'POST') {
      const body = request.postDataJSON() || {}
      return fulfillJson(201, {
        success: true,
        message: 'Activation link sent to your email.',
        data: {
          requiresEmailVerification: true,
          email: body.email || 'player@sportx.test',
          purpose: 'register',
          resendCooldownSeconds: 60,
        },
      })
    }

    if (path === '/api/auth/login' && method === 'POST') {
      const body = request.postDataJSON() || {}
      if (body.trustedDeviceToken === 'mock-trusted-device-30d') {
        return fulfillJson(200, {
          success: true,
          message: 'Signed in from your remembered device.',
          data: {
            token: 'mock-jwt-token-v1',
            user: ADMIN_USER,
            trustedDevice: true,
          },
        })
      }
      return fulfillJson(200, {
        success: true,
        message: 'Enter the 6-digit verification code sent to your email.',
        data: {
          requiresOtp: true,
          email: body.email || 'amina@sportx.test',
          purpose: 'login',
          resendCooldownSeconds: 60,
        },
      })
    }

    if ((path === '/api/auth/verify-otp' || path === '/api/auth/verify-email') && method === 'POST') {
      const body = request.postDataJSON() || {}
      if (!body.token && body.otp && body.otp !== '123456') {
        return fulfillJson(401, {
          success: false,
          message: 'Incorrect verification code (4 attempts left).',
        })
      }
      return fulfillJson(200, {
        success: true,
        data: {
          token: 'mock-jwt-token-v1',
          user: ADMIN_USER,
          ...(body.rememberMe ? { trustedDeviceToken: 'mock-trusted-device-30d' } : {}),
        },
      })
    }

    if ((path === '/api/auth/resend-otp' || path === '/api/auth/resend-verification') && method === 'POST') {
      return fulfillJson(200, {
        success: true,
        message: 'Fresh verification email sent.',
        data: { requiresOtp: true, resendCooldownSeconds: 60 },
      })
    }

    if (path === '/api/auth/forgot-password' && method === 'POST') {
      const body = request.postDataJSON() || {}
      return fulfillJson(200, {
        success: true,
        message: 'If an account matches that email, a reset link and 6-digit code have been sent.',
        data: { email: body.email || 'amina@sportx.test', expiresInSeconds: 900 },
      })
    }

    if (path === '/api/auth/reset-password' && method === 'POST') {
      const body = request.postDataJSON() || {}
      if (!body.token && body.otp && body.otp !== '123456') {
        return fulfillJson(401, {
          success: false,
          message: 'Incorrect reset code (4 attempts left).',
        })
      }
      return fulfillJson(200, {
        success: true,
        message: 'Password reset successfully. Sign in with your new password.',
      })
    }

    if (path === '/api/auth/change-password' && method === 'PUT') {
      changePasswordCalls += 1
      return fulfillJson(200, {
        success: true,
        message: 'Password updated successfully.',
        data: { token: 'mock-jwt-token-v2', user: ADMIN_USER },
      })
    }

    if (path === '/api/users/me' && method === 'GET') {
      return fulfillJson(200, { success: true, data: { user: ADMIN_USER } })
    }

    if (path === '/api/users/me/login-history' && method === 'GET') {
      return fulfillJson(200, {
        success: true,
        data: {
          logs: [
            {
              _id: 'log-1',
              eventType: 'login_success',
              status: 'success',
              method: 'otp',
              ip: '127.0.0.1',
              deviceSummary: 'Chrome on Windows',
              createdAt: '2026-12-20T10:00:00.000Z',
            },
          ],
        },
      })
    }

    if (path.startsWith('/api/users/') && method === 'GET') {
      return fulfillJson(200, { success: true, data: { user: SELLER_USER } })
    }

    if (path === '/api/wishlist' && method === 'GET') {
      return fulfillJson(200, {
        success: true,
        data: {
          items: [{ _id: 'w-1', product: PRODUCTS[1] }],
          pagination: { total: 1, page: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
        },
      })
    }

    if (path.startsWith('/api/wishlist/') && method === 'POST') {
      return fulfillJson(201, { success: true, data: { saved: true } })
    }

    if (path.startsWith('/api/wishlist/') && method === 'DELETE') {
      return fulfillJson(200, { success: true, data: { saved: false } })
    }

    if (path === '/api/messages/conversations' && method === 'GET') {
      return fulfillJson(200, {
        success: true,
        data: {
          conversations: [
            {
              _id: 'conv-1',
              otherParticipant: SELLER_USER,
              productId: PRODUCTS[1],
              lastMessageText: sentMessages[sentMessages.length - 1]?.messageText || '',
              unreadCount: 0,
            },
          ],
        },
      })
    }

    if (path === '/api/messages/conversations/conv-1' && method === 'GET') {
      return fulfillJson(200, { success: true, data: { messages: sentMessages } })
    }

    if (path === '/api/messages' && method === 'POST') {
      const payload = request.postDataJSON() || {}
      const created = {
        _id: `msg-${sentMessages.length + 1}`,
        senderId: ADMIN_USER._id,
        messageText: payload.messageText || 'Hello!',
        createdAt: new Date().toISOString(),
      }
      sentMessages = [...sentMessages, created]
      return fulfillJson(201, { success: true, data: { conversationId: 'conv-1', message: created } })
    }

    if (path === '/api/orders' && method === 'GET') {
      return fulfillJson(200, { success: true, data: { orders: [SAMPLE_ORDER] } })
    }

    if (path === '/api/orders/ord-1' && method === 'GET') {
      return fulfillJson(200, { success: true, data: { order: SAMPLE_ORDER } })
    }

    if (path.startsWith('/api/reviews/product/') && method === 'GET') {
      return fulfillJson(200, { success: true, data: { reviews: [] } })
    }

    if (path.startsWith('/api/reviews/user/') && method === 'GET') {
      return fulfillJson(200, {
        success: true,
        data: { reviews: [], summary: { ratingAvg: 4.9, ratingCount: 0 } },
      })
    }

    if (path === '/api/reports/me' && method === 'GET') {
      return fulfillJson(200, { success: true, data: { reports: [] } })
    }

    if (path === '/api/notifications' && method === 'GET') {
      return fulfillJson(200, {
        success: true,
        data: {
          notifications: [
            {
              _id: 'notif-1',
              type: 'order_placed',
              title: 'New order received',
              message: 'Order SX-20261215-100201 placed for Carbon Badminton Racket.',
              linkHash: '#/orders/ord-1',
              isRead: false,
              createdAt: '2026-12-20T10:05:00.000Z',
            },
          ],
          unreadCount: 1,
        },
      })
    }

    if (path === '/api/notifications/read-all' && method === 'PATCH') {
      return fulfillJson(200, { success: true, data: { unreadCount: 0 } })
    }

    if (path.startsWith('/api/notifications/') && method === 'PATCH') {
      return fulfillJson(200, { success: true, data: { unreadCount: 0 } })
    }

    if (path === '/api/admin/overview' && method === 'GET') {
      return fulfillJson(200, {
        success: true,
        data: {
          overview: {
            users: { total: 12, active: 11, suspended: 1 },
            products: { total: 8, active: 6, flagged: 1 },
            orders: { total: 4, completed: 2 },
            reports: { open: 1 },
          },
        },
      })
    }

    if (path === '/api/admin/analytics' && method === 'GET') {
      return fulfillJson(200, {
        success: true,
        data: {
          analytics: {
            activity: [{ date: '2026-12-15', users: 2, listings: 3, orders: 1 }],
            orderStatuses: [{ status: 'completed', count: 2 }],
            activeListingsByCategory: [{ category: 'Cricket', count: 3 }],
            openReportsByAge: { last24Hours: 1, oneToSevenDays: 0, overSevenDays: 0 },
          },
        },
      })
    }

    if (path === '/api/admin/system-audit' && method === 'GET') {
      return fulfillJson(200, {
        success: true,
        data: {
          audit: {
            capturedAt: '2026-12-20T12:00:00.000Z',
            runtime: {
              nodeVersion: 'v22.0.0',
              environment: 'production',
              uptimeSeconds: 1840,
              rssMb: 92.4,
              heapUsedMb: 54.2,
              heapTotalMb: 78.0,
              connectedSockets: 2,
            },
            dependencies: {
              database: { status: 'connected', pingMs: 14.2 },
              aiService: {
                status: 'online',
                pingMs: 38.5,
                configured: true,
                version: '1.3.0',
                visionProvider: 'clip-external',
                authProtected: true,
              },
              emailProviders: { brevoConfigured: true, resendConfigured: true },
            },
            ai: {
              telemetry: {
                configured: true,
                circuitState: 'closed',
                circuitRemainingMs: 0,
                consecutiveFailures: 0,
                totalCalls: 14,
                aiServiceCalls: 13,
                fallbackCalls: 1,
                fallbackRatePct: 7.14,
                endpoints: [
                  {
                    endpoint: '/parse-search',
                    totalCalls: 8,
                    aiServiceCalls: 8,
                    fallbackCalls: 0,
                    fallbackRatePct: 0,
                    avgLatencyMs: 22.4,
                    maxLatencyMs: 41.2,
                    lastSource: 'ai-service',
                    lastError: '',
                    lastErrorAt: null,
                  },
                ],
              },
              adoption: {
                activeListings: 12,
                aiCategorizedListings: 7,
                aiPricedListings: 6,
                interactions30d: { total: 48, view: 26, search: 12, wishlist: 7, order: 3 },
              },
            },
            api: {
              totalSamples: 120,
              requestsLastMinute: 12,
              avgLatencyMs: 28.4,
              p50LatencyMs: 21.0,
              p95LatencyMs: 64.5,
              p99LatencyMs: 112.0,
              maxLatencyMs: 145.0,
              errorRatePct: 0,
              statusBreakdown: { s2xx: 118, s3xx: 0, s4xx: 2, s5xx: 0 },
              slowestEndpoints: [{ route: 'GET /api/products', hits: 42, avgMs: 34.2, maxMs: 92.1, errors: 0 }],
            },
            alerts: [],
          },
        },
      })
    }

    if (path === '/api/admin/ai/diagnostics' && method === 'POST') {
      return fulfillJson(200, {
        success: true,
        data: {
          diagnostics: {
            checkedAt: '2026-12-20T12:05:00.000Z',
            checks: [
              {
                module: 'Natural-Language Search',
                endpoint: '/parse-search',
                ok: true,
                source: 'ai-service',
                latencyMs: 18.2,
                detail: 'Extracted cricket · Lahore · max PKR 20000',
              },
              {
                module: 'Fair Price Estimator',
                endpoint: '/estimate-price',
                ok: true,
                source: 'ai-service',
                latencyMs: 21.5,
                detail: 'Suggested PKR 19,500 (medium confidence)',
              },
              {
                module: 'Personalized Recommendations',
                endpoint: '/recommendations',
                ok: true,
                source: 'ai-service',
                latencyMs: 15.8,
                detail: 'Ranked 2 items (personalized mode)',
              },
            ],
          },
        },
      })
    }

    if (path === '/api/admin/audit-logs' && method === 'GET') {
      return fulfillJson(200, {
        success: true,
        data: {
          logs: [
            {
              _id: 'audit-1',
              adminEmail: 'amina@sportx.test',
              summary: 'Featured listing "English Willow Cricket Bat"',
              createdAt: '2026-12-20T11:30:00.000Z',
            },
          ],
          pagination: { total: 1, page: 1, limit: 15, totalPages: 1 },
        },
      })
    }

    if (path === '/api/admin/login-logs' && method === 'GET') {
      return fulfillJson(200, {
        success: true,
        data: {
          logs: [
            {
              _id: 'login-1',
              email: 'amina@sportx.test',
              fullName: 'Amina Tariq',
              role: 'admin',
              eventType: 'login_success',
              status: 'success',
              method: 'otp',
              ip: '127.0.0.1',
              deviceSummary: 'Chrome on Windows',
              createdAt: '2026-12-20T11:00:00.000Z',
            },
          ],
          pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
        },
      })
    }

    if (path === '/api/admin/orders' && method === 'GET') {
      return fulfillJson(200, {
        success: true,
        data: { orders: [SAMPLE_ORDER], pagination: { total: 1, page: 1, totalPages: 1 } },
      })
    }

    if (/^\/api\/admin\/users\/[^/]+\/details$/.test(path) && method === 'GET') {
      return fulfillJson(200, {
        success: true,
        data: {
          user: SELLER_USER,
          stats: { listingsCount: 2, buyerOrdersCount: 0, sellerOrdersCount: 1, trustedDeviceCount: 1 },
          recentLogins: [],
        },
      })
    }

    if (/^\/api\/admin\/listings\/[^/]+\/feature$/.test(path) && method === 'PATCH') {
      const payload = request.postDataJSON() || {}
      return fulfillJson(200, {
        success: true,
        data: { product: { ...PRODUCTS[0], isFeatured: Boolean(payload.isFeatured) } },
      })
    }

    if (path === '/api/admin/listings' && method === 'GET') {
      return fulfillJson(200, { success: true, data: { products: PRODUCTS } })
    }

    if (path === '/api/admin/users' && method === 'GET') {
      return fulfillJson(200, { success: true, data: { users: [ADMIN_USER, SELLER_USER] } })
    }

    if (path === '/api/admin/reports' && method === 'GET') {
      return fulfillJson(200, {
        success: true,
        data: { reports: [], pagination: { page: 1, totalPages: 1, total: 0 } },
      })
    }

    if (options.onUnhandledApi) {
      return options.onUnhandledApi(route, path, method)
    }

    return fulfillJson(200, { success: true, data: {} })
  })

  return {
    getChangePasswordCalls: () => changePasswordCalls,
  }
}

test.describe('SportX E2E & Responsive Acceptance', () => {
  test('guest discovery: landing navigation, logo categories, shop search/filters, and product modal', async ({ page }) => {
    const errors = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    page.on('pageerror', (err) => errors.push(err.message))

    await setupApiMocks(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/#/')

    await expect(page.locator('#sx-top-bar')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: /Find Your Gear/i })).toBeVisible()
    await expect(page.locator('.sx-hero-bg-photo')).toBeVisible()
    await expect(page.locator('.sx-hero input[type="search"]')).toHaveCount(0)
    await expect(page.locator('#catalog')).toHaveCount(0)

    const primaryNavLabels = await page
      .locator('nav[aria-label="Primary navigation"] a')
      .allTextContents()
    expect(primaryNavLabels.map((s) => s.trim())).toEqual([
      'Home',
      'Browse Equipment',
      'Sell Equipment',
      'How It Works',
    ])

    await expect(page.locator('header').getByRole('link', { name: 'Search equipment' })).toBeVisible()
    await expect(page.locator('header').getByRole('link', { name: /Messages/i })).toHaveCount(0)

    await expect(page.locator('.sx-category-card', { hasText: 'Cricket' })).toBeVisible()
    await expect(page.locator('#category-spotlight img')).toBeVisible()
    await page.locator('.sx-category-card', { hasText: 'Cycling' }).hover()
    await expect(page.locator('#category-spotlight').getByRole('link', { name: /Explore Cycling/i })).toBeVisible()
    expect(await page.locator('#categories svg').count()).toBeGreaterThanOrEqual(10)

    // Landing page horizontal carousels (Recently Listed + Trending Items) + For SportX Sellers section
    await expect(page.locator('#recently-listed')).toBeVisible()
    await expect(page.locator('#recently-listed').getByRole('button', { name: 'Scroll Recently Listed Equipment left' })).toBeVisible()
    await expect(page.locator('#recently-listed').getByRole('button', { name: 'Scroll Recently Listed Equipment right' })).toBeVisible()
    await expect(page.locator('#recently-listed').getByRole('link', { name: /View All/i })).toHaveAttribute('href', '#/shop?sort=newest')

    await expect(page.locator('#trending-items')).toBeVisible()
    await expect(page.locator('#trending-items').getByRole('button', { name: 'Scroll Trending Items left' })).toBeVisible()
    await expect(page.locator('#trending-items').getByRole('button', { name: 'Scroll Trending Items right' })).toBeVisible()
    await expect(page.locator('#trending-items').getByRole('link', { name: /View All/i })).toHaveAttribute('href', '#/shop?sort=popular')

    await expect(page.locator('#sell-equipment').getByText('For SportX Sellers')).toBeVisible()
    await expect(page.locator('#sell-equipment').getByText('Post gear in under 2 minutes.')).toBeVisible()
    await expect(page.locator('.sx-cta-section')).toHaveCount(0)
    const trustAndSellerChecks = await page.evaluate(() => {
      const sellRect = document.querySelector('#sell-equipment')?.getBoundingClientRect()
      const trustEl = document.querySelector('#trust-and-safety')
      const trustRect = trustEl?.getBoundingClientRect()
      const panelEl = document.querySelector('.sx-trust-panel')
      const trustBg = trustEl ? getComputedStyle(trustEl).backgroundColor : ''
      const panelBg = panelEl ? getComputedStyle(panelEl).backgroundColor : ''
      const panelBorder = panelEl ? getComputedStyle(panelEl).borderTopWidth : ''
      return {
        sellerBeforeTrust: Boolean(sellRect && trustRect && sellRect.bottom <= trustRect.top + 4),
        trustFullWidth: Boolean(trustRect && Math.round(trustRect.width) === window.innerWidth),
        trustBg,
        panelBg,
        panelBorder,
      }
    })
    expect(trustAndSellerChecks.sellerBeforeTrust).toBe(true)
    expect(trustAndSellerChecks.trustFullWidth).toBe(true)
    expect(trustAndSellerChecks.trustBg).toBe('rgb(255, 255, 255)')
    expect(trustAndSellerChecks.panelBg).toBe('rgb(255, 255, 255)')
    expect(trustAndSellerChecks.panelBorder).toBe('0px')

    await expect(page.locator('footer').getByRole('heading', { name: 'Explore' })).toBeVisible()
    await expect(page.locator('footer').getByRole('heading', { name: 'Sell' })).toBeVisible()
    await expect(page.locator('footer').getByRole('heading', { name: 'Community' })).toBeVisible()

    // Scroll through the landing page so lazy-loaded images load, then verify none are broken
    const imageCount = await page.locator('img').count()
    expect(imageCount).toBeGreaterThan(0)
    for (let i = 0; i < imageCount; i += 1) {
      const img = page.locator('img').nth(i)
      await img.scrollIntoViewIfNeeded()
      await expect
        .poll(async () =>
          img.evaluate((el) => el.complete && el.naturalWidth > 0),
        )
        .toBe(true)
    }

    // Open Browse Equipment (#/shop) via navbar and test integrated Sports Categories
    await page.locator('nav[aria-label="Primary navigation"]').getByRole('link', { name: 'Browse Equipment' }).click()
    await expect(page.getByRole('heading', { name: 'Browse All Equipment' })).toBeVisible()
    await expect(page.locator('#shop-categories')).toBeVisible()
    expect(await page.locator('#shop-categories svg').count()).toBeGreaterThanOrEqual(10)
    const stripSingleLine = await page.evaluate(() => {
      const strip = document.querySelector('#shop-categories .sx-category-strip')
      if (!strip) return false
      const btns = Array.from(strip.querySelectorAll('button'))
      return btns.length > 0 && btns.every((b) => Math.abs(b.getBoundingClientRect().top - btns[0].getBoundingClientRect().top) <= 2)
    })
    expect(stripSingleLine).toBe(true)
    await page.locator('#shop-categories').getByRole('button', { name: 'Cricket' }).click()
    await expect(page.getByRole('heading', { name: 'Cricket Equipment' })).toBeVisible()
    await expect(page.locator('#catalog').getByText('English Willow Cricket Bat')).toBeVisible()
    await expect(page.locator('#catalog').getByText('Carbon Badminton Racket')).toBeHidden()

    // Reset filters on #/shop, verify wishlist/category badges on cards, pagination, & expandable Filters & Tools panel
    await page.getByRole('button', { name: 'Reset filters' }).click()
    await expect(page.getByRole('heading', { name: 'Browse All Equipment' })).toBeVisible()
    await expect(page.locator('.sx-shop-sidebar')).toHaveCount(0)
    await expect(page.locator('#sx-expandable-filters')).toHaveCount(0)
    await expect(page.locator('#catalog').getByRole('button', { name: /Save Carbon Badminton Racket to wishlist/i })).toBeVisible()
    await expect(page.locator('#catalog').getByText('Carbon Badminton Racket')).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Catalog pagination' })).toBeVisible()
    await expect(page.getByLabel('Listings per page')).toHaveValue('9')

    // Expand Filters & Tools panel -> open Fair Price Estimator, estimate & apply price range
    await page.locator('#sx-filters-toggle').click()
    await expect(page.locator('#sx-expandable-filters')).toBeVisible()
    await page.locator('#sx-expandable-filters').getByRole('button', { name: /Fair Price Estimator/i }).click()
    await page.locator('#sx-expandable-filters').getByRole('button', { name: 'Estimate market price' }).click()
    await expect(page.locator('#sx-expandable-filters').getByText(/Market value:\s*PKR 19,500/i)).toBeVisible()
    await page.locator('#sx-expandable-filters').getByRole('button', { name: /Filter listings to PKR 17,500/i }).click()
    await expect(page.locator('#catalog').getByText('English Willow Cricket Bat')).toBeVisible()
    await expect(page.locator('#catalog').getByText('Carbon Badminton Racket')).toBeHidden()
    await page.locator('#sx-expandable-filters').getByRole('button', { name: 'Reset filters' }).click()
    await expect(page.locator('#catalog').getByText('Carbon Badminton Racket')).toBeVisible()
    await page.locator('#sx-expandable-filters').getByRole('button', { name: 'Hide filters' }).click()
    await expect(page.locator('#sx-expandable-filters')).toHaveCount(0)

    // Shop search (plain 1-word query + Natural-Language Smart Search)
    const shopSearch = page.locator('.sx-shop-search input[type="search"]')
    await shopSearch.fill('Racket')
    await page.locator('.sx-shop-search button[type="submit"]').click()
    await expect(page.locator('#catalog').getByText('Carbon Badminton Racket')).toBeVisible()
    await expect(page.locator('#catalog').getByText('English Willow Cricket Bat')).toBeHidden()

    await shopSearch.fill('cricket bat under 20000 in Lahore')
    await page.locator('.sx-shop-search button[type="submit"]').click()
    await expect(page.getByText('Smart search applied:')).toBeVisible()
    await expect(page.locator('#catalog').getByText('English Willow Cricket Bat')).toBeVisible()
    await expect(page.locator('#catalog').getByText('Carbon Badminton Racket')).toBeHidden()
    await page.getByRole('button', { name: 'Use exact phrase' }).click()
    await expect(page.getByText('Smart search applied:')).toBeHidden()
    await page.getByRole('button', { name: 'Reset filters' }).click()
    await expect(page.getByText('Carbon Badminton Racket')).toBeVisible()

    // Re-filter to Racket before opening product modal
    await shopSearch.fill('Racket')
    await page.locator('.sx-shop-search button[type="submit"]').click()
    await expect(page.getByText('Carbon Badminton Racket')).toBeVisible()

    // Open Product Detail Page (#/products/:id) + verify specs, reviews, Similar Gear, share & back link
    await page.locator('#catalog').getByRole('button', { name: 'View Carbon Badminton Racket' }).click()
    await expect(page).toHaveURL(/#\/products\/prod-2$/)
    await expect(page.getByRole('heading', { name: 'Carbon Badminton Racket', level: 1 })).toBeVisible()
    await expect(page.getByText('Equipment Specifications')).toBeVisible()
    await expect(page.getByText('Similar gear to compare')).toBeVisible()
    await expect(page.getByText('English Willow Cricket Bat')).toBeVisible()
    await page.getByRole('button', { name: 'Copy listing link' }).click()
    await expect(page.getByText('Copied link')).toBeVisible()
    await page.getByRole('link', { name: /Back to Browse Equipment/i }).click()
    await expect(page).toHaveURL(/#\/shop$/)

    // Personalized AI Recommendations & Recently Viewed shelf on #/shop
    await expect(page.locator('#recently-viewed')).toBeVisible()
    await expect(page.locator('#recently-viewed').getByText('Carbon Badminton Racket')).toBeVisible()
    await expect(page.locator('#recommended-equipment')).toBeVisible()
    await expect(page.locator('#recommended-equipment').getByText('Adidas Predator Football Boots')).toBeVisible()
    await expect(page.locator('#recommended-equipment').getByText('Matches your interest in Football')).toBeVisible()

    // City filter + Quick Budget Preset inside expandable Filters & Tools panel
    await page.locator('#sx-filters-toggle').click()
    await expect(page.locator('#sx-expandable-filters')).toBeVisible()
    await page.getByLabel('Filter by city').fill('Lahore')
    await expect(page.getByRole('button', { name: /City: Lahore/i })).toBeVisible()
    await expect(page.locator('#catalog').getByText('English Willow Cricket Bat')).toBeVisible()
    await expect(page.locator('#catalog').getByText('Carbon Badminton Racket')).toBeHidden()
    await page.getByRole('button', { name: /City: Lahore/i }).click()

    // Quick Budget Preset inside expandable panel
    await page.getByRole('button', { name: 'PKR 5k–15k' }).click()
    await expect(page.locator('#catalog').getByText('Carbon Badminton Racket')).toBeVisible()
    await expect(page.locator('#catalog').getByText('English Willow Cricket Bat')).toBeHidden()
    await page.getByRole('button', { name: 'PKR 5k–15k' }).click()
    await page.locator('#sx-filters-toggle').click()
    await expect(page.locator('#sx-expandable-filters')).toHaveCount(0)

    await shopSearch.blur()
    await page.keyboard.press('/')
    await expect(shopSearch).toBeFocused()

    // Deep-link shareable Product Detail Page (#/products/:id) + URL-synced filters (#/shop?category=cricket)
    await page.goto('/#/products/prod-2')
    await expect(page.getByRole('heading', { name: 'Carbon Badminton Racket', level: 1 })).toBeVisible()
    await page.getByRole('link', { name: /Back to Browse Equipment/i }).click()
    await expect(page.getByRole('heading', { name: 'Browse All Equipment' })).toBeVisible()

    await page.goto('/#/shop?category=cricket&sort=price_asc')
    await expect(page.getByRole('heading', { name: 'Cricket Equipment' })).toBeVisible()
    await expect(page.locator('#catalog').getByText('English Willow Cricket Bat')).toBeVisible()
    await expect(page.locator('#catalog').getByText('Carbon Badminton Racket')).toBeHidden()

    await page.goto('/#/non-existent-route')
    await expect(page.getByRole('heading', { name: /Out of bounds/i })).toBeVisible()
    await expect(page.getByText('/non-existent-route')).toBeVisible()
    await page.locator('main').getByRole('link', { name: 'Browse Equipment', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Browse All Equipment' })).toBeVisible()

    expect(errors).toEqual([])
  })

  test('responsive acceptance: zero horizontal overflow and aligned containers across 3840px (4K), 2560px, 1440px, 1280px, 1024px, 768px, 640px, 390px, and 360px', async ({ page }) => {
    await setupApiMocks(page)
    const viewports = [
      { width: 3840, height: 2160 },
      { width: 2560, height: 1440 },
      { width: 1440, height: 900 },
      { width: 1280, height: 800 },
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
      { width: 640, height: 900 },
      { width: 390, height: 844 },
      { width: 360, height: 780 },
    ]

    for (const vp of viewports) {
      await page.setViewportSize(vp)
      await page.goto('/#/')
      await expect(page.getByRole('heading', { name: /Find Your Gear/i })).toBeVisible()
      const landingLayout = await page.evaluate(() => {
        const headerEl = document.querySelector('header')
        const headerBox = document.querySelector('header > div')?.getBoundingClientRect()
        const heroBox = document.querySelector('.sx-hero .sx-container')?.getBoundingClientRect()
        const navLinks = Array.from(document.querySelectorAll('nav[aria-label="Primary navigation"] a'))
        const maxNavHeight = navLinks.reduce((m, el) => Math.max(m, el.getBoundingClientRect().height), 0)
        return {
          overflow: document.documentElement.scrollWidth > window.innerWidth,
          topBarCount: document.querySelectorAll('#sx-top-bar').length,
          headerPosition: headerEl ? getComputedStyle(headerEl).position : '',
          headerLeft: Math.round(headerBox?.left || 0),
          headerWidth: Math.round(headerBox?.width || 0),
          heroLeft: Math.round(heroBox?.left || 0),
          heroWidth: Math.round(heroBox?.width || 0),
          maxNavHeight: Math.round(maxNavHeight),
        }
      })
      expect(landingLayout.overflow, `Horizontal overflow on landing page at ${vp.width}px`).toBe(false)
      expect(landingLayout.topBarCount, `No top announcement bar at ${vp.width}px`).toBe(0)
      expect(landingLayout.headerPosition, `Sticky header at ${vp.width}px`).toBe('sticky')
      expect(
        Math.abs(landingLayout.headerLeft - landingLayout.heroLeft),
        `Header/hero left edge alignment at ${vp.width}px`,
      ).toBeLessThanOrEqual(2)
      expect(
        Math.abs(landingLayout.headerWidth - landingLayout.heroWidth),
        `Header/hero container width match at ${vp.width}px`,
      ).toBeLessThanOrEqual(2)
      if (vp.width >= 1024) {
        expect(landingLayout.maxNavHeight, `Single-line desktop nav links at ${vp.width}px`).toBeLessThanOrEqual(44)
      }
      if (vp.width >= 2400) {
        expect(landingLayout.heroWidth, `Ultra-wide scaling at ${vp.width}px`).toBeGreaterThanOrEqual(1500)
      }

      await page.goto('/#/shop')
      await expect(page.getByText('English Willow Cricket Bat')).toBeVisible()
      await expect(page.locator('#shop-categories')).toBeVisible()
      await page.locator('#sx-filters-toggle').click()
      await expect(page.locator('#sx-expandable-filters')).toBeVisible()
      const shopOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      )
      expect(shopOverflow, `Horizontal overflow on shop page (with filters expanded) at ${vp.width}px`).toBe(false)
      await page.locator('#sx-filters-toggle').click()

      await page.goto('/#/products/prod-2')
      await expect(page.getByRole('heading', { name: 'Carbon Badminton Racket', level: 1 })).toBeVisible()
      const detailOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      )
      expect(detailOverflow, `Horizontal overflow on product detail page at ${vp.width}px`).toBe(false)

      await page.goto('/#/signin')
      await expect(page.getByRole('heading', { name: 'Sign in to SportX' })).toBeVisible()
      const authOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      )
      expect(authOverflow, `Horizontal overflow on signin page at ${vp.width}px`).toBe(false)

      await page.goto('/#/not-found-check')
      await expect(page.getByRole('heading', { name: /Out of bounds/i })).toBeVisible()
      const notFoundOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      )
      expect(notFoundOverflow, `Horizontal overflow on 404 page at ${vp.width}px`).toBe(false)
    }

    // Mobile nav drawer on landing and filter drawer on shop at 390px
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/#/')
    await page.getByRole('button', { name: 'Open navigation menu' }).click()
    await expect(page.locator('#sx-mobile-drawer')).toBeVisible()
    await page.locator('#sx-mobile-drawer').getByRole('button', { name: 'Close navigation menu' }).click()
    await expect(page.locator('#sx-mobile-drawer')).toBeHidden()

    await page.goto('/#/shop')
    await page.locator('#sx-filters-toggle').click()
    await expect(page.getByRole('region', { name: /Filter & Sort Equipment/i })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('region', { name: /Filter & Sort Equipment/i })).toHaveCount(0)
    await expect(page.getByRole('dialog', { name: /Filter & Sort Equipment/i })).toBeHidden()
  })

  test('authenticated buyer, seller, admin, and password-change workflows render cleanly', async ({ page }) => {
    const errors = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    page.on('pageerror', (err) => errors.push(err.message))

    const mockTracker = await setupApiMocks(page)
    await page.setViewportSize({ width: 1280, height: 800 })
    // Sign Up validation + Email Activation Link screen
    await page.goto('/#/signup')
    await page.getByRole('button', { name: 'Create Account & Send Link' }).click()
    await expect(page.getByText('Full name is required.')).toBeVisible()
    await expect(page.getByText('Mobile or phone number is required.')).toBeVisible()
    await expect(page.getByText('Email address is required.')).toBeVisible()

    await page.locator('input[name="fullName"]').fill('Amina Tariq')
    await page.locator('input[name="phone"]').fill('+92 300 1234567')
    await page.locator('input[name="email"]').fill('amina@sportx.test')
    await page.locator('input[name="password"]').fill('StrongPass123')
    await page.locator('input[name="confirmPassword"]').fill('StrongPass123')
    await page.getByRole('button', { name: 'Create Account & Send Link' }).click()
    await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible()

    // Forgot & Reset Password flow
    await page.goto('/#/forgot-password')
    await page.locator('input[name="email"]').fill('amina@sportx.test')
    await page.getByRole('button', { name: 'Send Reset Code & Link' }).click()
    await expect(page.locator('input[name="otp"]')).toBeVisible()
    await page.locator('input[name="otp"]').fill('123456')
    await page.locator('input[name="newPassword"]').fill('StrongPass123')
    await page.locator('input[name="confirmNewPassword"]').fill('StrongPass123')
    await page.locator('form button[type="submit"]').click()
    await expect(page.getByRole('heading', { name: 'Password updated' })).toBeVisible()

    // Sign In with mandatory 6-digit Email OTP verification & Stay Signed In (30 days)
    await page.goto('/#/signin')
    await expect(page.locator('input[name="rememberMe"]')).toBeChecked()
    await page.locator('input[name="email"]').fill('amina@sportx.test')
    await page.locator('input[name="password"]').fill('StrongPass123')
    await page.locator('form button[type="submit"]').click()
    await expect(page.getByRole('heading', { name: 'Enter verification code' })).toBeVisible()
    await page.locator('input[name="otp"]').fill('123456')
    await page.getByRole('button', { name: 'Verify & Sign In' }).click()

    await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible()
    await expect(page.locator('header').getByRole('link', { name: /Messages/i })).toBeVisible()

    // Sign Out and Sign In again on remembered browser -> skips OTP cleanly
    await page.getByRole('button', { name: 'Account menu' }).click()
    await page.getByRole('menuitem', { name: 'Sign Out' }).click()
    await page.goto('/#/signin')
    await expect(page.locator('input[name="email"]')).toHaveValue('amina@sportx.test')
    await page.locator('input[name="password"]').fill('StrongPass123')
    await page.locator('main').getByRole('button', { name: 'Sign In', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible()
    await expect(page.locator('header').getByRole('link', { name: /Messages/i })).toBeVisible()

    // Verify signed-in navbar stays single-line with zero overflow even at tight 1024px tablet-landscape
    await page.setViewportSize({ width: 1024, height: 768 })
    const signedIn1024 = await page.evaluate(() => {
      const headerRect = document.querySelector('header')?.getBoundingClientRect()
      const navLinks = Array.from(document.querySelectorAll('nav[aria-label="Primary navigation"] a'))
      const maxNavHeight = navLinks.reduce((m, el) => Math.max(m, el.getBoundingClientRect().height), 0)
      return {
        overflow: document.documentElement.scrollWidth > window.innerWidth,
        maxNavHeight: Math.round(maxNavHeight),
        headerHeight: Math.round(headerRect?.height || 0),
      }
    })
    expect(signedIn1024.overflow).toBe(false)
    expect(signedIn1024.maxNavHeight).toBeLessThanOrEqual(44)
    expect(signedIn1024.headerHeight).toBeLessThanOrEqual(80)
    await page.setViewportSize({ width: 1280, height: 800 })

    // Orders + Order Detail
    await page.goto('/#/orders')
    await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible()
    await expect(page.getByText('SX-20261215-100201')).toBeVisible()
    await page.goto('/#/orders/ord-1')
    await expect(page.getByRole('heading', { name: 'SX-20261215-100201' })).toBeVisible()
    await expect(page.getByText('Handover details')).toBeVisible()

    // Messages + quick reply suggestion + send reply
    await page.goto('/#/messages')
    await expect(page.getByText('Yes, the racket is available in Gulberg.').last()).toBeVisible()
    await page.getByRole('button', { name: 'Is this still available?' }).click()
    await expect(page.getByRole('textbox', { name: 'Message' })).toHaveValue('Is this still available?')
    await page.getByRole('textbox', { name: 'Message' }).fill('Can we meet at 5 PM?')
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(page.getByText('Can we meet at 5 PM?').last()).toBeVisible()

    // Seller Hub + Create Listing + Readiness Meter + AI Photo Classification + AI Price Guide + Storefront
    await page.goto('/#/seller')
    await expect(page.getByRole('heading', { name: 'Your listings' })).toBeVisible()
    await page.goto('/#/seller/new')
    await expect(page.getByRole('heading', { name: 'Create a listing' })).toBeVisible()
    await expect(page.getByText(/Listing readiness:/i)).toBeVisible()
    const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2Z0AAAAASUVORK5CYII='
    await page.locator('input[type="file"]').setInputFiles({
      name: 'football-boots.png',
      mimeType: 'image/png',
      buffer: Buffer.from(pngBase64, 'base64'),
    })
    await expect(page.getByText(/Suggested sport:\s*Football/i)).toBeVisible()
    await page.getByRole('button', { name: 'Apply Football' }).click()
    await expect(page.locator('select[name="categoryId"]')).toHaveValue('cat-football')
    await page.getByRole('button', { name: 'Estimate price' }).click()
    await expect(page.getByText(/Suggested asking price: PKR 19,500/i)).toBeVisible()
    await page.getByRole('button', { name: 'Apply PKR 19,500' }).click()
    await expect(page.locator('input[name="price"]')).toHaveValue('19500')
    await page.goto('/#/sellers/user-seller-1')
    await expect(page.getByRole('heading', { name: 'Hamza Ali' }).first()).toBeVisible()

    // Profile + Change Password
    await page.goto('/#/profile')
    await expect(page.getByRole('heading', { name: 'Account security' })).toBeVisible()
    await page.getByLabel('Current password').fill('StrongPass123')
    await page.getByLabel('New password', { exact: true }).fill('BetterPass456')
    await page.getByLabel('Confirm new password').fill('BetterPass456')
    await page.getByRole('button', { name: 'Update password' }).click()
    await expect(page.getByText(/Password updated/i)).toBeVisible()
    expect(mockTracker.getChangePasswordCalls()).toBe(1)

    // Reviews, Trust & Safety, Live Notifications Bell, and Admin Operations
    await page.goto('/#/reviews')
    await expect(page.getByRole('heading', { name: 'Ratings & reviews' })).toBeVisible()
    await page.goto('/#/trust-safety')
    await expect(page.getByRole('heading', { name: 'Trust & Safety' })).toBeVisible()

    // Live Notifications Bell dropdown
    await page.getByRole('button', { name: /Notifications/i }).click()
    await expect(page.getByRole('dialog', { name: 'Live notifications' })).toBeVisible()
    await expect(page.getByText(/New order received/i)).toBeVisible()
    await page.keyboard.press('Escape')

    // Admin Overview, System Audit, Login Logs, Listings Feature & User Governance
    await page.goto('/#/admin')
    await expect(page.getByRole('heading', { name: 'Marketplace moderation' })).toBeVisible()
    await expect(page.getByText('Marketplace analytics')).toBeVisible()
    await page.getByRole('tab', { name: 'System Audit' }).click()
    await expect(page.getByRole('heading', { name: /Live System Audit/i })).toBeVisible()
    await expect(page.getByText('28.4 ms')).toBeVisible()
    await expect(page.getByRole('heading', { name: /AI Engine & Intelligence Monitor/i })).toBeVisible()
    await expect(page.getByText('CLIP Vision AI')).toBeVisible()
    await page.getByRole('button', { name: 'Run AI Smoke Test' }).click()
    await expect(page.getByText('Latest AI Smoke Test Results')).toBeVisible()
    await expect(page.getByText('Natural-Language Search')).toBeVisible()
    await page.getByRole('tab', { name: 'Login Logs' }).click()
    await expect(page.getByRole('heading', { name: /Login Activity/i })).toBeVisible()
    await expect(page.getByText('Chrome on Windows').first()).toBeVisible()
    await page.getByRole('tab', { name: 'Listings' }).click()
    await expect(page.getByRole('button', { name: '★ Featured' })).toBeVisible()
    await page.getByRole('tab', { name: 'Users' }).click()
    await page.getByRole('button', { name: 'Inspect' }).first().click()
    await expect(page.getByRole('dialog', { name: 'Manage user account' })).toBeVisible()
    await page.getByRole('button', { name: 'Close', exact: true }).click()

    expect(errors).toEqual([])
  })
})
