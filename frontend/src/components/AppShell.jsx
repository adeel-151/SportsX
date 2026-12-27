import { useCallback, useEffect, useRef, useState } from 'react'
import { formatDate, formatTime } from '../utils/formatters'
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
  notifications = [],
  unreadNotificationCount = 0,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  user,
  onSignIn,
  onSignOut,
}) {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const profileMenuRef = useRef(null)
  const notifMenuRef = useRef(null)
  const mobileToggleRef = useRef(null)

  const isSignedIn = Boolean(user)
  const profileName = user?.fullName || 'Member'
  const profileEmail = user?.email || ''
  const isAdmin = user?.role === 'admin'
  const canSell = user?.role === 'seller' || isAdmin

  const accountLinks = [
    ['/profile', 'Profile'],
    ['/orders', 'Your Orders'],
    ['/seller', 'Seller Hub'],
    ['/wishlist', 'Saved Equipment'],
    ...(isSignedIn ? [['/messages', 'Messages']] : []),
    ['/reviews', 'Ratings & Reviews'],
    ['/trust-safety', 'Trust & Safety'],
    ...(isAdmin ? [['/admin', 'Admin Dashboard']] : []),
  ]

  const closeMenus = useCallback(() => {
    setProfileMenuOpen(false)
    setNotifOpen(false)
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
    if (!notifOpen) return undefined
    const closeOnOutsideClick = (event) => {
      if (notifMenuRef.current && !notifMenuRef.current.contains(event.target)) {
        setNotifOpen(false)
      }
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setNotifOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [notifOpen])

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

  const iconBtnBase =
    'relative hidden h-10 w-10 items-center justify-center rounded-xl border border-sx-border bg-white transition-colors hover:border-sx-primary hover:text-sx-primary md:inline-flex'
  const sellCtaClass =
    'inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-sx-ink bg-sx-ink px-3 text-sm font-bold text-white transition-colors hover:border-sx-primary hover:bg-sx-primary xl:px-4'
  const signInBtnClass =
    'inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-sx-ink bg-white px-3 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary xl:px-4'

  return (
    <div className="min-h-screen bg-sx-canvas">
      <div
        id="sx-top-bar"
        className="overflow-hidden border-b border-white/10 bg-sx-ink text-white/85"
      >
        <div className="overflow-hidden py-2 sm:hidden">
          <div className="sx-top-bar-marquee items-center text-[11px] font-medium tracking-wide">
            <div className="flex shrink-0 items-center gap-3 pr-8">
              <span className="inline-flex items-center gap-2 font-semibold text-white">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sx-accent" aria-hidden="true" />
                <span>SportX Equipment Marketplace</span>
              </span>
              <span className="text-white/30" aria-hidden="true">•</span>
              <span>Pakistan Player-to-Player Network</span>
              <span className="text-white/30" aria-hidden="true">|</span>
              <span className="font-semibold text-sx-accent">Meetup &amp; Cash on Delivery</span>
            </div>
            <div className="flex shrink-0 items-center gap-3 pr-8" aria-hidden="true">
              <span className="inline-flex items-center gap-2 font-semibold text-white">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sx-accent" />
                <span>SportX Equipment Marketplace</span>
              </span>
              <span className="text-white/30">•</span>
              <span>Pakistan Player-to-Player Network</span>
              <span className="text-white/30">|</span>
              <span className="font-semibold text-sx-accent">Meetup &amp; Cash on Delivery</span>
            </div>
          </div>
        </div>

        <div
          id="sx-top-bar-desktop"
          className="mx-auto hidden max-w-7xl items-center justify-between gap-x-4 px-4 py-2 text-[11px] font-medium tracking-wide sm:flex sm:px-6 lg:px-8 2xl:max-w-[1440px] 2xl:px-10 min-[2400px]:max-w-[1640px] min-[2400px]:px-12"
        >
          <div className="flex items-center gap-2 font-semibold text-white">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sx-accent" aria-hidden="true" />
            <span>SportX Equipment Marketplace</span>
          </div>
          <div className="flex items-center gap-x-2.5 text-white/75">
            <span>Pakistan Player-to-Player Network</span>
            <span className="text-white/30" aria-hidden="true">
              |
            </span>
            <span className="font-semibold text-sx-accent">Meetup &amp; Cash on Delivery</span>
          </div>
        </div>
      </div>

      <header
        className={`sticky top-0 z-40 border-b border-sx-border bg-white/95 backdrop-blur-md transition-shadow ${
          isScrolled ? 'shadow-md' : ''
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 md:h-[74px] lg:px-8 xl:gap-8 2xl:max-w-[1440px] 2xl:px-10 min-[2400px]:max-w-[1640px] min-[2400px]:px-12">
          <a
            className="inline-flex shrink-0 items-center"
            href="#/"
            aria-label="SportX home"
            onClick={closeMenus}
          >
            <img className="block h-8 w-auto md:h-9" src="/sportx-logo-primary.svg" alt="SportX" />
          </a>

          <nav className="hidden items-center gap-4 lg:flex xl:gap-7 2xl:gap-10" aria-label="Primary navigation">
            <a
              href="#/"
              className={`whitespace-nowrap py-2 text-sm font-semibold transition-colors hover:text-sx-ink ${
                page === '/' || page === '/marketplace' ? 'text-sx-primary' : 'text-sx-muted'
              }`}
              onClick={closeMenus}
            >
              Home
            </a>
            <a
              href="#/shop"
              className={`whitespace-nowrap py-2 text-sm font-semibold transition-colors hover:text-sx-ink ${
                page === '/shop' ? 'text-sx-primary' : 'text-sx-muted'
              }`}
              onClick={closeMenus}
            >
              Browse Equipment
            </a>
            <a
              href="#/seller"
              className={`whitespace-nowrap py-2 text-sm font-semibold transition-colors hover:text-sx-ink ${
                page === '/seller' ? 'text-sx-primary' : 'text-sx-muted'
              }`}
              onClick={closeMenus}
            >
              Sell Equipment
            </a>
            <a
              href="#how-it-works"
              className="whitespace-nowrap py-2 text-sm font-semibold text-sx-muted transition-colors hover:text-sx-ink"
              onClick={(event) => handleSectionLink(event, 'how-it-works')}
            >
              How It Works
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <a
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sx-border bg-white transition-colors hover:border-sx-primary hover:text-sx-primary ${
                page === '/shop' ? 'border-sx-primary text-sx-primary' : 'text-sx-ink'
              }`}
              href="#/shop"
              aria-label="Search equipment"
              title="Search equipment"
              onClick={() => {
                closeMenus()
                window.setTimeout(() => {
                  const input = document.querySelector('#catalog input[type="search"]')
                  if (input) input.focus()
                }, 80)
              }}
            >
              <Icon name="search" size={19} />
            </a>

            <a
              className={`${iconBtnBase} ${
                page === '/wishlist' ? 'border-sx-primary text-sx-primary' : 'text-sx-ink'
              }`}
              href="#/wishlist"
              aria-label={wishlistCount > 0 ? `Saved equipment (${wishlistCount})` : 'Saved equipment'}
              title="Saved equipment"
              onClick={closeMenus}
            >
              <Icon name="heart" size={19} />
              {wishlistCount > 0 && (
                <span
                  className="absolute -right-1 -top-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-sx-primary px-1 text-[10px] font-bold text-white"
                  aria-hidden="true"
                >
                  {wishlistCount > 99 ? '99+' : wishlistCount}
                </span>
              )}
            </a>

            {isSignedIn && (
              <a
                className={`${iconBtnBase} ${
                  page === '/messages' ? 'border-sx-primary text-sx-primary' : 'text-sx-ink'
                }`}
                href="#/messages"
                aria-label={unreadCount > 0 ? `Messages (${unreadCount} unread)` : 'Messages'}
                title="Messages"
                onClick={closeMenus}
              >
                <Icon name="message" size={19} />
                {unreadCount > 0 && (
                  <span
                    className="absolute -right-1 -top-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-sx-accent px-1 text-[10px] font-bold text-sx-ink"
                    aria-hidden="true"
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </a>
            )}

            {isSignedIn && (
              <div className="relative" ref={notifMenuRef}>
                <button
                  type="button"
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sx-border bg-white text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary"
                  aria-haspopup="menu"
                  aria-expanded={notifOpen}
                  aria-label={
                    unreadNotificationCount > 0
                      ? `Notifications (${unreadNotificationCount} unread)`
                      : 'Notifications'
                  }
                  title="Live Notifications"
                  onClick={() => {
                    setProfileMenuOpen(false)
                    setNotifOpen((open) => !open)
                  }}
                >
                  <Icon name="bell" size={18} />
                  {unreadNotificationCount > 0 && (
                    <span
                      className="absolute -right-1 -top-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-sx-danger px-1 text-[10px] font-bold text-white"
                      aria-hidden="true"
                    >
                      {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div
                    className="absolute right-0 top-12 z-50 w-80 max-w-[92vw] overflow-hidden rounded-2xl border border-sx-border bg-white shadow-xl"
                    role="dialog"
                    aria-label="Live notifications"
                  >
                    <div className="flex items-center justify-between border-b border-sx-border px-4 py-3">
                      <strong className="font-display text-xs font-extrabold uppercase tracking-wider text-sx-ink">
                        Live Notifications
                      </strong>
                      {unreadNotificationCount > 0 && (
                        <button
                          type="button"
                          onClick={() => onMarkAllNotificationsRead?.()}
                          className="rounded-lg bg-sx-primary-soft px-2.5 py-1 text-[11px] font-bold text-sx-primary transition-colors hover:bg-sx-primary hover:text-white"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>

                    <div className="max-h-80 divide-y divide-sx-border overflow-y-auto">
                      {notifications.length ? (
                        notifications.map((item) => (
                          <a
                            key={item._id || `${item.title}-${item.createdAt}`}
                            href={item.linkHash || '#/orders'}
                            onClick={() => {
                              setNotifOpen(false)
                              if (!item.isRead && item._id) {
                                onMarkNotificationRead?.(item._id)
                              }
                            }}
                            className={`block px-4 py-3 transition-colors hover:bg-sx-canvas ${
                              item.isRead ? 'bg-white' : 'bg-sx-primary-soft/45'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <strong className="text-xs font-bold text-sx-ink">
                                {item.title}
                              </strong>
                              {!item.isRead && (
                                <span
                                  className="mt-1 h-2 w-2 shrink-0 rounded-full bg-sx-primary"
                                  aria-label="Unread"
                                />
                              )}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-sx-muted">
                              {item.message}
                            </p>
                            <small className="mt-1 block text-[10px] text-sx-subtle">
                              {formatDate(item.createdAt)} {formatTime(item.createdAt)}
                            </small>
                          </a>
                        ))
                      ) : (
                        <div className="px-4 py-8 text-center text-xs text-sx-muted">
                          No live notifications yet. Order and message updates appear here automatically.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {isSignedIn ? (
              <div className="relative hidden md:block" ref={profileMenuRef}>
                <button
                  type="button"
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sx-border bg-white transition-colors hover:border-sx-primary hover:text-sx-primary ${
                    profileMenuOpen || page === '/profile' ? 'border-sx-primary text-sx-primary' : 'text-sx-ink'
                  }`}
                  aria-haspopup="menu"
                  aria-expanded={profileMenuOpen}
                  aria-label="Account menu"
                  title={`${profileName} · Account menu`}
                  onClick={() => {
                    setNotifOpen(false)
                    setProfileMenuOpen((open) => !open)
                  }}
                >
                  <Icon name="user" size={18} />
                </button>
                {profileMenuOpen && (
                  <div
                    className="absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-2xl border border-sx-border bg-white shadow-xl"
                    role="menu"
                  >
                    <div className="border-b border-sx-border px-4 py-4">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-sx-primary">
                        {user.role || 'Member'}
                      </span>
                      <strong className="mt-1 block truncate text-sx-ink">{profileName}</strong>
                      <small className="mt-1 block truncate text-xs text-sx-muted">
                        {profileEmail}
                      </small>
                    </div>
                    <div className="p-2">
                      {accountLinks.map(([href, label]) => (
                        <a
                          key={href}
                          role="menuitem"
                          className={`relative flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors hover:bg-sx-canvas hover:text-sx-ink ${
                            page === href
                              ? 'bg-sx-primary-soft font-semibold text-sx-primary'
                              : 'text-sx-muted'
                          }`}
                          href={`#${href}`}
                          onClick={() => setProfileMenuOpen(false)}
                        >
                          <span>{label}</span>
                          {href === '/wishlist' && wishlistCount > 0 && (
                            <span className="inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-sx-primary px-1 text-[10px] font-bold text-white">
                              {wishlistCount}
                            </span>
                          )}
                          {href === '/messages' && unreadCount > 0 && (
                            <span className="inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-sx-primary px-1 text-[10px] font-bold text-white">
                              {unreadCount}
                            </span>
                          )}
                        </a>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="w-full border-t border-sx-border px-4 py-3 text-left text-sm font-semibold text-sx-danger transition-colors hover:bg-red-50"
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
                className={`${signInBtnClass} hidden md:inline-flex`}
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
                className={`${sellCtaClass} hidden md:inline-flex`}
                href={canSell ? '#/seller/new' : '#/profile'}
                onClick={closeMenus}
              >
                <Icon name="plus" size={16} />
                <span>Sell Equipment</span>
              </a>
            ) : (
              <button
                type="button"
                className={`${sellCtaClass} hidden md:inline-flex`}
                onClick={handleSellClick}
              >
                <Icon name="plus" size={16} />
                <span>Sell Equipment</span>
              </button>
            )}

            <button
              ref={mobileToggleRef}
              type="button"
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sx-border bg-white text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary lg:hidden"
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
          className="fixed inset-0 z-50 bg-sx-ink/50 lg:hidden"
          role="presentation"
          onClick={() => setMobileMenuOpen(false)}
        >
          <nav
            id="sx-mobile-drawer"
            className="ml-auto flex h-full w-[min(88vw,380px)] flex-col overflow-y-auto rounded-l-2xl bg-white p-5 shadow-2xl"
            aria-label="Mobile navigation"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between border-b border-sx-border pb-4">
              <img className="block h-8 w-auto" src="/sportx-logo-primary.svg" alt="SportX" />
              <button
                type="button"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sx-border bg-white text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary"
                aria-label="Close navigation menu"
                onClick={() => {
                  setMobileMenuOpen(false)
                  mobileToggleRef.current?.focus()
                }}
              >
                <Icon name="close" size={20} />
              </button>
            </div>

            <div className="border-b border-sx-border py-4">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-sx-subtle">
                Marketplace
              </p>
              <a
                href="#/"
                className={`flex items-center justify-between px-2 py-3 text-sm font-semibold hover:bg-sx-canvas hover:text-sx-ink ${
                  page === '/' ? 'text-sx-primary' : 'text-sx-muted'
                }`}
                onClick={closeMenus}
              >
                Home
              </a>
              <a
                href="#/shop"
                className={`flex items-center justify-between px-2 py-3 text-sm font-semibold hover:bg-sx-canvas hover:text-sx-ink ${
                  page === '/shop' ? 'text-sx-primary' : 'text-sx-muted'
                }`}
                onClick={closeMenus}
              >
                Browse Equipment
              </a>
              <a
                href="#/seller"
                className={`flex items-center justify-between px-2 py-3 text-sm font-semibold hover:bg-sx-canvas hover:text-sx-ink ${
                  page === '/seller' ? 'text-sx-primary' : 'text-sx-muted'
                }`}
                onClick={closeMenus}
              >
                Sell Equipment
              </a>
              <a
                href="#how-it-works"
                className="flex items-center justify-between px-2 py-3 text-sm font-semibold text-sx-muted hover:bg-sx-canvas hover:text-sx-ink"
                onClick={(event) => handleSectionLink(event, 'how-it-works')}
              >
                How It Works
              </a>
            </div>

            <div className="border-b border-sx-border py-4">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-sx-subtle">
                {isSignedIn ? `Account · ${profileName}` : 'Account'}
              </p>
              {accountLinks.map(([href, label]) => (
                <a
                  key={href}
                  href={`#${href}`}
                  className={`flex items-center justify-between rounded-xl px-2.5 py-3 text-sm font-semibold hover:bg-sx-canvas hover:text-sx-ink ${
                    page === href ? 'text-sx-primary' : 'text-sx-muted'
                  }`}
                  onClick={closeMenus}
                >
                  <span>{label}</span>
                  {href === '/wishlist' && wishlistCount > 0 && (
                    <span className="inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-sx-primary px-1 text-[10px] font-bold text-white">
                      {wishlistCount}
                    </span>
                  )}
                  {href === '/messages' && unreadCount > 0 && (
                    <span className="inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-sx-primary px-1 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </a>
              ))}
            </div>

            <div className="mt-auto grid gap-2 pt-5">
              {isSignedIn ? (
                <>
                  <a
                    className={`${sellCtaClass} w-full`}
                    href={canSell ? '#/seller/new' : '#/profile'}
                    onClick={closeMenus}
                  >
                    <Icon name="plus" size={16} />
                    <span>Sell Equipment</span>
                  </a>
                  <button
                    type="button"
                    className={`${signInBtnClass} w-full`}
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
                    className={`${sellCtaClass} w-full`}
                    onClick={handleSellClick}
                  >
                    <Icon name="plus" size={16} />
                    <span>Sell Equipment</span>
                  </button>
                  <button
                    type="button"
                    className={`${signInBtnClass} w-full`}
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

      <footer className="bg-sx-ink text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 2xl:max-w-[1440px] 2xl:px-10 min-[2400px]:max-w-[1640px] min-[2400px]:px-12">
          <div className="grid gap-9 py-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
            <div>
              <a className="inline-flex shrink-0 items-center" href="#/" aria-label="SportX home">
                <img
                  className="block h-8 w-auto"
                  src="/sportx-logo-monochrome-white.svg"
                  alt="SportX"
                />
              </a>
              <p className="mt-4 max-w-sm text-sm leading-6 text-white/60">
                SportX connects players across Pakistan to discover, compare, and pass on quality sports equipment.
              </p>
            </div>

            <div className="flex flex-col items-start gap-2.5">
              <h3 className="mb-1 text-xs font-bold uppercase tracking-[0.14em] text-white">
                Explore
              </h3>
              <a className="text-sm text-white/65 transition-colors hover:text-sx-accent" href="#/">
                Marketplace
              </a>
              <a
                className="text-sm text-white/65 transition-colors hover:text-sx-accent"
                href="#/shop"
              >
                Browse by Sport
              </a>
              <a
                className="text-sm text-white/65 transition-colors hover:text-sx-accent"
                href="#/wishlist"
              >
                Saved Equipment
              </a>
              <a
                className="text-sm text-white/65 transition-colors hover:text-sx-accent"
                href="#/shop"
              >
                Available Categories
              </a>
            </div>

            <div className="flex flex-col items-start gap-2.5">
              <h3 className="mb-1 text-xs font-bold uppercase tracking-[0.14em] text-white">
                Sell
              </h3>
              <a
                className="text-sm text-white/65 transition-colors hover:text-sx-accent"
                href="#/seller/new"
              >
                Create a Listing
              </a>
              <a
                className="text-sm text-white/65 transition-colors hover:text-sx-accent"
                href="#/seller"
              >
                Seller Hub
              </a>
              <a
                className="text-sm text-white/65 transition-colors hover:text-sx-accent"
                href="#/trust-safety"
              >
                Trust &amp; Safety
              </a>
            </div>

            <div className="flex flex-col items-start gap-2.5">
              <h3 className="mb-1 text-xs font-bold uppercase tracking-[0.14em] text-white">
                Community
              </h3>
              <span className="text-sm text-white/65">Player-to-Player Marketplace</span>
              <span className="text-sm text-white/65">Pakistan Sports Marketplace</span>
              <span className="mt-2 text-xs text-white/45">
                &copy; {COPYRIGHT_YEAR} SportX Marketplace. All rights reserved.
              </span>
              {isAdmin && (
                <a className="mt-1 text-xs font-semibold text-sx-accent/85 transition-colors hover:text-sx-accent" href="#/admin">
                  Admin Dashboard
                </a>
              )}
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
