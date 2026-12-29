import { useCallback, useEffect, useState } from 'react'
import { productsApi, reviewsApi, usersApi } from '../api'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import ProductCard from '../components/ProductCard'
import { ProductGridSkeleton, StorefrontSkeleton } from '../components/Skeletons'
import { formatDate, getInitials, mapProductForUi, resolveMediaUrl } from '../utils/formatters'

const LISTING_LIMIT = 12

export default function SellerStorefrontPage({
  sellerId,
  wishlistIds = [],
  onToggleSave,
  onSelect,
}) {
  const [seller, setSeller] = useState(null)
  const [products, setProducts] = useState([])
  const [reviews, setReviews] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [profileError, setProfileError] = useState('')
  const [listingError, setListingError] = useState('')
  const [reviewsError, setReviewsError] = useState('')
  const [attempt, setAttempt] = useState(0)

  const loadStorefront = useCallback(async () => {
    setLoading(true)
    setProfileError('')
    setListingError('')
    setReviewsError('')
    const [profileResult, listingsResult, reviewsResult] = await Promise.allSettled([
      usersApi.getPublicProfile(sellerId),
      productsApi.list({ sellerId, page, limit: LISTING_LIMIT }),
      reviewsApi.getForUser(sellerId, { page: 1, limit: 6 }),
    ])

    if (profileResult.status === 'fulfilled') {
      setSeller(profileResult.value?.data?.user || null)
    } else {
      setProfileError(profileResult.reason?.message || 'Could not load this seller profile.')
    }

    if (listingsResult.status === 'fulfilled') {
      const data = listingsResult.value?.data || {}
      setProducts((data.products || []).map(mapProductForUi).filter(Boolean))
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 })
    } else {
      setListingError(listingsResult.reason?.message || 'Could not load seller listings.')
    }

    if (reviewsResult.status === 'fulfilled') {
      setReviews(reviewsResult.value?.data?.reviews || [])
    } else {
      setReviewsError(reviewsResult.reason?.message || 'Could not load seller reviews.')
    }
    setLoading(false)
  }, [page, sellerId])

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) loadStorefront()
    })
    return () => {
      cancelled = true
    }
  }, [loadStorefront, attempt])

  if (profileError && !seller) {
    return (
      <PageFrame narrow>
        <PageHeader eyebrow="Seller storefront" title="Storefront unavailable" />
        <div
          className="rounded-lg mb-4 flex flex-wrap items-center justify-between gap-3 border-l-2 border-sx-danger bg-red-50 px-4 py-3 text-sm text-sx-danger"
          role="alert"
        >
          <div>
            <strong className="block font-bold">Could not open this storefront</strong>
            <span>{profileError}</span>
          </div>
          <button
            type="button"
            className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-sx-ink"
            onClick={() => setAttempt((value) => value + 1)}
          >
            Try again
          </button>
        </div>
        <a
          className="rounded-md inline-flex h-11 items-center justify-center border border-sx-border bg-white px-5 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
          href="#/"
        >
          Back to marketplace
        </a>
      </PageFrame>
    )
  }

  if (loading && !seller) {
    return (
      <PageFrame narrow>
        <PageHeader
          eyebrow="Seller storefront"
          title="Storefront"
          description="Fetching the seller profile, listings, and reviews..."
        />
        <StorefrontSkeleton />
      </PageFrame>
    )
  }

  if (!seller) {
    return (
      <PageFrame>
        <EmptyState
          icon="user"
          title="Seller not found"
          description="This profile may no longer be available."
          action={
            <a
              className="rounded-md inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-6 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
              href="#/"
            >
              Browse marketplace
            </a>
          }
        />
      </PageFrame>
    )
  }

  const hasStorefront = seller.role === 'seller' || seller.role === 'admin'
  const avatar = resolveMediaUrl(seller.avatarUrl)
  const ratingCount = Number(seller.ratingCount || 0)
  const ratingAverage = Number(seller.ratingAvg || 0)

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Seller storefront"
        title={seller.fullName || 'SportX seller'}
        description="Browse this seller's active sports equipment listings and public buyer feedback."
        action={
          <a
            className="rounded-md inline-flex h-11 items-center justify-center border border-white/30 bg-white/10 px-5 text-sm font-bold text-white transition-colors hover:border-white hover:bg-white/20"
            href="#/"
          >
            Browse marketplace
          </a>
        }
      />

      <section className="rounded-lg mb-8 flex flex-col items-start gap-4 border border-sx-border bg-white p-5 sm:flex-row sm:items-center sm:gap-5 md:p-6 shadow-sm">
        <div
          className="rounded-lg grid h-16 w-16 shrink-0 place-items-center overflow-hidden border border-sx-primary/20 bg-sx-primary-soft font-display text-xl font-extrabold text-sx-primary-text sm:h-[72px] sm:w-[72px]"
          aria-hidden="true"
        >
          {avatar ? (
            <img className="h-full w-full object-cover" src={avatar} alt="" />
          ) : (
            getInitials(seller.fullName)
          )}
        </div>
        <div className="min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-sx-primary-text">
            SportX member
          </span>
          <h2 className="my-1 font-display text-2xl font-extrabold text-sx-ink">
            {seller.fullName}
          </h2>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-sx-muted">
            {seller.location?.city && (
              <span className="inline-flex items-center gap-1.5">
                <Icon name="pin" size={14} className="text-sx-primary-text" />
                {seller.location.area ? `${seller.location.area}, ` : ''}
                {seller.location.city}
              </span>
            )}
            {seller.createdAt && <span>Member since {formatDate(seller.createdAt)}</span>}
            <span className="inline-flex items-center gap-1.5 font-semibold text-sx-ink">
              <Icon name="star" size={14} className="fill-amber-400 text-amber-400" />
              {ratingCount
                ? `${ratingAverage.toFixed(1)} / 5 · ${ratingCount} review${ratingCount === 1 ? '' : 's'}`
                : 'No reviews yet'}
            </span>
          </div>
        </div>
      </section>

      {!hasStorefront ? (
        <EmptyState
          icon="bag"
          title="This member has no public storefront"
          description="Only active listings from seller accounts appear in a storefront."
        />
      ) : (
        <>
          <section className="mb-8">
            <div className="rounded-lg mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-sx-border pb-4">
              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-[0.14em] text-sx-primary-text">
                  Available now
                </p>
                <h2 className="m-0 font-display text-2xl font-extrabold tracking-tight text-sx-ink">
                  Active listings
                </h2>
              </div>
              <span className="text-xs font-bold text-sx-muted">
                {pagination.total || 0} listing{pagination.total === 1 ? '' : 's'}
              </span>
            </div>

            {listingError ? (
              <div
                className="rounded-lg flex flex-wrap items-center justify-between gap-3 border-l-2 border-sx-danger bg-red-50 px-4 py-3 text-sm text-sx-danger"
                role="alert"
              >
                <div>
                  <strong className="block font-bold">Could not load listings</strong>
                  <span>{listingError}</span>
                </div>
                <button
                  type="button"
                  className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-sx-ink"
                  onClick={() => setAttempt((value) => value + 1)}
                >
                  Try again
                </button>
              </div>
            ) : loading ? (
              <ProductGridSkeleton count={6} label="Loading this seller's active listings" />
            ) : products.length ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:gap-5 min-[2400px]:grid-cols-5">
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
            ) : (
              <EmptyState
                icon="bag"
                title="No active listings"
                description="This seller does not have any gear available right now."
              />
            )}

            {pagination.totalPages > 1 && (
              <div className="mt-6 flex items-center justify-center gap-3" aria-label="Listing pages">
                <button
                  type="button"
                  className="rounded-md h-10 border border-sx-border bg-white px-4 text-xs font-bold text-sx-ink transition-colors hover:border-sx-primary disabled:opacity-45"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                >
                  Previous
                </button>
                <span className="text-xs text-sx-muted">
                  Page <strong className="text-sx-ink">{page}</strong> of{' '}
                  <strong className="text-sx-ink">{pagination.totalPages}</strong>
                </span>
                <button
                  type="button"
                  className="rounded-md h-10 border border-sx-border bg-white px-4 text-xs font-bold text-sx-ink transition-colors hover:border-sx-primary disabled:opacity-45"
                  disabled={page >= pagination.totalPages || loading}
                  onClick={() => setPage((value) => Math.min(pagination.totalPages, value + 1))}
                >
                  Next
                </button>
              </div>
            )}
          </section>

          <section className="rounded-lg overflow-hidden border border-sx-border bg-white shadow-sm">
            <div className="border-b border-sx-border px-5 py-4 md:px-6">
              <h2 className="m-0 font-display text-lg font-bold text-sx-ink">Buyer reviews</h2>
              <p className="mt-1 text-xs text-sx-muted">
                {ratingCount
                  ? `${ratingAverage.toFixed(1)} average from ${ratingCount} verified review${ratingCount === 1 ? '' : 's'}`
                  : 'No reviews received yet'}
              </p>
            </div>
            {reviewsError ? (
              <div className="flex items-center justify-between gap-3 p-5 text-xs text-sx-danger" role="alert">
                <span>{reviewsError}</span>
                <button
                  type="button"
                  className="rounded-md border border-sx-border bg-white px-3 py-1.5 text-xs font-bold text-sx-ink"
                  onClick={() => setAttempt((value) => value + 1)}
                >
                  Retry
                </button>
              </div>
            ) : reviews.length ? (
              <div className="grid grid-cols-1 divide-y divide-sx-border md:grid-cols-2 md:divide-y-0">
                {reviews.map((review) => (
                  <article
                    className="rounded-lg border-b border-sx-border p-5 md:odd:border-r"
                    key={review._id}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <strong className="text-sm font-bold text-sx-ink">
                        {review.reviewerId?.fullName || 'SportX member'}
                      </strong>
                      <time className="text-xs text-sx-subtle">{formatDate(review.createdAt)}</time>
                    </div>
                    <span
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-amber-700"
                      aria-label={`${review.rating} out of 5 stars`}
                    >
                      <Icon name="star" size={13} className="fill-amber-400 text-amber-400" />
                      {review.rating} / 5
                    </span>
                    {review.productId?.title && (
                      <small className="mt-1 block text-[11px] text-sx-subtle">
                        Order item: {review.productId.title}
                      </small>
                    )}
                    {review.comment && (
                      <p className="mt-2 text-xs leading-6 text-sx-muted">{review.comment}</p>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <div className="p-6 text-xs text-sx-muted">No public reviews yet.</div>
            )}
          </section>
        </>
      )}
    </PageFrame>
  )
}
