import { useCallback, useEffect, useState } from 'react'
import { ordersApi } from '../api'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { OrderDetailSkeleton } from '../components/Skeletons'
import { formatDate, formatPrice, formatTime, getStatusLabel, resolveMediaUrl } from '../utils/formatters'

function getPaymentLabel(method) {
  return method === 'cod' ? 'Cash on delivery' : 'Cash at meetup'
}

export default function OrderDetailPage({ user, orderId, onRequireAuth }) {
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadOrder = useCallback(async () => {
    if (!user || !orderId) {
      setLoading(false)
      return false
    }
    setLoading(true)
    setError('')
    try {
      const res = await ordersApi.getById(orderId)
      const loadedOrder = res?.data?.order || null
      setOrder(loadedOrder)
      if (!loadedOrder) {
        setError('This order was not found.')
        return false
      }
      return true
    } catch (err) {
      setError(err.message || 'Could not load this order.')
      return false
    } finally {
      setLoading(false)
    }
  }, [orderId, user])

  useEffect(() => {
    loadOrder()
  }, [loadOrder])

  if (!user) {
    return (
      <PageFrame>
        <EmptyState
          icon="bag"
          title="Sign in to view this order"
          description="Order details are only available to the buyer, seller, or an administrator."
          action={
            <button type="button" className="primary-action page-action" onClick={onRequireAuth}>
              Sign in
            </button>
          }
        />
      </PageFrame>
    )
  }

  const updateStatus = async (nextStatus) => {
    if (!order || updating) return
    if (
      nextStatus === 'cancelled' &&
      typeof window !== 'undefined' &&
      typeof window.confirm === 'function' &&
      !window.confirm('Cancel this order? The listing stock will be restored where applicable.')
    ) {
      return
    }
    setUpdating(true)
    setError('')
    setNotice('')
    try {
      await ordersApi.updateStatus(order._id, nextStatus)
      const refreshed = await loadOrder()
      setNotice(
        refreshed
          ? `Order updated to ${getStatusLabel(nextStatus)}.`
          : 'Order was updated, but its latest details could not be refreshed. Try reloading.',
      )
    } catch (err) {
      setError(err.message || 'Could not update this order.')
    } finally {
      setUpdating(false)
    }
  }

  if (loading) {
    return (
      <PageFrame className="narrow-page">
        <PageHeader eyebrow="Order details" title="Order" description="Fetching the latest order information..." />
        <OrderDetailSkeleton />
      </PageFrame>
    )
  }

  if (error && !order) {
    return (
      <PageFrame className="narrow-page">
        <PageHeader eyebrow="Order details" title="Order unavailable" />
        <div className="info-banner" role="alert">
          <strong>Could not open this order</strong>
          <span>{error}</span>
          <button type="button" className="quiet-button" onClick={loadOrder}>
            Try again
          </button>
        </div>
        <a className="secondary-action page-action order-back-link" href="#/orders">
          Back to orders
        </a>
      </PageFrame>
    )
  }

  if (!order) {
    return (
      <PageFrame className="narrow-page">
        <EmptyState
          icon="bag"
          title="Order not found"
          description="This order may no longer be available."
          action={<a className="secondary-action page-action" href="#/orders">Back to orders</a>}
        />
      </PageFrame>
    )
  }

  const isBuyer = String(order.buyerId?._id || order.buyerId) === String(user._id)
  const isSeller = String(order.sellerId?._id || order.sellerId) === String(user._id)
  const canManage = isBuyer || isSeller || user.role === 'admin'
  const counterpart = isBuyer ? order.sellerId : order.buyerId
  const timeline = order.statusHistory?.length
    ? order.statusHistory
    : [{ status: order.orderStatus, changedAt: order.createdAt, note: 'Current order status' }]
  const canCancel = canManage && ['pending', 'confirmed'].includes(order.orderStatus)

  return (
    <PageFrame className="narrow-page">
      <PageHeader
        eyebrow="Order details"
        title={order.orderNumber}
        description="Review the order status, item, participants, and agreed handover information."
        action={
          <a className="secondary-action page-action" href="#/orders">
            Back to orders
          </a>
        }
      />

      {error && (
        <div className="form-notice" role="alert">
          {error}
          <button type="button" className="quiet-button" onClick={loadOrder}>Reload order</button>
        </div>
      )}
      {notice && <p className="form-notice success-notice" role="status">{notice}</p>}

      <section className="panel order-summary-panel">
        <div className="order-summary-heading">
          <div>
            <span className={`status-pill ${order.orderStatus}`}>
              {getStatusLabel(order.orderStatus)}
            </span>
            <p>Placed {formatDate(order.createdAt)}</p>
          </div>
          <strong>{formatPrice(order.totalAmount)}</strong>
        </div>
        <div className="order-item-summary">
          {order.productSnapshot?.imageUrl ? (
            <img src={resolveMediaUrl(order.productSnapshot.imageUrl)} alt="" />
          ) : (
            <span className="order-item-placeholder"><Icon name="bag" size={24} /></span>
          )}
          <div>
            <span className="eyebrow">Item · Qty {order.quantity}</span>
            <h2>{order.productSnapshot?.title || 'Sports equipment'}</h2>
            <p>
              {[order.productSnapshot?.brand, order.productSnapshot?.condition]
                .filter(Boolean)
                .join(' · ') || 'Product details recorded at purchase'}
            </p>
            <strong>{formatPrice(order.productSnapshot?.price)}</strong>
          </div>
        </div>
      </section>

      <section className="panel order-timeline-panel">
        <div className="panel-heading">
          <div>
            <h2>Status timeline</h2>
            <p>Updates recorded by SportX for this order.</p>
          </div>
        </div>
        <ol className="order-timeline">
          {timeline.map((entry, index) => (
            <li key={`${entry.status}-${entry.changedAt || index}`}>
              <span className={`order-timeline-marker ${entry.status}`} aria-hidden="true">
                <Icon name={entry.status === 'completed' ? 'check' : 'bag'} size={15} />
              </span>
              <div>
                <strong>{getStatusLabel(entry.status)}</strong>
                <time>
                  {formatDate(entry.changedAt)}
                  {entry.changedAt && ` · ${formatTime(entry.changedAt)}`}
                </time>
                {entry.note && <p>{entry.note}</p>}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="panel order-handover-panel">
        <div className="panel-heading">
          <div>
            <h2>Handover details</h2>
            <p>Confirm any changes with the other participant through SportX messages.</p>
          </div>
        </div>
        <dl className="order-detail-list">
          <div>
            <dt>{isBuyer ? 'Seller' : 'Buyer'}</dt>
            <dd>{counterpart?.fullName || 'SportX member'}</dd>
          </div>
          <div>
            <dt>Payment arrangement</dt>
            <dd>{getPaymentLabel(order.paymentMethod)}</dd>
          </div>
          <div>
            <dt>Recipient</dt>
            <dd>{order.shippingAddress?.fullName}</dd>
          </div>
          <div>
            <dt>Contact phone</dt>
            <dd>{order.shippingAddress?.phone}</dd>
          </div>
          <div>
            <dt>City</dt>
            <dd>{order.shippingAddress?.city}</dd>
          </div>
          <div>
            <dt>Address / meetup spot</dt>
            <dd>{order.shippingAddress?.addressLine}</dd>
          </div>
          {order.shippingAddress?.notes && (
            <div>
              <dt>Notes</dt>
              <dd>{order.shippingAddress.notes}</dd>
            </div>
          )}
        </dl>
        <p className="order-safety-note">
          SportX records the order and chosen payment arrangement; it does not process or hold
          payment for this order. Inspect the item and agree the handover directly before paying.
        </p>
      </section>

      {canManage && (
        <section className="order-actions">
          {order.orderStatus === 'pending' && (isSeller || user.role === 'admin') && (
            <button
              type="button"
              className="primary-action"
              disabled={updating}
              onClick={() => updateStatus('confirmed')}
            >
              {updating ? 'Updating...' : 'Confirm order'}
            </button>
          )}
          {order.orderStatus === 'confirmed' && (
            <button
              type="button"
              className="primary-action"
              disabled={updating}
              onClick={() => updateStatus('completed')}
            >
              {updating ? 'Updating...' : 'Mark handover complete'}
            </button>
          )}
          {canCancel && (
            <button
              type="button"
              className="quiet-button danger-button"
              disabled={updating}
              onClick={() => updateStatus('cancelled')}
            >
              Cancel order
            </button>
          )}
          {order.orderStatus === 'completed' && (
            <a className="secondary-action page-action" href="#/reviews">Leave a review</a>
          )}
        </section>
      )}
    </PageFrame>
  )
}
