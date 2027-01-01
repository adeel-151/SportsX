import { useState } from 'react'
import { productsApi } from '../api'
import { getSportIconName } from '../utils/formatters'
import Icon from './Icon'
import SportIcon from './SportIcon'

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest Listings' },
  { value: 'featured', label: 'Featured First' },
  { value: 'popular', label: 'Most Popular' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
]

const QUICK_CITIES = ['Lahore', 'Karachi', 'Islamabad']

export default function ShopFilterSidebar({
  categories = [],
  conditions = [],
  activeCategory = '',
  onCategoryChange,
  sort = 'newest',
  hasSearch = false,
  onSortChange,
  condition = '',
  onConditionChange,
  city = '',
  onCityChange,
  minimumPrice = '',
  maximumPrice = '',
  onMinPriceChange,
  onMaxPriceChange,
  onApplyPreset,
  budgetPresets = [],
  activeFilterCount = 0,
  hasFilters = false,
  onResetAll,
  onApplyPriceRange,
  onClose,
}) {
  const [estimatorOpen, setEstimatorOpen] = useState(false)
  const [estCategorySlug, setEstCategorySlug] = useState('')
  const [estCondition, setEstCondition] = useState('')
  const [estBrand, setEstBrand] = useState('')
  const [estimating, setEstimating] = useState(false)
  const [estimateResult, setEstimateResult] = useState(null)
  const [estimateError, setEstimateError] = useState('')

  const effectiveEstSlug = estCategorySlug || activeCategory || categories[0]?.slug || ''
  const effectiveEstCondition = estCondition || condition || 'good'

  const sortOptions = hasSearch
    ? [...SORT_OPTIONS, { value: 'relevance', label: 'Best Match' }]
    : SORT_OPTIONS

  const sliderMaxValue = (() => {
    const parsed = Number(maximumPrice)
    if (!Number.isFinite(parsed) || parsed <= 0) return 50000
    return Math.min(Math.max(parsed, 1000), 50000)
  })()

  const runPriceEstimate = async () => {
    if (!effectiveEstSlug) {
      setEstimateError('Select a sport category first.')
      return
    }
    setEstimating(true)
    setEstimateError('')
    try {
      const res = await productsApi.estimatePrice({
        categorySlug: effectiveEstSlug,
        condition: effectiveEstCondition,
        brand: estBrand.trim(),
      })
      setEstimateResult(res?.data?.estimate || null)
    } catch (err) {
      setEstimateError(err.message || 'Could not calculate market estimate right now.')
    } finally {
      setEstimating(false)
    }
  }

  return (
    <div className="rounded-xl border border-sx-border bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-sx-border pb-3.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-sx-primary-soft text-sx-primary-text">
            <Icon name="sliders" size={16} />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="m-0 font-display text-sm font-extrabold tracking-tight text-sx-ink">
                Filters &amp; Tools
              </h3>
              {activeFilterCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-sx-primary px-1.5 text-[10px] font-bold text-sx-ink">
                  {activeFilterCount}
                </span>
              )}
            </div>
            <p className="m-0 text-[11px] text-sx-muted">
              Sort, condition, price, city &amp; AI value.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasFilters && (
            <button
              type="button"
              className="rounded-lg border border-sx-border bg-sx-canvas px-2.5 py-1 text-[11px] font-bold text-sx-primary-text transition-colors hover:border-sx-primary hover:bg-white"
              onClick={onResetAll}
            >
              Reset filters
            </button>
          )}
          {onClose && (
            <button
              type="button"
              aria-label="Hide filters"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg border border-sx-border bg-white px-2.5 py-1 text-xs font-bold text-sx-ink transition-colors hover:border-sx-ink hover:bg-sx-canvas"
            >
              <span>Hide</span>
              <Icon name="chevronDown" size={14} className="rotate-180" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 space-y-5">
        {/* Section 0: Sports Categories */}
        {categories.length > 0 && onCategoryChange && (
          <section aria-label="Browse equipment by sport category">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="m-0 text-[11px] font-bold uppercase tracking-[0.12em] text-sx-primary-text">
                Sports Categories
              </p>
              {activeCategory && (
                <button
                  type="button"
                  onClick={() => onCategoryChange('')}
                  className="text-[11px] font-bold text-sx-primary-text transition-colors hover:text-sx-ink"
                >
                  All sports
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-1.5" role="group" aria-label="Sports categories directory">
              <button
                type="button"
                aria-pressed={!activeCategory}
                onClick={() => onCategoryChange('')}
                className={`flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs font-bold transition-colors ${
                  !activeCategory
                    ? 'border-sx-ink bg-sx-ink text-white'
                    : 'border-sx-border bg-sx-canvas text-sx-ink hover:border-sx-ink hover:bg-white'
                }`}
              >
                <SportIcon
                  name="trophy"
                  size={15}
                  className={!activeCategory ? 'text-sx-accent' : 'text-[#0F766E]'}
                />
                <span className="truncate">All Sports</span>
              </button>
              {categories.map((cat) => {
                const isSelected = activeCategory === cat.slug
                return (
                  <button
                    key={cat._id || cat.slug}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onCategoryChange(isSelected ? '' : cat.slug)}
                    className={`flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs font-bold transition-colors ${
                      isSelected
                        ? 'border-sx-ink bg-sx-ink text-white'
                        : 'border-sx-border bg-sx-canvas text-sx-ink hover:border-sx-ink hover:bg-white'
                    }`}
                  >
                    <SportIcon
                      name={getSportIconName(cat.icon || cat.slug)}
                      size={15}
                      className={isSelected ? 'text-sx-accent' : 'text-[#0F766E]'}
                    />
                    <span className="truncate">{cat.name}</span>
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {/* Section 1: Sort & Condition */}
        <div className={`space-y-4 ${categories.length > 0 && onCategoryChange ? 'border-t border-sx-border pt-4' : ''}`}>
          <section aria-label="Sort listings">
            <label className="block text-[11px] font-bold uppercase tracking-[0.12em] text-sx-primary-text">
              Sort By
              <select
                aria-label="Sort equipment listings"
                value={sort}
                onChange={(event) => onSortChange(event.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-sx-border bg-white px-3 text-xs font-semibold text-sx-ink outline-none focus:border-sx-primary focus:ring-1 focus:ring-sx-primary"
              >
                {sortOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </section>

          <section aria-label="Condition">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-sx-primary-text">
              Condition Grade
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                aria-pressed={!condition}
                onClick={() => onConditionChange('')}
                className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                  !condition
                    ? 'border-sx-primary bg-sx-primary text-sx-ink'
                    : 'border-sx-border bg-sx-canvas text-sx-muted hover:border-sx-primary hover:bg-white hover:text-sx-ink'
                }`}
              >
                Any
              </button>
              {conditions.map((opt) => {
                const isSelected = condition === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onConditionChange(isSelected ? '' : opt.value)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                      isSelected
                        ? 'border-sx-primary bg-sx-primary text-sx-ink'
                        : 'border-sx-border bg-sx-canvas text-sx-muted hover:border-sx-primary hover:bg-white hover:text-sx-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </section>
        </div>

        {/* Section 2: Price Range & Presets */}
        <section className="border-t border-sx-border pt-4" aria-label="Price range">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="m-0 text-[11px] font-bold uppercase tracking-[0.12em] text-sx-primary-text">
              Price Range (PKR)
            </p>
            <span className="text-[11px] font-semibold text-sx-muted">
              {maximumPrice ? `Up to ${Number(maximumPrice).toLocaleString()}` : 'Any max'}
            </span>
          </div>

          <input
            type="range"
            min="1000"
            max="50000"
            step="1000"
            aria-label="Quick maximum price slider"
            value={sliderMaxValue}
            onChange={(event) => {
              const val = Number(event.target.value)
              onMaxPriceChange(val >= 50000 ? '' : String(val))
            }}
            className="mb-3 h-1.5 w-full cursor-pointer accent-sx-primary"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <label className="sx-filter-field">
              <span>Min (PKR)</span>
              <input
                aria-label="Minimum price in PKR"
                type="number"
                min="0"
                value={minimumPrice}
                onChange={(event) => onMinPriceChange(event.target.value)}
                placeholder="0"
              />
            </label>
            <label className="sx-filter-field">
              <span>Max (PKR)</span>
              <input
                aria-label="Maximum price in PKR"
                type="number"
                min="0"
                value={maximumPrice}
                onChange={(event) => onMaxPriceChange(event.target.value)}
                placeholder="Any"
              />
            </label>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-1.5" role="group" aria-label="Quick budget presets">
            {budgetPresets.map((preset) => {
              const isActive = minimumPrice === preset.min && maximumPrice === preset.max
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onApplyPreset(preset)}
                  className={`h-8 rounded-xl border px-2 text-[11px] font-bold transition-colors ${
                    isActive
                      ? 'border-sx-primary bg-sx-primary text-sx-ink'
                      : 'border-sx-border bg-sx-canvas text-sx-muted hover:border-sx-primary hover:bg-white hover:text-sx-primary-text'
                  }`}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>
        </section>

        {/* Section 3: City Filter */}
        <section className="border-t border-sx-border pt-4" aria-label="City filter">
          <label className="sx-filter-field">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-sx-primary-text">
              City
            </span>
            <input
              aria-label="Filter by city"
              list="sx-city-options"
              value={city}
              onChange={(event) => onCityChange(event.target.value)}
              placeholder="Any city (e.g. Lahore)"
            />
          </label>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {QUICK_CITIES.map((cityName) => {
              const isSelected = city.trim().toLowerCase() === cityName.toLowerCase()
              return (
                <button
                  key={cityName}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onCityChange(isSelected ? '' : cityName)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                    isSelected
                      ? 'border-sx-primary bg-sx-primary text-sx-ink'
                      : 'border-sx-border bg-sx-canvas text-sx-muted hover:border-sx-primary hover:bg-white hover:text-sx-primary-text'
                  }`}
                >
                  {cityName}
                </button>
              )
            })}
          </div>
        </section>

        {/* Column 4: AI Fair Price Estimator */}
        <section
          className="rounded-lg border border-sx-border bg-sx-canvas p-3.5"
          aria-label="AI Market Price Estimator"
        >
          <button
            type="button"
            onClick={() => setEstimatorOpen((open) => !open)}
            aria-expanded={estimatorOpen}
            className="flex w-full items-center justify-between gap-2 text-left"
          >
            <div>
              <p className="m-0 text-[10px] font-bold uppercase tracking-[0.14em] text-sx-primary-text">
                SportX AI Tool
              </p>
              <h4 className="m-0 mt-0.5 font-display text-sm font-extrabold text-sx-ink">
                Fair Price Estimator
              </h4>
            </div>
            <Icon
              name="chevronDown"
              size={16}
              className={`text-sx-muted transition-transform ${estimatorOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {estimatorOpen && (
            <div className="mt-3 space-y-2.5 border-t border-sx-border pt-3">
              <label className="block text-[11px] font-bold text-sx-muted">
                Sport
                <select
                  aria-label="Estimate sport category"
                  value={effectiveEstSlug}
                  onChange={(event) => setEstCategorySlug(event.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-sx-border bg-white px-2.5 text-xs text-sx-ink outline-none focus:border-sx-primary"
                >
                  {categories.map((cat) => (
                    <option key={cat._id || cat.slug} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-[11px] font-bold text-sx-muted">
                Condition
                <select
                  aria-label="Estimate condition grade"
                  value={effectiveEstCondition}
                  onChange={(event) => setEstCondition(event.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-sx-border bg-white px-2.5 text-xs text-sx-ink outline-none focus:border-sx-primary"
                >
                  {conditions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-[11px] font-bold text-sx-muted">
                Brand (optional)
                <input
                  aria-label="Estimate brand"
                  type="text"
                  maxLength={80}
                  value={estBrand}
                  onChange={(event) => setEstBrand(event.target.value)}
                  placeholder="e.g. Yonex, CA, Nike"
                  className="mt-1 h-9 w-full rounded-xl border border-sx-border bg-white px-2.5 text-xs text-sx-ink outline-none placeholder:text-sx-subtle focus:border-sx-primary"
                />
              </label>

              <button
                type="button"
                disabled={estimating}
                onClick={runPriceEstimate}
                className="inline-flex h-9 w-full items-center justify-center rounded-xl border border-sx-ink bg-sx-ink px-3 text-xs font-bold text-white transition-colors hover:border-sx-primary hover:bg-sx-primary hover:text-sx-ink disabled:opacity-50"
              >
                {estimating ? 'Checking market...' : 'Estimate market price'}
              </button>

              {estimateError && (
                <p className="m-0 text-xs font-semibold text-sx-danger" role="alert">
                  {estimateError}
                </p>
              )}

              {estimateResult && (
                <div className="rounded-xl border border-sx-border bg-white p-2.5 text-xs">
                  {estimateResult.hasEstimate ? (
                    <>
                      <p className="m-0 font-bold text-sx-ink">
                        Market value: PKR {Number(estimateResult.suggestedPrice).toLocaleString()}
                      </p>
                      <p className="mt-0.5 text-[11px] text-sx-muted">
                        Range PKR {Number(estimateResult.minPrice).toLocaleString()} –{' '}
                        {Number(estimateResult.maxPrice).toLocaleString()} ({estimateResult.confidence} confidence)
                      </p>
                      {estimateResult.basis && (
                        <p className="mt-1 text-[11px] leading-snug text-sx-subtle">
                          {estimateResult.basis}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onApplyPriceRange({
                            min: estimateResult.minPrice,
                            max: estimateResult.maxPrice,
                          })
                        }
                        className="mt-2 inline-flex h-8 w-full items-center justify-center rounded-xl border border-sx-primary bg-sx-primary px-2.5 text-[11px] font-bold text-sx-ink transition-colors hover:bg-sx-primary-hover"
                      >
                        Filter listings to PKR {Number(estimateResult.minPrice).toLocaleString()}–
                        {Number(estimateResult.maxPrice).toLocaleString()}
                      </button>
                    </>
                  ) : (
                    <p className="m-0 text-[11px] text-sx-muted">
                      {estimateResult.basis || 'Not enough comparable active listings yet.'}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
