import { useCallback, useEffect, useState } from 'react'
import { productsApi, wishlistApi } from '../api'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'
import ProductCard from '../components/ProductCard'
import SportIcon from '../components/SportIcon'
import { getSportIconName, mapProductForUi } from '../utils/formatters'
import badmintonImage from '../assets/sports/badminton.jpg'
import basketballImage from '../assets/sports/basketball.jpg'
import cricketImage from '../assets/sports/cricket.jpg'
import fitnessImage from '../assets/sports/fitness.jpg'
import footballImage from '../assets/sports/football.jpg'
import tennisImage from '../assets/sports/tennis.jpg'

const CATEGORY_IMAGES = {
  badminton: badmintonImage,
  basketball: basketballImage,
  cricket: cricketImage,
  'gym-fitness': fitnessImage,
  football: footballImage,
  tennis: tennisImage,
}

const DEFAULT_CONDITIONS = [
  { value: 'new', label: 'Brand New' },
  { value: 'like_new', label: 'Like New' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
]

export default function MarketplacePage({
  categories = [],
  categoryError = '',
  onRetryCategories,
  wishlistIds = [],
  user,
  refreshKey = 0,
  onToggleSave,
  onSelect,
  onRequireAuth,
  wishlistOnly = false,
}) {
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState('') // category slug
  const [sort, setSort] = useState('newest')
  const [condition, setCondition] = useState('')
  const [minimumPrice, setMinimumPrice] = useState('')
  const [maximumPrice, setMaximumPrice] = useState('')
  const [debouncedMinPrice, setDebouncedMinPrice] = useState('')
  const [debouncedMaxPrice, setDebouncedMaxPrice] = useState('')
  const [page, setPage] = useState(1)

  const [conditions, setConditions] = useState(DEFAULT_CONDITIONS)
  const [products, setProducts] = useState([])
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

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
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setDebouncedMinPrice(minimumPrice.trim())
      setDebouncedMaxPrice(maximumPrice.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [searchInput, minimumPrice, maximumPrice])

  const invalidPriceRange =
    debouncedMinPrice !== '' &&
    debouncedMaxPrice !== '' &&
    Number(debouncedMinPrice) > Number(debouncedMaxPrice)

  const loadCatalog = useCallback(async () => {
    if (!wishlistOnly && invalidPriceRange) {
      setError('Minimum price cannot be greater than maximum price.')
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
  }, [wishlistOnly, user, debouncedSearch, activeCategory, condition, debouncedMinPrice, debouncedMaxPrice, invalidPriceRange, sort, page])

  useEffect(() => {
    loadCatalog()
  }, [loadCatalog, refreshKey])

  const hasFilters = Boolean(searchInput || activeCategory || condition || minimumPrice || maximumPrice)
  const activeCategoryObj = categories.find((c) => c.slug === activeCategory)

  const clearFilters = () => {
    setSearchInput('')
    setDebouncedSearch('')
    setActiveCategory('')
    setCondition('')
    setMinimumPrice('')
    setMaximumPrice('')
    setDebouncedMinPrice('')
    setDebouncedMaxPrice('')
    setSort('newest')
    setPage(1)
  }

  const showResults = () => document.querySelector('#catalog')?.scrollIntoView({ behavior: 'smooth' })

  if (wishlistOnly && !user) {
    return (
      <main className="wishlist-page">
        <section className="catalog" id="catalog">
          <EmptyState
            icon="heart"
            title="Sign in to view your wishlist"
            description="Save equipment you are interested in and keep track of it across sessions."
            action={
              <button className="primary-action page-action" onClick={onRequireAuth}>
                Sign in
              </button>
            }
          />
        </section>
      </main>
    )
  }

  return (
    <main className={wishlistOnly ? 'wishlist-page' : 'home-page'}>
      {!wishlistOnly && categoryError && (
        <div className="category-load-error" role="alert">
          <span>Sports categories could not be loaded: {categoryError}</span>
          <button type="button" className="quiet-button" onClick={onRetryCategories}>
            Retry categories
          </button>
        </div>
      )}
      {!wishlistOnly && (
        <>
          <section className="hero" id="marketplace">
            <div className="hero-art">
              <img
                className="hero-main-photo"
                src={footballImage}
                alt="Football gear on the pitch"
              />
              <div className="hero-photo-shade" />
              <div className="hero-image-index">
                <span>SPORTX / MARKETPLACE</span>
                <strong>01</strong>
              </div>
            </div>
            <div className="hero-copy">
              <span className="hero-kicker">
                <span /> FIND YOUR NEXT GAME
              </span>
              <h1>
                Find your edge.
                <br />
                <em>Own your next game.</em>
              </h1>
              <p className="hero-subtitle">
                The right gear changes how you play. Discover new and pre-owned sports equipment
                from local athletes, or give your own kit a new run.
              </p>
              <div className="hero-search">
                <Icon name="search" />
                <input
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search equipment, brands, sports..."
                  aria-label="Search sports equipment"
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') showResults()
                  }}
                />
                <button type="button" onClick={showResults}>
                  Explore
                </button>
              </div>
              <div className="hero-actions">
                <button className="hero-primary" type="button" onClick={showResults}>
                  Explore the marketplace <Icon name="arrowDownRight" size={15} />
                </button>
                <a className="hero-secondary" href="#/seller/new">
                  Sell your gear <Icon name="arrowUpRight" size={15} />
                </a>
              </div>
              <p className="hero-note">
                <span>DISCOVER</span>
                <i />
                <span>CONNECT</span>
                <i />
                <span>PLAY AGAIN</span>
              </p>
            </div>
          </section>

          {categories.length > 0 && (
            <section className="categories" id="categories">
              <div className="section-heading home-section-heading">
                <div>
                  <p className="eyebrow">Shop the marketplace</p>
                  <h2>
                    Find gear for <em>your game.</em>
                  </h2>
                  <p className="section-intro">
                    Choose a sport to explore available equipment across the SportX community.
                  </p>
                </div>
                <div className="category-section-actions">
                  <span>SPORTX / {String(categories.length).padStart(2, '0')} SPORTS</span>
                  <button
                    className="text-button section-link"
                    type="button"
                    onClick={() => {
                      setActiveCategory('')
                      setPage(1)
                      showResults()
                    }}
                  >
                    View all equipment <Icon name="arrowUpRight" size={14} />
                  </button>
                </div>
              </div>
              <div className="category-grid">
                {categories.slice(0, 6).map((cat) => (
                  <button
                    className={`category-card ${activeCategory === cat.slug ? 'selected' : ''}`}
                    key={cat._id || cat.slug}
                    type="button"
                    style={
                      CATEGORY_IMAGES[cat.slug]
                        ? { '--category-image': `url("${CATEGORY_IMAGES[cat.slug]}")` }
                        : undefined
                    }
                    onClick={() => {
                      setActiveCategory(activeCategory === cat.slug ? '' : cat.slug)
                      setPage(1)
                      showResults()
                    }}
                  >
                    <span className="category-topline">
                      <span>
                        <SportIcon name={getSportIconName(cat.icon || cat.slug)} size={19} />
                      </span>
                      <span className="category-arrow">
                        <Icon name="arrowUpRight" size={14} />
                      </span>
                    </span>
                    <span className="category-copy">
                      <strong>{cat.name}</strong>
                      <span>Explore listings</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <section className="catalog" id="catalog">
        <div className="section-heading catalog-heading home-section-heading">
          <div>
            <p className="eyebrow">
              {wishlistOnly ? 'Your personal collection' : 'Fresh from the community'}
            </p>
            <h2>
              {wishlistOnly
                ? 'Your saved gear'
                : activeCategoryObj
                  ? `${activeCategoryObj.name} gear`
                  : 'Find your next favourite.'}
            </h2>
            {!wishlistOnly && (
              <p className="section-intro">
                Compare listings, inspect conditions, message sellers, and place orders directly.
              </p>
            )}
          </div>
          {!wishlistOnly && (
            <label className="sort-control">
              <span>Sort by</span>
              <select
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value)
                  setPage(1)
                }}
              >
                <option value="newest">Newest first</option>
                <option value="popular">Most popular</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                {debouncedSearch && <option value="relevance">Best match</option>}
              </select>
            </label>
          )}
        </div>

        {!wishlistOnly && (
          <>
            <div className="sport-chips" aria-label="Filter by sport">
              <button
                type="button"
                className={!activeCategory ? 'selected' : ''}
                onClick={() => {
                  setActiveCategory('')
                  setPage(1)
                }}
              >
                All gear
              </button>
              {categories.map((cat) => (
                <button
                  key={cat._id || cat.slug}
                  type="button"
                  className={activeCategory === cat.slug ? 'selected' : ''}
                  onClick={() => {
                    setActiveCategory(activeCategory === cat.slug ? '' : cat.slug)
                    setPage(1)
                  }}
                >
                  <SportIcon name={getSportIconName(cat.icon || cat.slug)} size={15} />
                  {cat.name}
                </button>
              ))}
            </div>

            <div className="catalog-tools">
              <div className="filter-toolbar" aria-label="Filter products">
                <label>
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
                <label>
                  <span>Min price · PKR</span>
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
                <label>
                  <span>Max price · PKR</span>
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
              <div className="catalog-result-row">
                <span className="result-count" aria-live="polite">
                  <strong>{pagination.total}</strong> {pagination.total === 1 ? 'item' : 'items'}
                </span>
                {hasFilters && (
                  <button className="clear-filters" type="button" onClick={clearFilters}>
                    Reset filters
                  </button>
                )}
              </div>
            </div>
          </>
        )}

        {error && (
          <div className="info-banner" role="alert" style={{ marginBottom: '1rem' }}>
            <strong>{invalidPriceRange ? 'Check your price range' : 'Could not load listings'}</strong>
            <span>{error}</span>
            {invalidPriceRange ? (
              <button type="button" className="quiet-button" onClick={clearFilters}>
                Reset filters
              </button>
            ) : (
              <button
                type="button"
                className="quiet-button"
                onClick={loadCatalog}
                disabled={loading}
              >
                Try again
              </button>
            )}
          </div>
        )}

        {error ? null : loading ? (
          <div className="info-banner" role="status" aria-live="polite">
            <strong>Loading</strong>
            <span>Fetching latest sports equipment...</span>
          </div>
        ) : products.length ? (
          <>
            <div className="product-grid" aria-busy={loading}>
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  saved={wishlistIds.includes(product.id)}
                  onToggleSave={onToggleSave}
                  onSelect={onSelect}
                />
              ))}
            </div>

            {pagination.totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', marginTop: '2rem', alignItems: 'center' }}>
                <button
                  type="button"
                  className="secondary-action"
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
                  className="secondary-action"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        ) : !error ? (
          <EmptyState
            icon={wishlistOnly ? 'heart' : 'search'}
            title={wishlistOnly ? 'No saved gear yet' : 'No gear found'}
            description={
              wishlistOnly
                ? 'Tap the heart on a listing to save it here.'
                : 'Try another sport, search term, or clear your filters.'
            }
            action={
              wishlistOnly ? (
                <a className="primary-action page-action" href="#/">
                  Browse gear
                </a>
              ) : (
                <button type="button" onClick={clearFilters}>
                  Clear filters
                </button>
              )
            }
          />
        ) : null}
      </section>

      {!wishlistOnly && (
        <>
          <section className="seller-promo">
            <div className="seller-promo-image">
              <img
                src={cricketImage}
                alt="Cricket equipment ready for a new player"
                loading="lazy"
              />
              <span className="seller-image-label">Your gear has another game in it.</span>
            </div>
            <div className="seller-promo-copy">
              <p className="eyebrow">For players with extra gear</p>
              <h2>
                Clear some space.
                <br />
                <em>Help someone play.</em>
              </h2>
              <p>
                List equipment you no longer use, add honest condition details, and connect with
                interested players nearby.
              </p>
              <ul>
                <li>
                  <Icon className="seller-check" name="check" size={14} />
                  Show the real condition with clear photos
                </li>
                <li>
                  <Icon className="seller-check" name="check" size={14} />
                  Set your asking price in PKR
                </li>
                <li>
                  <Icon className="seller-check" name="check" size={14} />
                  Answer questions directly in messages
                </li>
              </ul>
              <a className="hero-primary" href="#/seller/new">
                Start a listing <Icon name="arrowUpRight" size={15} />
              </a>
            </div>
          </section>

          <section className="how-it-works" id="how-it-works">
            <div className="home-section-heading">
              <div>
                <p className="eyebrow">A better way to gear up</p>
                <h2>
                  From first look to <em>first game.</em>
                </h2>
                <p className="section-intro">
                  A simple flow for buying and selling sports equipment in your community.
                </p>
              </div>
              <span className="process-mark">SPORTX / 01—04</span>
            </div>
            <div className="steps-grid">
              <article>
                <span className="step-number">01</span>
                <span className="step-symbol">
                  <Icon name="search" size={19} />
                </span>
                <h3>Find your fit</h3>
                <p>
                  Browse by sport, search for a specific item, and narrow your options by condition
                  and price.
                </p>
                <span className="step-link">
                  Explore listings <b><Icon name="arrowUpRight" size={12} /></b>
                </span>
              </article>
              <article>
                <span className="step-number">02</span>
                <span className="step-symbol">
                  <Icon name="message" size={19} />
                </span>
                <h3>Ask the seller</h3>
                <p>
                  Use messages to ask about sizing, wear, included accessories, and pickup
                  arrangements.
                </p>
                <span className="step-link">
                  Ask a question <b><Icon name="arrowUpRight" size={12} /></b>
                </span>
              </article>
              <article>
                <span className="step-number">03</span>
                <span className="step-symbol">
                  <Icon name="pin" size={19} />
                </span>
                <h3>Agree the handover</h3>
                <p>
                  Place an order, confirm details together, and inspect the equipment during a safe
                  handover.
                </p>
                <span className="step-link">
                  Plan with care <b><Icon name="arrowUpRight" size={12} /></b>
                </span>
              </article>
              <article>
                <span className="step-number">04</span>
                <span className="step-symbol">
                  <Icon name="star" size={19} />
                </span>
                <h3>Pass it forward</h3>
                <p>
                  After a completed exchange, leave a verified review to build trust across the
                  community.
                </p>
                <span className="step-link">
                  Build community <b><Icon name="arrowUpRight" size={12} /></b>
                </span>
              </article>
            </div>
          </section>
        </>
      )}
    </main>
  )
}
