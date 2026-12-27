import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import {
  categoriesApi,
  messagesApi,
  notificationsApi,
  usersApi,
  wishlistApi,
} from './api/index.js'
import { getAuthToken, setAuthToken, setUnauthorizedHandler } from './api/client.js'
import AppShell from './components/AppShell'
import { PageLoader } from './components/Skeletons'
import AuthPage from './pages/AuthPage'
import MarketplacePage from './pages/MarketplacePage'
import { FALLBACK_CATEGORIES } from './utils/demoFallback.js'
import { readRecentProducts, recordRecentProduct } from './utils/recentProducts'
import { connectUserSocket, disconnectUserSocket } from './utils/socket'

// Secondary routes are code-split so the initial bundle stays focused on the
// marketplace, shared shell, and core purchase flow.
const AdminPage = lazy(() => import('./pages/AdminPage'))
const MessagesPage = lazy(() => import('./pages/MessagesPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))
const OrderDetailPage = lazy(() => import('./pages/OrderDetailPage'))
const OrdersPage = lazy(() => import('./pages/OrdersPage'))
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const ReviewsPage = lazy(() => import('./pages/ReviewsPage'))
const SellListingPage = lazy(() => import('./pages/SellListingPage'))
const SellerHubPage = lazy(() => import('./pages/SellerHubPage'))
const SellerStorefrontPage = lazy(() => import('./pages/SellerStorefrontPage'))
const TrustSafetyPage = lazy(() => import('./pages/TrustSafetyPage'))

function readHashLocation() {
  const raw = window.location.hash.replace(/^#/, '')
  if (!raw && typeof window !== 'undefined') {
    const pathname = window.location.pathname || '/'
    if (pathname !== '/' && pathname !== '/index.html') {
      return { path: pathname, search: window.location.search || '' }
    }
  }
  const [rawPath = '', rawSearch = ''] = raw.split('?')
  const path = rawPath.startsWith('/') ? rawPath : '/'
  return { path, search: rawSearch ? `?${rawSearch}` : '' }
}

export default function App() {
  const [hashLoc, setHashLoc] = useState(readHashLocation)
  const route = hashLoc.path
  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)

  const [categories, setCategories] = useState([])
  const [categoryError, setCategoryError] = useState('')
  const [wishlistIds, setWishlistIds] = useState([])
  const [wishlistTotal, setWishlistTotal] = useState(0)
  const [unreadCount, setUnreadCount] = useState(0)
  const [notifications, setNotifications] = useState([])
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0)
  const [liveOrderTick, setLiveOrderTick] = useState(0)
  const [liveMessageTick, setLiveMessageTick] = useState(0)
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [recentProducts, setRecentProducts] = useState(readRecentProducts)
  const [activeConversationId, setActiveConversationId] = useState('')
  const [catalogRefreshKey, setCatalogRefreshKey] = useState(0)
  const [toast, setToast] = useState('')

  useEffect(() => {
    const onHashChange = () => {
      const nextLoc = readHashLocation()
      setHashLoc((prev) => {
        if (prev.path !== nextLoc.path && window.location.hash.startsWith('#/')) {
          window.scrollTo({ top: 0, behavior: 'instant' })
        }
        return nextLoc
      })
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  // Cross-tab auth session sync
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === 'sportx_token' && !event.newValue) {
        setUser(null)
        setWishlistIds([])
        setWishlistTotal(0)
        setUnreadCount(0)
        setActiveConversationId('')
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(''), 3500)
    return () => clearTimeout(timer)
  }, [toast])

  const loadCategories = useCallback(async () => {
    try {
      const res = await categoriesApi.list()
      const apiCategories = res?.data?.categories || []
      setCategories(apiCategories.length > 0 ? apiCategories : FALLBACK_CATEGORIES)
      setCategoryError('')
    } catch (err) {
      console.error('[SportX Categories Error] Falling back to offline categories:', err)
      setCategories((prev) => (prev.length > 0 ? prev : FALLBACK_CATEGORIES))
      setCategoryError('')
    }
  }, [])

  const loadUserBadges = useCallback(async () => {
    try {
      const [wishRes, convoRes, notifRes] = await Promise.all([
        wishlistApi.list({ limit: 50 }),
        messagesApi.listConversations({ limit: 50 }),
        notificationsApi.list({ limit: 25 }).catch(() => null),
      ])
      const ids = (wishRes?.data?.items || [])
        .map((entry) => entry.product?._id)
        .filter(Boolean)
      setWishlistIds(ids)
      setWishlistTotal(wishRes?.data?.pagination?.total ?? ids.length)

      const unread = (convoRes?.data?.conversations || []).reduce(
        (sum, c) => sum + (c.unreadCount || 0),
        0,
      )
      setUnreadCount(unread)

      if (notifRes?.data) {
        setNotifications(notifRes.data.notifications || [])
        setUnreadNotificationCount(notifRes.data.unreadCount || 0)
      }
    } catch (err) {
      console.error('[SportX Badges Error] Could not refresh wishlist/messages/notifications:', err)
    }
  }, [])

  const signOut = useCallback(() => {
    disconnectUserSocket()
    setAuthToken('')
    setUser(null)
    setWishlistIds([])
    setWishlistTotal(0)
    setUnreadCount(0)
    setNotifications([])
    setUnreadNotificationCount(0)
    setActiveConversationId('')
    if (route !== '/') {
      window.location.hash = '#/'
    }
  }, [route])

  const requireSignIn = useCallback(() => {
    setSelectedProduct(null)
    if (readHashLocation().path !== '/signin') window.location.hash = '#/signin'
  }, [])

  // Register global 401 handler to clear stale tokens
  useEffect(() => {
    setUnauthorizedHandler(() => {
      disconnectUserSocket()
      setUser(null)
      setWishlistIds([])
      setWishlistTotal(0)
      setUnreadCount(0)
      setNotifications([])
      setUnreadNotificationCount(0)
      setToast('Your session expired. Please sign in again.')
    })
  }, [])

  // Connect real-time Socket.IO stream for live order & message notifications
  useEffect(() => {
    if (!user) {
      disconnectUserSocket()
      return undefined
    }

    const token = getAuthToken()
    const socket = connectUserSocket(token)
    if (!socket) return undefined

    const onNotification = (payload) => {
      if (!payload) return
      setNotifications((prev) => [payload, ...prev.slice(0, 29)])
      setUnreadNotificationCount((prev) => prev + 1)
      if (payload.title || payload.message) {
        setToast(payload.title ? `${payload.title}: ${payload.message || ''}`.trim() : payload.message)
      }
    }

    const onOrderLive = () => {
      setLiveOrderTick((tick) => tick + 1)
      setCatalogRefreshKey((key) => key + 1)
    }

    const onMessageLive = () => {
      setLiveMessageTick((tick) => tick + 1)
      setUnreadCount((count) => count + 1)
    }

    socket.on('notification:new', onNotification)
    socket.on('order:created', onOrderLive)
    socket.on('order:status_updated', onOrderLive)
    socket.on('message:new', onMessageLive)

    return () => {
      socket.off('notification:new', onNotification)
      socket.off('order:created', onOrderLive)
      socket.off('order:status_updated', onOrderLive)
      socket.off('message:new', onMessageLive)
    }
  }, [user])

  const handleMarkNotificationRead = useCallback(async (notificationId) => {
    if (!notificationId) return
    setNotifications((prev) =>
      prev.map((n) => (n._id === notificationId ? { ...n, isRead: true } : n)),
    )
    setUnreadNotificationCount((prev) => Math.max(0, prev - 1))
    try {
      const res = await notificationsApi.markRead(notificationId)
      if (typeof res?.data?.unreadCount === 'number') {
        setUnreadNotificationCount(res.data.unreadCount)
      }
    } catch {
      // Ignore network error on read acknowledgement
    }
  }, [])

  const handleMarkAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
    setUnreadNotificationCount(0)
    try {
      await notificationsApi.markAllRead()
    } catch {
      // Ignore network error on read acknowledgement
    }
  }, [])

  // Keep navigation badges (unread messages, wishlist) fresh while signed in.
  // Messaging is REST-only on the backend, so badges poll the documented endpoints.
  useEffect(() => {
    if (!user) return undefined
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      loadUserBadges()
    }, 20000)
    return () => clearInterval(interval)
  }, [user, loadUserBadges])

  // Hydrate categories + existing JWT session on startup
  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => {
      if (cancelled) return
      loadCategories()

      const token = getAuthToken()
      if (!token) {
        setAuthReady(true)
        return
      }

      usersApi
        .getMe()
        .then((res) => {
          if (!cancelled && res?.data?.user) {
            setUser(res.data.user)
            loadUserBadges()
          }
        })
        .catch(() => {
          setAuthToken('')
        })
        .finally(() => {
          if (!cancelled) setAuthReady(true)
        })
    })
    return () => {
      cancelled = true
    }
  }, [loadCategories, loadUserBadges])

  const handleAuthenticated = (authenticatedUser) => {
    setUser(authenticatedUser)
    window.location.hash = '#/'
    setToast(`Welcome, ${authenticatedUser.fullName}!`)
    loadUserBadges()
  }

  const handleSelectProduct = useCallback((product) => {
    setSelectedProduct(product)
    if (product?.id) {
      setRecentProducts(recordRecentProduct(product))
      const nextHash = `#/products/${product.id}`
      if (window.location.hash !== nextHash) {
        window.location.hash = nextHash
      }
    }
  }, [])

  const handleViewedProduct = useCallback((product) => {
    if (product?.id) {
      setRecentProducts(recordRecentProduct(product))
    }
  }, [])

  const handleToggleWishlist = async (productId) => {
    if (!user) {
      requireSignIn()
      return
    }
    const alreadySaved = wishlistIds.includes(productId)
    if (String(productId).startsWith('demo-')) {
      setWishlistIds((prev) =>
        alreadySaved ? prev.filter((id) => id !== productId) : [...prev, productId],
      )
      setWishlistTotal((prev) => (alreadySaved ? Math.max(0, prev - 1) : prev + 1))
      setToast(alreadySaved ? 'Removed from wishlist.' : 'Saved to wishlist.')
      return
    }
    try {
      if (alreadySaved) {
        await wishlistApi.remove(productId)
        setWishlistIds((prev) => prev.filter((id) => id !== productId))
        setWishlistTotal((prev) => Math.max(0, prev - 1))
        setToast('Removed from wishlist.')
      } else {
        await wishlistApi.add(productId)
        setWishlistIds((prev) => (prev.includes(productId) ? prev : [...prev, productId]))
        setWishlistTotal((prev) => prev + 1)
        setToast('Saved to wishlist.')
      }
    } catch (err) {
      setToast(err.message || 'Could not update wishlist.')
    }
  }

  const handleStartConversation = async (product) => {
    if (!user) {
      requireSignIn()
      return
    }
    try {
      // Check if a conversation on this product already exists before sending an initial inquiry
      const existingRes = await messagesApi.listConversations({ limit: 50 }).catch(() => null)
      const existingThread = (existingRes?.data?.conversations || []).find(
        (c) => String(c.productId?._id || c.productId) === String(product.id),
      )

      if (existingThread) {
        setActiveConversationId(existingThread._id)
        setSelectedProduct(null)
        window.location.hash = '#/messages'
        return
      }

      const res = await messagesApi.send({
        productId: product.id,
        messageText: `Hi! Is "${product.name}" still available?`,
      })
      const convoId = res?.data?.conversationId || ''
      setActiveConversationId(convoId)
      setSelectedProduct(null)
      window.location.hash = '#/messages'
    } catch (err) {
      setToast(err.message || 'Could not start conversation.')
    }
  }

  const productRouteId = route.startsWith('/products/')
    ? route.slice('/products/'.length).trim()
    : ''
  const navRoute =
    route === '/marketplace'
      ? '/'
      : productRouteId
        ? '/shop'
      : route === '/seller' || route.startsWith('/seller/')
      ? '/seller'
      : route.startsWith('/orders/')
        ? '/orders'
        : route.startsWith('/sellers/')
          ? '/'
          : route
  const editProductId = route.startsWith('/seller/edit/')
    ? route.slice('/seller/edit/'.length).trim()
    : ''
  const orderId = route.startsWith('/orders/') ? route.slice('/orders/'.length).trim() : ''
  const storefrontId = route.startsWith('/sellers/') ? route.slice('/sellers/'.length).trim() : ''

  const authSearchParams = new URLSearchParams(hashLoc.search || '')
  const verifyEmailToken =
    route === '/verify-email' ? authSearchParams.get('token')?.trim() || '' : ''
  const resetPasswordToken =
    route === '/reset-password' ? authSearchParams.get('token')?.trim() || '' : ''
  const resetPasswordEmail =
    route === '/reset-password' ? authSearchParams.get('email')?.trim() || '' : ''

  let page
  if (!authReady) {
    page = <PageLoader label="Restoring your SportX session" />
  } else if (
    route === '/signin' ||
    route === '/signup' ||
    route === '/verify-email' ||
    route === '/forgot-password' ||
    route === '/reset-password'
  ) {
    const authMode =
      route === '/signup'
        ? 'register'
        : route === '/verify-email'
          ? 'verify'
          : route === '/forgot-password'
            ? 'forgot'
            : route === '/reset-password'
              ? 'reset'
              : 'login'
    page = (
      <AuthPage
        key={`${route}:${verifyEmailToken}:${resetPasswordToken}`}
        mode={authMode}
        verifyToken={verifyEmailToken}
        resetToken={resetPasswordToken}
        initialEmail={resetPasswordEmail}
        onAuthenticated={handleAuthenticated}
      />
    )
  } else if (route === '/' || route === '/marketplace') {
    page = (
      <MarketplacePage
        key={`home:${hashLoc.search}`}
        categories={categories}
        categoryError={categoryError}
        onRetryCategories={loadCategories}
        wishlistIds={wishlistIds}
        recentProducts={recentProducts}
        user={user}
        refreshKey={catalogRefreshKey}
        routeBase="/"
        routeSearch={hashLoc.search}
        onToggleSave={handleToggleWishlist}
        onSelect={handleSelectProduct}
        onRequireAuth={requireSignIn}
      />
    )
  } else if (route === '/shop') {
    page = (
      <MarketplacePage
        key={`shop:${hashLoc.search}`}
        categories={categories}
        categoryError={categoryError}
        onRetryCategories={loadCategories}
        wishlistIds={wishlistIds}
        recentProducts={recentProducts}
        user={user}
        refreshKey={catalogRefreshKey}
        routeBase="/shop"
        routeSearch={hashLoc.search}
        onToggleSave={handleToggleWishlist}
        onSelect={handleSelectProduct}
        onRequireAuth={requireSignIn}
        browseOnly
      />
    )
  } else if (productRouteId) {
    page = (
      <ProductDetailPage
        key={productRouteId}
        productId={productRouteId}
        initialProduct={
          selectedProduct && String(selectedProduct.id) === String(productRouteId)
            ? selectedProduct
            : null
        }
        user={user}
        wishlistIds={wishlistIds}
        onSelectProduct={handleSelectProduct}
        onViewedProduct={handleViewedProduct}
        onToggleSave={handleToggleWishlist}
        onMessage={handleStartConversation}
        onRequireAuth={requireSignIn}
        onOrderPlaced={() => {
          setCatalogRefreshKey((k) => k + 1)
          setToast('Order placed!')
        }}
      />
    )
  } else if (route === '/wishlist') {
    page = (
      <MarketplacePage
        categories={categories}
        categoryError={categoryError}
        onRetryCategories={loadCategories}
        wishlistIds={wishlistIds}
        recentProducts={recentProducts}
        user={user}
        refreshKey={catalogRefreshKey}
        onToggleSave={handleToggleWishlist}
        onSelect={handleSelectProduct}
        onRequireAuth={requireSignIn}
        wishlistOnly
      />
    )
  } else if (route === '/seller') {
    page = <SellerHubPage user={user} onRequireAuth={requireSignIn} />
  } else if (route === '/seller/new' || editProductId) {
    page = (
      <SellListingPage
        user={user}
        categories={categories}
        editProductId={editProductId}
        onRequireAuth={requireSignIn}
        onPublished={() => {
          setCatalogRefreshKey((k) => k + 1)
          setToast(editProductId ? 'Listing updated!' : 'Listing published successfully!')
        }}
      />
    )
  } else if (route === '/orders') {
    page = <OrdersPage user={user} liveRefreshKey={liveOrderTick} onRequireAuth={requireSignIn} />
  } else if (orderId) {
    page = (
      <OrderDetailPage
        key={orderId}
        user={user}
        orderId={orderId}
        liveRefreshKey={liveOrderTick}
        onRequireAuth={requireSignIn}
      />
    )
  } else if (storefrontId) {
    page = (
      <SellerStorefrontPage
        key={storefrontId}
        sellerId={storefrontId}
        wishlistIds={wishlistIds}
        onToggleSave={handleToggleWishlist}
        onSelect={handleSelectProduct}
      />
    )
  } else if (route === '/trust-safety') {
    page = <TrustSafetyPage />
  } else if (route === '/messages') {
    page = (
      <MessagesPage
        user={user}
        initialConversationId={activeConversationId}
        liveRefreshKey={liveMessageTick}
        onRequireAuth={requireSignIn}
        onUnreadChange={setUnreadCount}
      />
    )
  } else if (route === '/profile') {
    page = (
      <ProfilePage
        key={user ? user._id : 'guest'}
        user={user}
        onUserUpdated={(updated) => {
          setUser(updated)
          setToast('Profile updated.')
        }}
        onSignOut={signOut}
        onRequireAuth={requireSignIn}
      />
    )
  } else if (route === '/reviews') {
    page = <ReviewsPage user={user} onRequireAuth={requireSignIn} />
  } else if (route === '/admin') {
    page = (
      <AdminPage
        user={user}
        onCategoriesChanged={loadCategories}
        onRequireAuth={requireSignIn}
      />
    )
  } else {
    page = <NotFoundPage requestedPath={route} />
  }

  return (
    <AppShell
      page={navRoute}
      wishlistCount={Math.max(wishlistTotal, wishlistIds.length)}
      unreadCount={unreadCount}
      notifications={notifications}
      unreadNotificationCount={unreadNotificationCount}
      onMarkNotificationRead={handleMarkNotificationRead}
      onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
      user={user}
      onSignIn={requireSignIn}
      onSignOut={signOut}
    >
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[9999] flex max-w-sm items-center gap-3 rounded-2xl border border-sx-accent/40 bg-sx-ink px-4 py-3 text-sm font-semibold text-white shadow-xl"
        >
          <span>{toast}</span>
          {toast.toLowerCase().includes('saved to wishlist') && (
            <a
              href="#/wishlist"
              onClick={() => setToast('')}
              className="shrink-0 rounded-lg bg-sx-accent/15 px-2.5 py-1 text-xs font-extrabold text-sx-lime transition-colors hover:bg-sx-accent hover:text-sx-ink"
            >
              View Saved
            </a>
          )}
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToast('')}
            className="ml-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white"
          >
            ×
          </button>
        </div>
      )}

      <Suspense fallback={<PageLoader label="Loading SportX page" />}>
        {page}
      </Suspense>
    </AppShell>
  )
}
