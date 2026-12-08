import { useEffect, useRef, useState } from 'react'
import AppShell from './components/AppShell'
import Icon from './components/Icon'
import SportIcon from './components/SportIcon'
import AdminPage from './pages/AdminPage'
import MarketplacePage from './pages/MarketplacePage'
import MessagesPage from './pages/MessagesPage'
import OrdersPage from './pages/OrdersPage'
import ProfilePage from './pages/ProfilePage'
import ReviewsPage from './pages/ReviewsPage'
import SellListingPage from './pages/SellListingPage'
import SellerHubPage from './pages/SellerHubPage'
import {
  initialConversations,
  initialOrders,
  initialPendingListings,
  initialProducts,
  initialReviews,
  initialUsers,
} from './data/marketplace'

function ProductDialog({ product, saved, onClose, onToggleSave, onMessage }) {
  if (!product) return null
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="modal product-modal" role="dialog" aria-modal="true" aria-labelledby="product-title" onMouseDown={(event) => event.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        <div className="modal-product-image" style={{ backgroundColor: product.color }}>
          {!product.image && <SportIcon className="modal-sport-icon" name={product.sportIcon} size={100} />}
          {product.image && <img src={product.image} alt={product.name} />}
        </div>
        <div className="modal-product-copy">
          <p className="eyebrow">{product.category} · {product.condition}</p>
          <h2 id="product-title">{product.name}</h2>
          <div className="modal-price">PKR {new Intl.NumberFormat('en-PK').format(product.price)} {product.oldPrice && <del>PKR {new Intl.NumberFormat('en-PK').format(product.oldPrice)}</del>}</div>
          <p>{product.description || `Quality ${product.condition.toLowerCase()} gear from ${product.brand}, ready for its next game.`}</p>
          <span className="modal-location"><Icon name="pin" size={16} /> {product.location}{product.seller ? ` · Listed by ${product.seller}` : ''}</span>
          <div className="modal-actions">
            <button className="primary-action" onClick={() => onMessage(product)}>Message seller</button>
            <button className="secondary-action" onClick={() => onToggleSave(product.id)}><Icon name="heart" size={18} />{saved ? 'Saved' : 'Save'}</button>
          </div>
        </div>
      </section>
    </div>
  )
}

function AuthDialog({ onClose, onAuthenticated }) {
  const [mode, setMode] = useState('login')
  const submit = (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    onAuthenticated({
      name: formData.get('fullName') || 'SportX Member',
      email: formData.get('email') || 'member@sportx.example',
    })
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="modal form-modal auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title" onMouseDown={(event) => event.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        <span className="brand-mark large">SX</span>
        <h2 id="auth-title">{mode === 'login' ? 'Welcome to SportX' : 'Create your account'}</h2>
        <p>{mode === 'login' ? 'Sign in to manage listings and connect with buyers.' : 'Join SportX as a buyer or seller.'}</p>
        <form onSubmit={submit}>
          {mode === 'register' && <>
            <label>Full name<input name="fullName" required autoComplete="name" placeholder="Your name" /></label>
            <label>Account type<select name="role" defaultValue="buyer"><option value="buyer">Buyer</option><option value="seller">Seller</option><option value="both">Buyer and seller</option></select></label>
          </>}
          <label>Email<input name="email" required type="email" autoComplete="email" placeholder="you@example.com" /></label>
          <label>Password<input name="password" required type="password" minLength="8" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="At least 8 characters" /></label>
          <button className="primary-action full-width" type="submit">{mode === 'login' ? 'Sign in' : 'Create account'}</button>
        </form>
        <p className="auth-notice" role="note">Demo UI only. Passwords are not verified; this session resets on refresh.</p>
        <button className="auth-switch" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'New to SportX? Create an account' : 'Already have an account? Sign in'}
        </button>
      </section>
    </div>
  )
}

function NotFoundPage() {
  return <main className="page-frame not-found"><p className="eyebrow">404 · Page not found</p><h1>This page is out of play.</h1><p>Choose a section from the navigation to continue.</p><a className="primary-action page-action" href="#/">Back to marketplace</a></main>
}

