import { useEffect, useRef, useState } from 'react'
import { ordersApi, productsApi, reportsApi, reviewsApi } from '../api/index.js'
import { formatDate, formatPrice, mapProductForUi } from '../utils/formatters.js'
import Icon from './Icon'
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
  const [selectedImageUrl, setSelectedImageUrl] = useState('')
  const [activePanel, setActivePanel] = useState('details') // 'details' | 'order' | 'report'
  const [orderQty, setOrderQty] = useState(1)
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState({ type: '', text: '' })
  const redirectTimerRef = useRef(null)

  const productId = product?.id || ''

  useEffect(() => {
    if (!productId) return undefined
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', onKeyDown)
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current)
        redirectTimerRef.current = null
      }
    }
  }, [productId, onClose])

  useEffect(() => {
    if (!productId) return undefined
    let cancelled = false

    Promise.all([
      productsApi.getById(productId).catch(() => null),
      reviewsApi.getForProduct(productId, { limit: 3 }).catch(() => null),
    ]).then(([productRes, reviewsRes]) => {
      if (cancelled) return
      if (productRes?.data?.product) {
        setFetchedDetail(mapProductForUi(productRes.data.product))
      }
      if (reviewsRes?.data?.reviews) {
        setReviews(reviewsRes.data.reviews)
      }
    })

    return () => {
      cancelled = true
    }
  }, [productId])

  if (!product) return null

  const current = fetchedDetail && fetchedDetail.id === product.id ? fetchedDetail : product
  const activeImage = selectedImageUrl || current.image || ''
  const isOwner = Boolean(user && current.sellerId && String(current.sellerId) === String(user._id))
  const canOrder = current.statusRaw === 'active' && current.quantity > 0 && !isOwner
  const clampedQty = Math.min(Math.max(1, Number(orderQty) || 1), Math.max(1, current.quantity))
  const computedOrderTotal = current.price * clampedQty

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
        className="modal product-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="modal-close" onClick={onClose} aria-label="Close">
          <Icon name="close" />
        </button>

        <div className="modal-product-image" style={{ backgroundColor: current.color }}>
          {!activeImage && (
            <SportIcon className="modal-sport-icon" name={current.sportIcon} size={100} />
          )}
          {activeImage && <img src={activeImage} alt={current.name} />}
          {current.images?.length > 1 && (
            <div style={{ display: 'flex', gap: '0.4rem', position: 'absolute', bottom: '0.75rem', left: '0.75rem' }}>
              {current.images.map((img, index) => (
                <button
                  key={`${img.url}-${index}`}
                  type="button"
                  onClick={() => setSelectedImageUrl(img.url)}
                  style={{
                    width: 44,
                    height: 44,
                    padding: 0,
                    borderRadius: 6,
                    overflow: 'hidden',
                    border: activeImage === img.url ? '2px solid #0f8178' : '2px solid rgba(255,255,255,0.8)',
                    cursor: 'pointer',
                  }}
                >
                  <img src={img.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="modal-product-copy">
          <p className="eyebrow">
            {current.category} · {current.condition} · Qty: {current.quantity}
          </p>
          <h2 id="product-title">{current.name}</h2>
          <div className="modal-price">{formatPrice(current.price)}</div>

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
                <Icon name="pin" size={16} /> {current.location} · Listed by {current.seller}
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

              {reviews.length > 0 && (
                <div style={{ marginTop: '1rem', borderTop: '1px solid rgba(0,0,0,0.08)', paddingTop: '0.75rem' }}>
                  <p className="eyebrow" style={{ marginBottom: '0.4rem' }}>Recent product reviews</p>
                  {reviews.map((rev) => (
                    <div key={rev._id} style={{ fontSize: '0.85rem', marginBottom: '0.5rem' }}>
                      <strong>{rev.reviewerId?.fullName || 'Buyer'}</strong> · {rev.rating}/5★ ·{' '}
                      <small>{formatDate(rev.createdAt)}</small>
                      {rev.comment && <p style={{ margin: '0.2rem 0 0' }}>{rev.comment}</p>}
                    </div>
                  ))}
                </div>
              )}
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
