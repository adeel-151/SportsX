import { useEffect, useRef, useState } from 'react'
import { ordersApi, productsApi, reportsApi, reviewsApi } from '../api/index.js'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'
import PageFrame from '../components/PageFrame'
import ProductCard from '../components/ProductCard'
import { ProductGridSkeleton, SkeletonBlock } from '../components/Skeletons'
import SportIcon from '../components/SportIcon'
import { FALLBACK_PRODUCTS, findFallbackProductById } from '../utils/demoFallback.js'
import {
  assessMarketPrice,
  formatDate,
  formatPrice,
  getInitials,
  mapProductForUi,
} from '../utils/formatters.js'
import { recordRecentProduct } from '../utils/recentProducts.js'

const CONDITION_GUIDES = {
  new: 'Unused equipment in original packaging or with factory tags.',
  like_new: 'Used only a few times with virtually no cosmetic wear.',
  good: 'Normal match or training wear; 100% functional.',
  fair: 'Visible scuffs or grip wear, priced accordingly for value.',
}

export default function ProductDetailPage({
  productId = '',
  initialProduct = null,
  user = null,
  wishlistIds = [],
  onSelectProduct,
  onViewedProduct,
  onToggleSave,
  onMessage,
  onRequireAuth,
  onOrderPlaced,
}) {
  const [fetchedDetail, setFetchedDetail] = useState(null)
  const [reviews, setReviews] = useState([])
  const [similarProducts, setSimilarProducts] = useState([])
  const [priceEstimate, setPriceEstimate] = useState(null)
  const [loading, setLoading] = useState(true)
  const [detailError, setDetailError] = useState('')
  const [reviewsError, setReviewsError] = useState('')
  const [attempt, setAttempt] = useState(0)

  const [selectedImageIndex, setSelectedImageIndex] = useState(-1)
  const [zoomOpen, setZoomOpen] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [activePanel, setActivePanel] = useState('details') // 'details' | 'order' | 'report'
  const [orderQty, setOrderQty] = useState(1)
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState({ type: '', text: '' })

  const galleryNavRef = useRef({ length: 0, index: 0 })
  const redirectTimerRef = useRef(null)
  const onViewedProductRef = useRef(onViewedProduct)

  useEffect(() => {
    onViewedProductRef.current = onViewedProduct
  }, [onViewedProduct])

  useEffect(() => {
    if (!productId) return undefined
    let cancelled = false

    const fallbackMatch = findFallbackProductById(productId)
    if (String(productId).startsWith('demo-') && fallbackMatch) {
      Promise.resolve().then(() => {
        if (cancelled) return
        setFetchedDetail(fallbackMatch)
        setReviews([])
        setSimilarProducts(
          FALLBACK_PRODUCTS.filter((item) => item.id !== fallbackMatch.id).slice(0, 3),
        )
        setDetailError('')
        setReviewsError('')
        setLoading(false)
      })
      return () => {
        cancelled = true
      }
    }

    Promise.allSettled([
      productsApi.getById(productId),
      reviewsApi.getForProduct(productId, { limit: 6 }),
      productsApi.getSimilar(productId, { limit: 3 }),
    ]).then(([productRes, reviewsRes, similarRes]) => {
      if (cancelled) return

      if (productRes.status === 'fulfilled' && productRes.value?.data?.product) {
        const mapped = mapProductForUi(productRes.value.data.product)
        setFetchedDetail(mapped)
        recordRecentProduct(mapped)
        onViewedProductRef.current?.(mapped)
        setDetailError('')
      } else if (fallbackMatch) {
        setFetchedDetail(fallbackMatch)
        setDetailError('')
      } else {
        setDetailError(productRes.status === 'rejected' ? productRes.reason?.message || 'Could not load listing.' : 'Listing not found.')
      }

      if (reviewsRes.status === 'fulfilled' && Array.isArray(reviewsRes.value?.data?.reviews)) {
        setReviews(reviewsRes.value.data.reviews)
        setReviewsError('')
      } else {
        setReviewsError(
          fallbackMatch
            ? ''
            : reviewsRes.status === 'rejected'
              ? reviewsRes.reason?.message || 'Could not load reviews.'
              : '',
        )
      }

      if (similarRes.status === 'fulfilled' && Array.isArray(similarRes.value?.data?.products)) {
        setSimilarProducts(
          similarRes.value.data.products
            .map((item) => ({
              ...mapProductForUi(item),
              recommendationReason: item.recommendationReason || '',
            }))
            .filter(Boolean),
        )
      } else if (fallbackMatch) {
        setSimilarProducts(
          FALLBACK_PRODUCTS.filter((item) => item.id !== fallbackMatch.id).slice(0, 3),
        )
      } else {
        setSimilarProducts([])
      }

      setLoading(false)
    })

    return () => {
      cancelled = true
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current)
        redirectTimerRef.current = null
      }
    }
  }, [productId, attempt])

  const current =
    fetchedDetail && String(fetchedDetail.id) === String(productId)
      ? fetchedDetail
      : initialProduct && String(initialProduct.id) === String(productId)
        ? initialProduct
        : null

  useEffect(() => {
    if (!current?.id || !current?.categorySlug || String(current.id).startsWith('demo-')) {
      return undefined
    }
    let cancelled = false
    const targetId = current.id
    productsApi
      .estimatePrice({
        categorySlug: current.categorySlug,
        condition: current.conditionRaw || 'good',
        brand: current.brand && current.brand !== 'Unbranded' ? current.brand : '',
        title: current.name || '',
      })
      .then((res) => {
        if (cancelled) return
        const est = res?.data?.estimate
        setPriceEstimate({
          productId: targetId,
          estimate: est?.hasEstimate ? est : null,
        })
      })
      .catch(() => {
        if (!cancelled) {
          setPriceEstimate({ productId: targetId, estimate: null })
        }
      })
    return () => {
      cancelled = true
    }
  }, [current?.id, current?.categorySlug, current?.conditionRaw, current?.brand, current?.name])

  const livePriceEstimate =
    current?.id && priceEstimate?.productId === current.id ? priceEstimate.estimate : null

  const storedMetaEstimate =
    current?.aiMetadata?.estimatedPriceMin > 0 && current?.aiMetadata?.estimatedPriceMax > 0
      ? {
          hasEstimate: true,
          minPrice: current.aiMetadata.estimatedPriceMin,
          maxPrice: current.aiMetadata.estimatedPriceMax,
          suggestedPrice: Math.round(
            (current.aiMetadata.estimatedPriceMin + current.aiMetadata.estimatedPriceMax) / 2,
          ),
          confidence: 'saved',
          basis: 'Market range recorded from comparable listings when published.',
        }
      : null

  const activePriceEstimate = livePriceEstimate?.hasEstimate ? livePriceEstimate : storedMetaEstimate
  const priceAssessment = current ? assessMarketPrice(current.price, activePriceEstimate) : null

  const galleryImages = current?.images?.filter((img) => img.url) || []
  const primaryImageIndex = current
    ? galleryImages.findIndex((img) => img.url === current.image)
    : -1
  const activeImageIndex =
    selectedImageIndex >= 0 && selectedImageIndex < galleryImages.length
      ? selectedImageIndex
      : Math.max(primaryImageIndex, 0)
  const activeImage = galleryImages[activeImageIndex]?.url || current?.image || ''

  useEffect(() => {
    galleryNavRef.current = { length: galleryImages.length, index: Math.max(activeImageIndex, 0) }
  }, [galleryImages.length, activeImageIndex])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && zoomOpen) {
        setZoomOpen(false)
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
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [zoomOpen])

  const retryLoad = () => {
    setLoading(true)
    setDetailError('')
    setReviewsError('')
    setAttempt((a) => a + 1)
  }

  if (loading && !current) {
    return (
      <PageFrame>
        <div className="mb-6 flex items-center justify-between gap-4">
          <SkeletonBlock className="h-5 w-64" />
          <SkeletonBlock className="h-10 w-36" />
        </div>
        <div className="rounded-lg grid grid-cols-1 gap-8 border border-sx-border bg-white p-6 lg:grid-cols-[1.05fr_0.95fr] lg:p-8 shadow-sm">
          <SkeletonBlock className="aspect-[4/3] w-full" />
          <div className="space-y-4">
            <SkeletonBlock className="h-4 w-40" />
            <SkeletonBlock className="h-9 w-3/4" />
            <SkeletonBlock className="h-8 w-36" />
            <SkeletonBlock className="h-24 w-full" />
            <SkeletonBlock className="h-12 w-full" />
          </div>
        </div>
      </PageFrame>
    )
  }

  if (!current) {
    return (
      <PageFrame>
        <EmptyState
          icon="search"
          title="Listing not found"
          description={detailError || 'This equipment listing may have been removed or is no longer available.'}
          action={
            <a
              href="#/shop"
              className="rounded-md inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-5 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
            >
              Back to Browse Equipment
            </a>
          }
        />
      </PageFrame>
    )
  }

  const saved = wishlistIds.includes(current.id)
  const isOwner = Boolean(user && current.sellerId && String(current.sellerId) === String(user._id))
  const canOrder = current.statusRaw === 'active' && current.quantity > 0 && !isOwner
  const clampedQty = Math.min(Math.max(1, Number(orderQty) || 1), Math.max(1, current.quantity))
  const computedOrderTotal = current.price * clampedQty

  const inputClass =
    'rounded-md mt-1.5 w-full border border-sx-border bg-white px-3 py-2.5 text-sm text-sx-ink outline-none placeholder:text-sx-subtle focus:border-sx-primary focus:ring-1 focus:ring-sx-primary'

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
    <PageFrame>
      {/* Breadcrumbs & Back link */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-sx-muted">
          <a href="#/" className="font-semibold hover:text-sx-primary-text-text">
            Home
          </a>
          <span aria-hidden="true">/</span>
          <a href="#/shop" className="font-semibold hover:text-sx-primary-text-text">
            Browse Equipment
          </a>
          {current.categorySlug && (
            <>
              <span aria-hidden="true">/</span>
              <a
                href={`#/shop?category=${encodeURIComponent(current.categorySlug)}`}
                className="font-semibold hover:text-sx-primary-text-text"
              >
                {current.category}
              </a>
            </>
          )}
          <span aria-hidden="true">/</span>
          <span className="max-w-[260px] truncate font-bold text-sx-ink">{current.name}</span>
        </nav>

        <a
          href="#/shop"
          className="rounded-md inline-flex h-10 items-center gap-1.5 border border-sx-border bg-white px-4 text-xs font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
        >
          <span aria-hidden="true">←</span>
          <span>Back to Browse Equipment</span>
        </a>
      </div>

      {detailError && (
        <div
          className="rounded-lg mb-5 flex flex-wrap items-center justify-between gap-3 border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
          role="alert"
        >
          <span>{detailError} Showing cached listing details.</span>
          <button
            type="button"
            onClick={retryLoad}
            className="rounded-md border border-amber-300 bg-white px-3 py-1 font-bold text-sx-ink"
          >
            Try again
          </button>
        </div>
      )}

      {/* Main 2-Column Product Showcase */}
      <section className="rounded-lg grid grid-cols-1 gap-8 border border-sx-border bg-white p-5 sm:p-7 lg:grid-cols-[1.05fr_0.95fr] lg:p-8 shadow-sm">
        {/* Left Column: Photo Gallery & Specs */}
        <div className="flex flex-col gap-5">
          <div
            className="rounded-lg relative grid aspect-[4/3] w-full place-items-center overflow-hidden border border-sx-border bg-sx-soft"
            style={{ backgroundColor: current.color }}
          >
            {!activeImage ? (
              <div className="flex flex-col items-center gap-3 text-sx-primary-text">
                <span className="rounded-md inline-flex h-24 w-24 items-center justify-center border border-sx-primary/20 bg-white">
                  <SportIcon name={current.sportIcon} size={48} />
                </span>
                <span className="text-xs font-bold uppercase tracking-widest text-sx-muted">
                  {current.category} · No photos uploaded
                </span>
              </div>
            ) : (
              <>
                <img
                  src={activeImage}
                  alt={current.name}
                  onClick={() => setZoomOpen(true)}
                  className="h-full w-full cursor-zoom-in object-cover"
                />
                <button
                  type="button"
                  aria-label="Zoom product photo"
                  onClick={() => setZoomOpen(true)}
                  className="rounded-md absolute left-3 top-3 inline-flex items-center gap-1.5 border border-white/50 bg-sx-ink/80 px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-sx-ink"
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
                  aria-label="Show previous product photo"
                  onClick={() => {
                    const idx = activeImageIndex < 0 ? 0 : activeImageIndex
                    setSelectedImageIndex((idx - 1 + galleryImages.length) % galleryImages.length)
                  }}
                  className="rounded-md absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center border border-white/40 bg-sx-ink/75 text-2xl leading-none text-white transition-colors hover:bg-sx-ink"
                >
                  <span aria-hidden="true">‹</span>
                </button>
                <button
                  type="button"
                  aria-label="Show next product photo"
                  onClick={() => {
                    const idx = activeImageIndex < 0 ? 0 : activeImageIndex
                    setSelectedImageIndex((idx + 1) % galleryImages.length)
                  }}
                  className="rounded-md absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center border border-white/40 bg-sx-ink/75 text-2xl leading-none text-white transition-colors hover:bg-sx-ink"
                >
                  <span aria-hidden="true">›</span>
                </button>
                <span className="rounded-full pointer-events-none absolute bottom-3 right-3 bg-sx-ink/80 px-2.5 py-1 text-[11px] font-bold text-white">
                  {Math.max(activeImageIndex + 1, 1)} / {galleryImages.length}
                </span>
              </>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Product photo thumbnails">
              {galleryImages.map((img, idx) => (
                <button
                  key={`${img.url}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImageIndex(idx)}
                  aria-label={`Show product photo ${idx + 1}`}
                  aria-pressed={activeImageIndex === idx}
                  className={`h-16 w-16 shrink-0 overflow-hidden border-2 bg-white p-0 ${
                    activeImageIndex === idx ? 'border-sx-primary' : 'border-sx-border hover:border-sx-ink'
                  }`}
                >
                  <img src={img.url} alt="" className="block h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Equipment Specs Table */}
          <div className="rounded-lg border border-sx-border bg-sx-canvas p-4">
            <p className="m-0 mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-sx-primary-text">
              Equipment Specifications
            </p>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-sx-muted">Sport</dt>
                <dd className="mt-0.5 font-bold text-sx-ink">{current.category}</dd>
              </div>
              <div>
                <dt className="text-sx-muted">Condition</dt>
                <dd className="mt-0.5 font-bold text-sx-ink">{current.condition}</dd>
              </div>
              <div>
                <dt className="text-sx-muted">Brand</dt>
                <dd className="mt-0.5 font-bold text-sx-ink">{current.brand || 'Unbranded'}</dd>
              </div>
              <div>
                <dt className="text-sx-muted">Quantity</dt>
                <dd className="mt-0.5 font-bold text-sx-ink">{current.quantity} available</dd>
              </div>
              <div>
                <dt className="text-sx-muted">Location</dt>
                <dd className="mt-0.5 font-bold text-sx-ink">{current.location}</dd>
              </div>
              <div>
                <dt className="text-sx-muted">Listed</dt>
                <dd className="mt-0.5 font-bold text-sx-ink">{formatDate(current.createdAt)}</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Right Column: Title, Price, Seller Trust Card, Order / Message */}
        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em]">
            <span className="rounded-md border border-sx-primary/25 bg-sx-primary-soft px-2.5 py-1 text-sx-primary-text-text">
              {current.category}
            </span>
            <span className="rounded-md border border-sx-border bg-sx-canvas px-2.5 py-1 text-sx-ink">
              {current.condition}
            </span>
            <span className="rounded-md border border-sx-border bg-white px-2.5 py-1 text-sx-muted">
              {current.status}
            </span>
            {current.aiMetadata?.suggestedCategory &&
              current.aiMetadata.suggestedCategory.toLowerCase() ===
                String(current.category || '').toLowerCase() && (
                <span className="rounded-md border border-sx-primary/25 bg-white px-2.5 py-1 text-sx-primary-text">
                  AI Category Match
                  {current.aiMetadata.classificationConfidence > 0
                    ? ` · ${Math.round(current.aiMetadata.classificationConfidence * 100)}%`
                    : ''}
                </span>
              )}
          </div>

          <h1 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight text-sx-ink md:text-4xl">
            {current.name}
          </h1>

          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-3 border-b border-sx-border pb-4">
            <div className="font-display text-3xl font-extrabold text-sx-ink">
              {formatPrice(current.price)}
            </div>
            {(current.viewsCount > 0 || current.wishlistCount > 0) && (
              <span className="text-xs font-medium text-sx-muted">
                {current.viewsCount} views · {current.wishlistCount} saved
              </span>
            )}
          </div>

          {priceAssessment && activePriceEstimate && (
            <div
              className="mt-4 rounded-xl border border-sx-border bg-sx-canvas p-3.5"
              aria-label="Market price check"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-sx-primary-text">
                  SportX Market Price Check
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${priceAssessment.badgeClasses}`}
                >
                  {priceAssessment.label}
                </span>
              </div>
              <p className="mt-1.5 text-xs font-semibold text-sx-ink">{priceAssessment.summary}</p>
              <div className="mt-2.5">
                <div className="relative h-1.5 w-full rounded-full bg-sx-border" aria-hidden="true">
                  <div
                    className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-sx-primary shadow-sm"
                    style={{ left: `${priceAssessment.markerPercent}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] font-medium text-sx-subtle">
                  <span>{formatPrice(activePriceEstimate.minPrice)}</span>
                  <span>Median {formatPrice(activePriceEstimate.suggestedPrice)}</span>
                  <span>{formatPrice(activePriceEstimate.maxPrice)}</span>
                </div>
              </div>
              {activePriceEstimate.basis && (
                <p className="mt-1.5 text-[11px] text-sx-muted">{activePriceEstimate.basis}</p>
              )}
            </div>
          )}

          {feedback.text && (
            <p
              className={`mt-4 border-l-2 px-3.5 py-2.5 text-xs font-semibold leading-relaxed ${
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
              <div className="mt-5">
                <h2 className="m-0 text-xs font-bold uppercase tracking-[0.12em] text-sx-primary-text">
                  Description &amp; Condition Notes
                </h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-sx-muted">
                  {current.description ||
                    `Quality ${current.condition.toLowerCase()} gear from ${current.brand}.`}
                </p>
                {CONDITION_GUIDES[current.conditionRaw] && (
                  <p className="mt-2.5 border-l-2 border-sx-border pl-3 text-xs text-sx-subtle">
                    <strong className="text-sx-ink">{current.condition}:</strong>{' '}
                    {CONDITION_GUIDES[current.conditionRaw]}
                  </p>
                )}
              </div>

              {/* Seller Card */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sx-border bg-sx-canvas p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sx-ink font-display text-xs font-extrabold text-sx-lime"
                    aria-hidden="true"
                  >
                    {getInitials(current.seller)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-sm">
                      {current.sellerId ? (
                        <a
                          href={`#/sellers/${current.sellerId}`}
                          className="truncate font-bold text-sx-ink transition-colors hover:text-sx-primary-text-text"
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
                      <a href="#/trust-safety" className="font-semibold text-sx-primary-text transition-colors hover:text-sx-ink">
                        Safety tips
                      </a>
                    </p>
                  </div>
                </div>
                {current.sellerId && (
                  <a
                    href={`#/sellers/${current.sellerId}`}
                    className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-sx-border bg-white px-3 text-xs font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
                  >
                    <span>Visit Storefront</span>
                    <Icon name="arrowUpRight" size={13} />
                  </a>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-6 flex flex-wrap gap-2.5">
                {canOrder && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) return onRequireAuth()
                      setOrderQty(1)
                      setActivePanel('order')
                    }}
                    className="inline-flex h-12 flex-1 items-center justify-center rounded-xl border border-sx-primary bg-sx-primary px-5 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
                  >
                    Place order
                  </button>
                )}
                {!isOwner && (
                  <button
                    type="button"
                    onClick={() => onMessage(current)}
                    className={
                      canOrder
                        ? 'inline-flex h-12 items-center justify-center rounded-xl border border-sx-border bg-white px-5 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text'
                        : 'inline-flex h-12 flex-1 items-center justify-center rounded-xl border border-sx-primary bg-sx-primary px-5 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover'
                    }
                  >
                    Message seller
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleSave(current.id)}
                  className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border border-sx-border bg-white px-4 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
                >
                  <Icon
                    name="heart"
                    size={16}
                    className={saved ? 'fill-sx-danger text-sx-danger' : ''}
                  />
                  <span>{saved ? 'Saved' : 'Save'}</span>
                </button>
                <button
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
                  className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border border-sx-border bg-white px-4 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
                >
                  <Icon name={copiedLink ? 'check' : 'share'} size={15} />
                  <span>{copiedLink ? 'Copied link' : 'Share'}</span>
                </button>
              </div>

              {/* Handover Guidance */}
              <div className="mt-6 rounded-2xl border border-sx-border bg-sx-surface p-4 text-xs text-sx-muted">
                <p className="m-0 font-bold text-sx-ink">Direct Player-to-Player Exchange</p>
                <ul className="mt-2 space-y-1 pl-4">
                  <li>Confirm specs, sizing, and meetup point via SportX Messages first.</li>
                  <li>Choose In-Person Meetup Cash or Cash on Delivery when arranging your order.</li>
                  <li>Inspect the equipment carefully before finalizing payment.</li>
                </ul>
              </div>

              {!isOwner && (
                <button
                  type="button"
                  onClick={() => {
                    if (!user) return onRequireAuth()
                    setActivePanel('report')
                  }}
                  className="mt-4 inline-flex items-center self-start rounded-xl border border-sx-border bg-white px-3.5 py-2 text-xs font-semibold text-sx-muted transition-colors hover:border-sx-danger hover:text-sx-danger"
                >
                  Report this listing
                </button>
              )}
            </>
          )}

          {activePanel === 'order' && (
            <form className="mt-5 flex flex-col gap-3.5" onSubmit={handleOrderSubmit}>
              <h2 className="m-0 font-display text-lg font-bold text-sx-ink">Arrange Your Order</h2>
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
                  type="submit"
                  disabled={submitting}
                  className="rounded-md inline-flex h-11 flex-1 items-center justify-center border border-sx-primary bg-sx-primary px-4 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover disabled:opacity-50"
                >
                  {submitting ? 'Placing order...' : `Confirm order · ${formatPrice(computedOrderTotal)}`}
                </button>
                <button
                  type="button"
                  onClick={() => setActivePanel('details')}
                  className="rounded-md inline-flex h-11 items-center justify-center border border-sx-border bg-white px-4 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
                >
                  Back
                </button>
              </div>
            </form>
          )}

          {activePanel === 'report' && (
            <form className="mt-5 flex flex-col gap-3.5" onSubmit={handleReportSubmit}>
              <h2 className="m-0 font-display text-lg font-bold text-sx-ink">Report Listing</h2>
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
                  type="submit"
                  disabled={submitting}
                  className="rounded-md inline-flex h-11 items-center justify-center border border-sx-danger bg-sx-danger px-4 text-sm font-bold text-white transition-colors hover:opacity-90 disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Submit report'}
                </button>
                <button
                  type="button"
                  onClick={() => setActivePanel('details')}
                  className="rounded-md inline-flex h-11 items-center justify-center border border-sx-border bg-white px-4 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* Product Reviews Section */}
      <section className="rounded-lg mt-10 border border-sx-border bg-white p-6 md:p-8 shadow-sm" aria-label="Product reviews">
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-sx-border pb-3">
          <div>
            <p className="m-0 text-[11px] font-bold uppercase tracking-[0.14em] text-sx-primary-text">
              Community Feedback
            </p>
            <h2 className="m-0 mt-0.5 font-display text-xl font-extrabold text-sx-ink">
              Buyer Reviews
            </h2>
          </div>
          {reviews.length > 0 && (
            <span className="text-xs font-semibold text-sx-muted">{reviews.length} shown</span>
          )}
        </div>

        {loading ? (
          <div className="space-y-2 py-2" role="status" aria-label="Loading reviews">
            <SkeletonBlock className="h-4 w-1/3" />
            <SkeletonBlock className="h-4 w-2/3" />
          </div>
        ) : reviewsError ? (
          <div className="rounded-lg flex items-center justify-between gap-3 border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900" role="alert">
            <span>{reviewsError}</span>
            <button type="button" onClick={retryLoad} className="rounded-md border border-amber-300 bg-white px-3 py-1 font-bold text-sx-ink">
              Retry
            </button>
          </div>
        ) : reviews.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {reviews.map((rev) => (
              <article key={rev._id} className="rounded-lg border border-sx-border bg-sx-canvas p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-sm text-sx-ink">{rev.reviewerId?.fullName || 'Verified Buyer'}</strong>
                  <span className="font-bold text-amber-600">
                    {rev.rating}/5 ★ · <span className="font-normal text-sx-muted">{formatDate(rev.createdAt)}</span>
                  </span>
                </div>
                {rev.comment && <p className="mt-2 leading-relaxed text-sx-muted">{rev.comment}</p>}
              </article>
            ))}
          </div>
        ) : (
          <p className="m-0 text-sm text-sx-muted">No product reviews yet.</p>
        )}
      </section>

      {/* Similar Equipment Grid */}
      {loading && similarProducts.length === 0 ? (
        <section className="mt-10" aria-label="Loading similar equipment">
          <ProductGridSkeleton count={3} label="Loading similar gear" />
        </section>
      ) : similarProducts.length > 0 ? (
        <section className="mt-10" aria-label="Similar equipment">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="sx-eyebrow">AI Similarity · Compare Options</p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-sx-ink">
                Similar gear to compare
              </h2>
            </div>
            {current.categorySlug && (
              <a
                href={`#/shop?category=${encodeURIComponent(current.categorySlug)}`}
                className="sx-text-link"
              >
                <span>View all in {current.category}</span>
                <Icon name="arrowRight" size={15} />
              </a>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {similarProducts.map((sim) => (
              <div key={sim.id} className="flex flex-col gap-2">
                {sim.recommendationReason && (
                  <span className="rounded-full inline-flex w-fit items-center border border-sx-border bg-white px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-sx-primary-text">
                    {sim.recommendationReason}
                  </span>
                )}
                <ProductCard
                  product={sim}
                  saved={wishlistIds.includes(sim.id)}
                  onToggleSave={onToggleSave}
                  onSelect={(item) => onSelectProduct?.(item)}
                />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Lightbox Zoom */}
      {zoomOpen && activeImage && (
        <div
          className="rounded-lg fixed inset-0 z-50 grid place-items-center bg-sx-ink/90 p-5"
          role="dialog"
          aria-modal="true"
          aria-label={`${current.name} full photo`}
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            aria-label="Close zoomed photo"
            onClick={() => setZoomOpen(false)}
            className="rounded-md fixed right-5 top-5 inline-flex h-10 w-10 items-center justify-center border border-white/30 bg-white/10 text-white hover:bg-white hover:text-sx-ink"
          >
            <Icon name="close" size={20} />
          </button>
          <img
            src={activeImage}
            alt={current.name}
            className="max-h-[86vh] max-w-[92vw] object-contain"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}
    </PageFrame>
  )
}
