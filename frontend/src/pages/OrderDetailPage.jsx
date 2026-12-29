import { useCallback, useEffect, useState } from 'react'
import { ordersApi } from '../api'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { OrderDetailSkeleton } from '../components/Skeletons'
import {
  formatDate,
  formatPrice,
  formatTime,
  getStatusBadgeClasses,
  getStatusLabel,
  resolveMediaUrl,
} from '../utils/formatters'

function getPaymentLabel(method) {
  return method === 'cod' ? 'Cash on delivery' : 'Cash at meetup'
}

export default function OrderDetailPage({ user, orderId, liveRefreshKey = 0, onRequireAuth }) {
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
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) loadOrder()
    })
    return () => {
      cancelled = true
    }
  }, [loadOrder, liveRefreshKey])

  if (!user) {
    return (
      <PageFrame>
        <EmptyState
          icon="bag"
          title="Sign in to view this order"
          description="Order details are only available to the buyer, seller, or an administrator."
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
      <PageFrame narrow>
        <PageHeader
          eyebrow="Order details"
          title="Order"
          description="Fetching the latest order information..."
        />
        <OrderDetailSkeleton />
      </PageFrame>
    )
  }

  if (error && !order) {
    return (
      <PageFrame narrow>
        <PageHeader eyebrow="Order details" title="Order unavailable" />
        <div
          className="rounded-lg mb-4 flex flex-wrap items-center justify-between gap-3 border-l-2 border-sx-danger bg-red-50 px-4 py-3 text-sm text-sx-danger"
          role="alert"
        >
          <div>
            <strong className="block font-bold">Could not open this order</strong>
            <span>{error}</span>
          </div>
          <button
            type="button"
            className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-sx-ink hover:border-sx-ink"
            onClick={loadOrder}
          >
            Try again
          </button>
        </div>
        <a
          className="rounded-md inline-flex h-11 items-center justify-center border border-sx-border bg-white px-5 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
          href="#/orders"
        >
          Back to orders
        </a>
      </PageFrame>
    )
  }

  if (!order) {
    return (
      <PageFrame narrow>
        <EmptyState
          icon="bag"
          title="Order not found"
          description="This order may no longer be available."
          action={
            <a
              className="rounded-md inline-flex h-11 items-center justify-center border border-sx-border bg-white px-5 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
              href="#/orders"
            >
              Back to orders
            </a>
          }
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
    <PageFrame narrow>
      <PageHeader
        eyebrow="Order details"
        title={order.orderNumber}
        description="Review the order status, item, participants, and agreed handover information."
        action={
          <a
            className="rounded-md inline-flex h-11 items-center justify-center border border-white/30 bg-white/10 px-5 text-sm font-bold text-white transition-colors hover:border-white hover:bg-white/20"
            href="#/orders"
          >
            Back to orders
          </a>
        }
      />

      {error && (
        <div
          className="rounded-lg mb-4 flex flex-wrap items-center justify-between gap-3 border-l-2 border-sx-danger bg-red-50 px-4 py-3 text-sm text-sx-danger"
          role="alert"
        >
          <span>{error}</span>
          <button
            type="button"
            className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-sx-ink"
            onClick={loadOrder}
          >
            Reload order
          </button>
        </div>
      )}
      {notice && (
        <p
          className="rounded-lg mb-4 border-l-2 border-sx-primary bg-sx-primary-soft px-4 py-3 text-sm font-medium text-sx-primary-text-text"
          role="status"
        >
          {notice}
        </p>
      )}

      <section className="rounded-md mb-5 border border-sx-border bg-white">
        <div className="rounded-lg flex flex-wrap items-start justify-between gap-4 border-b border-sx-border px-5 py-5 md:px-6">
          <div className="flex flex-col items-start gap-2">
            <span
              className={`inline-flex items-center border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${getStatusBadgeClasses(order.orderStatus)}`}
            >
              {getStatusLabel(order.orderStatus)}
            </span>
            <p className="m-0 text-xs text-sx-muted">Placed {formatDate(order.createdAt)}</p>
          </div>
          <strong className="font-display text-2xl font-extrabold text-sx-ink">
            {formatPrice(order.totalAmount)}
          </strong>
        </div>

        <div className="grid grid-cols-[76px_minmax(0,1fr)] items-center gap-4 px-5 py-5 sm:grid-cols-[96px_minmax(0,1fr)] md:px-6">
          {order.productSnapshot?.imageUrl ? (
            <img
              className="rounded-md h-[76px] w-[76px] border border-sx-border bg-sx-soft object-cover sm:h-24 sm:w-24"
              src={resolveMediaUrl(order.productSnapshot.imageUrl)}
              alt=""
            />
          ) : (
            <span className="rounded-md grid h-[76px] w-[76px] place-items-center border border-sx-border bg-sx-primary-soft text-sx-primary-text sm:h-24 sm:w-24">
              <Icon name="bag" size={24} />
            </span>
          )}
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-sx-primary-text">
              Item · Qty {order.quantity}
            </span>
            <h2 className="my-1 font-display text-lg font-bold text-sx-ink">
              {order.productSnapshot?.title || 'Sports equipment'}
            </h2>
            <p className="m-0 mb-1.5 text-xs text-sx-muted">
              {[order.productSnapshot?.brand, order.productSnapshot?.condition]
                .filter(Boolean)
                .join(' · ') || 'Product details recorded at purchase'}
            </p>
            <strong className="font-display text-sm font-bold text-sx-primary-text">
              {formatPrice(order.productSnapshot?.price)}
            </strong>
          </div>
        </div>
      </section>

      <section className="rounded-md mb-5 border border-sx-border bg-white">
        <div className="border-b border-sx-border px-5 py-4 md:px-6">
          <h2 className="m-0 font-display text-lg font-bold text-sx-ink">Status timeline</h2>
          <p className="mt-1 text-xs text-sx-muted">
            Updates recorded by SportX for this order.
          </p>
        </div>
        <ol className="m-0 grid list-none gap-0 px-5 py-5 md:px-6">
          {timeline.map((entry, index) => {
            const isCompleted = entry.status === 'completed' || entry.status === 'confirmed'
            const isCancelled = entry.status === 'cancelled'
            return (
              <li
                key={`${entry.status}-${entry.changedAt || index}`}
                className="relative grid min-h-[64px] grid-cols-[30px_minmax(0,1fr)] gap-3 pb-4 last:min-h-0 last:pb-0"
              >
                {index < timeline.length - 1 && (
                  <span
                    className="absolute bottom-0 left-[14px] top-7 w-px bg-sx-border"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`z-10 grid h-7 w-7 place-items-center border ${
                    isCompleted
                      ? 'border-sx-primary/30 bg-sx-primary-soft text-sx-primary-text'
                      : isCancelled
                        ? 'border-red-200 bg-red-50 text-sx-danger'
                        : 'border-sx-border bg-white text-sx-muted'
                  }`}
                  aria-hidden="true"
                >
                  <Icon name={entry.status === 'completed' ? 'check' : 'bag'} size={14} />
                </span>
                <div className="grid content-start gap-1 pt-0.5">
                  <strong className="text-sm font-bold text-sx-ink">
                    {getStatusLabel(entry.status)}
                  </strong>
                  <time className="text-xs text-sx-muted">
                    {formatDate(entry.changedAt)}
                    {entry.changedAt && ` · ${formatTime(entry.changedAt)}`}
                  </time>
                  {entry.note && (
                    <p className="m-0 mt-1 text-xs leading-5 text-sx-muted">{entry.note}</p>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </section>

      <section className="rounded-md mb-5 border border-sx-border bg-white">
        <div className="border-b border-sx-border px-5 py-4 md:px-6">
          <h2 className="m-0 font-display text-lg font-bold text-sx-ink">Handover details</h2>
          <p className="mt-1 text-xs text-sx-muted">
            Confirm any changes with the other participant through SportX messages.
          </p>
        </div>
        <dl className="m-0 grid grid-cols-1 gap-x-6 gap-y-4 px-5 py-5 sm:grid-cols-2 md:px-6">
          <div className="min-w-0">
            <dt className="mb-1 text-[11px] font-bold uppercase tracking-wider text-sx-subtle">
              {isBuyer ? 'Seller' : 'Buyer'}
            </dt>
            <dd className="m-0 break-words text-sm font-bold text-sx-ink">
              {counterpart?.fullName || 'SportX member'}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="mb-1 text-[11px] font-bold uppercase tracking-wider text-sx-subtle">
              Payment arrangement
            </dt>
            <dd className="m-0 break-words text-sm font-bold text-sx-ink">
              {getPaymentLabel(order.paymentMethod)}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="mb-1 text-[11px] font-bold uppercase tracking-wider text-sx-subtle">
              Recipient
            </dt>
            <dd className="m-0 break-words text-sm font-bold text-sx-ink">
              {order.shippingAddress?.fullName}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="mb-1 text-[11px] font-bold uppercase tracking-wider text-sx-subtle">
              Contact phone
            </dt>
            <dd className="m-0 break-words text-sm font-bold text-sx-ink">
              {order.shippingAddress?.phone}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="mb-1 text-[11px] font-bold uppercase tracking-wider text-sx-subtle">
              City
            </dt>
            <dd className="m-0 break-words text-sm font-bold text-sx-ink">
              {order.shippingAddress?.city}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="mb-1 text-[11px] font-bold uppercase tracking-wider text-sx-subtle">
              Address / meetup spot
            </dt>
            <dd className="m-0 break-words text-sm font-bold text-sx-ink">
              {order.shippingAddress?.addressLine}
            </dd>
          </div>
          {order.shippingAddress?.notes && (
            <div className="min-w-0 sm:col-span-2">
              <dt className="mb-1 text-[11px] font-bold uppercase tracking-wider text-sx-subtle">
                Notes
              </dt>
              <dd className="m-0 break-words text-sm font-bold text-sx-ink">
                {order.shippingAddress.notes}
              </dd>
            </div>
          )}
        </dl>
        <p className="rounded-lg mx-5 mb-5 border-l-2 border-sx-primary bg-sx-primary-soft px-4 py-3 text-xs leading-relaxed text-sx-ink md:mx-6">
          SportX records the order and chosen payment arrangement; it does not process or hold
          payment for this order. Inspect the item and agree the handover directly before paying.
        </p>
      </section>

      {canManage && (
        <section className="flex flex-wrap gap-3">
          {order.orderStatus === 'pending' && (isSeller || user.role === 'admin') && (
            <button
              type="button"
              className="rounded-md inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-6 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover disabled:opacity-50"
              disabled={updating}
              onClick={() => updateStatus('confirmed')}
            >
              {updating ? 'Updating...' : 'Confirm order'}
            </button>
          )}
          {order.orderStatus === 'confirmed' && (
            <button
              type="button"
              className="rounded-md inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-6 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover disabled:opacity-50"
              disabled={updating}
              onClick={() => updateStatus('completed')}
            >
              {updating ? 'Updating...' : 'Mark handover complete'}
            </button>
          )}
          {canCancel && (
            <button
              type="button"
              className="rounded-md inline-flex h-11 items-center justify-center border border-red-200 bg-red-50 px-5 text-sm font-bold text-sx-danger transition-colors hover:bg-sx-danger hover:text-white disabled:opacity-50"
              disabled={updating}
              onClick={() => updateStatus('cancelled')}
            >
              Cancel order
            </button>
          )}
          {order.orderStatus === 'completed' && (
            <a
              className="rounded-md inline-flex h-11 items-center justify-center border border-sx-border bg-white px-5 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
              href="#/reviews"
            >
              Leave a review
            </a>
          )}
        </section>
      )}
    </PageFrame>
  )
}
