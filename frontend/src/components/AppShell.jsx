import { useEffect, useRef, useState } from 'react'
import { getInitials } from '../utils/formatters'
import Icon from './Icon'

const COPYRIGHT_YEAR = new Date().getFullYear()

const baseNavLinks = [
  ['/', 'Marketplace'],
  ['/wishlist', 'Wishlist'],
  ['/orders', 'Orders'],
  ['/messages', 'Messages'],
  ['/seller', 'Seller hub'],
  ['/reviews', 'Reviews'],
]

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
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)
  const profileMenuRef = useRef(null)
  const mobileMoreRef = useRef(null)
  const isSignedIn = Boolean(user)
  const profileName = user?.fullName || 'Member'
  const profileEmail = user?.email || ''
  const isAdmin = user?.role === 'admin'
  const canSell = user?.role === 'seller' || isAdmin
  const initials = getInitials(profileName)

  const navLinks = [
    ...baseNavLinks,
    ...(isAdmin ? [['/admin', 'Admin']] : []),
  ]
  const mobilePrimaryLinks = navLinks.filter(([href]) =>
    ['/', '/wishlist', '/orders', '/messages'].includes(href),
  )
  const mobileMoreLinks = navLinks.filter(([href]) =>
    !['/', '/wishlist', '/orders', '/messages'].includes(href),
  )

  const accountLinks = [
    ['/profile', 'Profile'],
    ['/wishlist', 'Wishlist'],
    ['/orders', 'Orders'],
    ['/messages', 'Messages'],
    ['/seller', 'Seller hub'],
    ['/reviews', 'Reviews'],
    ...(isAdmin ? [['/admin', 'Admin dashboard']] : []),
  ]

  useEffect(() => {
    setProfileMenuOpen(false)
    setMobileMoreOpen(false)
  }, [page, isSignedIn])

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
    if (!mobileMoreOpen) return undefined
    const closeOnOutsideClick = (event) => {
      if (mobileMoreRef.current && !mobileMoreRef.current.contains(event.target)) {
        setMobileMoreOpen(false)
      }
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setMobileMoreOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [mobileMoreOpen])

  const renderAccountLinks = () =>
    accountLinks.map(([href, label]) => (
      <a
        key={href}
        role="menuitem"
        className={page === href ? 'active' : ''}
        href={`#${href}`}
        onClick={() => setProfileMenuOpen(false)}
      >
        <span>{label}</span>
        {label === 'Wishlist' && wishlistCount > 0 && (
          <span className="profile-menu-badge">{wishlistCount}</span>
        )}
        {label === 'Messages' && unreadCount > 0 && (
          <span className="profile-menu-badge">{unreadCount}</span>
        )}
      </a>
    ))

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#/" aria-label="SportX home">
          <img className="brand-logo" src="/sportx-logo-primary.svg" alt="SportX" />
        </a>
        <nav className="nav-links" aria-label="Main navigation">
          {navLinks.map(([href, label]) => (
            <a key={href} className={page === href ? 'active' : ''} href={`#${href}`}>
              {label}
              {href === '/wishlist' && wishlistCount > 0 && (
                <span className="profile-menu-badge" style={{ marginLeft: '0.35rem' }}>{wishlistCount}</span>
              )}
              {href === '/messages' && unreadCount > 0 && (
                <span className="profile-menu-badge" style={{ marginLeft: '0.35rem' }}>{unreadCount}</span>
              )}
            </a>
          ))}
        </nav>
        <div className="nav-actions">
          {isSignedIn ? (
            <div className="profile-menu" ref={profileMenuRef}>
              <button
                className="profile-trigger"
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                onClick={() => setProfileMenuOpen((open) => !open)}
              >
                <span className="profile-trigger-avatar">{initials}</span>
                <span className="profile-trigger-copy">
                  <small>{(user.role || 'ACCOUNT').toUpperCase()}</small>
                  <strong>{profileName}</strong>
                </span>
                <Icon name="chevronDown" size={14} />
              </button>
              {profileMenuOpen && (
                <div className="profile-dropdown" role="menu">
                  <div className="profile-dropdown-heading">
                    <span className="profile-dropdown-label">SIGNED IN AS</span>
                    <strong>{profileName}</strong>
                    <small>{profileEmail}</small>
                  </div>
                  <div className="profile-dropdown-links">{renderAccountLinks()}</div>
                  <button className="profile-sign-out" role="menuitem" onClick={onSignOut}>
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button className="sign-in-button" onClick={onSignIn}>
              Sign in
            </button>
          )}
          {isSignedIn ? (
            <a className="sell-button" href={canSell ? '#/seller/new' : '#/profile'}>
              <Icon name="plus" size={17} /> Sell gear
            </a>
          ) : (
            <button className="sell-button" onClick={onSignIn}>
              <Icon name="plus" size={17} /> Sell gear
            </button>
          )}
        </div>
      </header>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {mobilePrimaryLinks.map(([href, label]) => (
          <a key={href} className={page === href ? 'active' : ''} href={`#${href}`}>
            {{ '/': 'Shop', '/wishlist': 'Saved', '/messages': 'Inbox' }[href] || label}
            {href === '/wishlist' && wishlistCount > 0 && (
              <span className="mobile-nav-badge">{wishlistCount}</span>
            )}
            {href === '/messages' && unreadCount > 0 && (
              <span className="mobile-nav-badge">{unreadCount}</span>
            )}
          </a>
        ))}
        {mobileMoreLinks.length > 0 && (
          <div className="mobile-more" ref={mobileMoreRef}>
            <button
              type="button"
              className={`mobile-more-trigger ${mobileMoreLinks.some(([href]) => page === href) ? 'active' : ''}`}
              aria-expanded={mobileMoreOpen}
              aria-controls="mobile-more-menu"
              onClick={() => setMobileMoreOpen((open) => !open)}
            >
              <Icon name="menu" size={15} />
              More
            </button>
            {mobileMoreOpen && (
              <div className="mobile-more-menu" id="mobile-more-menu">
                {mobileMoreLinks.map(([href, label]) => (
                  <a
                    key={href}
                    className={page === href ? 'active' : ''}
                    href={`#${href}`}
                    onClick={() => setMobileMoreOpen(false)}
                  >
                    {label}
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </nav>
      {children}
      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-brand-block">
            <a className="brand" href="#/" aria-label="SportX home">
              <img className="brand-logo footer-brand-logo" src="/sportx-logo-monochrome-white.svg" alt="SportX" />
            </a>
            <p>SportX brings players together to find, sell, and pass on sports equipment. Every listing can be the start of someone’s next game.</p>
            <span className="footer-location">MADE FOR PLAYERS · PAKISTAN</span>
          </div>
          <div className="footer-link-group">
            <strong>Explore</strong>
            <a href="#/">Marketplace</a>
            <a href="#/wishlist">Saved gear</a>
            <a href="#/">Shop by sport</a>
          </div>
          <div className="footer-link-group">
            <strong>Buy &amp; sell</strong>
            <a href="#/orders">Your orders</a>
            <a href="#/messages">Talk to a seller</a>
            <a href="#/seller/new">Create a listing</a>
            <a href="#/seller">Seller hub</a>
          </div>
          <div className="footer-link-group">
            <strong>Community</strong>
            <a href="#/profile">Profile</a>
            <a href="#/reviews">Ratings &amp; reviews</a>
            <a href="#/trust-safety">Trust &amp; Safety</a>
            <a href="#/messages">Contact through messages</a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>Copyright {COPYRIGHT_YEAR} SportX Marketplace</span>
          <span>Dedicated AI-Assisted Sports Equipment Marketplace</span>
          {isAdmin && <a href="#/admin">Admin dashboard</a>}
        </div>
      </footer>
    </div>
  )
}
