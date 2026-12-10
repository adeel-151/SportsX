import { useCallback, useEffect, useState } from 'react'
import { categoriesApi, messagesApi, usersApi, wishlistApi } from './api'
import { getAuthToken, setAuthToken, setUnauthorizedHandler } from './api/client'
import AppShell from './components/AppShell'
import AuthDialog from './components/AuthDialog'
import ProductDialog from './components/ProductDialog'
import AdminPage from './pages/AdminPage'
import MarketplacePage from './pages/MarketplacePage'
import MessagesPage from './pages/MessagesPage'
import OrdersPage from './pages/OrdersPage'
import ProfilePage from './pages/ProfilePage'
import ReviewsPage from './pages/ReviewsPage'
import SellListingPage from './pages/SellListingPage'
import SellerHubPage from './pages/SellerHubPage'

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
  const [wishlistIds, setWishlistIds] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [activeConversationId, setActiveConversationId] = useState('')
  const [toast, setToast] = useState('')

  useEffect(() => {
    const onHashChange = () => {
      setRoute(readRoute())
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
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
    } catch {
      // Categories will remain empty if backend is offline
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
      setUnreadCount(0)
      setToast('Your session expired. Please sign in again.')
    })
  }, [])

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
        setToast('Removed from wishlist.')
      } else {
        await wishlistApi.add(productId)
        setWishlistIds((prev) => (prev.includes(productId) ? prev : [...prev, productId]))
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

  const navRoute = route.startsWith('/seller') ? '/seller' : route

  let page
  if (!authReady) {
    page = (
      <main className="page-frame">
        <div className="info-banner">
          <strong>Loading SportX</strong>
          <span>Restoring your session...</span>
        </div>
      </main>
    )
  } else if (route === '/' || route === '/marketplace') {
    page = (
      <MarketplacePage
        categories={categories}
        wishlistIds={wishlistIds}
        user={user}
        onToggleSave={handleToggleWishlist}
        onSelect={setSelectedProduct}
        onRequireAuth={() => setShowAuth(true)}
      />
    )
  } else if (route === '/wishlist') {
    page = (
      <MarketplacePage
        categories={categories}
        wishlistIds={wishlistIds}
        user={user}
        onToggleSave={handleToggleWishlist}
        onSelect={setSelectedProduct}
        onRequireAuth={() => setShowAuth(true)}
        wishlistOnly
      />
    )
  } else if (route === '/seller') {
    page = <SellerHubPage user={user} onRequireAuth={() => setShowAuth(true)} />
  } else if (route === '/seller/new') {
    page = (
      <SellListingPage
        user={user}
        categories={categories}
        onRequireAuth={() => setShowAuth(true)}
        onPublished={() => setToast('Listing published successfully!')}
      />
    )
  } else if (route === '/orders') {
    page = <OrdersPage user={user} onRequireAuth={() => setShowAuth(true)} />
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
      wishlistCount={wishlistIds.length}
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
            background: '#0f172a',
            color: '#fff',
            padding: '0.75rem 1.1rem',
            borderRadius: '10px',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.25)',
            fontSize: '0.9rem',
          }}
        >
          {toast}
        </div>
      )}

      {page}

      <ProductDialog
        product={selectedProduct}
        user={user}
        saved={selectedProduct ? wishlistIds.includes(selectedProduct.id) : false}
        onClose={() => setSelectedProduct(null)}
        onToggleSave={handleToggleWishlist}
        onMessage={handleStartConversation}
        onRequireAuth={() => setShowAuth(true)}
        onOrderPlaced={() => setToast('Order placed!')}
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
