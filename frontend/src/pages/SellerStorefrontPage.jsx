import { useCallback, useEffect, useState } from 'react'
import { productsApi, reviewsApi, usersApi } from '../api'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import ProductCard from '../components/ProductCard'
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
    loadStorefront()
  }, [loadStorefront, attempt])

  if (profileError && !seller) {
    return (
      <PageFrame className="narrow-page">
        <PageHeader eyebrow="Seller storefront" title="Storefront unavailable" />
        <div className="info-banner" role="alert">
          <strong>Could not open this storefront</strong>
          <span>{profileError}</span>
          <button type="button" className="quiet-button" onClick={() => setAttempt((value) => value + 1)}>
            Try again
          </button>
        </div>
        <a className="secondary-action page-action" href="#/">Back to marketplace</a>
      </PageFrame>
    )
  }

  if (loading && !seller) {
    return (
      <PageFrame className="narrow-page">
        <div className="info-banner" role="status">
          <strong>Loading storefront</strong>
          <span>Fetching the seller profile, listings, and reviews...</span>
        </div>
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
          action={<a className="primary-action page-action" href="#/">Browse marketplace</a>}
        />
      </PageFrame>
    )
  }

  const hasStorefront = seller.role === 'seller' || seller.role === 'admin'
  const avatar = resolveMediaUrl(seller.avatarUrl)
  const ratingCount = Number(seller.ratingCount || 0)
  const ratingAverage = Number(seller.ratingAvg || 0)

  return (
    <PageFrame className="seller-storefront-page">
      <PageHeader
        eyebrow="Seller storefront"
        title={seller.fullName || 'SportX seller'}
        description="Browse this seller's active sports equipment listings and public buyer feedback."
        action={<a className="secondary-action page-action" href="#/">Browse marketplace</a>}
      />

      <section className="panel seller-profile-panel">
        <div className="seller-profile-avatar" aria-hidden="true">
          {avatar ? <img src={avatar} alt="" /> : getInitials(seller.fullName)}
        </div>
        <div className="seller-profile-copy">
          <span className="eyebrow">SportX member</span>
          <h2>{seller.fullName}</h2>
          <div className="seller-profile-meta">
            {seller.location?.city && (
              <span><Icon name="pin" size={14} /> {seller.location.area ? `${seller.location.area}, ` : ''}{seller.location.city}</span>
            )}
            {seller.createdAt && <span>Member since {formatDate(seller.createdAt)}</span>}
            <span className="seller-profile-rating">
              <Icon name="star" size={14} />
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
          <section className="seller-store-section">
            <div className="home-section-heading seller-store-heading">
              <div>
                <p className="eyebrow">Available now</p>
                <h2>Active listings</h2>
              </div>
              <span>{pagination.total || 0} listing{pagination.total === 1 ? '' : 's'}</span>
            </div>
            {listingError ? (
              <div className="info-banner" role="alert">
                <strong>Could not load listings</strong>
                <span>{listingError}</span>
                <button type="button" className="quiet-button" onClick={() => setAttempt((value) => value + 1)}>
                  Try again
                </button>
              </div>
            ) : loading ? (
              <div className="info-banner" role="status">
                <strong>Loading listings</strong>
                <span>Fetching active gear from this seller...</span>
              </div>
            ) : products.length ? (
              <div className="product-grid seller-product-grid">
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
              <div className="seller-pagination" aria-label="Listing pages">
                <button
                  type="button"
                  className="secondary-action"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                >
                  Previous
                </button>
                <span>Page {page} of {pagination.totalPages}</span>
                <button
                  type="button"
                  className="secondary-action"
                  disabled={page >= pagination.totalPages || loading}
                  onClick={() => setPage((value) => Math.min(pagination.totalPages, value + 1))}
                >
                  Next
                </button>
              </div>
            )}
          </section>

          <section className="panel seller-reviews-panel">
            <div className="panel-heading">
              <div>
                <h2>Buyer reviews</h2>
                <p>
                  {ratingCount
                    ? `${ratingAverage.toFixed(1)} average from ${ratingCount} verified review${ratingCount === 1 ? '' : 's'}`
                    : 'No reviews received yet'}
                </p>
              </div>
            </div>
            {reviewsError ? (
              <div className="seller-reviews-message" role="alert">
                {reviewsError}
                <button type="button" className="quiet-button" onClick={() => setAttempt((value) => value + 1)}>
                  Retry
                </button>
              </div>
            ) : reviews.length ? (
              <div className="seller-review-list">
                {reviews.map((review) => (
                  <article className="seller-review-card" key={review._id}>
                    <div className="seller-review-heading">
                      <strong>{review.reviewerId?.fullName || 'SportX member'}</strong>
                      <time>{formatDate(review.createdAt)}</time>
                    </div>
                    <span className="seller-review-rating" aria-label={`${review.rating} out of 5 stars`}>
                      <Icon name="star" size={14} /> {review.rating} / 5
                    </span>
                    {review.productId?.title && <small>Order item: {review.productId.title}</small>}
                    {review.comment && <p>{review.comment}</p>}
                  </article>
                ))}
              </div>
            ) : (
              <div className="seller-reviews-message">No public reviews yet.</div>
            )}
          </section>
        </>
      )}
    </PageFrame>
  )
}
