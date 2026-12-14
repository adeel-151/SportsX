import { useCallback, useEffect, useState } from 'react'
import { productsApi, wishlistApi } from '../api'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'
import ProductCard from '../components/ProductCard'
import { ProductGridSkeleton } from '../components/Skeletons'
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
            description="Sign in to access the equipment you have saved."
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
          <span>Unable to load sports categories: {categoryError}</span>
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
                alt="Football equipment on the pitch"
              />
              <div className="hero-photo-shade" />
              <div className="hero-image-index">
                <span>SPORTX / MARKETPLACE</span>
                <strong>01</strong>
              </div>
            </div>
            <div className="hero-copy">
              <span className="hero-kicker">
                <span /> SPORTX SPORTS EQUIPMENT MARKETPLACE
              </span>
              <h1>
                Sports equipment.
                <br />
                <em>For every pursuit.</em>
              </h1>
              <p className="hero-subtitle">
                Explore equipment listed by players. Compare condition, price, and seller details, then place your order through SportX.
              </p>
              <div className="hero-search">
                <Icon name="search" />
                <input
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search equipment, brands, or sports"
                  aria-label="Search sports equipment"
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') showResults()
                  }}
                />
                <button type="button" onClick={showResults}>
                  Search
                </button>
              </div>
              <div className="hero-actions">
                <button className="hero-primary" type="button" onClick={showResults}>
                  Browse equipment <Icon name="arrowDownRight" size={15} />
                </button>
                <a className="hero-secondary" href="#/seller/new">
                  List your equipment <Icon name="arrowUpRight" size={15} />
                </a>
              </div>
              <p className="hero-note">
                <span>EXPLORE LISTINGS</span>
                <i />
                <span>CONTACT SELLERS</span>
                <i />
                <span>PLACE YOUR ORDER</span>
              </p>
              <div className="hero-metrics" aria-label="Marketplace overview">
                <div><strong>{categories.length.toString().padStart(2, '0')}</strong><span>SPORT CATEGORIES</span></div>
                <div><strong>{pagination.total}</strong><span>LISTINGS IN THIS VIEW</span></div>
                <a href="#how-it-works">VIEW THE ORDER PROCESS <Icon name="arrowDownRight" size={14} /></a>
              </div>
            </div>
          </section>

          <div className="marketplace-ribbon" aria-label="Marketplace features">
            <span>NEW AND PRE-OWNED EQUIPMENT</span><i />
            <span>LISTINGS FROM THE PLAYER COMMUNITY</span><i />
            <span>MESSAGE SELLERS DIRECTLY</span>
          </div>

          {categories.length > 0 && (
            <section className="categories" id="categories">
              <div className="section-heading home-section-heading">
                <div>
                  <p className="eyebrow">Sports categories</p>
                  <h2>
                    Browse by <em>sport.</em>
                  </h2>
                  <p className="section-intro">
                    Select a category to view available equipment and refine your search.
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
                    Browse all equipment <Icon name="arrowUpRight" size={14} />
                  </button>
                </div>
              </div>
              <div className="category-grid">
                {categories.map((cat) => (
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
                      <span>View listings</span>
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
              {wishlistOnly ? 'Your personal collection' : 'Marketplace listings'}
            </p>
            <h2>
              {wishlistOnly
                ? 'Your saved equipment'
                : activeCategoryObj
                  ? `${activeCategoryObj.name} equipment`
                  : 'Browse available equipment'}
            </h2>
            {!wishlistOnly && (
              <p className="section-intro">
                Review photos, condition, pricing, and seller information to compare available equipment.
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
                <option value="newest">Newest</option>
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
                All equipment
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
                  <strong>{pagination.total}</strong> {pagination.total === 1 ? 'listing' : 'listings'}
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
          <ProductGridSkeleton
            count={wishlistOnly ? 6 : 8}
            label={wishlistOnly ? 'Loading your saved equipment' : 'Loading available equipment listings'}
          />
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
            title={wishlistOnly ? 'No saved equipment yet' : 'No matching listings'}
            description={
              wishlistOnly
                ? 'Save a listing to keep it available in your wishlist.'
                : 'No listings match these criteria. Adjust your search or clear the filters to see more equipment.'
            }
            action={
              wishlistOnly ? (
                <a className="primary-action page-action" href="#/">
                  Browse equipment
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
                alt="Cricket equipment ready for a new owner"
                loading="lazy"
              />
              <span className="seller-image-label">Give quality equipment another use.</span>
            </div>
            <div className="seller-promo-copy">
              <p className="eyebrow">Sell on SportX</p>
              <h2>
                List your equipment.
                <br />
                <em>Connect with players.</em>
              </h2>
              <p>
                Create a clear listing with accurate photos, condition details, and your asking price. Respond to enquiries directly through SportX messages.
              </p>
              <ul>
                <li>
                  <Icon className="seller-check" name="check" size={14} />
                  Add clear photos and an accurate condition
                </li>
                <li>
                  <Icon className="seller-check" name="check" size={14} />
                  Set your price in PKR
                </li>
                <li>
                  <Icon className="seller-check" name="check" size={14} />
                  Respond to buyer enquiries through messages
                </li>
              </ul>
              <a className="hero-primary" href="#/seller/new">
                Create a listing <Icon name="arrowUpRight" size={15} />
              </a>
            </div>
          </section>

          <section className="how-it-works" id="how-it-works">
            <div className="home-section-heading">
              <div>
                <p className="eyebrow">Buyer guide</p>
                <h2>
                  How to place an <em>order.</em>
                </h2>
                <p className="section-intro">
                  Review the listing, confirm details with the seller, and track each order through your account.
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
                <h3>Review listing details</h3>
                <p>
                  Review photos, condition, price, availability, and seller information before proceeding.
                </p>
                <a className="step-link" href="#catalog">
                  Browse listings <b><Icon name="arrowUpRight" size={12} /></b>
                </a>
              </article>
              <article>
                <span className="step-number">02</span>
                <span className="step-symbol">
                  <Icon name="message" size={19} />
                </span>
                <h3>Contact the seller</h3>
                <p>
                  Ask about sizing, wear, included items, availability, and the proposed handover.
                </p>
                <a className="step-link" href="#/messages">Ask a question <b><Icon name="arrowUpRight" size={12} /></b></a>
              </article>
              <article>
                <span className="step-number">03</span>
                <span className="step-symbol">
                  <Icon name="pin" size={19} />
                </span>
                <h3>Submit your order</h3>
                <p>
                  Select meetup cash or cash on delivery, provide the required details, and monitor progress in Orders.
                </p>
                <a className="step-link" href="#/orders">Track in Orders <b><Icon name="arrowUpRight" size={12} /></b></a>
              </article>
              <article>
                <span className="step-number">04</span>
                <span className="step-symbol">
                  <Icon name="star" size={19} />
                </span>
                <h3>Complete the exchange</h3>
                <p>
                  Inspect the equipment at handover. Once complete, update the order and leave a review.
                </p>
                <a className="step-link" href="#/reviews">View reviews <b><Icon name="arrowUpRight" size={12} /></b></a>
              </article>
            </div>
          </section>

          <section className="safety-section marketplace-safety" id="marketplace-safety">
            <div className="safety-mark"><span>SPORTX</span><strong>PLAY</strong><small>WITH CARE</small></div>
            <div className="safety-copy">
              <p className="eyebrow">Buyer and seller guidance</p>
              <h2>Make informed <em>decisions.</em></h2>
              <p>Review listing details carefully, keep arrangements clear in messages, and inspect the equipment at handover before completing the exchange.</p>
              <a className="text-button" href="#/trust-safety">Visit Trust &amp; Safety <Icon name="arrowUpRight" size={14} /></a>
            </div>
            <ul className="safety-checklist">
              <li><span>01</span>Read the description and condition</li>
              <li><span>02</span>Confirm arrangements through messages</li>
              <li><span>03</span>Inspect the item at handover</li>
            </ul>
          </section>

          <section className="closing-cta">
            <div className="closing-orbit" aria-hidden="true" />
            <div>
              <p className="eyebrow">SportX Marketplace</p>
              <h2>Find equipment for <em>your next session.</em></h2>
              <p>Compare current listings or offer your sports equipment to the player community.</p>
            </div>
            <div className="closing-actions">
              <a className="hero-primary" href="#catalog">Browse equipment <Icon name="arrowUpRight" size={15} /></a>
              <a className="hero-secondary" href="#/seller/new">List equipment <Icon name="arrowUpRight" size={15} /></a>
            </div>
          </section>
        </>
      )}
    </main>
  )
}
