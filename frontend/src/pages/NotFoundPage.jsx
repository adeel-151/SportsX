import { useState } from 'react'
import Icon from '../components/Icon'
import PageFrame from '../components/PageFrame'

const QUICK_ROUTES = [
  {
    hash: '#/shop',
    label: 'Browse Equipment',
    detail: 'Search verified listings across Pakistan with price filters.',
    icon: 'bag',
  },
  {
    hash: '#/wishlist',
    label: 'Saved Equipment',
    detail: 'Revisit sports equipment you bookmarked to compare later.',
    icon: 'heart',
  },
  {
    hash: '#/seller/new',
    label: 'Sell Your Equipment',
    detail: 'Create a listing and connect directly with local players.',
    icon: 'plus',
  },
  {
    hash: '#/trust-safety',
    label: 'Trust & Safety',
    detail: 'Read handover guidance and marketplace safety practices.',
    icon: 'shield',
  },
]

function navigateToHash(event, targetHash) {
  if (
    typeof window !== 'undefined' &&
    window.location.pathname !== '/' &&
    window.location.pathname !== '/index.html'
  ) {
    event.preventDefault()
    window.location.href = `${window.location.origin}/${targetHash}`
  }
}

export default function NotFoundPage({ requestedPath = '' }) {
  const [query, setQuery] = useState('')

  function handleSearchSubmit(event) {
    event.preventDefault()
    const trimmed = query.trim()
    const targetHash = trimmed
      ? `#/shop?search=${encodeURIComponent(trimmed)}`
      : '#/shop'
    if (
      typeof window !== 'undefined' &&
      window.location.pathname !== '/' &&
      window.location.pathname !== '/index.html'
    ) {
      window.location.href = `${window.location.origin}/${targetHash}`
      return
    }
    window.location.hash = targetHash
  }

  const displayPath = requestedPath && requestedPath !== '/' ? requestedPath : ''

  return (
    <PageFrame>
      <section
        aria-labelledby="not-found-title"
        className="overflow-hidden rounded-2xl border border-sx-border bg-white shadow-sm"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="relative flex flex-col justify-between bg-sx-ink px-6 py-10 text-white sm:px-10 sm:py-12 lg:col-span-7">
            <div className="absolute inset-y-0 left-0 w-1.5 bg-sx-accent" aria-hidden="true" />

            <div>
              <p className="mb-3 inline-flex items-center gap-2 border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-sx-accent">
                <span>Error 404</span>
                <span aria-hidden="true">/</span>
                <span>Page Not Found</span>
              </p>

              <p
                className="font-display text-6xl font-extrabold leading-none tracking-[-0.06em] text-white/15 sm:text-7xl"
                aria-hidden="true"
              >
                404
              </p>

              <h1
                id="not-found-title"
                className="mt-2 font-display text-3xl font-extrabold leading-tight tracking-[-0.04em] text-white sm:text-4xl"
              >
                Out of bounds. We couldn’t find that page.
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-6 text-white/75 sm:text-base">
                The page you requested may have moved, expired, or never existed. Search the
                marketplace below or jump straight to active equipment listings.
              </p>

              {displayPath && (
                <p className="mt-4 inline-flex max-w-full items-center gap-2 border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-xs text-white/80">
                  <span className="shrink-0 text-sx-accent">Route:</span>
                  <span className="truncate">{displayPath}</span>
                </p>
              )}

              <form onSubmit={handleSearchSubmit} className="mt-6 max-w-lg" role="search">
                <label htmlFor="not-found-search" className="sr-only">
                  Search sports equipment
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <Icon
                      name="search"
                      size={17}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sx-muted"
                    />
                    <input
                      id="not-found-search"
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search cricket bats, rackets, football boots…"
                      className="h-12 w-full rounded-xl border border-white/20 bg-white pl-10 pr-3.5 text-sm font-medium text-sx-ink placeholder:text-sx-subtle focus:border-sx-accent focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl border border-sx-accent bg-sx-accent px-5 text-sm font-extrabold text-sx-ink transition-colors hover:border-sx-accent-hover hover:bg-sx-accent-hover"
                  >
                    <span>Search Gear</span>
                    <Icon name="arrowRight" size={16} />
                  </button>
                </div>
              </form>
            </div>

            <div className="mt-8 flex flex-wrap gap-3 border-t border-white/10 pt-6">
              <a
                href="#/shop"
                onClick={(e) => navigateToHash(e, '#/shop')}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-sx-primary bg-sx-primary px-5 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
              >
                <span>Browse Equipment</span>
                <Icon name="arrowRight" size={16} />
              </a>
              <a
                href="#/"
                onClick={(e) => navigateToHash(e, '#/')}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/25 bg-transparent px-5 text-sm font-bold text-white transition-colors hover:border-white hover:bg-white/10"
              >
                <Icon name="arrowLeft" size={16} />
                <span>Back to Home</span>
              </a>
            </div>
          </div>

          <div className="flex flex-col justify-between bg-sx-canvas px-6 py-8 sm:px-8 sm:py-10 lg:col-span-5">
            <div>
              <p className="m-0 text-xs font-bold uppercase tracking-[0.16em] text-sx-primary-text">
                Quick Destinations
              </p>
              <h2 className="mt-2 font-display text-xl font-extrabold tracking-[-0.03em] text-sx-ink">
                Where would you like to go?
              </h2>

              <div className="mt-5 grid grid-cols-1 gap-3">
                {QUICK_ROUTES.map((item) => (
                  <a
                    key={item.hash}
                    href={item.hash}
                    onClick={(e) => navigateToHash(e, item.hash)}
                    className="group flex items-start justify-between gap-3 rounded-2xl border border-sx-border bg-white p-4 transition-colors hover:border-sx-primary"
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sx-border bg-sx-soft text-sx-primary-text transition-colors group-hover:border-sx-primary group-hover:bg-sx-primary group-hover:text-sx-ink">
                        <Icon name={item.icon} size={17} />
                      </span>
                      <div>
                        <p className="m-0 font-display text-sm font-bold text-sx-ink group-hover:text-sx-primary-text-text">
                          {item.label}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-sx-muted">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                    <Icon
                      name="arrowUpRight"
                      size={16}
                      className="mt-1 shrink-0 text-sx-subtle transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-sx-primary-text-text"
                    />
                  </a>
                ))}
              </div>
            </div>

            <p className="mt-6 border-t border-sx-border pt-4 text-xs leading-relaxed text-sx-muted">
              Looking for your account?{' '}
              <a
                href="#/signin"
                onClick={(e) => navigateToHash(e, '#/signin')}
                className="font-bold text-sx-primary-text transition-colors hover:text-sx-ink"
              >
                Sign in
              </a>{' '}
              or check{' '}
              <a
                href="#/orders"
                onClick={(e) => navigateToHash(e, '#/orders')}
                className="font-bold text-sx-primary-text transition-colors hover:text-sx-ink"
              >
                your orders
              </a>
              .
            </p>
          </div>
        </div>
      </section>
    </PageFrame>
  )
}
