import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { categoriesApi, messagesApi, usersApi, wishlistApi } from './api/index.js'
import { getAuthToken, setAuthToken, setUnauthorizedHandler } from './api/client.js'
import AppShell from './components/AppShell'
import AuthDialog from './components/AuthDialog'
import ProductDialog from './components/ProductDialog'
import { PageLoader } from './components/Skeletons'
import MarketplacePage from './pages/MarketplacePage'

// Secondary routes are code-split so the initial bundle only carries the
// marketplace screen, the shell, and the auth/product dialogs.
const AdminPage = lazy(() => import('./pages/AdminPage'))
const MessagesPage = lazy(() => import('./pages/MessagesPage'))
const OrderDetailPage = lazy(() => import('./pages/OrderDetailPage'))
const OrdersPage = lazy(() => import('./pages/OrdersPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const ReviewsPage = lazy(() => import('./pages/ReviewsPage'))
const SellListingPage = lazy(() => import('./pages/SellListingPage'))
const SellerHubPage = lazy(() => import('./pages/SellerHubPage'))
const SellerStorefrontPage = lazy(() => import('./pages/SellerStorefrontPage'))
const TrustSafetyPage = lazy(() => import('./pages/TrustSafetyPage'))

function readRoute() {
  const hash = window.location.hash.replace(/^#/, '')
  return hash.startsWith('/') ? hash : '/'
}

function NotFoundPage() {
  return (
    <main className="page-frame not-found">
      <p className="eyebrow">404 · Page not found</p>
      <h1>We could not find that page.</h1>
      <p>Return to the marketplace to browse sports equipment.</p>
      <a className="primary-action page-action" href="#/">
        Back to marketplace
      </a>
    </main>
  )
}

export default function App() {
  const [route, setRoute] = useState(readRoute)
  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [showAuth, setShowAuth] = useState(false)

  const [categories, setCategories] = useState([])
  const [categoryError, setCategoryError] = useState('')
  const [wishlistIds, setWishlistIds] = useState([])
  const [wishlistTotal, setWishlistTotal] = useState(0)
  const [unreadCount, setUnreadCount] = useState(0)
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [activeConversationId, setActiveConversationId] = useState('')
  const [catalogRefreshKey, setCatalogRefreshKey] = useState(0)
  const [toast, setToast] = useState('')

  useEffect(() => {
    const onHashChange = () => {
      setRoute(readRoute())
      window.scrollTo({ top: 0, behavior: 'instant' })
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
      setCategories(res?.data?.categories || [])
      setCategoryError('')
    } catch (err) {
      setCategoryError(err.message || 'Could not load sports categories.')
    }
  }, [])

  const loadUserBadges = useCallback(async () => {
    try {
      const [wishRes, convoRes] = await Promise.all([
        wishlistApi.list({ limit: 50 }),
        messagesApi.listConversations({ limit: 50 }),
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
    } catch {
      // Ignore transient badge errors
    }
  }, [])

  const signOut = useCallback(() => {
    setAuthToken('')
    setUser(null)
    setWishlistIds([])
    setWishlistTotal(0)
    setUnreadCount(0)
    setActiveConversationId('')
    if (route !== '/') {
      window.location.hash = '#/'
    }
  }, [route])

  // Register global 401 handler to clear stale tokens
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null)
      setWishlistIds([])
      setWishlistTotal(0)
      setUnreadCount(0)
      setToast('Your session expired. Please sign in again.')
    })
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
    loadCategories()

    const token = getAuthToken()
    if (!token) {
      setAuthReady(true)
      return
    }

    usersApi
      .getMe()
      .then((res) => {
        if (res?.data?.user) {
          setUser(res.data.user)
          loadUserBadges()
        }
      })
      .catch(() => {
        setAuthToken('')
      })
      .finally(() => setAuthReady(true))
  }, [loadCategories, loadUserBadges])

  const handleAuthenticated = (authenticatedUser) => {
    setUser(authenticatedUser)
    setShowAuth(false)
    setToast(`Welcome, ${authenticatedUser.fullName}!`)
    loadUserBadges()
  }

  const handleCloseProduct = useCallback(() => setSelectedProduct(null), [])

  const handleToggleWishlist = async (productId) => {
    if (!user) {
      setShowAuth(true)
      return
    }
    const alreadySaved = wishlistIds.includes(productId)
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
      setShowAuth(true)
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

  const navRoute =
    route === '/marketplace'
      ? '/'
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

  let page
  if (!authReady) {
    page = <PageLoader label="Restoring your SportX session" />
  } else if (route === '/' || route === '/marketplace') {
    page = (
      <MarketplacePage
        categories={categories}
        categoryError={categoryError}
        onRetryCategories={loadCategories}
        wishlistIds={wishlistIds}
        user={user}
        refreshKey={catalogRefreshKey}
        onToggleSave={handleToggleWishlist}
        onSelect={setSelectedProduct}
        onRequireAuth={() => setShowAuth(true)}
      />
    )
  } else if (route === '/shop') {
    page = (
      <MarketplacePage
        categories={categories}
        categoryError={categoryError}
        onRetryCategories={loadCategories}
        wishlistIds={wishlistIds}
        user={user}
        refreshKey={catalogRefreshKey}
        onToggleSave={handleToggleWishlist}
        onSelect={setSelectedProduct}
        onRequireAuth={() => setShowAuth(true)}
        browseOnly
      />
    )
  } else if (route === '/wishlist') {
    page = (
      <MarketplacePage
        categories={categories}
        categoryError={categoryError}
        onRetryCategories={loadCategories}
        wishlistIds={wishlistIds}
        user={user}
        refreshKey={catalogRefreshKey}
        onToggleSave={handleToggleWishlist}
        onSelect={setSelectedProduct}
        onRequireAuth={() => setShowAuth(true)}
        wishlistOnly
      />
    )
  } else if (route === '/seller') {
    page = <SellerHubPage user={user} onRequireAuth={() => setShowAuth(true)} />
  } else if (route === '/seller/new' || editProductId) {
    page = (
      <SellListingPage
        user={user}
        categories={categories}
        editProductId={editProductId}
        onRequireAuth={() => setShowAuth(true)}
        onPublished={() => {
          setCatalogRefreshKey((k) => k + 1)
          setToast(editProductId ? 'Listing updated!' : 'Listing published successfully!')
        }}
      />
    )
  } else if (route === '/orders') {
    page = <OrdersPage user={user} onRequireAuth={() => setShowAuth(true)} />
  } else if (orderId) {
    page = (
      <OrderDetailPage
        key={orderId}
        user={user}
        orderId={orderId}
        onRequireAuth={() => setShowAuth(true)}
      />
    )
  } else if (storefrontId) {
    page = (
      <SellerStorefrontPage
        key={storefrontId}
        sellerId={storefrontId}
        wishlistIds={wishlistIds}
        onToggleSave={handleToggleWishlist}
        onSelect={setSelectedProduct}
      />
    )
  } else if (route === '/trust-safety') {
    page = <TrustSafetyPage />
  } else if (route === '/messages') {
    page = (
      <MessagesPage
        user={user}
        initialConversationId={activeConversationId}
        onRequireAuth={() => setShowAuth(true)}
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
        onRequireAuth={() => setShowAuth(true)}
      />
    )
  } else if (route === '/reviews') {
    page = <ReviewsPage user={user} onRequireAuth={() => setShowAuth(true)} />
  } else if (route === '/admin') {
    page = (
      <AdminPage
        user={user}
        onCategoriesChanged={loadCategories}
        onRequireAuth={() => setShowAuth(true)}
      />
    )
  } else {
    page = <NotFoundPage />
  }

  return (
    <AppShell
      page={navRoute}
      wishlistCount={Math.max(wishlistTotal, wishlistIds.length)}
      unreadCount={unreadCount}
      user={user}
      onSignIn={() => setShowAuth(true)}
      onSignOut={signOut}
    >
      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: '1.25rem',
            right: '1.25rem',
            zIndex: 9999,
            background: '#101b2b',
            color: '#fff',
            padding: '0.75rem 1.1rem',
            borderRadius: '10px',
            boxShadow: '0 8px 24px rgba(16, 27, 43, 0.25)',
            fontSize: '0.9rem',
          }}
        >
          {toast}
        </div>
      )}

      <Suspense fallback={<PageLoader label="Loading SportX page" />}>
        {page}
      </Suspense>

      <ProductDialog
        key={selectedProduct?.id || 'product-dialog'}
        product={selectedProduct}
        user={user}
        saved={selectedProduct ? wishlistIds.includes(selectedProduct.id) : false}
        onClose={handleCloseProduct}
        onToggleSave={handleToggleWishlist}
        onMessage={handleStartConversation}
        onRequireAuth={() => setShowAuth(true)}
        onOrderPlaced={() => {
          setCatalogRefreshKey((k) => k + 1)
          setToast('Order placed!')
        }}
      />

      {showAuth && (
        <AuthDialog
          onClose={() => setShowAuth(false)}
          onAuthenticated={handleAuthenticated}
        />
      )}
    </AppShell>
  )
}
