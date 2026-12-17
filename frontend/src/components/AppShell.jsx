import { useCallback, useEffect, useRef, useState } from 'react'
import { getInitials } from '../utils/formatters'
import Icon from './Icon'

const COPYRIGHT_YEAR = new Date().getFullYear()

function scrollToHomeSection(sectionId) {
  const scrollTarget = () => {
    const el = document.getElementById(sectionId)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const currentHash = window.location.hash.replace(/^#/, '') || '/'
  if (currentHash === '/' || currentHash === '/marketplace') {
    scrollTarget()
    return
  }

  window.location.hash = '#/'
  window.setTimeout(scrollTarget, 120)
}

export default function AppShell({
  children,
  page,
  wishlistCount,
  unreadCount,
  user,
  onSignIn,
  onSignOut,
}) {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const profileMenuRef = useRef(null)
  const mobileToggleRef = useRef(null)

  const isSignedIn = Boolean(user)
  const profileName = user?.fullName || 'Member'
  const profileEmail = user?.email || ''
  const isAdmin = user?.role === 'admin'
  const canSell = user?.role === 'seller' || isAdmin
  const initials = getInitials(profileName)

  const accountLinks = [
    ['/profile', 'Profile'],
    ['/orders', 'Your Orders'],
    ['/seller', 'Seller Hub'],
    ['/wishlist', 'Saved Equipment'],
    ['/messages', 'Messages'],
    ['/reviews', 'Ratings & Reviews'],
    ['/trust-safety', 'Trust & Safety'],
    ...(isAdmin ? [['/admin', 'Admin Dashboard']] : []),
  ]

  const closeMenus = useCallback(() => {
    setProfileMenuOpen(false)
    setMobileMenuOpen(false)
  }, [])

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 8)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onHashChange = () => {
      closeMenus()
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [closeMenus])

  useEffect(() => {
    if (!profileMenuOpen) return undefined
    const closeOnOutsideClick = (event) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setProfileMenuOpen(false)
      }
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setProfileMenuOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [profileMenuOpen])

  useEffect(() => {
    if (!mobileMenuOpen) return undefined
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false)
        mobileToggleRef.current?.focus()
      }
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [mobileMenuOpen])

  const handleSectionLink = (event, sectionId) => {
    event.preventDefault()
    closeMenus()
    scrollToHomeSection(sectionId)
  }

  const handleSellClick = () => {
    closeMenus()
    onSignIn()
  }

  return (
    <div className="min-h-screen bg-sx-canvas">
      <header className={`sx-navbar ${isScrolled ? 'is-scrolled' : ''}`}>
        <div className="sx-navbar-inner">
          <a className="sx-brand" href="#/" aria-label="SportX home" onClick={closeMenus}>
            <img className="sx-brand-logo" src="/sportx-logo-primary.svg" alt="SportX" />
          </a>

          <nav className="sx-nav-center" aria-label="Primary navigation">
            <a
              href="#/shop"
              className={page === '/shop' ? 'active' : ''}
              onClick={closeMenus}
            >
              Browse Equipment
            </a>
            <a
              href="#categories"
              onClick={(event) => handleSectionLink(event, 'categories')}
            >
              Sports Categories
            </a>
            <a
              href="#how-it-works"
              onClick={(event) => handleSectionLink(event, 'how-it-works')}
            >
              How It Works
            </a>
            <a
              href="#/seller"
              className={page === '/seller' ? 'active' : ''}
              onClick={closeMenus}
            >
              Sell Equipment
            </a>
          </nav>

          <div className="sx-nav-actions">
            <a
              className={`sx-icon-btn ${page === '/wishlist' ? 'active' : ''}`}
              href="#/wishlist"
              aria-label={wishlistCount > 0 ? `Saved equipment (${wishlistCount})` : 'Saved equipment'}
              title="Saved equipment"
              onClick={closeMenus}
            >
              <Icon name="heart" size={19} />
              {wishlistCount > 0 && (
                <span className="sx-icon-badge" aria-hidden="true">
                  {wishlistCount > 99 ? '99+' : wishlistCount}
                </span>
              )}
            </a>

            <a
              className={`sx-icon-btn ${page === '/messages' ? 'active' : ''}`}
              href="#/messages"
              aria-label={unreadCount > 0 ? `Messages (${unreadCount} unread)` : 'Messages'}
              title="Messages"
              onClick={closeMenus}
            >
              <Icon name="message" size={19} />
              {unreadCount > 0 && (
                <span className="sx-icon-badge sx-icon-badge-accent" aria-hidden="true">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </a>

            {isSignedIn ? (
              <div className="sx-account-menu" ref={profileMenuRef}>
                <button
                  type="button"
                  className="sx-account-trigger"
                  aria-haspopup="menu"
                  aria-expanded={profileMenuOpen}
                  aria-label="Account menu"
                  onClick={() => setProfileMenuOpen((open) => !open)}
                >
                  <span className="sx-account-avatar">{initials}</span>
                  <span className="sx-account-name">{profileName}</span>
                  <Icon name="chevronDown" size={14} />
                </button>
                {profileMenuOpen && (
                  <div className="sx-account-dropdown" role="menu">
                    <div className="sx-account-header">
                      <span className="sx-account-role">{user.role || 'Member'}</span>
                      <strong>{profileName}</strong>
                      <small>{profileEmail}</small>
                    </div>
                    <div className="sx-account-links">
                      {accountLinks.map(([href, label]) => (
                        <a
                          key={href}
                          role="menuitem"
                          className={page === href ? 'active' : ''}
                          href={`#${href}`}
                          onClick={() => setProfileMenuOpen(false)}
                        >
                          <span>{label}</span>
                          {href === '/wishlist' && wishlistCount > 0 && (
                            <span className="sx-menu-count">{wishlistCount}</span>
                          )}
                          {href === '/messages' && unreadCount > 0 && (
                            <span className="sx-menu-count">{unreadCount}</span>
                          )}
                        </a>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="sx-signout-btn"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false)
                        onSignOut()
                      }}
                    >
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                className="sx-signin-btn"
                onClick={() => {
                  closeMenus()
                  onSignIn()
                }}
              >
                Sign In
              </button>
            )}

            {isSignedIn ? (
              <a
                className="sx-sell-cta"
                href={canSell ? '#/seller/new' : '#/profile'}
                onClick={closeMenus}
              >
                <Icon name="plus" size={16} />
                <span>Sell Equipment</span>
              </a>
            ) : (
              <button
                type="button"
                className="sx-sell-cta"
                onClick={handleSellClick}
              >
                <Icon name="plus" size={16} />
                <span>Sell Equipment</span>
              </button>
            )}

            <button
              ref={mobileToggleRef}
              type="button"
              className="sx-mobile-toggle"
              aria-expanded={mobileMenuOpen}
              aria-controls="sx-mobile-drawer"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              <Icon name={mobileMenuOpen ? 'close' : 'menu'} size={20} />
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div
          className="sx-mobile-backdrop"
          role="presentation"
          onClick={() => setMobileMenuOpen(false)}
        >
          <nav
            id="sx-mobile-drawer"
            className="sx-mobile-drawer"
            aria-label="Mobile navigation"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sx-mobile-drawer-head">
              <img className="sx-brand-logo" src="/sportx-logo-primary.svg" alt="SportX" />
              <button
                type="button"
                className="sx-mobile-close"
                aria-label="Close navigation menu"
                onClick={() => {
                  setMobileMenuOpen(false)
                  mobileToggleRef.current?.focus()
                }}
              >
                <Icon name="close" size={20} />
              </button>
            </div>

            <div className="sx-mobile-section">
              <p className="sx-mobile-label">Marketplace</p>
              <a href="#/" className={page === '/' ? 'active' : ''} onClick={closeMenus}>
                Home
              </a>
              <a href="#/shop" className={page === '/shop' ? 'active' : ''} onClick={closeMenus}>
                Browse Equipment
              </a>
              <a href="#categories" onClick={(event) => handleSectionLink(event, 'categories')}>
                Sports Categories
              </a>
              <a href="#how-it-works" onClick={(event) => handleSectionLink(event, 'how-it-works')}>
                How It Works
              </a>
              <a href="#/seller" className={page === '/seller' ? 'active' : ''} onClick={closeMenus}>
                Sell Equipment
              </a>
            </div>

            <div className="sx-mobile-section">
              <p className="sx-mobile-label">{isSignedIn ? `Account · ${profileName}` : 'Account'}</p>
              {accountLinks.map(([href, label]) => (
                <a
                  key={href}
                  href={`#${href}`}
                  className={page === href ? 'active' : ''}
                  onClick={closeMenus}
                >
                  <span>{label}</span>
                  {href === '/wishlist' && wishlistCount > 0 && (
                    <span className="sx-menu-count">{wishlistCount}</span>
                  )}
                  {href === '/messages' && unreadCount > 0 && (
                    <span className="sx-menu-count">{unreadCount}</span>
                  )}
                </a>
              ))}
            </div>

            <div className="sx-mobile-drawer-actions">
              {isSignedIn ? (
                <>
                  <a
                    className="sx-sell-cta sx-sell-cta-full"
                    href={canSell ? '#/seller/new' : '#/profile'}
                    onClick={closeMenus}
                  >
                    <Icon name="plus" size={16} />
                    <span>Sell Equipment</span>
                  </a>
                  <button
                    type="button"
                    className="sx-signin-btn sx-signin-btn-full"
                    onClick={() => {
                      closeMenus()
                      onSignOut()
                    }}
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="sx-sell-cta sx-sell-cta-full"
                    onClick={handleSellClick}
                  >
                    <Icon name="plus" size={16} />
                    <span>Sell Equipment</span>
                  </button>
                  <button
                    type="button"
                    className="sx-signin-btn sx-signin-btn-full"
                    onClick={() => {
                      closeMenus()
                      onSignIn()
                    }}
                  >
                    Sign In
                  </button>
                </>
              )}
            </div>
          </nav>
        </div>
      )}

      {children}

      <footer className="sx-footer">
        <div className="sx-footer-inner">
          <div className="sx-footer-grid">
            <div className="sx-footer-brand">
              <a className="sx-brand" href="#/" aria-label="SportX home">
                <img
                  className="sx-brand-logo sx-footer-logo"
                  src="/sportx-logo-monochrome-white.svg"
                  alt="SportX"
                />
              </a>
              <p>
                SportX connects players across Pakistan to discover, compare, and pass on quality sports equipment.
              </p>
              <span className="sx-footer-badge">
                <span className="sx-footer-dot" aria-hidden="true" />
                Pakistan Sports Marketplace
              </span>
            </div>

            <div className="sx-footer-col">
              <h3>Explore</h3>
              <a href="#/">Marketplace</a>
              <a href="#/shop">Browse by Sport</a>
              <a href="#/wishlist">Saved Equipment</a>
              <a href="#categories" onClick={(event) => handleSectionLink(event, 'categories')}>
                Available Categories
              </a>
            </div>

            <div className="sx-footer-col">
              <h3>Buy &amp; Sell</h3>
              <a href="#/orders">Your Orders</a>
              <a href="#/messages">Contact Sellers</a>
              <a href="#/seller/new">Create a Listing</a>
              <a href="#/seller">Seller Hub</a>
            </div>

            <div className="sx-footer-col">
              <h3>Community</h3>
              <a href="#/profile">Profile</a>
              <a href="#/reviews">Reviews</a>
              <a href="#/trust-safety">Trust &amp; Safety</a>
              <a href="#/messages">Messages</a>
            </div>
          </div>

          <div className="sx-footer-bottom">
            <span>&copy; {COPYRIGHT_YEAR} SportX Marketplace. All rights reserved.</span>
            <div className="sx-footer-bottom-meta">
              <span>Player-to-Player Sports Equipment Marketplace</span>
              {isAdmin && <a href="#/admin">Admin Dashboard</a>}
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
