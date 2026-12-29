import { useCallback, useEffect, useState } from 'react'
import { ordersApi, reviewsApi } from '../api'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { ReviewsSkeleton, TableSkeleton } from '../components/Skeletons'
import { formatDate } from '../utils/formatters'

export default function ReviewsPage({ user, onRequireAuth }) {
  const [completedOrders, setCompletedOrders] = useState([])
  const [reviewedOrderIds, setReviewedOrderIds] = useState([])
  const [receivedReviews, setReceivedReviews] = useState([])
  const [summary, setSummary] = useState({ ratingAvg: 0, ratingCount: 0 })
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [notice, setNotice] = useState({ type: '', text: '' })

  const loadData = useCallback(async () => {
    if (!user) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [ordersRes, reviewsRes] = await Promise.all([
        ordersApi.list({ status: 'completed', limit: 50 }),
        reviewsApi.getForUser(user._id, { limit: 50 }),
      ])
      setCompletedOrders(ordersRes?.data?.orders || [])
      setReceivedReviews(reviewsRes?.data?.reviews || [])
      setSummary(
        reviewsRes?.data?.summary || {
          ratingAvg: user.ratingAvg || 0,
          ratingCount: user.ratingCount || 0,
        },
      )
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not load reviews.' })
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) loadData()
    })
    return () => {
      cancelled = true
    }
  }, [loadData])

  if (!user) {
    return (
      <PageFrame>
        <EmptyState
          icon="star"
          title="Sign in to view & submit reviews"
          description="Verified reviews unlock after completing an order on SportX."
          action={
            <button
              type="button"
              className="rounded-md inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-6 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
              onClick={onRequireAuth}
            >
              Sign in
            </button>
          }
        />
      </PageFrame>
    )
  }

  const submitReview = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const orderId = String(formData.get('orderId') || '')
    if (!orderId) {
      setNotice({ type: 'error', text: 'Select a completed order to review.' })
      return
    }

    setSubmitting(true)
    setNotice({ type: '', text: '' })

    try {
      await reviewsApi.create({
        orderId,
        rating: Number(formData.get('rating') || 5),
        comment: String(formData.get('comment') || '').trim(),
      })
      setReviewedOrderIds((prev) => (prev.includes(orderId) ? prev : [...prev, orderId]))
      event.currentTarget.reset()
      setNotice({ type: 'success', text: 'Verified review submitted successfully!' })
      await loadData()
    } catch (err) {
      if (err?.status === 409) {
        setReviewedOrderIds((prev) => (prev.includes(orderId) ? prev : [...prev, orderId]))
        setNotice({
          type: 'success',
          text: err.message || 'You have already submitted a review for this order.',
        })
      } else {
        setNotice({ type: 'error', text: err.message || 'Could not submit review.' })
      }
    } finally {
      setSubmitting(false)
    }
  }

  const eligibleOrders = completedOrders.filter((o) => !reviewedOrderIds.includes(o._id))
  const inputClass =
    'rounded-md mt-2 w-full border border-sx-border bg-white px-3.5 py-2.5 text-sm text-sx-ink outline-none placeholder:text-sx-subtle focus:border-sx-primary focus:ring-1 focus:ring-sx-primary'

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Community trust"
        title="Ratings & reviews"
        description="Submit verified reviews tied to completed orders and view feedback you have received."
      />

      {loading ? (
        <ReviewsSkeleton />
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[0.85fr_1.15fr]">
          <section className="rounded-lg overflow-hidden border border-sx-border bg-white shadow-sm">
            <div className="border-b border-sx-border px-5 py-4 md:px-6">
              <h2 className="m-0 font-display text-lg font-bold text-sx-ink">
                Leave a verified review
              </h2>
              <p className="mt-1 text-xs text-sx-muted">
                Select one of your completed orders below.
              </p>
            </div>

            {eligibleOrders.length ? (
              <form className="flex flex-col gap-4 p-5 md:p-6" onSubmit={submitReview}>
                <label className="block text-xs font-bold text-sx-ink">
                  Completed order
                  <select className={inputClass} name="orderId" required defaultValue={eligibleOrders[0]._id}>
                    {eligibleOrders.map((order) => {
                      const isBuyer =
                        String(order.buyerId?._id || order.buyerId) === String(user._id)
                      const other = isBuyer
                        ? order.sellerId?.fullName || 'Seller'
                        : order.buyerId?.fullName || 'Buyer'
                      return (
                        <option key={order._id} value={order._id}>
                          {order.orderNumber} · {order.productSnapshot?.title} (with {other})
                        </option>
                      )
                    })}
                  </select>
                </label>

                <label className="block text-xs font-bold text-sx-ink">
                  Rating
                  <select className={inputClass} name="rating" defaultValue="5">
                    <option value="5">5 / 5 · Excellent</option>
                    <option value="4">4 / 5 · Good</option>
                    <option value="3">3 / 5 · Okay</option>
                    <option value="2">2 / 5 · Poor</option>
                    <option value="1">1 / 5 · Very poor</option>
                  </select>
                </label>

                <label className="block text-xs font-bold text-sx-ink">
                  Your review
                  <textarea
                    className={`${inputClass} resize-y`}
                    name="comment"
                    rows={4}
                    maxLength={1000}
                    placeholder="Describe the communication, item condition, and handover."
                  />
                </label>

                <button
                  className="rounded-md inline-flex h-11 w-full items-center justify-center border border-sx-primary bg-sx-primary px-5 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover disabled:opacity-50"
                  type="submit"
                  disabled={submitting}
                >
                  {submitting ? 'Submitting...' : 'Submit verified review'}
                </button>

                {notice.text && (
                  <p
                    className={`border-l-2 px-4 py-3 text-sm font-medium ${
                      notice.type === 'success'
                        ? 'border-sx-primary bg-sx-primary-soft text-sx-primary-text-text'
                        : 'border-sx-danger bg-red-50 text-sx-danger'
                    }`}
                    role="status"
                  >
                    {notice.text}
                  </p>
                )}
              </form>
            ) : (
              <div className="p-5">
                <EmptyState
                  icon="bag"
                  title="No completed orders yet"
                  description="Once an order is marked Completed, it will appear here so you can submit a verified review."
                  action={
                    <a
                      className="rounded-md inline-flex h-10 items-center justify-center border border-sx-border bg-white px-5 text-xs font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
                      href="#/orders"
                    >
                      View orders
                    </a>
                  }
                />
              </div>
            )}
          </section>

          <section className="rounded-lg overflow-hidden border border-sx-border bg-white shadow-sm">
            <div className="border-b border-sx-border px-5 py-4 md:px-6">
              <h2 className="m-0 font-display text-lg font-bold text-sx-ink">Reviews about you</h2>
              <p className="mt-1 text-xs text-sx-muted">
                {summary.ratingCount
                  ? `Average ${Number(summary.ratingAvg || 0).toFixed(1)} / 5 across ${summary.ratingCount} review${summary.ratingCount === 1 ? '' : 's'}`
                  : 'No reviews received yet'}
              </p>
            </div>

            {loading ? (
              <div className="p-5">
                <TableSkeleton rows={3} cols={2} label="Loading reviews" />
              </div>
            ) : receivedReviews.length ? (
              <div className="divide-y divide-sx-border px-5 md:px-6">
                {receivedReviews.map((review) => (
                  <article className="py-5" key={review._id}>
                    <div className="flex items-center justify-between gap-3">
                      <strong className="text-sm font-bold text-sx-ink">
                        {review.reviewerId?.fullName || 'SportX Member'}
                      </strong>
                      <time className="text-xs text-sx-subtle">{formatDate(review.createdAt)}</time>
                    </div>
                    <div
                      className="mt-2 flex items-center gap-1"
                      aria-label={`${review.rating} out of 5 stars`}
                    >
                      {Array.from({ length: 5 }, (_, index) => (
                        <Icon
                          key={index}
                          className={
                            index < review.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-sx-border'
                          }
                          name="star"
                          size={14}
                        />
                      ))}
                    </div>
                    {review.comment && (
                      <p className="mt-2.5 text-sm leading-6 text-sx-muted">{review.comment}</p>
                    )}
                    <small className="mt-2 block text-[11px] font-medium text-sx-subtle">
                      {review.productId?.title || 'Completed SportX transaction'}
                    </small>
                  </article>
                ))}
              </div>
            ) : (
              <div className="p-5">
                <EmptyState
                  icon="star"
                  title="No reviews received yet"
                  description="Ratings left by buyers and sellers after completed orders will appear here."
                />
              </div>
            )}
          </section>
        </div>
      )}
    </PageFrame>
  )
}
