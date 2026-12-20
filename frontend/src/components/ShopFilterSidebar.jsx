import { useState } from 'react'
import { productsApi } from '../api'
import { getSportIconName } from '../utils/formatters'
import Icon from './Icon'
import SportIcon from './SportIcon'

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest Listings' },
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
  inDrawer = false,
}) {
  const [estimatorOpen, setEstimatorOpen] = useState(true)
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
    <div className={inDrawer ? 'space-y-6' : 'border border-sx-border bg-white p-5'}>
      {!inDrawer && (
        <div className="flex items-center justify-between gap-2 border-b border-sx-border pb-3.5">
          <div className="flex items-center gap-2">
            <Icon name="sliders" size={16} className="text-sx-primary" />
            <h3 className="m-0 font-display text-sm font-extrabold uppercase tracking-wider text-sx-ink">
              Filters &amp; Tools
            </h3>
            {activeFilterCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center bg-sx-primary px-1.5 text-[10px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </div>
          {hasFilters && (
            <button type="button" className="sx-reset-btn" onClick={onResetAll}>
              Reset filters
            </button>
          )}
        </div>
      )}

      {/* Sort By */}
      <section className={inDrawer ? '' : 'mt-5 border-b border-sx-border pb-5'} aria-label="Sort listings">
        <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.12em] text-sx-primary">
          Sort By
        </p>
        <div className="flex flex-col gap-1.5" role="group" aria-label="Sort options">
          {sortOptions.map((opt) => {
            const isSelected = sort === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSortChange(opt.value)}
                className={`flex items-center justify-between border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                  isSelected
                    ? 'border-sx-primary bg-sx-primary-soft text-sx-primary-hover'
                    : 'border-sx-border bg-white text-sx-muted hover:border-sx-primary hover:text-sx-ink'
                }`}
              >
                <span>{opt.label}</span>
                {isSelected && <Icon name="check" size={13} />}
              </button>
            )
          })}
        </div>
      </section>

      {/* Sports Categories with Logos */}
      <section className={inDrawer ? '' : 'mt-5 border-b border-sx-border pb-5'} aria-label="Categories">
        <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.12em] text-sx-primary">
          Sports Categories
        </p>
        <div className="sx-sidebar-categories" role="group" aria-label="Filter by sport">
          <button
            type="button"
            className={!activeCategory ? 'is-active' : ''}
            aria-pressed={!activeCategory}
            onClick={() => onCategoryChange('')}
          >
            <span className="sx-sidebar-cat-logo" aria-hidden="true">
              <SportIcon name="trophy" size={16} />
            </span>
            <span className="min-w-0 flex-1 truncate">All Equipment</span>
          </button>
          {categories.map((cat) => {
            const isActive = activeCategory === cat.slug
            return (
              <button
                key={cat._id || cat.slug}
                type="button"
                className={isActive ? 'is-active' : ''}
                aria-pressed={isActive}
                onClick={() => onCategoryChange(isActive ? '' : cat.slug)}
              >
                <span className="sx-sidebar-cat-logo" aria-hidden="true">
                  <SportIcon name={getSportIconName(cat.icon || cat.slug)} size={16} />
                </span>
                <span className="min-w-0 flex-1 truncate">{cat.name}</span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Price Range & Presets */}
      <section className={inDrawer ? '' : 'mt-5 border-b border-sx-border pb-5'} aria-label="Price range">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="m-0 text-[11px] font-bold uppercase tracking-[0.12em] text-sx-primary">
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
                className={`h-8 border px-2 text-[11px] font-bold transition-colors ${
                  isActive
                    ? 'border-sx-primary bg-sx-primary text-white'
                    : 'border-sx-border bg-sx-canvas text-sx-muted hover:border-sx-primary hover:text-sx-primary'
                }`}
              >
                {preset.label}
              </button>
            )
          })}
        </div>
      </section>

      {/* Condition Grade */}
      <section className={inDrawer ? '' : 'mt-5 border-b border-sx-border pb-5'} aria-label="Condition">
        <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.12em] text-sx-primary">
          Condition Grade
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            aria-pressed={!condition}
            onClick={() => onConditionChange('')}
            className={`border px-2.5 py-1.5 text-xs font-bold transition-colors ${
              !condition
                ? 'border-sx-primary bg-sx-primary text-white'
                : 'border-sx-border bg-white text-sx-muted hover:border-sx-primary hover:text-sx-ink'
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
                className={`border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                  isSelected
                    ? 'border-sx-primary bg-sx-primary text-white'
                    : 'border-sx-border bg-white text-sx-muted hover:border-sx-primary hover:text-sx-ink'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </section>

      {/* City */}
      <section className={inDrawer ? '' : 'mt-5 border-b border-sx-border pb-5'} aria-label="City filter">
        <label className="sx-filter-field">
          <span>City</span>
          <input
            aria-label="Filter by city"
            list="sx-city-options"
            value={city}
            onChange={(event) => onCityChange(event.target.value)}
            placeholder="Any city (e.g. Lahore)"
          />
        </label>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {QUICK_CITIES.map((cityName) => {
            const isSelected = city.trim().toLowerCase() === cityName.toLowerCase()
            return (
              <button
                key={cityName}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onCityChange(isSelected ? '' : cityName)}
                className={`border px-2 py-1 text-[11px] font-semibold transition-colors ${
                  isSelected
                    ? 'border-sx-primary bg-sx-primary text-white'
                    : 'border-sx-border bg-sx-canvas text-sx-muted hover:border-sx-primary hover:text-sx-primary'
                }`}
              >
                {cityName}
              </button>
            )
          })}
        </div>
      </section>

      {/* AI Fair Price Estimator */}
      <section
        className="border border-sx-border bg-sx-canvas p-3.5"
        aria-label="AI Market Price Estimator"
      >
        <button
          type="button"
          onClick={() => setEstimatorOpen((open) => !open)}
          aria-expanded={estimatorOpen}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <div>
            <p className="m-0 text-[10px] font-bold uppercase tracking-[0.14em] text-sx-primary">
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
                className="mt-1 h-9 w-full border border-sx-border bg-white px-2.5 text-xs text-sx-ink outline-none focus:border-sx-primary"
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
                className="mt-1 h-9 w-full border border-sx-border bg-white px-2.5 text-xs text-sx-ink outline-none focus:border-sx-primary"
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
                className="mt-1 h-9 w-full border border-sx-border bg-white px-2.5 text-xs text-sx-ink outline-none placeholder:text-sx-subtle focus:border-sx-primary"
              />
            </label>

            <button
              type="button"
              disabled={estimating}
              onClick={runPriceEstimate}
              className="inline-flex h-9 w-full items-center justify-center border border-sx-ink bg-sx-ink px-3 text-xs font-bold text-white transition-colors hover:border-sx-primary hover:bg-sx-primary disabled:opacity-50"
            >
              {estimating ? 'Checking market...' : 'Estimate market price'}
            </button>

            {estimateError && (
              <p className="m-0 text-xs font-semibold text-sx-danger" role="alert">
                {estimateError}
              </p>
            )}

            {estimateResult && (
              <div className="border border-sx-border bg-white p-2.5 text-xs">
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
                      className="mt-2 inline-flex h-8 w-full items-center justify-center border border-sx-primary bg-sx-primary px-2.5 text-[11px] font-bold text-white transition-colors hover:bg-sx-primary-hover"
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
  )
}