function getRoute() {
  return window.location.hash.replace(/^#/, '') || '/'
}

export default function App() {
  const [route, setRoute] = useState(getRoute)
  const [products, setProducts] = useState(initialProducts)
  const [wishlist, setWishlist] = useState([2])
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [showAuth, setShowAuth] = useState(false)
  const [isSignedIn, setIsSignedIn] = useState(false)
  const [orders, setOrders] = useState(initialOrders)
  const [conversations, setConversations] = useState(initialConversations)
  const [reviews, setReviews] = useState(initialReviews)
  const [users, setUsers] = useState(initialUsers)
  const [pendingListings, setPendingListings] = useState(initialPendingListings)
  const [profile, setProfile] = useState({ name: 'SportX Member', email: 'member@sportx.example', role: 'Buyer / Seller', city: 'Lahore', about: '' })
  const imageUrls = useRef([])

  useEffect(() => {
    const updateRoute = () => setRoute(getRoute())
    window.addEventListener('hashchange', updateRoute)
    return () => window.removeEventListener('hashchange', updateRoute)
  }, [])

  useEffect(() => () => {
    imageUrls.current.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  const toggleWishlist = (id) => {
    setWishlist((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  }

  const publishListing = (product) => {
    setProducts((current) => [product, ...current])
    window.location.hash = '#/seller'
  }

  const startConversation = (product) => {
    const person = product.seller || 'Seller'
    setConversations((current) => {
      const exists = current.some((conversation) => conversation.person === person && conversation.item === product.name)
      return exists ? current : [{ id: Date.now(), person, item: product.name, unread: 0, messages: [] }, ...current]
    })
    setSelectedProduct(null)
    window.location.hash = '#/messages'
  }

  const sendMessage = (id, message) => setConversations((current) => current.map((conversation) => conversation.id === id
    ? { ...conversation, messages: [...conversation.messages, { text: message, sender: 'you' }] }
    : conversation))
  const markConversationRead = (id) => setConversations((current) => current.map((conversation) => conversation.id === id ? { ...conversation, unread: 0 } : conversation))
  const updateOrder = (id, status) => setOrders((current) => current.map((order) => order.id === id ? { ...order, status } : order))
  const changeListingStatus = (id, status) => {
    setProducts((current) => current.map((product) => product.id === id ? { ...product, status } : product))
    if (status === 'Reserved') setWishlist((current) => current.filter((item) => item !== id))
  }
  const removeListing = (id) => {
    setProducts((current) => current.filter((product) => product.id !== id))
    setWishlist((current) => current.filter((item) => item !== id))
  }
  const updateUserStatus = (id) => setUsers((current) => current.map((user) => user.id === id ? { ...user, status: user.status === 'Suspended' ? 'Active' : 'Suspended' } : user))
  const reviewListing = (id, decision) => {
    if (decision === 'approved') {
      const listing = pendingListings.find((item) => item.id === id)
      if (listing) setProducts((current) => [{ ...listing, status: 'Active', oldPrice: null }, ...current])
    }
    setPendingListings((current) => current.filter((listing) => listing.id !== id))
  }
  const unreadCount = conversations.reduce((total, conversation) => total + conversation.unread, 0)
  const navRoute = route.startsWith('/seller') ? '/seller' : route
  const signOut = () => {
    setIsSignedIn(false)
    if (route !== '/') window.location.hash = '#/'
  }

  let page
  if (route === '/' || route === '/marketplace') {
    page = <MarketplacePage products={products.filter((product) => product.status !== 'Reserved')} wishlist={wishlist} onToggleSave={toggleWishlist} onSelect={setSelectedProduct} />
  } else if (route === '/wishlist') {
    page = <MarketplacePage products={products.filter((product) => product.status !== 'Reserved')} wishlist={wishlist} onToggleSave={toggleWishlist} onSelect={setSelectedProduct} wishlistOnly />
  } else if (route === '/seller') {
    page = <SellerHubPage products={products} onChangeStatus={changeListingStatus} onRemove={removeListing} />
  } else if (route === '/seller/new') {
    page = <SellListingPage onPublish={publishListing} onRegisterPhotoUrl={(url) => imageUrls.current.push(url)} />
  } else if (route === '/orders') {
    page = <OrdersPage orders={orders} onUpdateStatus={updateOrder} />
  } else if (route === '/messages') {
    page = <MessagesPage conversations={conversations} onSend={sendMessage} onRead={markConversationRead} />
  } else if (route === '/profile') {
    page = <ProfilePage profile={profile} onSave={setProfile} />
  } else if (route === '/reviews') {
    page = <ReviewsPage reviews={reviews} onAddReview={(review) => setReviews((current) => [review, ...current])} />
  } else if (route === '/admin') {
    page = <AdminPage users={users} pendingListings={pendingListings} onReviewListing={reviewListing} onToggleUser={updateUserStatus} />
  } else {
    page = <NotFoundPage />
  }

  return (
    <AppShell
      page={navRoute}
      wishlistCount={wishlist.length}
      unreadCount={unreadCount}
      profileName={profile.name}
      profileEmail={profile.email}
      isSignedIn={isSignedIn}
      onSignIn={() => setShowAuth(true)}
      onSignOut={signOut}
    >
      {page}
      <ProductDialog product={selectedProduct} saved={selectedProduct ? wishlist.includes(selectedProduct.id) : false} onClose={() => setSelectedProduct(null)} onToggleSave={toggleWishlist} onMessage={startConversation} />
      {showAuth && <AuthDialog
        onClose={() => setShowAuth(false)}
        onAuthenticated={(account) => {
          setProfile((current) => ({ ...current, name: account.name, email: account.email }))
          setIsSignedIn(true)
          setShowAuth(false)
        }}
      />}
    </AppShell>
  )
}
