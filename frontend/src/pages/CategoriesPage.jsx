import { useEffect, useState } from 'react'
import { productsApi } from '../api'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { SkeletonBlock } from '../components/Skeletons'
import SportIcon from '../components/SportIcon'
import { formatPrice, getSportIconName } from '../utils/formatters'

const SPORT_GROUPS = [
  { id: 'all', label: 'All Sports' },
  { id: 'pitch', label: 'Pitch & Team' },
  { id: 'racket', label: 'Racket & Court' },
  { id: 'fitness', label: 'Fitness & Endurance' },
]

const SPORT_PROFILES = {
  cricket: {
    group: 'pitch',
    tagline: 'Match Willow, Tape-Ball Bats & Protective Gear',
    description:
      'From seasoned English and Kashmir willow bats to batting pads, keeping gloves, leather balls, and full team kit bags.',
    popularGear: ['Willow Bats', 'Batting Pads', 'Gloves', 'Helmets & Shoes'],
    inspectionTip: 'Check blade grains, toe-guard sealing, and handle spring tightness before handover.',
  },
  football: {
    group: 'pitch',
    tagline: 'Cleats, Match Footballs & Keeper Equipment',
    description:
      'Explore firm-ground and turf boots, FIFA-spec stitched footballs, shin guards, goalkeeper gloves, and club training cones.',
    popularGear: ['FG & Turf Boots', 'Match Footballs', 'Keeper Gloves', 'Shin Guards'],
    inspectionTip: 'Inspect soleplate stud wear, heel collar padding, and bladder valve retention.',
  },
  badminton: {
    group: 'racket',
    tagline: 'Carbon Rackets, Feather Shuttles & Court Bags',
    description:
      'Lightweight graphite frames for attacking and all-round play, tournament shuttle tubes, non-marking court shoes, and thermo bags.',
    popularGear: ['Carbon Rackets', 'Shuttlecocks', 'Court Shoes', 'Racket Bags'],
    inspectionTip: 'Check the frame rim at 10 & 2 o’clock for hairline fractures and inspect grommets.',
  },
  tennis: {
    group: 'racket',
    tagline: 'Performance Frames, Grips & Hard-Court Gear',
    description:
      'Tour-weight and club rackets sized for spin and control, pressurized tennis balls, vibration dampeners, and multi-racket duffels.',
    popularGear: ['Graphite Rackets', 'Tennis Shoes', 'Overgrips', 'Match Balls'],
    inspectionTip: 'Verify grip size (L2/L3), bumper guard wear, and balance spec before buying.',
  },
  'gym-fitness': {
    group: 'fitness',
    tagline: 'Free Weights, Home Benches & Conditioning Gear',
    description:
      'Cast-iron and rubber hex dumbbells, barbell plates, adjustable benches, pull-up bars, kettlebells, and resistance bands.',
    popularGear: ['Dumbbells', 'Weight Plates', 'Home Benches', 'Resistance Bands'],
    inspectionTip: 'Confirm weight pair accuracy, knurling grip condition, and bench locking pins.',
  },
  basketball: {
    group: 'racket',
    tagline: 'Indoor/Outdoor Hoops, Balls & High-Top Shoes',
    description:
      'Composite leather and outdoor rubber basketballs, high-traction court sneakers, shooting sleeves, and portable backboard setups.',
    popularGear: ['Basketballs', 'Court Sneakers', 'Portable Hoops', 'Apparel'],
    inspectionTip: 'Test bounce consistency and check outsole herringbone tread grip.',
  },
  cycling: {
    group: 'fitness',
    tagline: 'Road, MTB & Hybrid Bikes Plus Safety Kits',
    description:
      'Alloy and carbon-fork bicycles, calibrated disc brakes, certified helmets, front/rear trail lights, locks, and cycling jerseys.',
    popularGear: ['Road & MTB Bikes', 'Helmets', 'Lock & Lights', 'Pedals & Pumps'],
    inspectionTip: 'Inspect frame welds, gear shifting smoothness, wheel true, and brake pad life.',
  },
  'running-footwear': {
    group: 'fitness',
    tagline: 'Distance Trainers, Track Spikes & GPS Watches',
    description:
      'Cushioned daily trainers, tempo carbon runners, sprint spikes, hydration vests, and fitness watches built for Pakistan tracks and roads.',
    popularGear: ['Running Shoes', 'Track Spikes', 'Sports Watches', 'Insoles'],
    inspectionTip: 'Verify EUR/UK size tags, midsole compression creases, and heel outsole wear.',
  },
  swimming: {
    group: 'fitness',
    tagline: 'Competition Goggles, Fins & Pool Training Kits',
    description:
      'Anti-fog racing goggles, silicone caps, pull buoys, kickboards, chlorine-resistant swimwear, and short-blade training fins.',
    popularGear: ['Racing Goggles', 'Training Fins', 'Kickboards', 'Swimwear'],
    inspectionTip: 'Check silicone strap elasticity and lens anti-fog coating before ordering.',
  },
  'other-sports': {
    group: 'all',
    tagline: 'Table Tennis, Boxing, Volleyball & Multi-Sport Gear',
    description:
      'ITTFF paddles, leather boxing gloves, hockey sticks, volleyballs, camping/trekking packs, and specialty training accessories.',
    popularGear: ['Table Tennis', 'Boxing Gloves', 'Hockey Sticks', 'Volleyballs'],
    inspectionTip: 'Confirm included accessories and ask for clear close-up photos via SportX Messages.',
  },
}

