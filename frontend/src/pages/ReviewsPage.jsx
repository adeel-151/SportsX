import { useState } from 'react'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'

export default function ReviewsPage({ reviews, onAddReview }) {
  const [notice, setNotice] = useState('')

  const submitReview = (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    onAddReview({
      id: Date.now(),
      reviewer: 'You',
      seller: formData.get('seller').trim(),
      rating: Number(formData.get('rating')),
      item: formData.get('item').trim(),
      comment: formData.get('comment').trim(),
      date: new Intl.DateTimeFormat('en', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date()),
    })
    event.currentTarget.reset()
    setNotice('Your review has been added to this demo session.')
  }

  return (
    <PageFrame>
      <PageHeader eyebrow="Community trust" title="Ratings & reviews" description="Share a fair, useful review after a completed marketplace handover." />
      <div className="review-layout">
        <section className="panel review-form-panel">
          <div className="panel-heading"><div><h2>Leave a review</h2><p>Reviews should reflect a genuine completed transaction.</p></div></div>
          <form className="listing-form" onSubmit={submitReview}>
            <label>Seller name<input required name="seller" placeholder="Who did you transact with?" /></label>
            <div className="form-row">
              <label>Item<input required name="item" placeholder="Item name" /></label>
              <label>Rating<select name="rating" defaultValue="5"><option value="5">5 / 5 · Excellent</option><option value="4">4 / 5 · Good</option><option value="3">3 / 5 · Okay</option><option value="2">2 / 5 · Poor</option><option value="1">1 / 5 · Very poor</option></select></label>
            </div>
            <label>Your review<textarea required name="comment" rows="4" maxLength="500" placeholder="Describe the communication, item condition, and handover." /></label>
            <button className="primary-action full-width" type="submit">Submit review</button>
            {notice && <p className="form-notice success-notice" role="status">{notice}</p>}
          </form>
        </section>
        <section className="panel review-list-panel">
          <div className="panel-heading"><div><h2>Recent reviews</h2><p>Reviews from the SportX community</p></div></div>
          {reviews.length ? <div className="review-list">{reviews.map((review) => <article className="review-card" key={review.id}>
            <div className="review-topline"><strong>{review.reviewer}</strong><time>{review.date}</time></div>
            <div className="review-rating" aria-label={`${review.rating} out of 5 stars`}>{Array.from({ length: 5 }, (_, index) => <Icon key={index} className={index < review.rating ? 'rated' : ''} name="star" size={14} />)}</div>
            <p>{review.comment}</p><small>{review.item} · Seller: {review.seller}</small>
          </article>)}</div> : <EmptyState icon="star" title="No reviews yet" description="Completed transactions can be reviewed here." />}
        </section>
      </div>
      <p className="demo-disclaimer">Demo only: reviews are not verified or published to a live marketplace.</p>
    </PageFrame>
  )
}
