import { useEffect, useRef, useState } from 'react'
import { ordersApi, productsApi, reportsApi, reviewsApi } from '../api/index.js'
import { formatDate, formatPrice, getInitials, mapProductForUi } from '../utils/formatters.js'
import Icon from './Icon'
import { SkeletonBlock } from './Skeletons'
import SportIcon from './SportIcon'

export default function ProductDialog({
  product,
  user,
  saved,
  onClose,
  onSelectProduct,
  onToggleSave,
  onMessage,
  onRequireAuth,
  onOrderPlaced,
}) {
  const [fetchedDetail, setFetchedDetail] = useState(null)
  const [reviews, setReviews] = useState([])
  const [similarProducts, setSimilarProducts] = useState([])
  const [copiedLink, setCopiedLink] = useState(false)
  const [zoomOpen, setZoomOpen] = useState(false)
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
  const zoomOpenRef = useRef(false)
  const galleryNavRef = useRef({ length: 0, index: 0 })

  useEffect(() => {
    zoomOpenRef.current = zoomOpen
  }, [zoomOpen])

  const productId = product?.id || ''

  useEffect(() => {
    if (!productId) return undefined
    const prevOverflow = document.body.style.overflow
    const previousActiveElement = document.activeElement
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (zoomOpenRef.current) {
          setZoomOpen(false)
          return
        }
        onClose()
        return
      }
      if (
        (event.key === 'ArrowLeft' || event.key === 'ArrowRight') &&
        galleryNavRef.current.length > 1 &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
      ) {
        event.preventDefault()
        const { length, index } = galleryNavRef.current
        const delta = event.key === 'ArrowRight' ? 1 : -1
        setSelectedImageIndex((index + delta + length) % length)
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
      productsApi.getSimilar(productId, { limit: 3 }),
    ]).then(([productResult, reviewsResult, similarResult]) => {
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
      if (similarResult.status === 'fulfilled' && Array.isArray(similarResult.value?.data?.products)) {
        setSimilarProducts(
          similarResult.value.data.products.map((item) => ({
            ...mapProductForUi(item),
            recommendationReason: item.recommendationReason || '',
          })),
        )
      } else {
        setSimilarProducts([])
      }
      setLoadingDetails(false)
    })

    return () => {
      cancelled = true
    }
  }, [productId, detailAttempt])

  const current = product
    ? fetchedDetail && fetchedDetail.id === product.id
      ? fetchedDetail
      : product
    : null
  const galleryImages = current?.images?.filter((image) => image.url) || []
  const primaryImageIndex = current
    ? galleryImages.findIndex((image) => image.url === current.image)
    : -1
  const activeImageIndex =
    selectedImageIndex >= 0 && selectedImageIndex < galleryImages.length
      ? selectedImageIndex
      : Math.max(primaryImageIndex, 0)
  const activeImage = galleryImages[activeImageIndex]?.url || current?.image || ''

  useEffect(() => {
    galleryNavRef.current = { length: galleryImages.length, index: Math.max(activeImageIndex, 0) }
  }, [galleryImages.length, activeImageIndex])

  if (!product) return null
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

  const inputClass =
    'rounded-md mt-1.5 w-full border border-sx-border bg-white px-3 py-2.5 text-sm text-sx-ink outline-none placeholder:text-sx-subtle focus:border-sx-primary focus:ring-1 focus:ring-sx-primary'

  return (
    <div
      className="rounded-lg fixed inset-0 z-50 grid place-items-center bg-sx-ink/60 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={onClose}
    >
      <section
        ref={dialogRef}
        className="rounded-lg relative grid max-h-[90vh] w-full max-w-4xl grid-cols-1 overflow-y-auto border border-sx-border bg-white shadow-2xl md:grid-cols-[0.92fr_1.08fr] md:overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          ref={closeButtonRef}
          type="button"
          className="rounded-md absolute right-3.5 top-3.5 z-20 inline-flex h-9 w-9 items-center justify-center border border-sx-border bg-white text-sx-ink transition-colors hover:border-sx-ink hover:bg-sx-ink hover:text-white"
          onClick={onClose}
          aria-label="Close product details"
        >
          <Icon name="close" size={18} />
        </button>

        <div
          className="rounded-lg relative grid min-h-[280px] place-items-center overflow-hidden bg-sx-soft md:min-h-[460px]"
          style={{ backgroundColor: current.color }}
        >
          {!activeImage && (
            <div className="flex flex-col items-center gap-3 text-sx-primary-text">
              <span className="rounded-md inline-flex h-20 w-20 items-center justify-center border border-sx-primary/20 bg-white">
                <SportIcon name={current.sportIcon} size={44} />
              </span>
              <span className="text-xs font-bold uppercase tracking-widest text-sx-muted">
                {current.category}
              </span>
            </div>
          )}
          {activeImage && (
            <>
              <img
                className="absolute inset-0 h-full w-full cursor-zoom-in object-cover"
                src={activeImage}
                alt={current.name}
                onClick={() => setZoomOpen(true)}
              />
              <button
                type="button"
                aria-label="Zoom product photo"
                onClick={() => setZoomOpen(true)}
                className="rounded-md absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 border border-white/50 bg-sx-ink/75 px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-sx-ink"
              >
                <Icon name="search" size={13} />
                <span>Zoom</span>
              </button>
            </>
          )}
          {galleryImages.length > 1 && (
            <>
              <button
                type="button"
                className="rounded-md absolute left-3 top-1/2 z-10 grid h-9 w-9 -translate-y-1/2 place-items-center border border-white/40 bg-sx-ink/75 text-2xl leading-none text-white transition-colors hover:bg-sx-ink"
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
                className="rounded-md absolute right-3 top-1/2 z-10 grid h-9 w-9 -translate-y-1/2 place-items-center border border-white/40 bg-sx-ink/75 text-2xl leading-none text-white transition-colors hover:bg-sx-ink"
                aria-label="Show next product photo"
                onClick={() => {
                  const index = activeImageIndex < 0 ? 0 : activeImageIndex
                  const next = (index + 1) % galleryImages.length
                  setSelectedImageIndex(next)
                }}
              >
                <span aria-hidden="true">›</span>
              </button>
              <div
                className="absolute bottom-3 left-3 z-10 flex max-w-[calc(100%-96px)] gap-1.5 overflow-x-auto"
                aria-label="Product photos"
              >
                {galleryImages.map((img, index) => (
                  <button
                    key={`${img.url}-${index}`}
                    type="button"
                    onClick={() => setSelectedImageIndex(index)}
                    className={`h-11 w-11 shrink-0 overflow-hidden border-2 bg-white p-0 ${
                      activeImageIndex === index ? 'border-sx-accent' : 'border-white/80'
                    }`}
                    aria-label={`Show product photo ${index + 1}`}
                    aria-pressed={activeImageIndex === index}
                  >
                    <img className="block h-full w-full object-cover" src={img.url} alt="" />
                  </button>
                ))}
              </div>
              <span
                className="rounded-full pointer-events-none absolute bottom-3.5 right-3 z-10 bg-sx-ink/80 px-2.5 py-1 text-[11px] font-bold text-white"
                aria-live="polite"
              >
                {Math.max(activeImageIndex + 1, 1)} / {galleryImages.length}
              </span>
            </>
          )}
        </div>

        <div className="flex flex-col justify-start p-6 md:max-h-[90vh] md:overflow-y-auto md:p-8">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-sx-primary-text">
            {current.category} · {current.condition} · Qty: {current.quantity}
          </p>
          <h2
            id="product-title"
            className="m-0 pr-8 font-display text-2xl font-extrabold leading-tight tracking-tight text-sx-ink md:text-3xl"
          >
            {current.name}
          </h2>
          <div className="mt-2.5 font-display text-2xl font-extrabold text-sx-primary-text">
            {formatPrice(current.price)}
          </div>

          {loadingDetails && (
            <p className="mt-2 text-xs text-sx-muted" role="status">
              Checking the latest listing details...
            </p>
          )}
          {detailError && (
            <div
              className="rounded-md mt-3 flex items-center justify-between gap-3 border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900"
              role="alert"
            >
              <span>{detailError} Showing the available listing information.</span>
              <button
                type="button"
                className="rounded-md shrink-0 border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-sx-ink hover:border-sx-ink"
                onClick={retryDetails}
              >
                Try again
              </button>
            </div>
          )}

          {feedback.text && (
            <p
              className={`mt-3 border-l-2 px-3 py-2.5 text-xs font-medium leading-relaxed ${
                feedback.type === 'success'
                  ? 'border-sx-primary bg-sx-primary-soft text-sx-primary-text-text'
                  : feedback.type === 'error'
                    ? 'border-sx-danger bg-red-50 text-sx-danger'
                    : 'border-amber-400 bg-amber-50 text-amber-900'
              }`}
              role="status"
            >
              {feedback.text}
            </p>
          )}

          {activePanel === 'details' && (
            <>
              <p className="mt-4 text-sm leading-6 text-sx-muted">
                {current.description ||
                  `Quality ${current.condition.toLowerCase()} gear from ${current.brand}.`}
              </p>

              <div className="rounded-md mt-4 flex flex-wrap items-center justify-between gap-3 border border-sx-border bg-sx-canvas p-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="rounded-md grid h-10 w-10 shrink-0 place-items-center bg-sx-ink font-display text-xs font-extrabold text-sx-lime"
                    aria-hidden="true"
                  >
                    {getInitials(current.seller)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-sm">
                      {current.sellerId ? (
                        <a
                          className="truncate font-bold text-sx-ink transition-colors hover:text-sx-primary-text-text"
                          href={`#/sellers/${current.sellerId}`}
                          onClick={onClose}
                        >
                          {current.seller}
                        </a>
                      ) : (
                        <strong className="truncate text-sx-ink">{current.seller}</strong>
                      )}
                      {current.sellerRatingCount > 0 && (
                        <span className="rounded-full border border-sx-border bg-white px-2 py-0.5 text-[11px] font-bold text-sx-ink">
                          {current.sellerRatingAvg}★ ({current.sellerRatingCount})
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-sx-muted">
                      <Icon name="pin" size={12} className="text-sx-primary-text" />
                      <span>{current.location}</span>
                      <span>·</span>
                      <a
                        href="#/trust-safety"
                        onClick={onClose}
                        className="font-semibold text-sx-primary-text transition-colors hover:text-sx-ink"
                      >
                        Safety tips
                      </a>
                    </p>
                  </div>
                </div>
                {current.sellerId && (
                  <a
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-sx-border bg-white px-2.5 text-xs font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
                    href={`#/sellers/${current.sellerId}`}
                    onClick={onClose}
                  >
                    <span>Storefront</span>
                    <Icon name="arrowUpRight" size={12} />
                  </a>
                )}
              </div>

              <div className="mt-5 flex flex-wrap gap-2.5">
                {canOrder && (
                  <button
                    className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-sx-primary bg-sx-primary px-4 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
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
                    className={
                      canOrder
                        ? 'inline-flex h-11 items-center justify-center rounded-xl border border-sx-border bg-white px-4 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text'
                        : 'inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-sx-primary bg-sx-primary px-4 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover'
                    }
                    type="button"
                    onClick={() => onMessage(current)}
                  >
                    Message seller
                  </button>
                )}
                <button
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-sx-border bg-white px-4 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
                  type="button"
                  onClick={() => onToggleSave(current.id)}
                >
                  <Icon
                    name="heart"
                    size={16}
                    className={saved ? 'fill-sx-danger text-sx-danger' : ''}
                  />
                  {saved ? 'Saved' : 'Save'}
                </button>
                <button
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-sx-border bg-white px-4 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
                  type="button"
                  aria-label="Copy listing link"
                  onClick={async () => {
                    const shareUrl = `${window.location.origin}/#/products/${current.id}`
                    try {
                      await navigator.clipboard?.writeText(shareUrl)
                    } catch {
                      // Clipboard may be unavailable in restricted contexts
                    }
                    setCopiedLink(true)
                    setTimeout(() => setCopiedLink(false), 2000)
                  }}
                >
                  <Icon name={copiedLink ? 'check' : 'share'} size={15} />
                  {copiedLink ? 'Copied link' : 'Share'}
                </button>
              </div>

              {!isOwner && (
                <button
                  type="button"
                  className="mt-3 inline-flex items-center self-start rounded-xl border border-sx-border bg-white px-3 py-1.5 text-xs font-semibold text-sx-muted transition-colors hover:border-sx-danger hover:text-sx-danger"
                  onClick={() => {
                    if (!user) return onRequireAuth()
                    setActivePanel('report')
                  }}
                >
                  Report this listing
                </button>
              )}

              <section
                className="mt-5 border-t border-sx-border pt-4"
                aria-label="Product reviews"
              >
                <div className="mb-2 flex items-center justify-between gap-3">
                  <p className="m-0 text-[11px] font-bold uppercase tracking-[0.14em] text-sx-primary-text">
                    Recent product reviews
                  </p>
                  {reviews.length > 0 && (
                    <span className="text-xs text-sx-subtle">{reviews.length} shown</span>
                  )}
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
                  <div
                    className="rounded-md flex items-center justify-between gap-3 border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
                    role="alert"
                  >
                    <span>{reviewsError}</span>
                    <button
                      type="button"
                      className="rounded-full border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-sx-ink"
                      onClick={retryDetails}
                    >
                      Retry
                    </button>
                  </div>
                ) : reviews.length > 0 ? (
                  <div className="divide-y divide-sx-border">
                    {reviews.map((rev) => (
                      <article key={rev._id} className="py-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-sx-ink">
                            {rev.reviewerId?.fullName || 'Buyer'}
                          </strong>
                          <span className="text-sx-muted">
                            {rev.rating}/5 ★ · {formatDate(rev.createdAt)}
                          </span>
                        </div>
                        {rev.comment && (
                          <p className="mt-1 leading-relaxed text-sx-muted">{rev.comment}</p>
                        )}
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-sx-muted">No product reviews yet.</p>
                )}
              </section>

              {similarProducts.length > 0 && (
                <section
                  className="mt-5 border-t border-sx-border pt-4"
                  aria-label="Similar equipment"
                >
                  <p className="m-0 mb-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-sx-primary-text">
                    Similar gear to compare
                  </p>
                  <div className="flex flex-col gap-2">
                    {similarProducts.map((sim) => (
                      <button
                        key={sim.id}
                        type="button"
                        onClick={() => onSelectProduct?.(sim)}
                        className="rounded-md flex items-center justify-between gap-3 border border-sx-border bg-sx-canvas px-3 py-2 text-left transition-colors hover:border-sx-primary hover:bg-white"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden bg-sx-surface text-sx-primary-text">
                            {sim.image ? (
                              <img
                                src={sim.image}
                                alt={sim.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <SportIcon slug={sim.categorySlug} size={18} />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-sx-ink">{sim.name}</p>
                            <p className="truncate text-[11px] text-sx-muted">
                              {sim.condition}
                              {sim.recommendationReason ? ` · ${sim.recommendationReason}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-display text-xs font-extrabold text-sx-ink">
                          {formatPrice(sim.price)}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {activePanel === 'order' && (
            <form className="mt-4 flex flex-col gap-3.5" onSubmit={handleOrderSubmit}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-bold text-sx-ink">
                  Quantity
                  <input
                    className={inputClass}
                    name="quantity"
                    type="number"
                    min={1}
                    max={current.quantity}
                    value={orderQty}
                    onChange={(event) => setOrderQty(event.target.value)}
                    required
                  />
                </label>
                <label className="block text-xs font-bold text-sx-ink">
                  Handover / Payment
                  <select className={inputClass} name="paymentMethod" defaultValue="meetup_cash">
                    <option value="meetup_cash">In-person meetup (Cash)</option>
                    <option value="cod">Cash on Delivery (COD)</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-bold text-sx-ink">
                  Recipient name
                  <input
                    className={inputClass}
                    name="fullName"
                    required
                    defaultValue={user?.fullName || ''}
                  />
                </label>
                <label className="block text-xs font-bold text-sx-ink">
                  Phone
                  <input
                    className={inputClass}
                    name="phone"
                    required
                    defaultValue={user?.phone || ''}
                    placeholder="+92 300 1234567"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-bold text-sx-ink">
                  City
                  <input
                    className={inputClass}
                    name="city"
                    required
                    defaultValue={user?.location?.city || ''}
                    placeholder="Lahore"
                  />
                </label>
                <label className="block text-xs font-bold text-sx-ink">
                  Address / Meetup spot
                  <input
                    className={inputClass}
                    name="addressLine"
                    required
                    placeholder="Street address or public meetup spot"
                  />
                </label>
              </div>
              <label className="block text-xs font-bold text-sx-ink">
                Notes (optional)
                <input
                  className={inputClass}
                  name="notes"
                  placeholder="Preferred handover time or instructions"
                />
              </label>
              <div className="mt-2 flex flex-wrap gap-2.5">
                <button
                  className="rounded-md inline-flex h-11 flex-1 items-center justify-center border border-sx-primary bg-sx-primary px-4 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover disabled:opacity-50"
                  type="submit"
                  disabled={submitting}
                >
                  {submitting
                    ? 'Placing order...'
                    : `Confirm order · ${formatPrice(computedOrderTotal)}`}
                </button>
                <button
                  className="rounded-md inline-flex h-11 items-center justify-center border border-sx-border bg-white px-4 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
                  type="button"
                  onClick={() => setActivePanel('details')}
                >
                  Back
                </button>
              </div>
            </form>
          )}

          {activePanel === 'report' && (
            <form className="mt-4 flex flex-col gap-3.5" onSubmit={handleReportSubmit}>
              <label className="block text-xs font-bold text-sx-ink">
                Reason for reporting
                <select className={inputClass} name="reason" defaultValue="misleading_condition">
                  <option value="misleading_condition">Misleading condition</option>
                  <option value="counterfeit">Counterfeit / Fake item</option>
                  <option value="spam">Spam / Duplicate listing</option>
                  <option value="inappropriate">Inappropriate content</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label className="block text-xs font-bold text-sx-ink">
                Details
                <textarea
                  className={`${inputClass} resize-y`}
                  name="details"
                  rows={3}
                  maxLength={1000}
                  placeholder="Explain what looks wrong with this listing..."
                />
              </label>
              <div className="mt-2 flex flex-wrap gap-2.5">
                <button
                  className="rounded-md inline-flex h-11 flex-1 items-center justify-center border border-sx-primary bg-sx-primary px-4 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover disabled:opacity-50"
                  type="submit"
                  disabled={submitting}
                >
                  {submitting ? 'Submitting...' : 'Submit report'}
                </button>
                <button
                  className="rounded-md inline-flex h-11 items-center justify-center border border-sx-border bg-white px-4 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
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

      {zoomOpen && activeImage && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Zoomed product photo"
          onClick={(event) => {
            event.stopPropagation()
            setZoomOpen(false)
          }}
        >
          <button
            type="button"
            className="rounded-md absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center border border-white/30 bg-sx-ink text-sx-ink transition-colors hover:bg-sx-primary"
            aria-label="Close photo zoom"
            onClick={() => setZoomOpen(false)}
          >
            <Icon name="close" size={18} />
          </button>
          <img
            src={activeImage}
            alt={current.name}
            className="max-h-[90vh] max-w-[92vw] object-contain"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}
    </div>
  )
}