export default function CategoriesPage({
  categories = [],
  categoryError = '',
  onRetryCategories,
}) {
  const [groupFilter, setGroupFilter] = useState('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [catalogStats, setCatalogStats] = useState({})
  const [loadingStats, setLoadingStats] = useState(true)

  useEffect(() => {
    let cancelled = false
    productsApi
      .list({ limit: 50 })
      .then((res) => {
        if (cancelled) return
        const stats = {}
        for (const item of res?.data?.products || []) {
          const slug = item.categorySlug || item.categoryId?.slug
          if (!slug) continue
          if (!stats[slug]) {
            stats[slug] = { count: 0, minPrice: Infinity }
          }
          stats[slug].count += 1
          const price = Number(item.price)
          if (Number.isFinite(price) && price > 0 && price < stats[slug].minPrice) {
            stats[slug].minPrice = price
          }
        }
        setCatalogStats(stats)
      })
      .catch(() => {
        if (!cancelled) setCatalogStats({})
      })
      .finally(() => {
        if (!cancelled) setLoadingStats(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const normalizedQuery = searchTerm.trim().toLowerCase()
  const visibleCategories = categories.filter((cat) => {
    const profile = SPORT_PROFILES[cat.slug] || SPORT_PROFILES['other-sports']
    if (groupFilter !== 'all' && profile.group !== groupFilter) return false
    if (!normalizedQuery) return true
    const haystack = [
      cat.name,
      cat.slug,
      profile.tagline,
      profile.description,
      ...(profile.popularGear || []),
    ]
      .join(' ')
      .toLowerCase()
    return haystack.includes(normalizedQuery)
  })

  return (
    <PageFrame>
      <PageHeader
        eyebrow="SportX Sports Directory"
        title="Sports Categories"
        description="Browse every sport supported on SportX, inspect buying checklists for each gear type, and jump directly into live player listings."
        action={
          <a
            href="#/shop"
            className="inline-flex h-11 items-center justify-center gap-2 border border-sx-accent bg-sx-accent px-5 text-sm font-bold text-sx-ink transition-colors hover:bg-sx-accent-hover"
          >
            <span>Browse All Equipment</span>
            <Icon name="arrowUpRight" size={16} />
          </a>
        }
      />

      {categoryError && (
        <div
          className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
          role="alert"
        >
          <span>Unable to load sports categories: {categoryError}</span>
          {onRetryCategories && (
            <button
              type="button"
              onClick={onRetryCategories}
              className="border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-sx-ink hover:border-sx-primary"
            >
              Retry categories
            </button>
          )}
        </div>
      )}

      {/* Filter Tabs + Quick Directory Search */}
      <div className="mb-6 flex flex-col justify-between gap-4 border border-sx-border bg-white p-4 md:flex-row md:items-center">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter category discipline">
          {SPORT_GROUPS.map((group) => {
            const active = groupFilter === group.id
            return (
              <button
                key={group.id}
                type="button"
                aria-pressed={active}
                onClick={() => setGroupFilter(group.id)}
                className={`h-9 border px-3.5 text-xs font-bold transition-colors ${
                  active
                    ? 'border-sx-primary bg-sx-primary text-white'
                    : 'border-sx-border bg-sx-canvas text-sx-muted hover:border-sx-primary hover:text-sx-ink'
                }`}
              >
                {group.label}
              </button>
            )
          })}
        </div>

        <label className="relative flex min-w-[240px] items-center border border-sx-border bg-sx-canvas px-3">
          <Icon name="search" size={16} className="text-sx-muted" />
          <input
            type="search"
            aria-label="Filter sports categories"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Find a sport or gear type..."
            className="w-full border-0 bg-transparent px-2.5 py-2 text-xs text-sx-ink outline-none placeholder:text-sx-subtle focus:ring-0"
          />
        </label>
      </div>

      {/* Category Directory Cards */}
      {categories.length === 0 && !categoryError ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {[1, 2, 3, 4].map((idx) => (
            <div key={idx} className="border border-sx-border bg-white p-6">
              <SkeletonBlock className="mb-3 h-10 w-10" />
              <SkeletonBlock className="mb-2 h-6 w-44" />
              <SkeletonBlock className="h-16 w-full" />
            </div>
          ))}
        </div>
      ) : visibleCategories.length > 0 ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {visibleCategories.map((cat) => {
            const profile = SPORT_PROFILES[cat.slug] || {
              group: 'all',
              tagline: `${cat.name} Equipment & Accessories`,
              description: `Discover quality ${cat.name.toLowerCase()} gear listed directly by players on SportX.`,
              popularGear: [cat.name, 'Training Gear', 'Match Equipment'],
              inspectionTip: 'Confirm specs, sizing, and condition details with the seller before handover.',
            }
            const stat = catalogStats[cat.slug]
            const hasListings = Boolean(stat && stat.count > 0)

            return (
              <article
                key={cat._id || cat.slug}
                className="flex flex-col justify-between border border-sx-border bg-white p-6 transition-shadow hover:border-sx-primary hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <span
                        className="grid h-12 w-12 shrink-0 place-items-center border border-sx-border bg-sx-canvas text-sx-primary"
                        aria-hidden="true"
                      >
                        <SportIcon name={getSportIconName(cat.icon || cat.slug)} size={26} />
                      </span>
                      <div>
                        <h2 className="m-0 font-display text-xl font-extrabold tracking-tight text-sx-ink">
                          {cat.name}
                        </h2>
                        <p className="mt-0.5 text-xs font-semibold text-sx-primary">
                          {profile.tagline}
                        </p>
                      </div>
                    </div>

                    {!loadingStats && (
                      <span
                        className={`shrink-0 border px-2.5 py-1 text-[11px] font-bold ${
                          hasListings
                            ? 'border-sx-primary/30 bg-sx-primary-soft text-sx-primary-hover'
                            : 'border-sx-border bg-sx-canvas text-sx-muted'
                        }`}
                      >
                        {hasListings
                          ? `${stat.count} ${stat.count === 1 ? 'listing' : 'listings'}`
                          : 'Open category'}
                      </span>
                    )}
                  </div>

                  <p className="mt-4 text-sm leading-6 text-sx-muted">{profile.description}</p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {profile.popularGear.map((tag) => (
                      <span
                        key={tag}
                        className="border border-sx-border bg-sx-canvas px-2.5 py-1 text-[11px] font-semibold text-sx-ink"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div className="mt-4 border-l-2 border-sx-primary/40 bg-sx-canvas px-3 py-2 text-xs text-sx-muted">
                    <strong className="text-sx-ink">Buyer check:</strong> {profile.inspectionTip}
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-sx-border pt-4">
                  <span className="text-xs font-semibold text-sx-muted">
                    {hasListings && Number.isFinite(stat.minPrice)
                      ? `From ${formatPrice(stat.minPrice)}`
                      : 'List or browse in this sport'}
                  </span>
                  <a
                    href={`#/shop?category=${encodeURIComponent(cat.slug)}`}
                    className="inline-flex h-10 items-center gap-1.5 border border-sx-ink bg-sx-ink px-4 text-xs font-bold text-white transition-colors hover:border-sx-primary hover:bg-sx-primary"
                  >
                    <span>Explore {cat.name}</span>
                    <Icon name="arrowUpRight" size={14} />
                  </a>
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon="search"
          title="No matching sports found"
          description="Try clearing your filter or search keyword to view all SportX equipment categories."
          action={
            <button
              type="button"
              onClick={() => {
                setGroupFilter('all')
                setSearchTerm('')
              }}
              className="inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-5 text-sm font-bold text-white transition-colors hover:bg-sx-primary-hover"
            >
              Show all sports
            </button>
          }
        />
      )}

      {/* Bottom Seller & AI Photo Classifier Callout */}
      <section className="mt-10 flex flex-col justify-between gap-6 bg-sx-ink p-6 text-white md:flex-row md:items-center md:p-8">
        <div className="max-w-2xl">
          <p className="m-0 text-xs font-bold uppercase tracking-[0.14em] text-sx-accent">
            Have Gear Ready to Sell?
          </p>
          <h2 className="mt-2 font-display text-2xl font-extrabold text-white">
            Upload a Photo — SportX Suggests the Category Automatically
          </h2>
          <p className="mt-2 text-sm leading-6 text-white/75">
            Create a listing in under a minute with built-in AI photo sport classification and PKR market price guidance.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <a
            href="#/seller/new"
            className="inline-flex h-11 items-center justify-center gap-2 border border-sx-accent bg-sx-accent px-5 text-sm font-bold text-sx-ink transition-colors hover:bg-sx-accent-hover"
          >
            <span>List Your Equipment</span>
            <Icon name="arrowUpRight" size={16} />
          </a>
          <a
            href="#/shop"
            className="inline-flex h-11 items-center justify-center gap-2 border border-white/30 bg-transparent px-5 text-sm font-bold text-white transition-colors hover:border-white hover:bg-white/10"
          >
            <span>Search Listings</span>
          </a>
        </div>
      </section>
    </PageFrame>
  )
}
