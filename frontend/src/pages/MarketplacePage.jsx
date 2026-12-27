import { useCallback, useEffect, useRef, useState } from 'react'
import { productsApi, wishlistApi } from '../api'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'
import ProductCard from '../components/ProductCard'
import ShopFilterSidebar from '../components/ShopFilterSidebar'
import { ProductGridSkeleton } from '../components/Skeletons'
import SportIcon from '../components/SportIcon'
import { footballImage, getCategoryImage } from '../utils/categoryMedia'
import {
  FALLBACK_PRODUCTS,
  FALLBACK_TRENDING_PRODUCTS,
  filterFallbackProducts,
} from '../utils/demoFallback'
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
    href: '#/shop',
    linkLabel: 'Browse listings',
    isAnchor: false,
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

const PAGE_SIZE_OPTIONS = [6, 9, 12, 24]

function buildPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1)
  }
  const pages = [1]
  const start = Math.max(2, currentPage - 1)
  const end = Math.min(totalPages - 1, currentPage + 1)
  if (start > 2) pages.push('ellipsis-start')
  for (let p = start; p <= end; p += 1) pages.push(p)
  if (end < totalPages - 1) pages.push('ellipsis-end')
  pages.push(totalPages)
  return pages
}

function LandingCarouselSection({
  id,
  eyebrow,
  title,
  description,
  viewAllHref,
  products = [],
  loading = false,
  isPreview = false,
  surfaceClass = 'bg-sx-canvas',
  wishlistIds = [],
  compareItems = [],
  onToggleSave,
  onToggleCompare,
  onSelect,
}) {
  const trackRef = useRef(null)

  const scrollTrack = (direction) => {
    const node = trackRef.current
    if (!node) return
    const step = Math.max(280, Math.round(node.clientWidth * 0.72))
    node.scrollBy({ left: direction * step, behavior: 'smooth' })
  }

  return (
    <section
      id={id}
      className={`py-16 md:py-20 2xl:py-24 ${surfaceClass}`}
      aria-label={title}
    >
      <div className="sx-container">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="sx-eyebrow mb-0">{eyebrow}</p>
              {isPreview && (
                <span className="rounded-full border border-sx-primary/25 bg-sx-primary-soft px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sx-primary">
                  Preview gear
                </span>
              )}
            </div>
            <h2 className="sx-section-title mt-2">{title}</h2>
            <p className="sx-section-desc mt-2">{description}</p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              className="sx-carousel-btn"
              onClick={() => scrollTrack(-1)}
              aria-label={`Scroll ${title} left`}
              title="Scroll left"
            >
              <Icon name="arrowLeft" size={17} />
            </button>
            <button
              type="button"
              className="sx-carousel-btn"
              onClick={() => scrollTrack(1)}
              aria-label={`Scroll ${title} right`}
              title="Scroll right"
            >
              <Icon name="arrowRight" size={17} />
            </button>
            <a
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-sx-ink bg-sx-ink px-4 text-xs font-bold text-white transition-colors hover:border-sx-primary hover:bg-sx-primary"
              href={viewAllHref}
            >
              <span>View All</span>
              <Icon name="arrowUpRight" size={15} />
            </a>
          </div>
        </div>

        {loading && products.length === 0 ? (
          <div className="sx-horizontal-track" aria-busy="true">
            {Array.from({ length: 4 }, (_, idx) => (
              <div
                key={idx}
                className="sx-horizontal-card h-80 animate-sx-skeleton rounded-2xl border border-sx-border bg-white"
              />
            ))}
          </div>
        ) : (
          <div ref={trackRef} className="sx-horizontal-track">
            {products.map((product) => (
              <div key={product.id} className="sx-horizontal-card">
                <ProductCard
                  product={product}
                  saved={wishlistIds.includes(product.id)}
                  compared={compareItems.some((item) => item.id === product.id)}
                  onToggleSave={onToggleSave}
                  onToggleCompare={onToggleCompare}
                  onSelect={onSelect}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

function parseUrlFilters(search = '') {
  const params = new URLSearchParams(search || '')
  const rawPage = Number.parseInt(params.get('page') || '1', 10)
  const rawLimit = Number.parseInt(params.get('limit') || '9', 10)
  return {
    q: (params.get('q') || '').trim(),
    category: (params.get('category') || '').trim().toLowerCase(),
    condition: (params.get('condition') || '').trim().toLowerCase(),
    city: (params.get('city') || '').trim(),
    minPrice: (params.get('minPrice') || '').trim(),
    maxPrice: (params.get('maxPrice') || '').trim(),
    sort: (params.get('sort') || 'newest').trim() || 'newest',
    page: Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1,
    limit: PAGE_SIZE_OPTIONS.includes(rawLimit) ? rawLimit : 9,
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
  const [pageSize, setPageSize] = useState(browseOnly ? initialFilters.limit : 12)
  const [filtersOpen, setFiltersOpen] = useState(false)

  const [conditions, setConditions] = useState(DEFAULT_CONDITIONS)
  const [products, setProducts] = useState([])
  const [recentlyListed, setRecentlyListed] = useState([])
  const [trendingItems, setTrendingItems] = useState([])
  const [usingPreviewData, setUsingPreviewData] = useState(false)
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
      .catch((err) => {
        console.error('[SportX Conditions Error] Using default condition grades:', err)
      })
  }, [])

  useEffect(() => {
    if (!browseOnly) return undefined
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
      .catch((err) => {
        console.error('[SportX Recommendations Error] Using offline recommendations:', err)
        if (!cancelled) {
          setRecommendedProducts(FALLBACK_TRENDING_PRODUCTS.slice(0, 3))
          setRecommendedMode('trending')
        }
      })
    return () => {
      cancelled = true
    }
  }, [browseOnly, user?._id, refreshKey])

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
    if (!browseOnly) return undefined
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
  }, [browseOnly])

  useEffect(() => {
    if (!browseOnly) return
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
    if (pageSize !== 9) params.set('limit', String(pageSize))
    const query = params.toString()
    const nextHash = `#${routeBase}${query ? `?${query}` : ''}`
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash)
    }
  }, [
    browseOnly,
    routeBase,
    debouncedSearch,
    activeCategory,
    condition,
    debouncedCity,
    debouncedMinPrice,
    debouncedMaxPrice,
    sort,
    page,
    pageSize,
  ])

  useEffect(() => {
    if (!filtersOpen) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setFiltersOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [filtersOpen])

  const invalidPriceRange =
    debouncedMinPrice !== '' &&
    debouncedMaxPrice !== '' &&
    Number(debouncedMinPrice) > Number(debouncedMaxPrice)

  const loadCatalog = useCallback(async () => {
    if (browseOnly && invalidPriceRange) {
      setError('Enter a minimum price that is less than or equal to the maximum price.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    setUsingPreviewData(false)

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
      } else if (!browseOnly) {
        const [newestRes, popularRes] = await Promise.allSettled([
          productsApi.list({ sort: 'newest', limit: 10 }),
          productsApi.list({ sort: 'popular', limit: 10 }),
        ])

        const newestItems =
          newestRes.status === 'fulfilled'
            ? (newestRes.value?.data?.products || []).map(mapProductForUi).filter(Boolean)
            : []
        const popularItems =
          popularRes.status === 'fulfilled'
            ? (popularRes.value?.data?.products || []).map(mapProductForUi).filter(Boolean)
            : []

        const fallbackActive = newestItems.length === 0 && popularItems.length === 0
        setUsingPreviewData(fallbackActive)
        setRecentlyListed(newestItems.length > 0 ? newestItems : FALLBACK_PRODUCTS)
        setTrendingItems(popularItems.length > 0 ? popularItems : FALLBACK_TRENDING_PRODUCTS)

        if (newestRes.status === 'fulfilled' && newestItems.length > 0) {
          setPagination(
            newestRes.value?.data?.pagination || {
              total: newestItems.length,
              page: 1,
              totalPages: 1,
            },
          )
        } else {
          setPagination({
            total: FALLBACK_PRODUCTS.length,
            page: 1,
            totalPages: 1,
          })
        }
        setProducts([])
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
          limit: pageSize,
        })
        const mapped = (res?.data?.products || []).map(mapProductForUi).filter(Boolean)
        setProducts(mapped)
        setPagination(res?.data?.pagination || { total: mapped.length, page: 1, totalPages: 1 })
      }
    } catch (err) {
      console.error('[SportX Catalog Error] Falling back to offline preview listings:', err)
      if (browseOnly) {
        const fallbackFiltered = filterFallbackProducts({
          q: debouncedSearch,
          category: activeCategory,
          condition,
          city: debouncedCity,
          minPrice: debouncedMinPrice,
          maxPrice: debouncedMaxPrice,
          sort,
        })
        const total = fallbackFiltered.length
        const totalPages = Math.max(1, Math.ceil(total / pageSize))
        const safePage = Math.min(page, totalPages)
        const paged = fallbackFiltered.slice((safePage - 1) * pageSize, safePage * pageSize)
        setUsingPreviewData(true)
        setError('')
        setProducts(paged)
        setPagination({
          total,
          page: safePage,
          totalPages,
          hasNextPage: safePage < totalPages,
          hasPrevPage: safePage > 1,
        })
      } else {
        setUsingPreviewData(true)
        setError('')
        setRecentlyListed(FALLBACK_PRODUCTS)
        setTrendingItems(FALLBACK_TRENDING_PRODUCTS)
        setProducts([])
        setPagination({ total: FALLBACK_PRODUCTS.length, page: 1, totalPages: 1 })
      }
    } finally {
      setLoading(false)
    }
  }, [
    wishlistOnly,
    browseOnly,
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
    pageSize,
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

  const runSmartSearch = async (rawQuery) => {
    const trimmed = rawQuery.trim()
    setSearchInput(trimmed)
    setPage(1)
    if (!trimmed || trimmed.split(/\s+/).length < 2) {
      setNlBanner(null)
      setDebouncedSearch(trimmed)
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
    } catch (err) {
      console.error('[SportX Smart Search Error] Using literal keyword search:', err)
      setNlBanner(null)
      setDebouncedSearch(trimmed)
    } finally {
      setParsingSearch(false)
    }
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
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-sx-primary bg-sx-primary px-5 text-sm font-bold text-white transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
                  onClick={onRequireAuth}
                >
                  Sign in
                </button>
              }
            />
          </div>
        </section>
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
          {/* PHASE 3 — CINEMATIC FULL-SCREEN HERO SECTION */}
          <section className="sx-hero" id="marketplace">
            <img
              className="sx-hero-bg-photo"
              src={footballImage}
              alt="Football and athletic cleats ready for play"
            />
            <div className="sx-hero-scrim" aria-hidden="true" />

            <div className="sx-container relative z-10">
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

                <div className="sx-hero-actions">
                  <a className="sx-btn-lime" href="#/shop">
                    <span>Browse Equipment</span>
                    <Icon name="arrowUpRight" size={16} />
                  </a>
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
                  <a className="sx-text-link" href="#/shop">
                    <span>Explore All Categories</span>
                    <Icon name="arrowUpRight" size={15} />
                  </a>
                </div>

                <div className="sx-category-grid">
                  {categories.map((cat) => (
                    <a
                      key={cat._id || cat.slug}
                      className="sx-category-card"
                      href={`#/shop?category=${encodeURIComponent(cat.slug)}`}
                    >
                      <div className="sx-category-top">
                        <span className="sx-category-icon" aria-hidden="true">
                          <SportIcon name={getSportIconName(cat.icon || cat.slug)} size={26} />
                        </span>
                        <span className="sx-category-arrow" aria-hidden="true">
                          <Icon name="arrowUpRight" size={16} />
                        </span>
                      </div>

                      <div className="sx-category-bottom">
                        <strong>{cat.name}</strong>
                        <span>Browse gear</span>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* RECENTLY LISTED HORIZONTAL CAROUSEL */}
          <LandingCarouselSection
            id="recently-listed"
            eyebrow="Fresh On SportX"
            title="Recently Listed Equipment"
            description="Explore the newest sports gear added by players across Pakistan."
            viewAllHref="#/shop?sort=newest"
            products={recentlyListed}
            loading={loading}
            isPreview={usingPreviewData}
            surfaceClass="bg-sx-canvas"
            wishlistIds={wishlistIds}
            compareItems={compareItems}
            onToggleSave={onToggleSave}
            onToggleCompare={toggleCompare}
            onSelect={onSelect}
          />

          {/* TRENDING ITEMS HORIZONTAL CAROUSEL */}
          <LandingCarouselSection
            id="trending-items"
            eyebrow="Player Favorites"
            title="Trending Items"
            description="Most viewed sports equipment players are browsing and comparing right now."
            viewAllHref="#/shop?sort=popular"
            products={trendingItems}
            loading={loading}
            isPreview={usingPreviewData}
            surfaceClass="border-y border-sx-border bg-white"
            wishlistIds={wishlistIds}
            compareItems={compareItems}
            onToggleSave={onToggleSave}
            onToggleCompare={toggleCompare}
            onSelect={onSelect}
          />
        </>
      )}

      {(browseOnly || wishlistOnly) && (
        <>
          {/* PHASE 5 — MARKETPLACE LISTINGS SECTION */}
          <section className="sx-catalog-section">
        <div className="sx-container">
          {wishlistOnly ? (
            <div className="sx-section-head sx-catalog-head">
              <div>
                <p className="sx-eyebrow">Saved Collection</p>
                <h2 className="sx-section-title">Your Saved Equipment</h2>
              </div>
            </div>
          ) : (
            <h1 className="sr-only">
              {activeCategoryObj ? `${activeCategoryObj.name} Equipment` : 'Browse All Equipment'}
            </h1>
          )}

          <div>
            <div className="min-w-0">
              <div id="catalog">
              {browseOnly && (
                <div className="mb-4">
                  <form
                    className="sx-shop-search"
                    role="search"
                    onSubmit={(event) => {
                      event.preventDefault()
                      runSmartSearch(searchInput)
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
                        onClick={() => runSmartSearch(promptText)}
                        className="rounded-full border border-sx-border bg-white px-3 py-1 text-[11px] font-semibold text-sx-muted transition-colors hover:border-sx-primary hover:text-sx-primary"
                      >
                        {promptText}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {browseOnly && categories.length > 0 && (
                <section
                  id="shop-categories"
                  aria-label="Browse equipment by sport category"
                  className="mb-4 rounded-2xl border border-sx-border bg-white p-3.5 shadow-sm sm:p-4"
                >
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-sx-primary">
                        Sports Categories
                      </span>
                      <span className="rounded-full border border-sx-border bg-sx-canvas px-2.5 py-0.5 text-[11px] font-semibold text-sx-ink">
                        {activeCategoryObj ? activeCategoryObj.name : 'All Sports'}
                      </span>
                    </div>
                    {activeCategory && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveCategory('')
                          setPage(1)
                        }}
                        className="rounded-lg bg-sx-primary-soft px-2.5 py-1 text-xs font-bold text-sx-primary transition-colors hover:bg-sx-primary hover:text-white"
                      >
                        Show all sports
                      </button>
                    )}
                  </div>

                  <div
                    className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6"
                    role="group"
                    aria-label="Sports categories directory"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCategory('')
                        setPage(1)
                      }}
                      aria-pressed={!activeCategory}
                      className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-bold transition-colors ${
                        !activeCategory
                          ? 'border-sx-primary bg-sx-primary text-white'
                          : 'border-sx-border bg-sx-canvas text-sx-ink hover:border-sx-primary hover:bg-white'
                      }`}
                    >
                      <span
                        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                          !activeCategory
                            ? 'border-white/25 bg-white/15 text-sx-accent'
                            : 'border-sx-border bg-white text-sx-primary'
                        }`}
                        aria-hidden="true"
                      >
                        <SportIcon name="trophy" size={15} />
                      </span>
                      <span className="min-w-0 flex-1 truncate">All Sports</span>
                    </button>

                    {categories.map((cat) => {
                      const isActive = activeCategory === cat.slug
                      return (
                        <button
                          key={cat._id || cat.slug}
                          type="button"
                          onClick={() => {
                            setActiveCategory(isActive ? '' : cat.slug)
                            setPage(1)
                          }}
                          aria-pressed={isActive}
                          title={cat.name}
                          className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-bold transition-colors ${
                            isActive
                              ? 'border-sx-primary bg-sx-primary text-white'
                              : 'border-sx-border bg-sx-canvas text-sx-ink hover:border-sx-primary hover:bg-white'
                          }`}
                        >
                          <span
                            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                              isActive
                                ? 'border-white/25 bg-white/15 text-sx-accent'
                                : 'border-sx-border bg-white text-sx-primary'
                            }`}
                            aria-hidden="true"
                          >
                            <SportIcon name={getSportIconName(cat.icon || cat.slug)} size={15} />
                          </span>
                          <span className="min-w-0 flex-1 truncate">{cat.name}</span>
                        </button>
                      )
                    })}
                  </div>
                </section>
              )}

              {browseOnly && (
                <>
                  {/* Unified Expandable Filter & Tools Bar */}
                  <div className="mb-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sx-border bg-white p-3 shadow-sm sm:px-4">
                      <button
                        id="sx-filters-toggle"
                        type="button"
                        aria-expanded={filtersOpen}
                        aria-controls="sx-expandable-filters"
                        onClick={() => setFiltersOpen((open) => !open)}
                        className={`inline-flex h-10 items-center justify-between gap-2.5 rounded-xl border px-4 text-sm font-bold transition-all duration-200 ${
                          filtersOpen
                            ? 'w-full border-sx-ink bg-sx-ink text-white shadow-sm sm:w-auto sm:min-w-[240px]'
                            : 'border-sx-border bg-sx-canvas text-sx-ink hover:border-sx-primary hover:bg-white hover:text-sx-primary'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          <Icon name="sliders" size={16} />
                          <span>Filters &amp; Tools</span>
                          {activeFilterCount > 0 && (
                            <span
                              className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold ${
                                filtersOpen
                                  ? 'bg-sx-accent text-sx-ink'
                                  : 'bg-sx-primary text-white'
                              }`}
                            >
                              {activeFilterCount}
                            </span>
                          )}
                        </span>
                        <Icon
                          name="chevronDown"
                          size={15}
                          className={`transition-transform duration-200 ${filtersOpen ? 'rotate-180' : ''}`}
                        />
                      </button>

                      <div className="flex flex-wrap items-center gap-3">
                        <span className="sx-result-count" aria-live="polite">
                          <strong>{pagination.total}</strong>{' '}
                          {pagination.total === 1 ? 'equipment listing' : 'equipment listings'}
                        </span>

                        {hasFilters && (
                          <button
                            type="button"
                            className="rounded-xl border border-sx-border bg-sx-canvas px-3 py-1.5 text-xs font-bold text-sx-primary transition-colors hover:border-sx-primary hover:bg-white"
                            onClick={clearFilters}
                          >
                            Reset filters
                          </button>
                        )}
                      </div>
                    </div>

                    {filtersOpen && (
                      <section
                        id="sx-expandable-filters"
                        aria-label="Filter & Sort Equipment"
                      >
                        <ShopFilterSidebar
                          categories={categories}
                          conditions={conditions}
                          activeCategory={activeCategory}
                          sort={sort}
                          hasSearch={Boolean(debouncedSearch)}
                          onSortChange={(nextSort) => {
                            setSort(nextSort)
                            setPage(1)
                          }}
                          condition={condition}
                          onConditionChange={(nextCondition) => {
                            setCondition(nextCondition)
                            setPage(1)
                          }}
                          city={city}
                          onCityChange={(nextCity) => {
                            setCity(nextCity)
                            setPage(1)
                          }}
                          minimumPrice={minimumPrice}
                          maximumPrice={maximumPrice}
                          onMinPriceChange={(nextMin) => {
                            setMinimumPrice(nextMin)
                            setPage(1)
                          }}
                          onMaxPriceChange={(nextMax) => {
                            setMaximumPrice(nextMax)
                            setPage(1)
                          }}
                          onApplyPreset={applyBudgetPreset}
                          budgetPresets={BUDGET_PRESETS}
                          activeFilterCount={activeFilterCount}
                          hasFilters={hasFilters}
                          onResetAll={clearFilters}
                          onClose={() => setFiltersOpen(false)}
                          onApplyPriceRange={({ min, max }) => {
                            const nextMin = String(Math.max(0, Math.round(Number(min) || 0)))
                            const nextMax = String(Math.max(0, Math.round(Number(max) || 0)))
                            setMinimumPrice(nextMin)
                            setMaximumPrice(nextMax)
                            setDebouncedMinPrice(nextMin)
                            setDebouncedMaxPrice(nextMax)
                            setPage(1)
                          }}
                        />
                      </section>
                    )}
                  </div>

              {/* Offline Preview Mode Banner */}
              {browseOnly && usingPreviewData && (
                <div
                  className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sx-primary/25 bg-sx-primary-soft px-4 py-2.5 text-xs text-sx-ink"
                  role="status"
                >
                  <div>
                    <strong className="mr-1.5 font-bold text-sx-primary">Preview Catalog Active:</strong>
                    <span>
                      Live server is currently unavailable — displaying sample sports equipment listings so you can test search, filters, and details.
                    </span>
                  </div>
                </div>
              )}

              {/* Smart NL Search Banner */}
              {nlBanner && nlBanner.summary?.length > 0 && (
                <div
                  className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sx-primary/30 bg-sx-primary-soft px-4 py-2.5 text-xs text-sx-ink"
                  role="status"
                >
                  <div>
                    <strong className="mr-2 font-bold text-sx-primary">Smart search applied:</strong>
                    <span>{nlBanner.summary.join(' · ')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="rounded-lg bg-white px-2.5 py-1 font-bold text-sx-primary transition-colors hover:bg-sx-primary hover:text-white"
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

              <nav className="sx-pagination" aria-label="Catalog pagination">
                {(() => {
                  const total = Number(pagination.total || products.length)
                  const currentPage = Math.max(1, Number(pagination.page || page))
                  const totalPages = Math.max(1, Number(pagination.totalPages || 1))
                  const startItem = total === 0 ? 0 : (currentPage - 1) * pageSize + 1
                  const endItem = Math.min(total, (currentPage - 1) * pageSize + products.length)
                  const pageItems = buildPageNumbers(currentPage, totalPages)
                  const goToPage = (nextPage) => {
                    setPage(nextPage)
                    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }

                  return (
                    <>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-sx-muted">
                        <span>
                          Showing <strong className="text-sx-ink">{startItem}–{endItem}</strong> of{' '}
                          <strong className="text-sx-ink">{total}</strong>{' '}
                          {total === 1 ? 'listing' : 'listings'}
                        </span>
                        {browseOnly && (
                          <label className="inline-flex items-center gap-1.5 font-semibold text-sx-muted">
                            <span>Per page</span>
                            <select
                              aria-label="Listings per page"
                              value={pageSize}
                              onChange={(event) => {
                                setPageSize(Number(event.target.value))
                                setPage(1)
                              }}
                              className="h-8 rounded-lg border border-sx-border bg-white px-2 text-xs font-bold text-sx-ink outline-none focus:border-sx-primary"
                            >
                              {PAGE_SIZE_OPTIONS.map((size) => (
                                <option key={size} value={size}>
                                  {size}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={!pagination.hasPrevPage && currentPage <= 1}
                          onClick={() => goToPage(Math.max(1, currentPage - 1))}
                        >
                          Previous
                        </button>
                        {pageItems.map((item) =>
                          typeof item === 'number' ? (
                            <button
                              key={item}
                              type="button"
                              className={item === currentPage ? 'is-current' : ''}
                              aria-current={item === currentPage ? 'page' : undefined}
                              aria-label={`Page ${item}`}
                              onClick={() => goToPage(item)}
                            >
                              {item}
                            </button>
                          ) : (
                            <span key={item} className="px-1 text-xs font-bold text-sx-subtle">
                              …
                            </span>
                          ),
                        )}
                        <button
                          type="button"
                          disabled={!pagination.hasNextPage && currentPage >= totalPages}
                          onClick={() => goToPage(currentPage + 1)}
                        >
                          Next
                        </button>
                      </div>
                    </>
                  )
                })()}
              </nav>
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
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-sx-primary bg-sx-primary px-5 text-sm font-bold text-white transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
                    href="#/shop"
                  >
                    Browse equipment
                  </a>
                ) : (
                  <button
                    type="button"
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-sx-primary bg-sx-primary px-5 text-sm font-bold text-white transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
                    onClick={clearFilters}
                  >
                    Clear filters
                  </button>
                )
              }
            />
          )}
              </div>

              {browseOnly && (() => {
                const visibleIds = new Set(products.map((item) => item.id))
                const displayRecommendations =
                  !hasFilters && products.length <= 4
                    ? recommendedProducts.filter((item) => !visibleIds.has(item.id))
                    : recommendedProducts
                if (displayRecommendations.length === 0) return null
                return (
                  <section
                    id="recommended-equipment"
                    className="mt-10 border-t border-sx-border pt-8"
                    aria-label="Recommended equipment"
                  >
                    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
                      <div>
                        <p className="sx-eyebrow">
                          {recommendedMode === 'personalized'
                            ? 'Tailored For Your Game'
                            : 'Popular On SportX'}
                        </p>
                        <h2 className="font-display text-2xl font-bold tracking-tight text-sx-ink">
                          {recommendedMode === 'personalized'
                            ? 'Recommended for You'
                            : 'Trending Equipment'}
                        </h2>
                        <p className="mt-1 text-sm text-sx-muted">
                          {recommendedMode === 'personalized'
                            ? 'Selected from your recent browsing, searches, and saved equipment.'
                            : 'Most viewed and saved sports gear across the SportX community.'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                      {displayRecommendations.map((item) => (
                        <div key={item.id} className="flex flex-col gap-2">
                          {item.recommendationReason && (
                            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-sx-border bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-sx-primary">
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
                  </section>
                )
              })()}

              {browseOnly && recentProducts.length > 0 && (
                <section
                  id="recently-viewed"
                  className="mt-10 border-t border-sx-border pt-8"
                  aria-label="Recently viewed equipment"
                >
                  <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p className="sx-eyebrow">Your Browsing History</p>
                      <h2 className="font-display text-2xl font-bold tracking-tight text-sx-ink">
                        Recently Viewed
                      </h2>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                    {recentProducts.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelect(item)}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-sx-border bg-white p-3.5 text-left shadow-sm transition-colors hover:border-sx-primary hover:bg-sx-surface"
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
                </section>
              )}
            </div>
          </div>
        </div>
      </section>
        </>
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

          {/* PHASE 6 — FOR SPORTX SELLERS CONVERSION CARD (BEFORE TRUST & SAFETY) */}
          <section className="bg-white pt-16 md:pt-20 2xl:pt-24" id="sell-equipment">
            <div className="sx-container">
              <div className="grid overflow-hidden rounded-2xl border border-sx-border bg-white shadow-sm lg:grid-cols-[1.05fr_0.95fr]">
                <div className="flex flex-col justify-center p-7 sm:p-10 lg:p-12">
                  <p className="sx-eyebrow">For SportX Sellers</p>
                  <h2 className="sx-section-title">
                    Your Gear Deserves Another Game.
                  </h2>
                  <p className="mt-4 max-w-xl text-base leading-7 text-sx-muted">
                    List your sports equipment, connect with players across Pakistan, and give quality gear a new home.
                  </p>

                  <ul className="mt-6 grid gap-3 p-0">
                    <li className="flex list-none items-center gap-3 text-sm font-medium text-sx-ink">
                      <Icon name="check" size={16} className="shrink-0 text-sx-primary" />
                      <span>Create detailed equipment listings with condition grades</span>
                    </li>
                    <li className="flex list-none items-center gap-3 text-sm font-medium text-sx-ink">
                      <Icon name="check" size={16} className="shrink-0 text-sx-primary" />
                      <span>Set your own selling price in PKR with zero commission</span>
                    </li>
                    <li className="flex list-none items-center gap-3 text-sm font-medium text-sx-ink">
                      <Icon name="check" size={16} className="shrink-0 text-sx-primary" />
                      <span>Connect directly with buyers in your city</span>
                    </li>
                  </ul>

                  <div className="mt-8 flex flex-wrap gap-3">
                    <a
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-sx-ink bg-sx-ink px-5 text-sm font-bold text-white transition-colors hover:border-sx-primary hover:bg-sx-primary"
                      href="#/seller/new"
                    >
                      <span>List Your Equipment</span>
                      <Icon name="arrowUpRight" size={16} />
                    </a>
                    <a
                      className="inline-flex h-11 items-center justify-center rounded-xl border border-sx-border bg-white px-5 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary"
                      href="#/seller"
                    >
                      <span>Open Seller Hub</span>
                    </a>
                  </div>
                </div>

                <div className="relative min-h-[280px] overflow-hidden bg-sx-ink sm:min-h-[340px] lg:min-h-full">
                  <img
                    className="absolute inset-0 h-full w-full object-cover"
                    src={getCategoryImage('cycling')}
                    alt="Athletes cycling on road track"
                    loading="lazy"
                  />
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-sx-ink/90 via-sx-ink/30 to-transparent"
                    aria-hidden="true"
                  />
                  <div className="relative z-10 flex h-full flex-col justify-end p-6 sm:p-8">
                    <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-sx-accent">
                      Zero Listing Fee
                    </span>
                    <strong className="mt-1 font-display text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                      Post gear in under 2 minutes.
                    </strong>
                  </div>
                </div>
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
                  <a className="sx-btn-lime" href="#/shop">
                    <span>Browse Equipment</span>
                    <Icon name="arrowUpRight" size={16} />
                  </a>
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
          className="fixed bottom-4 left-4 right-4 z-40 mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-sx-accent/40 bg-sx-ink px-4 py-3 text-white shadow-2xl"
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
                className="inline-flex max-w-[200px] items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white hover:border-white/50"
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
              className="inline-flex h-9 items-center justify-center rounded-xl bg-sx-lime px-4 text-xs font-extrabold text-sx-ink transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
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
            className="w-full max-w-2xl rounded-2xl border border-sx-border bg-white p-6 shadow-2xl"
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
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-sx-border bg-white text-sx-ink hover:border-sx-ink hover:bg-sx-ink hover:text-white"
              >
                <Icon name="close" size={16} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {compareItems.map((item) => (
                <div key={item.id} className="flex flex-col gap-2 rounded-2xl border border-sx-border bg-sx-canvas p-4">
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
                    className="mt-2 inline-flex h-9 items-center justify-center rounded-xl border border-sx-primary bg-sx-primary px-3 text-xs font-bold text-white hover:bg-sx-primary-hover"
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
