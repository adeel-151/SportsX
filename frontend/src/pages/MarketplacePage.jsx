import { useCallback, useEffect, useRef, useState } from 'react'
import { productsApi, wishlistApi } from '../api'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'
import ProductCard from '../components/ProductCard'
import { ProductGridSkeleton } from '../components/Skeletons'
import SportIcon from '../components/SportIcon'
import {
  CATEGORY_IMAGES,
  cricketImage,
  footballImage,
  otherSportsImage,
} from '../utils/categoryMedia'
import { formatPrice, getSportIconName, mapProductForUi } from '../utils/formatters'

const DEFAULT_CONDITIONS = [
  { value: 'new', label: 'Brand New' },
  { value: 'like_new', label: 'Like New' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
]

const WORKFLOW_STEPS = [
  {
    number: '01',
    icon: 'search',
    title: 'Explore Equipment',
    description: 'Browse sports categories and discover available equipment listed by players.',
    href: '#catalog',
    linkLabel: 'Browse listings',
    isAnchor: true,
  },
  {
    number: '02',
    icon: 'message',
    title: 'Contact the Seller',
    description: 'Ask questions and confirm product condition, price, and availability through SportX messages.',
    href: '#/messages',
    linkLabel: 'Open messages',
    isAnchor: false,
  },
  {
    number: '03',
    icon: 'bag',
    title: 'Arrange Your Order',
    description: 'Follow the order process to select meetup cash or cash on delivery and confirm details.',
    href: '#/orders',
    linkLabel: 'Track in Orders',
    isAnchor: false,
  },
  {
    number: '04',
    icon: 'star',
    title: 'Complete the Exchange',
    description: 'Inspect the equipment at handover, complete the exchange, and leave feedback.',
    href: '#/reviews',
    linkLabel: 'View reviews',
    isAnchor: false,
  },
]

const TRUST_GUIDANCE = [
  {
    number: '01',
    icon: 'search',
    title: 'Review details carefully',
    description: 'Review equipment descriptions, photos, and condition labels carefully before ordering.',
  },
  {
    number: '02',
    icon: 'message',
    title: 'Confirm with the seller',
    description: 'Confirm important details such as sizing, included items, and location directly with the seller.',
  },
  {
    number: '03',
    icon: 'shield',
    title: 'Inspect at handover',
    description: 'Inspect the equipment and agree on the exchange terms before completing the transaction.',
  },
]

const SMART_SEARCH_PROMPTS = [
  'Used cricket bat under 20k in Lahore',
  'Like new badminton racket',
  'Football boots Karachi',
  'Gym dumbbells under 10k',
]

const BUDGET_PRESETS = [
  { id: 'under-5k', label: 'Under 5k', min: '', max: '5000' },
  { id: '5k-15k', label: 'PKR 5k–15k', min: '5000', max: '15000' },
  { id: '15k-30k', label: 'PKR 15k–30k', min: '15000', max: '30000' },
  { id: 'over-30k', label: 'PKR 30k+', min: '30000', max: '' },
]

function parseUrlFilters(search = '') {
  const params = new URLSearchParams(search || '')
  const rawPage = Number.parseInt(params.get('page') || '1', 10)
  return {
    q: (params.get('q') || '').trim(),
    category: (params.get('category') || '').trim().toLowerCase(),
    condition: (params.get('condition') || '').trim().toLowerCase(),
    city: (params.get('city') || '').trim(),
    minPrice: (params.get('minPrice') || '').trim(),
    maxPrice: (params.get('maxPrice') || '').trim(),
    sort: (params.get('sort') || 'newest').trim() || 'newest',
    page: Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1,
  }
}

export default function MarketplacePage({
  categories = [],
  categoryError = '',
  onRetryCategories,
  wishlistIds = [],
  recentProducts = [],
  user,
  refreshKey = 0,
  routeBase = '/',
  routeSearch = '',
  onToggleSave,
  onSelect,
  onRequireAuth,
  wishlistOnly = false,
  browseOnly = false,
}) {
  const initialFilters = parseUrlFilters(wishlistOnly ? '' : routeSearch)
  const searchInputRef = useRef(null)
  const [searchInput, setSearchInput] = useState(initialFilters.q)
  const [debouncedSearch, setDebouncedSearch] = useState(initialFilters.q)
  const [activeCategory, setActiveCategory] = useState(initialFilters.category)
  const [sort, setSort] = useState(initialFilters.sort)
  const [condition, setCondition] = useState(initialFilters.condition)
  const [city, setCity] = useState(initialFilters.city)
  const [debouncedCity, setDebouncedCity] = useState(initialFilters.city)
  const [minimumPrice, setMinimumPrice] = useState(initialFilters.minPrice)
  const [maximumPrice, setMaximumPrice] = useState(initialFilters.maxPrice)
  const [debouncedMinPrice, setDebouncedMinPrice] = useState(initialFilters.minPrice)
  const [debouncedMaxPrice, setDebouncedMaxPrice] = useState(initialFilters.maxPrice)
  const [page, setPage] = useState(initialFilters.page)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  const [conditions, setConditions] = useState(DEFAULT_CONDITIONS)
  const [products, setProducts] = useState([])
  const [recommendedProducts, setRecommendedProducts] = useState([])
  const [recommendedMode, setRecommendedMode] = useState('trending')
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [nlBanner, setNlBanner] = useState(null)
  const [parsingSearch, setParsingSearch] = useState(false)
  const [compareItems, setCompareItems] = useState([])
  const [compareModalOpen, setCompareModalOpen] = useState(false)

  const toggleCompare = useCallback((item) => {
    if (!item?.id) return
    setCompareItems((prev) => {
      if (prev.some((entry) => entry.id === item.id)) {
        const next = prev.filter((entry) => entry.id !== item.id)
        if (next.length < 2) setCompareModalOpen(false)
        return next
      }
      if (prev.length >= 2) {
        return [prev[1], item]
      }
      return [...prev, item]
    })
  }, [])

  useEffect(() => {
    productsApi
      .getConditions()
      .then((res) => {
        if (res?.data?.conditions?.length) {
          setConditions(res.data.conditions)
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (wishlistOnly || browseOnly) return undefined
    let cancelled = false
    productsApi
      .getRecommendations({ limit: 3 })
      .then((res) => {
        if (cancelled) return
        const mapped = (res?.data?.products || [])
          .map((item) => ({
            ...mapProductForUi(item),
            recommendationReason: item.recommendationReason || '',
          }))
          .filter(Boolean)
        setRecommendedProducts(mapped)
        setRecommendedMode(res?.data?.mode || 'trending')
      })
      .catch(() => {
        if (!cancelled) setRecommendedProducts([])
      })
    return () => {
      cancelled = true
    }
  }, [wishlistOnly, browseOnly, user?._id, refreshKey])

  useEffect(() => {
    const nextQ = searchInput.trim()
    const nextCity = city.trim()
    const nextMin = minimumPrice.trim()
    const nextMax = maximumPrice.trim()
    if (
      nextQ === debouncedSearch &&
      nextCity === debouncedCity &&
      nextMin === debouncedMinPrice &&
      nextMax === debouncedMaxPrice
    ) {
      return undefined
    }
    const timer = setTimeout(() => {
      setDebouncedSearch(nextQ)
      setDebouncedCity(nextCity)
      setDebouncedMinPrice(nextMin)
      setDebouncedMaxPrice(nextMax)
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [
    searchInput,
    city,
    minimumPrice,
    maximumPrice,
    debouncedSearch,
    debouncedCity,
    debouncedMinPrice,
    debouncedMaxPrice,
  ])

  useEffect(() => {
    if (wishlistOnly) return undefined
    const handleSlashShortcut = (event) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return
      const tag = event.target?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || event.target?.isContentEditable) {
        return
      }
      if (searchInputRef.current) {
        event.preventDefault()
        searchInputRef.current.focus()
      }
    }
    document.addEventListener('keydown', handleSlashShortcut)
    return () => document.removeEventListener('keydown', handleSlashShortcut)
  }, [wishlistOnly])

  useEffect(() => {
    if (wishlistOnly) return
    const currentHash = window.location.hash
    if (currentHash && !currentHash.startsWith('#/')) return
    const params = new URLSearchParams()
    if (debouncedSearch) params.set('q', debouncedSearch)
    if (activeCategory) params.set('category', activeCategory)
    if (condition) params.set('condition', condition)
    if (debouncedCity) params.set('city', debouncedCity)
    if (debouncedMinPrice) params.set('minPrice', debouncedMinPrice)
    if (debouncedMaxPrice) params.set('maxPrice', debouncedMaxPrice)
    if (sort && sort !== 'newest') params.set('sort', sort)
    if (page > 1) params.set('page', String(page))
    const query = params.toString()
    const nextHash = `#${routeBase}${query ? `?${query}` : ''}`
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash)
    }
  }, [
    wishlistOnly,
    routeBase,
    debouncedSearch,
    activeCategory,
    condition,
    debouncedCity,
    debouncedMinPrice,
    debouncedMaxPrice,
    sort,
    page,
  ])

  useEffect(() => {
    if (!mobileFiltersOpen) return undefined
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMobileFiltersOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [mobileFiltersOpen])

  const invalidPriceRange =
    debouncedMinPrice !== '' &&
    debouncedMaxPrice !== '' &&
    Number(debouncedMinPrice) > Number(debouncedMaxPrice)

  const loadCatalog = useCallback(async () => {
    if (!wishlistOnly && invalidPriceRange) {
      setError('Enter a minimum price that is less than or equal to the maximum price.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')

    try {
      if (wishlistOnly) {
        if (!user) {
          setProducts([])
          setPagination({ total: 0, page: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false })
          setLoading(false)
          return
        }
        const res = await wishlistApi.list({ page, limit: 12 })
        const items = (res?.data?.items || [])
          .map((entry) => mapProductForUi(entry.product))
          .filter(Boolean)
        setProducts(items)
        setPagination(res?.data?.pagination || { total: items.length, page: 1, totalPages: 1 })
      } else {
        const res = await productsApi.list({
          q: debouncedSearch || undefined,
          category: activeCategory || undefined,
          condition: condition || undefined,
          city: debouncedCity || undefined,
          minPrice: debouncedMinPrice || undefined,
          maxPrice: debouncedMaxPrice || undefined,
          sort,
          page,
          limit: 12,
        })
        const mapped = (res?.data?.products || []).map(mapProductForUi).filter(Boolean)
        setProducts(mapped)
        setPagination(res?.data?.pagination || { total: mapped.length, page: 1, totalPages: 1 })
      }
    } catch (err) {
      setError(err.message || 'Could not load products.')
      setProducts([])
    } finally {
      setLoading(false)
    }
  }, [
    wishlistOnly,
    user,
    debouncedSearch,
    activeCategory,
    condition,
    debouncedCity,
    debouncedMinPrice,
    debouncedMaxPrice,
    invalidPriceRange,
    sort,
    page,
  ])

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) loadCatalog()
    })
    return () => {
      cancelled = true
    }
  }, [loadCatalog, refreshKey])

  const activeCategoryObj = categories.find((c) => c.slug === activeCategory)
  const activeConditionObj = conditions.find((c) => c.value === condition)
  const activeFilterCount = [
    Boolean(activeCategory),
    Boolean(condition),
    Boolean(city.trim()),
    Boolean(minimumPrice.trim()),
    Boolean(maximumPrice.trim()),
  ].filter(Boolean).length
  const hasFilters = Boolean(searchInput.trim() || activeFilterCount > 0)

  const clearFilters = () => {
    setSearchInput('')
    setDebouncedSearch('')
    setActiveCategory('')
    setCondition('')
    setCity('')
    setDebouncedCity('')
    setMinimumPrice('')
    setMaximumPrice('')
    setDebouncedMinPrice('')
    setDebouncedMaxPrice('')
    setSort('newest')
    setNlBanner(null)
    setPage(1)
  }

  const scrollToCatalog = () => {
    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const applyBudgetPreset = (preset) => {
    const isActive = minimumPrice === preset.min && maximumPrice === preset.max
    if (isActive) {
      setMinimumPrice('')
      setMaximumPrice('')
      setDebouncedMinPrice('')
      setDebouncedMaxPrice('')
    } else {
      setMinimumPrice(preset.min)
      setMaximumPrice(preset.max)
      setDebouncedMinPrice(preset.min)
      setDebouncedMaxPrice(preset.max)
    }
    setPage(1)
  }

  const runSmartSearch = async (rawQuery, shouldScroll = false) => {
    const trimmed = rawQuery.trim()
    setSearchInput(trimmed)
    setPage(1)
    if (!trimmed || trimmed.split(/\s+/).length < 2) {
      setNlBanner(null)
      setDebouncedSearch(trimmed)
      if (shouldScroll) scrollToCatalog()
      return
    }

    setParsingSearch(true)
    try {
      const res = await productsApi.parseSearch(trimmed)
      const parsed = res?.data?.parsed
      if (parsed?.isNaturalLanguage && parsed.filters) {
        const f = parsed.filters
        setSearchInput(f.q || '')
        setDebouncedSearch(f.q || '')
        if (f.category) setActiveCategory(f.category)
        if (f.condition) setCondition(f.condition)
        if (f.city) {
          setCity(f.city)
          setDebouncedCity(f.city)
        }
        if (f.minPrice !== '') {
          setMinimumPrice(f.minPrice)
          setDebouncedMinPrice(f.minPrice)
        }
        if (f.maxPrice !== '') {
          setMaximumPrice(f.maxPrice)
          setDebouncedMaxPrice(f.maxPrice)
        }
        if (f.sort) setSort(f.sort)
        setNlBanner({
          originalQuery: parsed.originalQuery || trimmed,
          summary: parsed.summary || [],
        })
      } else {
        setNlBanner(null)
        setDebouncedSearch(trimmed)
      }
    } catch {
      setNlBanner(null)
      setDebouncedSearch(trimmed)
    } finally {
      setParsingSearch(false)
    }

    if (shouldScroll) scrollToCatalog()
  }

  const handleHeroSearchSubmit = (event) => {
    event.preventDefault()
    runSmartSearch(searchInput, true)
  }

  if (wishlistOnly && !user) {
    return (
      <main className="sx-catalog-page">
        <section className="sx-catalog-section" id="catalog">
          <div className="sx-container">
            <EmptyState
              icon="heart"
              title="Sign in to view your wishlist"
              description="Sign in to access the sports equipment you have saved."
              action={
                <button
                  type="button"
                  className="inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-5 text-sm font-bold text-white transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
                  onClick={onRequireAuth}
                >
                  Sign in
                </button>
              }
            />
          </div>
        </section>
        {compareItems.length > 0 && (
        <div
          className="fixed bottom-4 left-4 right-4 z-40 mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 border border-sx-accent/40 bg-sx-ink px-4 py-3 text-white shadow-2xl"
          role="region"
          aria-label="Equipment comparison tray"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-sx-lime">
              Compare ({compareItems.length}/2)
            </span>
            {compareItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleCompare(item)}
                className="inline-flex max-w-[200px] items-center gap-1.5 border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-semibold text-white hover:border-white/50"
              >
                <span className="truncate">{item.name}</span>
                <Icon name="close" size={11} />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCompareItems([])
                setCompareModalOpen(false)
              }}
              className="text-xs font-semibold text-white/75 hover:text-white"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={compareItems.length < 2}
              onClick={() => setCompareModalOpen(true)}
              className="inline-flex h-9 items-center justify-center bg-sx-lime px-3.5 text-xs font-extrabold text-sx-ink transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
            >
              {compareItems.length < 2 ? 'Select 1 more' : 'Compare now'}
            </button>
          </div>
        </div>
      )}

      {compareModalOpen && compareItems.length === 2 && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-sx-ink/60 p-4 backdrop-blur-sm"
          role="presentation"
          onClick={() => setCompareModalOpen(false)}
        >
          <section
            className="w-full max-w-2xl border border-sx-border bg-white p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-label="Compare selected equipment"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-sx-border pb-3">
              <div>
                <p className="m-0 text-[11px] font-bold uppercase tracking-[0.14em] text-sx-primary">
                  Side-by-Side Comparison
                </p>
                <h2 className="m-0 font-display text-xl font-extrabold text-sx-ink">
                  Compare Selected Gear
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close comparison dialog"
                onClick={() => setCompareModalOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center border border-sx-border bg-white text-sx-ink hover:border-sx-ink hover:bg-sx-ink hover:text-white"
              >
                <Icon name="close" size={16} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {compareItems.map((item) => (
                <div key={item.id} className="flex flex-col gap-2 border border-sx-border bg-sx-canvas p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-sx-primary">
                    {item.category}
                  </p>
                  <h3 className="line-clamp-2 font-display text-base font-bold text-sx-ink">
                    {item.name}
                  </h3>
                  <p className="font-display text-lg font-extrabold text-sx-ink">
                    {formatPrice(item.price)}
                  </p>
                  <dl className="mt-1 space-y-1.5 border-t border-sx-border pt-2 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-sx-muted">Condition</dt>
                      <dd className="font-bold text-sx-ink">{item.condition}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-sx-muted">Brand</dt>
                      <dd className="font-bold text-sx-ink">{item.brand || 'Unbranded'}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-sx-muted">City</dt>
                      <dd className="font-bold text-sx-ink">{item.location || 'Pakistan'}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-sx-muted">Seller</dt>
                      <dd className="truncate font-bold text-sx-ink">
                        {item.seller}
                        {item.sellerRatingCount > 0 ? ` (${item.sellerRatingAvg}★)` : ''}
                      </dd>
                    </div>
                  </dl>
                  <button
                    type="button"
                    onClick={() => {
                      setCompareModalOpen(false)
                      onSelect(item)
                    }}
                    className="mt-2 inline-flex h-9 items-center justify-center border border-sx-primary bg-sx-primary px-3 text-xs font-bold text-white hover:bg-sx-primary-hover"
                  >
                    View Details
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </main>
    )
  }

  return (
    <main className={wishlistOnly ? 'sx-wishlist-page' : browseOnly ? 'sx-shop-page' : 'sx-home-page'}>
      {!wishlistOnly && categoryError && (
        <div className="sx-container sx-error-wrap">
          <div
            className="flex flex-wrap items-center justify-between gap-3 border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
            role="alert"
          >
            <span>Unable to load sports categories: {categoryError}</span>
            <button
              type="button"
              className="border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-sx-ink hover:border-sx-primary hover:text-sx-primary"
              onClick={onRetryCategories}
            >
              Retry categories
            </button>
          </div>
        </div>
      )}

      {!wishlistOnly && !browseOnly && (
        <>
          {/* PHASE 3 — HERO SECTION */}
          <section className="sx-hero" id="marketplace">
            <div className="sx-container sx-hero-grid">
              <div className="sx-hero-content">
                <div className="sx-hero-eyebrow">
                  <span className="sx-hero-dot" aria-hidden="true" />
                  <span>SportX Equipment Marketplace</span>
                </div>

                <h1 className="sx-hero-title">
                  Find Your Gear.
                  <br />
                  <span>Play Your Game.</span>
                </h1>

                <p className="sx-hero-subtitle">
                  Discover sports equipment listed by players in your community. Compare condition, pricing, and seller details, then arrange your order directly through SportX.
                </p>

                <form className="sx-hero-search" role="search" onSubmit={handleHeroSearchSubmit}>
                  <Icon name="search" size={19} />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                    placeholder="Try: used cricket bat under 20k in Lahore (Press /)"
                    aria-label="Search sports equipment"
                  />
                  <button type="submit" className="sx-hero-search-btn" disabled={parsingSearch}>
                    {parsingSearch ? 'Matching...' : 'Search'}
                  </button>
                </form>

                <div
                  className="mt-2.5 flex flex-wrap items-center gap-1.5"
                  aria-label="Quick smart search examples"
                >
                  <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-white/60">
                    Try:
                  </span>
                  {SMART_SEARCH_PROMPTS.map((promptText) => (
                    <button
                      key={promptText}
                      type="button"
                      onClick={() => runSmartSearch(promptText, true)}
                      className="border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white/85 transition-colors hover:border-sx-lime hover:bg-white/10 hover:text-sx-lime"
                    >
                      {promptText}
                    </button>
                  ))}
                </div>

                <div className="sx-hero-actions">
                  <button type="button" className="sx-btn-lime" onClick={scrollToCatalog}>
                    <span>Browse Equipment</span>
                    <Icon name="arrowDownRight" size={16} />
                  </button>
                  <a className="sx-btn-ghost-dark" href="#/seller/new">
                    <span>Sell Your Equipment</span>
                    <Icon name="arrowUpRight" size={16} />
                  </a>
                </div>

                <div className="sx-hero-meta" aria-label="Marketplace highlights">
                  {categories.length > 0 && (
                    <div className="sx-hero-stat">
                      <strong>{categories.length}</strong>
                      <span>Sport Categories</span>
                    </div>
                  )}
                  {!loading && !error && (
                    <div className="sx-hero-stat">
                      <strong>{pagination.total}</strong>
                      <span>{pagination.total === 1 ? 'Active Listing' : 'Active Listings'}</span>
                    </div>
                  )}
                  <div className="sx-hero-stat">
                    <strong>Meetup &amp; COD</strong>
                    <span>Flexible Handover</span>
                  </div>
                </div>
              </div>

              <div className="sx-hero-visual">
                <div className="sx-hero-photo-frame">
                  <img
                    className="sx-hero-photo"
                    src={footballImage}
                    alt="Football and athletic cleats ready for play"
                  />
                  <div className="sx-hero-photo-overlay" aria-hidden="true" />
                </div>
              </div>
            </div>
          </section>

          {/* PHASE 4 — SPORTS CATEGORIES SECTION */}
          {categories.length > 0 && (
            <section className="sx-categories-section" id="categories">
              <div className="sx-container">
                <div className="sx-section-head">
                  <div>
                    <p className="sx-eyebrow">Sports Categories</p>
                    <h2 className="sx-section-title">Explore Equipment by Sport</h2>
                    <p className="sx-section-desc">
                      Choose a sport below to filter active listings and find equipment suited to your game.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="sx-text-link"
                    onClick={() => {
                      setActiveCategory('')
                      setPage(1)
                      scrollToCatalog()
                    }}
                  >
                    <span>View All Categories</span>
                    <Icon name="arrowUpRight" size={15} />
                  </button>
                </div>

                <div className="sx-category-grid">
                  {categories.map((cat) => {
                    const catImage = CATEGORY_IMAGES[cat.slug]
                    const isSelected = activeCategory === cat.slug
                    return (
                      <button
                        key={cat._id || cat.slug}
                        type="button"
                        className={`sx-category-card ${isSelected ? 'is-selected' : ''} ${catImage ? 'has-image' : 'no-image'}`}
                        aria-pressed={isSelected}
                        onClick={() => {
                          setActiveCategory(isSelected ? '' : cat.slug)
                          setPage(1)
                          scrollToCatalog()
                        }}
                      >
                        {catImage ? (
                          <img
                            className="sx-category-img"
                            src={catImage}
                            alt=""
                            loading="lazy"
                          />
                        ) : (
                          <div className="sx-category-fallback" aria-hidden="true" />
                        )}
                        <div className="sx-category-scrim" aria-hidden="true" />

                        <div className="sx-category-top">
                          <span className="sx-category-icon">
                            <SportIcon name={getSportIconName(cat.icon || cat.slug)} size={18} />
                          </span>
                          <span className="sx-category-arrow" aria-hidden="true">
                            <Icon name="arrowUpRight" size={14} />
                          </span>
                        </div>

                        <div className="sx-category-bottom">
                          <strong>{cat.name}</strong>
                          <span>{isSelected ? 'Active filter' : 'Explore gear'}</span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            </section>
          )}
        </>
      )}

      {/* PHASE 5 — MARKETPLACE LISTINGS SECTION */}
      <section className="sx-catalog-section" id="catalog">
        <div className="sx-container">
          <div
            className={`sx-section-head sx-catalog-head ${browseOnly ? 'sx-shop-catalog-head' : ''}`}
            style={browseOnly ? { '--shop-cover': `url(${footballImage})` } : undefined}
          >
            <div>
              <p className="sx-eyebrow">
                {wishlistOnly
                  ? 'Saved Collection'
                  : browseOnly
                    ? 'SportX Marketplace'
                    : 'Marketplace Listings'}
              </p>
              <h2 className="sx-section-title">
                {wishlistOnly
                  ? 'Your Saved Equipment'
                  : activeCategoryObj
                    ? `${activeCategoryObj.name} Equipment`
                    : browseOnly
                      ? 'Browse All Equipment'
                      : 'Discover Equipment'}
              </h2>
              {!wishlistOnly && (
                <p className="sx-section-desc">
                  {browseOnly
                    ? 'Search listings and filter by sport, condition, and price range to compare gear.'
                    : 'Explore sports gear listed by players in your community.'}
                </p>
              )}
            </div>

            {!wishlistOnly && (
              <div className="sx-catalog-head-actions">
                {!browseOnly && (
                  <a className="sx-text-link" href="#/shop">
                    <span>Browse All</span>
                    <Icon name="arrowUpRight" size={15} />
                  </a>
                )}
                <label className="sx-sort-control">
                  <span>Sort by</span>
                  <select
                    aria-label="Sort equipment listings"
                    value={sort}
                    onChange={(event) => {
                      setSort(event.target.value)
                      setPage(1)
                    }}
                  >
                    <option value="newest">Newest</option>
                    <option value="popular">Most Popular</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    {debouncedSearch && <option value="relevance">Best Match</option>}
                  </select>
                </label>
              </div>
            )}
          </div>

          {browseOnly && (
            <div className="mb-4">
              <form
                className="sx-shop-search"
                role="search"
                onSubmit={(event) => {
                  event.preventDefault()
                  runSmartSearch(searchInput, false)
                }}
              >
                <Icon name="search" size={18} />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Try natural search: used cricket bat under 20k in Lahore... (Press /)"
                  aria-label="Search sports equipment"
                />
                <button type="submit" disabled={parsingSearch}>
                  {parsingSearch ? 'Matching...' : 'Search'}
                </button>
              </form>
              <div
                className="mt-2 flex flex-wrap items-center gap-1.5"
                aria-label="Quick smart search examples"
              >
                <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-sx-subtle">
                  Try smart search:
                </span>
                {SMART_SEARCH_PROMPTS.map((promptText) => (
                  <button
                    key={promptText}
                    type="button"
                    onClick={() => runSmartSearch(promptText, false)}
                    className="border border-sx-border bg-white px-2.5 py-1 text-[11px] font-semibold text-sx-muted transition-colors hover:border-sx-primary hover:text-sx-primary"
                  >
                    {promptText}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!wishlistOnly && (
            <>
              <div className="sx-sport-pills" role="group" aria-label="Filter by sport">
                <button
                  type="button"
                  className={!activeCategory ? 'is-active' : ''}
                  style={{ '--sport-image': `url(${otherSportsImage})` }}
                  aria-pressed={!activeCategory}
                  onClick={() => {
                    setActiveCategory('')
                    setPage(1)
                  }}
                >
                  All Equipment
                </button>
                {categories.map((cat) => {
                  const isActive = activeCategory === cat.slug
                  return (
                    <button
                      key={cat._id || cat.slug}
                      type="button"
                      className={isActive ? 'is-active' : ''}
                      style={{ '--sport-image': `url(${CATEGORY_IMAGES[cat.slug] || otherSportsImage})` }}
                      aria-pressed={isActive}
                      onClick={() => {
                        setActiveCategory(isActive ? '' : cat.slug)
                        setPage(1)
                      }}
                    >
                      <SportIcon name={getSportIconName(cat.icon || cat.slug)} size={15} />
                      <span>{cat.name}</span>
                    </button>
                  )
                })}
              </div>

              {/* Desktop Filter Toolbar */}
              <div className="sx-filter-panel">
                <div className="sx-filter-fields" aria-label="Filter products">
                  <label className="sx-filter-field">
                    <span>Condition</span>
                    <select
                      value={condition}
                      onChange={(event) => {
                        setCondition(event.target.value)
                        setPage(1)
                      }}
                    >
                      <option value="">Any condition</option>
                      {conditions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="sx-filter-field">
                    <span>City</span>
                    <input
                      aria-label="Filter by city"
                      list="sx-city-options"
                      value={city}
                      onChange={(event) => {
                        setCity(event.target.value)
                        setPage(1)
                      }}
                      placeholder="Any city (e.g. Lahore)"
                    />
                  </label>

                  <label className="sx-filter-field">
                    <span>Min Price (PKR)</span>
                    <input
                      aria-label="Minimum price in PKR"
                      type="number"
                      min="0"
                      value={minimumPrice}
                      onChange={(event) => {
                        setMinimumPrice(event.target.value)
                        setPage(1)
                      }}
                      placeholder="No minimum"
                    />
                  </label>

                  <label className="sx-filter-field">
                    <span>Max Price (PKR)</span>
                    <input
                      aria-label="Maximum price in PKR"
                      type="number"
                      min="0"
                      value={maximumPrice}
                      onChange={(event) => {
                        setMaximumPrice(event.target.value)
                        setPage(1)
                      }}
                      placeholder="No maximum"
                    />
                  </label>
                </div>

                <div className="sx-filter-summary">
                  <span className="sx-result-count" aria-live="polite">
                    <strong>{pagination.total}</strong> {pagination.total === 1 ? 'listing' : 'listings'}
                  </span>
                  {hasFilters && (
                    <button type="button" className="sx-reset-btn" onClick={clearFilters}>
                      Reset filters
                    </button>
                  )}
                </div>
              </div>

              {/* Quick Budget Presets */}
              <div
                className="mb-3 flex flex-wrap items-center gap-2"
                role="group"
                aria-label="Quick budget presets"
              >
                <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-sx-subtle">
                  Budget:
                </span>
                {BUDGET_PRESETS.map((preset) => {
                  const isActive = minimumPrice === preset.min && maximumPrice === preset.max
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => applyBudgetPreset(preset)}
                      className={`h-8 border px-3 text-xs font-bold transition-colors ${
                        isActive
                          ? 'border-sx-primary bg-sx-primary text-white'
                          : 'border-sx-border bg-white text-sx-muted hover:border-sx-primary hover:text-sx-primary'
                      }`}
                    >
                      {preset.label}
                    </button>
                  )
                })}
              </div>

              {/* Mobile Filter Trigger Bar */}
              <div className="sx-mobile-filter-bar">
                <button
                  type="button"
                  className="sx-mobile-filter-trigger"
                  onClick={() => setMobileFiltersOpen(true)}
                  aria-haspopup="dialog"
                  aria-expanded={mobileFiltersOpen}
                >
                  <Icon name="sliders" size={16} />
                  <span>Filters</span>
                  {activeFilterCount > 0 && (
                    <span className="sx-filter-count-pill">{activeFilterCount}</span>
                  )}
                </button>

                <span className="sx-result-count" aria-live="polite">
                  <strong>{pagination.total}</strong> {pagination.total === 1 ? 'listing' : 'listings'}
                </span>

                {hasFilters && (
                  <button type="button" className="sx-reset-btn" onClick={clearFilters}>
                    Reset
                  </button>
                )}
              </div>

              {/* Smart NL Search Banner */}
              {nlBanner && nlBanner.summary?.length > 0 && (
                <div
                  className="mb-3 flex flex-wrap items-center justify-between gap-2 border border-sx-primary/30 bg-sx-primary-soft px-3.5 py-2.5 text-xs text-sx-ink"
                  role="status"
                >
                  <div>
                    <strong className="mr-2 font-bold text-sx-primary">Smart search applied:</strong>
                    <span>{nlBanner.summary.join(' · ')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="font-bold text-sx-primary hover:underline"
                      onClick={() => {
                        const raw = nlBanner.originalQuery
                        clearFilters()
                        setSearchInput(raw)
                        setDebouncedSearch(raw)
                      }}
                    >
                      Use exact phrase
                    </button>
                    <button
                      type="button"
                      aria-label="Dismiss smart search summary"
                      className="inline-flex h-6 w-6 items-center justify-center text-sx-muted hover:text-sx-ink"
                      onClick={() => setNlBanner(null)}
                    >
                      <Icon name="close" size={13} />
                    </button>
                  </div>
                </div>
              )}

              {/* Active Filters Strip */}
              {hasFilters && (
                <div className="sx-active-filters" aria-label="Active filters">
                  {debouncedSearch && (
                    <button
                      type="button"
                      className="sx-active-chip"
                      onClick={() => {
                        setSearchInput('')
                        setDebouncedSearch('')
                        setPage(1)
                      }}
                    >
                      <span>Search: “{debouncedSearch}”</span>
                      <Icon name="close" size={13} />
                    </button>
                  )}
                  {activeCategoryObj && (
                    <button
                      type="button"
                      className="sx-active-chip"
                      onClick={() => {
                        setActiveCategory('')
                        setPage(1)
                      }}
                    >
                      <span>Sport: {activeCategoryObj.name}</span>
                      <Icon name="close" size={13} />
                    </button>
                  )}
                  {activeConditionObj && (
                    <button
                      type="button"
                      className="sx-active-chip"
                      onClick={() => {
                        setCondition('')
                        setPage(1)
                      }}
                    >
                      <span>Condition: {activeConditionObj.label}</span>
                      <Icon name="close" size={13} />
                    </button>
                  )}
                  {debouncedCity && (
                    <button
                      type="button"
                      className="sx-active-chip"
                      onClick={() => {
                        setCity('')
                        setDebouncedCity('')
                        setPage(1)
                      }}
                    >
                      <span>City: {debouncedCity}</span>
                      <Icon name="close" size={13} />
                    </button>
                  )}
                  {minimumPrice.trim() && (
                    <button
                      type="button"
                      className="sx-active-chip"
                      onClick={() => {
                        setMinimumPrice('')
                        setDebouncedMinPrice('')
                        setPage(1)
                      }}
                    >
                      <span>Min: PKR {minimumPrice.trim()}</span>
                      <Icon name="close" size={13} />
                    </button>
                  )}
                  {maximumPrice.trim() && (
                    <button
                      type="button"
                      className="sx-active-chip"
                      onClick={() => {
                        setMaximumPrice('')
                        setDebouncedMaxPrice('')
                        setPage(1)
                      }}
                    >
                      <span>Max: PKR {maximumPrice.trim()}</span>
                      <Icon name="close" size={13} />
                    </button>
                  )}
                </div>
              )}
            </>
          )}

          {error && (
            <div
              className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-red-200 bg-red-50 px-4 py-4 text-sm text-sx-danger"
              role="alert"
            >
              <div>
                <strong className="mr-2 font-bold">
                  {invalidPriceRange ? 'Check your price range' : 'Could not load listings'}
                </strong>
                <span>{error}</span>
              </div>
              {invalidPriceRange ? (
                <button
                  type="button"
                  className="border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-sx-ink hover:border-sx-primary hover:text-sx-primary"
                  onClick={clearFilters}
                >
                  Reset filters
                </button>
              ) : (
                <button
                  type="button"
                  className="border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-sx-ink hover:border-sx-primary hover:text-sx-primary disabled:opacity-50"
                  onClick={loadCatalog}
                  disabled={loading}
                >
                  Try again
                </button>
              )}
            </div>
          )}

          {error ? null : loading ? (
            <ProductGridSkeleton
              count={wishlistOnly ? 6 : 8}
              label={wishlistOnly ? 'Loading your saved equipment' : 'Loading available equipment listings'}
            />
          ) : products.length ? (
            <>
              <div className="sx-product-grid" aria-busy={loading}>
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    saved={wishlistIds.includes(product.id)}
                    compared={compareItems.some((item) => item.id === product.id)}
                    onToggleSave={onToggleSave}
                    onToggleCompare={toggleCompare}
                    onSelect={onSelect}
                  />
                ))}
              </div>

              {pagination.totalPages > 1 && (
                <div className="sx-pagination">
                  <button
                    type="button"
                    disabled={!pagination.hasPrevPage}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <span>
                    Page <strong>{pagination.page}</strong> of <strong>{pagination.totalPages}</strong>
                  </span>
                  <button
                    type="button"
                    disabled={!pagination.hasNextPage}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          ) : (
            <EmptyState
              icon={wishlistOnly ? 'heart' : 'search'}
              title={wishlistOnly ? 'No saved equipment yet' : 'No matching listings'}
              description={
                wishlistOnly
                  ? 'Save a listing to keep it available in your wishlist.'
                  : 'No listings match these criteria. Adjust your search or clear the filters to see more equipment.'
              }
              action={
                wishlistOnly ? (
                  <a
                    className="inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-5 text-sm font-bold text-white transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
                    href="#/"
                  >
                    Browse equipment
                  </a>
                ) : (
                  <button
                    type="button"
                    className="inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-5 text-sm font-bold text-white transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
                    onClick={clearFilters}
                  >
                    Clear filters
                  </button>
                )
              }
            />
          )}
        </div>
      </section>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div
          className="sx-drawer-backdrop"
          role="presentation"
          onClick={() => setMobileFiltersOpen(false)}
        >
          <section
            className="sx-filter-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sx-filter-drawer-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sx-filter-drawer-head">
              <h3 id="sx-filter-drawer-title">Filter &amp; Sort Equipment</h3>
              <button
                type="button"
                className="sx-mobile-close"
                aria-label="Close filters"
                onClick={() => setMobileFiltersOpen(false)}
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="sx-filter-drawer-body">
              <label className="sx-filter-field">
                <span>Sport Category</span>
                <select
                  value={activeCategory}
                  onChange={(event) => {
                    setActiveCategory(event.target.value)
                    setPage(1)
                  }}
                >
                  <option value="">All Sports</option>
                  {categories.map((cat) => (
                    <option key={cat._id || cat.slug} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="sx-filter-field">
                <span>Equipment Condition</span>
                <select
                  value={condition}
                  onChange={(event) => {
                    setCondition(event.target.value)
                    setPage(1)
                  }}
                >
                  <option value="">Any condition</option>
                  {conditions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="sx-filter-field">
                <span>City</span>
                <input
                  list="sx-city-options"
                  value={city}
                  onChange={(event) => {
                    setCity(event.target.value)
                    setPage(1)
                  }}
                  placeholder="Any city (e.g. Lahore)"
                />
              </label>

              <div className="sx-drawer-price-row">
                <label className="sx-filter-field">
                  <span>Min Price (PKR)</span>
                  <input
                    type="number"
                    min="0"
                    value={minimumPrice}
                    onChange={(event) => {
                      setMinimumPrice(event.target.value)
                      setPage(1)
                    }}
                    placeholder="No minimum"
                  />
                </label>

                <label className="sx-filter-field">
                  <span>Max Price (PKR)</span>
                  <input
                    type="number"
                    min="0"
                    value={maximumPrice}
                    onChange={(event) => {
                      setMaximumPrice(event.target.value)
                      setPage(1)
                    }}
                    placeholder="No maximum"
                  />
                </label>
              </div>

              <div>
                <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.08em] text-sx-subtle">
                  Quick Budget
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {BUDGET_PRESETS.map((preset) => {
                    const isActive = minimumPrice === preset.min && maximumPrice === preset.max
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => applyBudgetPreset(preset)}
                        className={`h-8 border px-2.5 text-xs font-bold transition-colors ${
                          isActive
                            ? 'border-sx-primary bg-sx-primary text-white'
                            : 'border-sx-border bg-white text-sx-muted hover:border-sx-primary hover:text-sx-primary'
                        }`}
                      >
                        {preset.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <label className="sx-filter-field">
                <span>Sort By</span>
                <select
                  value={sort}
                  onChange={(event) => {
                    setSort(event.target.value)
                    setPage(1)
                  }}
                >
                  <option value="newest">Newest</option>
                  <option value="popular">Most Popular</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  {debouncedSearch && <option value="relevance">Best Match</option>}
                </select>
              </label>
            </div>

            <div className="sx-filter-drawer-footer">
              <button
                type="button"
                className="inline-flex h-11 items-center justify-center border border-sx-border bg-white px-4 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary"
                onClick={() => {
                  clearFilters()
                  setMobileFiltersOpen(false)
                }}
              >
                Reset All
              </button>
              <button
                type="button"
                className="inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-4 text-sm font-bold text-white transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
                onClick={() => setMobileFiltersOpen(false)}
              >
                Show {pagination.total} {pagination.total === 1 ? 'Listing' : 'Listings'}
              </button>
            </div>
          </section>
        </div>
      )}

      {!wishlistOnly && !browseOnly && (() => {
        const visibleIds = new Set(products.map((item) => item.id))
        const displayRecommendations =
          !hasFilters && products.length <= 4
            ? recommendedProducts.filter((item) => !visibleIds.has(item.id))
            : recommendedProducts
        if (displayRecommendations.length === 0) return null
        return (
          <section
            id="recommended-equipment"
            className="border-t border-sx-border bg-sx-surface py-14"
            aria-label="Recommended equipment"
          >
            <div className="sx-container">
              <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="sx-eyebrow">
                    {recommendedMode === 'personalized'
                      ? 'Tailored For Your Game'
                      : 'Popular On SportX'}
                  </p>
                  <h2 className="sx-section-title">
                    {recommendedMode === 'personalized'
                      ? 'Recommended for You'
                      : 'Trending Equipment'}
                  </h2>
                  <p className="sx-section-desc">
                    {recommendedMode === 'personalized'
                      ? 'Selected from your recent browsing, searches, and saved equipment.'
                      : 'Most viewed and saved sports gear across the SportX community.'}
                  </p>
                </div>
                <a className="sx-text-link" href="#/shop">
                  <span>View Full Catalog</span>
                  <Icon name="arrowRight" size={16} />
                </a>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {displayRecommendations.map((item) => (
                  <div key={item.id} className="flex flex-col gap-2">
                    {item.recommendationReason && (
                      <span className="inline-flex w-fit items-center gap-1.5 border border-sx-border bg-white px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-sx-primary">
                        {item.recommendationReason}
                      </span>
                    )}
                    <ProductCard
                      product={item}
                      saved={wishlistIds.includes(item.id)}
                      compared={compareItems.some((entry) => entry.id === item.id)}
                      onToggleSave={onToggleSave}
                      onToggleCompare={toggleCompare}
                      onSelect={onSelect}
                    />
                  </div>
                ))}
              </div>
            </div>
          </section>
        )
      })()}

      {!wishlistOnly && !browseOnly && recentProducts.length > 0 && (
        <section
          id="recently-viewed"
          className="border-t border-sx-border bg-white py-10"
          aria-label="Recently viewed equipment"
        >
          <div className="sx-container">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="sx-eyebrow">Your Browsing History</p>
                <h2 className="font-display text-2xl font-bold tracking-tight text-sx-ink">
                  Recently Viewed
                </h2>
              </div>
              <a className="sx-text-link" href="#/shop">
                <span>Explore Catalog</span>
                <Icon name="arrowRight" size={15} />
              </a>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {recentProducts.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item)}
                  className="flex items-center justify-between gap-3 border border-sx-border bg-sx-canvas p-3 text-left transition-colors hover:border-sx-primary hover:bg-white"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-sx-ink">{item.name}</p>
                    <p className="mt-0.5 truncate text-xs text-sx-muted">
                      {item.category} · {item.condition}
                    </p>
                  </div>
                  <span className="shrink-0 font-display text-xs font-extrabold text-sx-primary">
                    PKR {Number(item.price || 0).toLocaleString()}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      <datalist id="sx-city-options">
        <option value="Lahore" />
        <option value="Karachi" />
        <option value="Islamabad" />
        <option value="Rawalpindi" />
        <option value="Faisalabad" />
        <option value="Peshawar" />
        <option value="Multan" />
      </datalist>

      {!wishlistOnly && !browseOnly && (
        <>
          {/* PHASE 6 — SELL EQUIPMENT CONVERSION SECTION */}
          <section className="sx-seller-section" id="sell-equipment">
            <div className="sx-container sx-seller-grid">
              <div className="sx-seller-media">
                <img
                  src={cricketImage}
                  alt="Cricket ball on pitch ready for another match"
                  loading="lazy"
                />
                <span className="sx-seller-caption">Give quality equipment another game</span>
              </div>

              <div className="sx-seller-content">
                <p className="sx-eyebrow">For SportX Sellers</p>
                <h2 className="sx-section-title sx-seller-title">
                  Your Gear Deserves Another Game.
                </h2>
                <p className="sx-seller-desc">
                  List your sports equipment, connect with players, and give quality gear a new home.
                </p>

                <ul className="sx-seller-benefits">
                  <li>
                    <span className="sx-benefit-icon" aria-hidden="true">
                      <Icon name="check" size={15} />
                    </span>
                    <span>Create detailed equipment listings</span>
                  </li>
                  <li>
                    <span className="sx-benefit-icon" aria-hidden="true">
                      <Icon name="check" size={15} />
                    </span>
                    <span>Set your selling price</span>
                  </li>
                  <li>
                    <span className="sx-benefit-icon" aria-hidden="true">
                      <Icon name="check" size={15} />
                    </span>
                    <span>Connect with interested buyers</span>
                  </li>
                </ul>

                <div className="sx-seller-actions">
                  <a className="sx-btn-dark" href="#/seller/new">
                    <span>List Your Equipment</span>
                    <Icon name="arrowUpRight" size={16} />
                  </a>
                  <a className="sx-btn-outline" href="#/seller">
                    <span>Open Seller Hub</span>
                  </a>
                </div>
              </div>
            </div>
          </section>

          {/* PHASE 7 — HOW SPORTX WORKS SECTION */}
          <section className="sx-workflow-section" id="how-it-works">
            <div className="sx-container">
              <div className="sx-section-head sx-workflow-head">
                <div>
                  <p className="sx-eyebrow sx-eyebrow-lime">How SportX Works</p>
                  <h2 className="sx-section-title sx-title-light">
                    From Discovery to Your Next Game.
                  </h2>
                  <p className="sx-section-desc sx-desc-light">
                    Browse listings, confirm details directly with the seller, and track your order through your SportX account.
                  </p>
                </div>
              </div>

              <div className="sx-workflow-track">
                {WORKFLOW_STEPS.map((step) => (
                  <article key={step.number} className="sx-workflow-step">
                    <div className="sx-workflow-top">
                      <span className="sx-step-badge">{step.number}</span>
                      <span className="sx-step-icon" aria-hidden="true">
                        <Icon name={step.icon} size={18} />
                      </span>
                    </div>
                    <h3>{step.title}</h3>
                    <p>{step.description}</p>
                    <a
                      className="sx-step-link"
                      href={step.href}
                      onClick={
                        step.isAnchor
                          ? (event) => {
                              event.preventDefault()
                              scrollToCatalog()
                            }
                          : undefined
                      }
                    >
                      <span>{step.linkLabel}</span>
                      <Icon name="arrowUpRight" size={13} />
                    </a>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* PHASE 8 — TRUST AND SAFETY SECTION */}
          <section className="sx-trust-section" id="trust-and-safety">
            <div className="sx-container">
              <div className="sx-trust-panel">
                <div className="sx-trust-header">
                  <p className="sx-eyebrow">Trust &amp; Safety</p>
                  <h2 className="sx-section-title">Buy Smarter. Sell With Confidence.</h2>
                  <p className="sx-section-desc">
                    Make informed decisions by reviewing equipment details and communicating clearly with other players.
                  </p>
                </div>

                <div className="sx-trust-grid">
                  {TRUST_GUIDANCE.map((item) => (
                    <article key={item.number} className="sx-trust-card">
                      <div className="sx-trust-card-top">
                        <span className="sx-trust-icon" aria-hidden="true">
                          <Icon name={item.icon} size={18} />
                        </span>
                        <span className="sx-trust-num">{item.number}</span>
                      </div>
                      <h3>{item.title}</h3>
                      <p>{item.description}</p>
                    </article>
                  ))}
                </div>

                <div className="sx-trust-footer">
                  <a className="sx-text-link" href="#/trust-safety">
                    <span>Read Trust &amp; Safety Guidance</span>
                    <Icon name="arrowUpRight" size={15} />
                  </a>
                </div>
              </div>
            </div>
          </section>

          {/* PHASE 9 — FINAL CONVERSION CTA */}
          <section className="sx-cta-section">
            <div className="sx-container">
              <div className="sx-cta-panel">
                <div className="sx-cta-copy">
                  <p className="sx-eyebrow sx-eyebrow-lime">SportX Marketplace</p>
                  <h2 className="sx-section-title sx-title-light">
                    Find the Gear That Moves You.
                  </h2>
                  <p className="sx-section-desc sx-desc-light">
                    Explore sports equipment, discover new opportunities, and connect with players through SportX.
                  </p>
                </div>

                <div className="sx-cta-actions">
                  <button type="button" className="sx-btn-lime" onClick={scrollToCatalog}>
                    <span>Browse Equipment</span>
                    <Icon name="arrowUpRight" size={16} />
                  </button>
                  <a className="sx-btn-ghost-dark" href="#/seller/new">
                    <span>List Your Equipment</span>
                    <Icon name="arrowUpRight" size={16} />
                  </a>
                </div>
              </div>
            </div>
          </section>
        </>
      )}
      {compareItems.length > 0 && (
        <div
          className="fixed bottom-4 left-4 right-4 z-40 mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 border border-sx-accent/40 bg-sx-ink px-4 py-3 text-white shadow-2xl"
          role="region"
          aria-label="Equipment comparison tray"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-sx-lime">
              Compare ({compareItems.length}/2)
            </span>
            {compareItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleCompare(item)}
                className="inline-flex max-w-[200px] items-center gap-1.5 border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-semibold text-white hover:border-white/50"
              >
                <span className="truncate">{item.name}</span>
                <Icon name="close" size={11} />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCompareItems([])
                setCompareModalOpen(false)
              }}
              className="text-xs font-semibold text-white/75 hover:text-white"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={compareItems.length < 2}
              onClick={() => setCompareModalOpen(true)}
              className="inline-flex h-9 items-center justify-center bg-sx-lime px-3.5 text-xs font-extrabold text-sx-ink transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
            >
              {compareItems.length < 2 ? 'Select 1 more' : 'Compare now'}
            </button>
          </div>
        </div>
      )}

      {compareModalOpen && compareItems.length === 2 && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-sx-ink/60 p-4 backdrop-blur-sm"
          role="presentation"
          onClick={() => setCompareModalOpen(false)}
        >
          <section
            className="w-full max-w-2xl border border-sx-border bg-white p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-label="Compare selected equipment"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-sx-border pb-3">
              <div>
                <p className="m-0 text-[11px] font-bold uppercase tracking-[0.14em] text-sx-primary">
                  Side-by-Side Comparison
                </p>
                <h2 className="m-0 font-display text-xl font-extrabold text-sx-ink">
                  Compare Selected Gear
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close comparison dialog"
                onClick={() => setCompareModalOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center border border-sx-border bg-white text-sx-ink hover:border-sx-ink hover:bg-sx-ink hover:text-white"
              >
                <Icon name="close" size={16} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {compareItems.map((item) => (
                <div key={item.id} className="flex flex-col gap-2 border border-sx-border bg-sx-canvas p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-sx-primary">
                    {item.category}
                  </p>
                  <h3 className="line-clamp-2 font-display text-base font-bold text-sx-ink">
                    {item.name}
                  </h3>
                  <p className="font-display text-lg font-extrabold text-sx-ink">
                    {formatPrice(item.price)}
                  </p>
                  <dl className="mt-1 space-y-1.5 border-t border-sx-border pt-2 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-sx-muted">Condition</dt>
                      <dd className="font-bold text-sx-ink">{item.condition}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-sx-muted">Brand</dt>
                      <dd className="font-bold text-sx-ink">{item.brand || 'Unbranded'}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-sx-muted">City</dt>
                      <dd className="font-bold text-sx-ink">{item.location || 'Pakistan'}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-sx-muted">Seller</dt>
                      <dd className="truncate font-bold text-sx-ink">
                        {item.seller}
                        {item.sellerRatingCount > 0 ? ` (${item.sellerRatingAvg}★)` : ''}
                      </dd>
                    </div>
                  </dl>
                  <button
                    type="button"
                    onClick={() => {
                      setCompareModalOpen(false)
                      onSelect(item)
                    }}
                    className="mt-2 inline-flex h-9 items-center justify-center border border-sx-primary bg-sx-primary px-3 text-xs font-bold text-white hover:bg-sx-primary-hover"
                  >
                    View Details
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </main>
  )
}
