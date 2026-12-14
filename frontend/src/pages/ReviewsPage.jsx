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
      setSummary(reviewsRes?.data?.summary || { ratingAvg: user.ratingAvg || 0, ratingCount: user.ratingCount || 0 })
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not load reviews.' })
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    loadData()
  }, [loadData])

  if (!user) {
    return (
      <PageFrame>
        <EmptyState
          icon="star"
          title="Sign in to view & submit reviews"
          description="Verified reviews unlock after completing an order on SportX."
          action={
            <button className="primary-action page-action" onClick={onRequireAuth}>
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
        // Backend already recorded a review for this order: reflect it instead of failing.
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
      <div className="review-layout">
        <section className="panel review-form-panel">
          <div className="panel-heading">
            <div>
              <h2>Leave a verified review</h2>
              <p>Select one of your completed orders below.</p>
            </div>
          </div>

          {completedOrders.filter((o) => !reviewedOrderIds.includes(o._id)).length ? (
            <form className="listing-form" onSubmit={submitReview}>
              <label>
                Completed order
                <select
                  name="orderId"
                  required
                  defaultValue={completedOrders.filter((o) => !reviewedOrderIds.includes(o._id))[0]._id}
                >
                  {completedOrders
                    .filter((o) => !reviewedOrderIds.includes(o._id))
                    .map((order) => {
                    const isBuyer = String(order.buyerId?._id || order.buyerId) === String(user._id)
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

              <label>
                Rating
                <select name="rating" defaultValue="5">
                  <option value="5">5 / 5 · Excellent</option>
                  <option value="4">4 / 5 · Good</option>
                  <option value="3">3 / 5 · Okay</option>
                  <option value="2">2 / 5 · Poor</option>
                  <option value="1">1 / 5 · Very poor</option>
                </select>
              </label>

              <label>
                Your review
                <textarea
                  name="comment"
                  rows={4}
                  maxLength={1000}
                  placeholder="Describe the communication, item condition, and handover."
                />
              </label>

              <button className="primary-action full-width" type="submit" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit verified review'}
              </button>

              {notice.text && (
                <p
                  className={`form-notice ${notice.type === 'success' ? 'success-notice' : ''}`}
                  role="status"
                  style={notice.type === 'error' ? { color: '#b42318' } : undefined}
                >
                  {notice.text}
                </p>
              )}
            </form>
          ) : (
            <EmptyState
              icon="bag"
              title="No completed orders yet"
              description="Once an order is marked Completed, it will appear here so you can submit a verified review."
              action={
                <a className="secondary-action page-action" href="#/orders">
                  View orders
                </a>
              }
            />
          )}
        </section>

        <section className="panel review-list-panel">
          <div className="panel-heading">
            <div>
              <h2>Reviews about you</h2>
              <p>
                {summary.ratingCount
                  ? `Average ${Number(summary.ratingAvg || 0).toFixed(1)} / 5 across ${summary.ratingCount} review${summary.ratingCount === 1 ? '' : 's'}`
                  : 'No reviews received yet'}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="p-5">
              <TableSkeleton rows={3} cols={2} label="Loading reviews" />
            </div>
          ) : receivedReviews.length ? (
            <div className="review-list">
              {receivedReviews.map((review) => (
                <article className="review-card" key={review._id}>
                  <div className="review-topline">
                    <strong>{review.reviewerId?.fullName || 'SportX Member'}</strong>
                    <time>{formatDate(review.createdAt)}</time>
                  </div>
                  <div className="review-rating" aria-label={`${review.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }, (_, index) => (
                      <Icon
                        key={index}
                        className={index < review.rating ? 'rated' : ''}
                        name="star"
                        size={14}
                      />
                    ))}
                  </div>
                  {review.comment && <p>{review.comment}</p>}
                  <small>{review.productId?.title || 'Completed SportX transaction'}</small>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon="star"
              title="No reviews received yet"
              description="Ratings left by buyers and sellers after completed orders will appear here."
            />
          )}
        </section>
      </div>
      )}
    </PageFrame>
  )
}
