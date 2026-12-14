import { useEffect, useRef, useState } from 'react'
import { ordersApi, productsApi, reportsApi, reviewsApi } from '../api/index.js'
import { formatDate, formatPrice, mapProductForUi } from '../utils/formatters.js'
import Icon from './Icon'
import { SkeletonBlock } from './Skeletons'
import SportIcon from './SportIcon'

export default function ProductDialog({
  product,
  user,
  saved,
  onClose,
  onToggleSave,
  onMessage,
  onRequireAuth,
  onOrderPlaced,
}) {
  const [fetchedDetail, setFetchedDetail] = useState(null)
  const [reviews, setReviews] = useState([])
  const [selectedImageIndex, setSelectedImageIndex] = useState(-1)
  const [activePanel, setActivePanel] = useState('details') // 'details' | 'order' | 'report'
  const [orderQty, setOrderQty] = useState(1)
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState({ type: '', text: '' })
  const [loadingDetails, setLoadingDetails] = useState(true)
  const [detailError, setDetailError] = useState('')
  const [reviewsError, setReviewsError] = useState('')
  const [detailAttempt, setDetailAttempt] = useState(0)
  const dialogRef = useRef(null)
  const closeButtonRef = useRef(null)
  const redirectTimerRef = useRef(null)

  const productId = product?.id || ''

  useEffect(() => {
    if (!productId) return undefined
    const prevOverflow = document.body.style.overflow
    const previousActiveElement = document.activeElement
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key !== 'Tab') return

      const focusable = dialogRef.current?.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]',
      )
      if (!focusable?.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', onKeyDown)
      previousActiveElement?.focus?.()
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current)
        redirectTimerRef.current = null
      }
    }
  }, [productId, onClose])

  useEffect(() => {
    if (!productId) return undefined
    let cancelled = false

    Promise.allSettled([
      productsApi.getById(productId),
      reviewsApi.getForProduct(productId, { limit: 3 }),
    ]).then(([productResult, reviewsResult]) => {
      if (cancelled) return
      if (productResult.status === 'fulfilled' && productResult.value?.data?.product) {
        setFetchedDetail(mapProductForUi(productResult.value.data.product))
      } else {
        const message =
          productResult.status === 'rejected'
            ? productResult.reason?.message
            : ''
        setDetailError(message || 'Could not load the latest listing details.')
      }
      if (reviewsResult.status === 'fulfilled' && Array.isArray(reviewsResult.value?.data?.reviews)) {
        setReviews(reviewsResult.value.data.reviews)
      } else {
        const message =
          reviewsResult.status === 'rejected'
            ? reviewsResult.reason?.message
            : ''
        setReviewsError(message || 'Could not load product reviews.')
      }
      setLoadingDetails(false)
    })

    return () => {
      cancelled = true
    }
  }, [productId, detailAttempt])

  if (!product) return null

  const current = fetchedDetail && fetchedDetail.id === product.id ? fetchedDetail : product
  const galleryImages = current.images?.filter((image) => image.url) || []
  const primaryImageIndex = galleryImages.findIndex((image) => image.url === current.image)
  const activeImageIndex =
    selectedImageIndex >= 0 && selectedImageIndex < galleryImages.length
      ? selectedImageIndex
      : Math.max(primaryImageIndex, 0)
  const activeImage = galleryImages[activeImageIndex]?.url || current.image || ''
  const isOwner = Boolean(user && current.sellerId && String(current.sellerId) === String(user._id))
  const canOrder = current.statusRaw === 'active' && current.quantity > 0 && !isOwner
  const clampedQty = Math.min(Math.max(1, Number(orderQty) || 1), Math.max(1, current.quantity))
  const computedOrderTotal = current.price * clampedQty
  const retryDetails = () => {
    setLoadingDetails(true)
    setDetailError('')
    setReviewsError('')
    setDetailAttempt((attempt) => attempt + 1)
  }

  const handleOrderSubmit = async (event) => {
    event.preventDefault()
    if (!user) {
      onRequireAuth()
      return
    }
    setSubmitting(true)
    setFeedback({ type: '', text: '' })
    const formData = new FormData(event.currentTarget)

    try {
      const response = await ordersApi.place({
        productId: current.id,
        quantity: clampedQty,
        paymentMethod: String(formData.get('paymentMethod') || 'meetup_cash'),
        shippingAddress: {
          fullName: String(formData.get('fullName') || '').trim(),
          phone: String(formData.get('phone') || '').trim(),
          city: String(formData.get('city') || '').trim(),
          addressLine: String(formData.get('addressLine') || '').trim(),
          notes: String(formData.get('notes') || '').trim(),
        },
      })
      setFeedback({
        type: 'success',
        text: `Order ${response.data.order.orderNumber} placed! Redirecting to your orders...`,
      })
      onOrderPlaced?.(response.data.order)
      redirectTimerRef.current = setTimeout(() => {
        redirectTimerRef.current = null
        onClose()
        window.location.hash = '#/orders'
      }, 900)
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not place order.' })
    } finally {
      setSubmitting(false)
    }
  }

  const handleReportSubmit = async (event) => {
    event.preventDefault()
    if (!user) {
      onRequireAuth()
      return
    }
    setSubmitting(true)
    setFeedback({ type: '', text: '' })
    const formData = new FormData(event.currentTarget)

    try {
      await reportsApi.create({
        targetType: 'product',
        targetId: current.id,
        reason: String(formData.get('reason') || 'other'),
        details: String(formData.get('details') || '').trim(),
      })
      setFeedback({ type: 'success', text: 'Report submitted for administrative review.' })
      setActivePanel('details')
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not submit report.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        ref={dialogRef}
        className="modal product-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          ref={closeButtonRef}
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Close product details"
        >
          <Icon name="close" />
        </button>

        <div className="modal-product-image" style={{ backgroundColor: current.color }}>
          {!activeImage && (
            <SportIcon className="modal-sport-icon" name={current.sportIcon} size={100} />
          )}
          {activeImage && <img src={activeImage} alt={current.name} />}
          {galleryImages.length > 1 && (
            <>
              <button
                type="button"
                className="gallery-arrow gallery-previous"
                aria-label="Show previous product photo"
                onClick={() => {
                  const index = activeImageIndex < 0 ? 0 : activeImageIndex
                  const previous = (index - 1 + galleryImages.length) % galleryImages.length
                  setSelectedImageIndex(previous)
                }}
              >
                <span aria-hidden="true">‹</span>
              </button>
              <button
                type="button"
                className="gallery-arrow gallery-next"
                aria-label="Show next product photo"
                onClick={() => {
                  const index = activeImageIndex < 0 ? 0 : activeImageIndex
                  const next = (index + 1) % galleryImages.length
                  setSelectedImageIndex(next)
                }}
              >
                <span aria-hidden="true">›</span>
              </button>
              <div className="product-gallery-thumbnails" aria-label="Product photos">
                {galleryImages.map((img, index) => (
                <button
                  key={`${img.url}-${index}`}
                  type="button"
                  onClick={() => setSelectedImageIndex(index)}
                  className={`product-gallery-thumbnail ${activeImageIndex === index ? 'selected' : ''}`}
                  aria-label={`Show product photo ${index + 1}`}
                  aria-pressed={activeImageIndex === index}
                >
                  <img src={img.url} alt="" />
                </button>
              ))}
              </div>
              <span className="product-gallery-count" aria-live="polite">
                {Math.max(activeImageIndex + 1, 1)} / {galleryImages.length}
              </span>
            </>
          )}
        </div>

        <div className="modal-product-copy">
          <p className="eyebrow">
            {current.category} · {current.condition} · Qty: {current.quantity}
          </p>
          <h2 id="product-title">{current.name}</h2>
          <div className="modal-price">{formatPrice(current.price)}</div>

          {loadingDetails && (
            <p className="detail-loading" role="status">
              Checking the latest listing details...
            </p>
          )}
          {detailError && (
            <div className="detail-error" role="alert">
              <span>{detailError} Showing the available listing information.</span>
              <button type="button" className="quiet-button" onClick={retryDetails}>
                Try again
              </button>
            </div>
          )}

          {feedback.text && (
            <p
              className={`form-notice ${feedback.type === 'success' ? 'success-notice' : ''}`}
              role="status"
              style={feedback.type === 'error' ? { color: '#b42318' } : undefined}
            >
              {feedback.text}
            </p>
          )}

          {activePanel === 'details' && (
            <>
              <p>
                {current.description ||
                  `Quality ${current.condition.toLowerCase()} gear from ${current.brand}.`}
              </p>
              <span className="modal-location">
                <Icon name="pin" size={16} /> {current.location} · Listed by{' '}
                {current.sellerId ? (
                  <a className="seller-store-link" href={`#/sellers/${current.sellerId}`}>
                    {current.seller}
                  </a>
                ) : current.seller}
                {current.sellerRatingCount > 0 && ` (${current.sellerRatingAvg}★ · ${current.sellerRatingCount})`}
              </span>

              <div className="modal-actions">
                {canOrder && (
                  <button
                    className="primary-action"
                    type="button"
                    onClick={() => {
                      if (!user) return onRequireAuth()
                      setOrderQty(1)
                      setActivePanel('order')
                    }}
                  >
                    Place order
                  </button>
                )}
                {!isOwner && (
                  <button
                    className={canOrder ? 'secondary-action' : 'primary-action'}
                    type="button"
                    onClick={() => onMessage(current)}
                  >
                    Message seller
                  </button>
                )}
                <button
                  className="secondary-action"
                  type="button"
                  onClick={() => onToggleSave(current.id)}
                >
                  <Icon name="heart" size={18} />
                  {saved ? 'Saved' : 'Save'}
                </button>
              </div>

              {!isOwner && (
                <button
                  type="button"
                  className="text-button"
                  style={{ marginTop: '0.5rem', fontSize: '0.82rem', opacity: 0.8 }}
                  onClick={() => {
                    if (!user) return onRequireAuth()
                    setActivePanel('report')
                  }}
                >
                  Report this listing
                </button>
              )}

              <section className="product-reviews" aria-label="Product reviews">
                <div className="product-reviews-heading">
                  <p className="eyebrow">Recent product reviews</p>
                  {reviews.length > 0 && <span>{reviews.length} shown</span>}
                </div>
                {loadingDetails ? (
                  <div
                    className="flex animate-sx-skeleton flex-col gap-2 py-2"
                    role="status"
                    aria-label="Loading product reviews"
                  >
                    <SkeletonBlock className="h-3 w-1/2" />
                    <SkeletonBlock className="h-3 w-3/4" />
                    <SkeletonBlock className="h-3 w-2/3" />
                  </div>
                ) : reviewsError ? (
                  <div className="product-review-state" role="alert">
                    <span>{reviewsError}</span>
                    <button type="button" className="quiet-button" onClick={retryDetails}>
                      Retry
                    </button>
                  </div>
                ) : reviews.length > 0 ? (
                  reviews.map((rev) => (
                    <article key={rev._id} className="product-review">
                      <strong>{rev.reviewerId?.fullName || 'Buyer'}</strong>
                      <span>{rev.rating}/5 ★ · {formatDate(rev.createdAt)}</span>
                      {rev.comment && <p>{rev.comment}</p>}
                    </article>
                  ))
                ) : (
                  <p className="product-review-state">No product reviews yet.</p>
                )}
              </section>
            </>
          )}

          {activePanel === 'order' && (
            <form className="listing-form" onSubmit={handleOrderSubmit} style={{ marginTop: '0.5rem' }}>
              <div className="form-row">
                <label>
                  Quantity
                  <input
                    name="quantity"
                    type="number"
                    min={1}
                    max={current.quantity}
                    value={orderQty}
                    onChange={(event) => setOrderQty(event.target.value)}
                    required
                  />
                </label>
                <label>
                  Handover / Payment
                  <select name="paymentMethod" defaultValue="meetup_cash">
                    <option value="meetup_cash">In-person meetup (Cash)</option>
                    <option value="cod">Cash on Delivery (COD)</option>
                  </select>
                </label>
              </div>
              <div className="form-row">
                <label>
                  Recipient name
                  <input name="fullName" required defaultValue={user?.fullName || ''} />
                </label>
                <label>
                  Phone
                  <input name="phone" required defaultValue={user?.phone || ''} placeholder="+92 300 1234567" />
                </label>
              </div>
              <div className="form-row">
                <label>
                  City
                  <input name="city" required defaultValue={user?.location?.city || ''} placeholder="Lahore" />
                </label>
                <label>
                  Address / Meetup spot
                  <input name="addressLine" required placeholder="Street address or public meetup spot" />
                </label>
              </div>
              <label>
                Notes (optional)
                <input name="notes" placeholder="Preferred handover time or instructions" />
              </label>
              <div className="modal-actions">
                <button className="primary-action" type="submit" disabled={submitting}>
                  {submitting ? 'Placing order...' : `Confirm order · ${formatPrice(computedOrderTotal)}`}
                </button>
                <button
                  className="secondary-action"
                  type="button"
                  onClick={() => setActivePanel('details')}
                >
                  Back
                </button>
              </div>
            </form>
          )}

          {activePanel === 'report' && (
            <form className="listing-form" onSubmit={handleReportSubmit} style={{ marginTop: '0.5rem' }}>
              <label>
                Reason for reporting
                <select name="reason" defaultValue="misleading_condition">
                  <option value="misleading_condition">Misleading condition</option>
                  <option value="counterfeit">Counterfeit / Fake item</option>
                  <option value="spam">Spam / Duplicate listing</option>
                  <option value="inappropriate">Inappropriate content</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label>
                Details
                <textarea
                  name="details"
                  rows={3}
                  maxLength={1000}
                  placeholder="Explain what looks wrong with this listing..."
                />
              </label>
              <div className="modal-actions">
                <button className="primary-action" type="submit" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit report'}
                </button>
                <button
                  className="secondary-action"
                  type="button"
                  onClick={() => setActivePanel('details')}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  )
}
