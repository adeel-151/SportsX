import { useCallback, useEffect, useState } from 'react'
import { ordersApi } from '../api'
import EmptyState from '../components/EmptyState'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { TableSkeleton } from '../components/Skeletons'
import { formatDate, formatPrice, getStatusBadgeClasses, getStatusLabel } from '../utils/formatters'

export default function OrdersPage({ user, liveRefreshKey = 0, onRequireAuth }) {
  const [roleTab, setRoleTab] = useState('all') // 'all' | 'buyer' | 'seller'
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState({ type: '', text: '' })

  const loadOrders = useCallback(async () => {
    if (!user) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const res = await ordersApi.list({ role: roleTab, limit: 50 })
      setOrders(res?.data?.orders || [])
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not load orders.' })
    } finally {
      setLoading(false)
    }
  }, [user, roleTab])

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) loadOrders()
    })
    return () => {
      cancelled = true
    }
  }, [loadOrders, liveRefreshKey])

  if (!user) {
    return (
      <PageFrame>
        <EmptyState
          icon="bag"
          title="Sign in to track your orders"
          description="Place orders, coordinate handovers, and track status updates."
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

  const handleStatusUpdate = async (orderId, nextStatus) => {
    setNotice({ type: '', text: '' })
    try {
      await ordersApi.updateStatus(orderId, nextStatus)
      setNotice({ type: 'success', text: `Order updated to ${getStatusLabel(nextStatus)}.` })
      await loadOrders()
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not update order status.' })
    }
  }

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Order management"
        title="Orders"
        description="Open any order for its status timeline, item and handover details. Confirm handovers and leave verified reviews."
        action={
          <a
            className="rounded-md inline-flex h-11 items-center justify-center border border-sx-accent bg-sx-accent px-5 text-sm font-bold text-sx-ink transition-colors hover:border-sx-accent-hover hover:bg-sx-accent-hover"
            href="#/shop"
          >
            Browse equipment
          </a>
        }
      />

      <div
        className="rounded-md mb-5 inline-flex flex-wrap gap-1 border border-sx-border bg-white p-1"
        role="tablist"
        aria-label="Order role filter"
      >
        {[
          ['all', 'All orders'],
          ['buyer', 'My purchases'],
          ['seller', 'Incoming sales'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={roleTab === key}
            className={`px-4 py-2 text-xs font-bold transition-colors ${
              roleTab === key
                ? 'bg-sx-ink text-white'
                : 'bg-transparent text-sx-muted hover:bg-sx-canvas hover:text-sx-ink'
            }`}
            onClick={() => setRoleTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {notice.text && (
        <p
          className={`mb-4 border-l-2 px-4 py-3 text-sm font-medium ${
            notice.type === 'success'
              ? 'border-sx-primary bg-sx-primary-soft text-sx-primary-text-text'
              : 'border-sx-danger bg-red-50 text-sx-danger'
          }`}
          role="status"
        >
          {notice.text}
        </p>
      )}

      <section className="rounded-lg overflow-hidden border border-sx-border bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sx-border px-5 py-4 md:px-6">
          <div>
            <h2 className="m-0 font-display text-lg font-bold text-sx-ink">Order history</h2>
            <p className="mt-1 text-xs text-sx-muted">
              {orders.length} order{orders.length === 1 ? '' : 's'} found
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-5">
            <TableSkeleton rows={5} cols={6} label="Loading your orders" />
          </div>
        ) : orders.length ? (
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left whitespace-nowrap">
              <thead>
                <tr className="border-b border-sx-border bg-sx-canvas text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                  <th className="px-5 py-3.5">Order #</th>
                  <th className="px-5 py-3.5">Item</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Total</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sx-border text-xs text-sx-muted">
                {orders.map((order) => {
                  const isSeller = String(order.sellerId?._id || order.sellerId) === String(user._id)
                  const counterpartName = isSeller
                    ? `Buyer: ${order.buyerId?.fullName || 'Buyer'}`
                    : `Seller: ${order.sellerId?.fullName || 'Seller'}`

                  return (
                    <tr key={order._id} className="transition-colors hover:bg-sx-canvas/60">
                      <td className="px-5 py-4 align-top">
                        <a
                          className="inline-flex flex-col gap-0.5 text-sx-primary-text transition-colors hover:text-sx-ink"
                          href={`#/orders/${order._id}`}
                        >
                          <strong className="font-display text-sm font-bold text-sx-ink">
                            {order.orderNumber}
                          </strong>
                          <span className="text-[11px] font-bold text-sx-primary-text">View details</span>
                        </a>
                        <small className="mt-1 block text-[11px] text-sx-subtle">
                          {order.paymentMethod === 'cod' ? 'COD' : 'Meetup Cash'}
                        </small>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <strong className="text-sm font-semibold text-sx-ink">
                          {order.productSnapshot?.title || 'Sports item'} × {order.quantity}
                        </strong>
                        <small className="mt-1 block text-[11px] text-sx-subtle">
                          {counterpartName}
                          {order.shippingAddress?.city ? ` · ${order.shippingAddress.city}` : ''}
                        </small>
                      </td>
                      <td className="px-5 py-4 align-top text-sx-ink">
                        {formatDate(order.createdAt)}
                      </td>
                      <td className="px-5 py-4 align-top font-display text-sm font-bold text-sx-ink">
                        {formatPrice(order.totalAmount)}
                      </td>
                      <td className="px-5 py-4 align-top">
                        <span
                          className={`inline-flex items-center border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${getStatusBadgeClasses(order.orderStatus)}`}
                        >
                          {getStatusLabel(order.orderStatus)}
                        </span>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <div className="flex items-center gap-1.5">
                          {order.orderStatus === 'pending' && isSeller && (
                            <button
                              type="button"
                              className="rounded-md border border-sx-primary/25 bg-sx-primary-soft px-2.5 py-1.5 text-[11px] font-bold text-sx-primary-text-text transition-colors hover:bg-sx-primary hover:text-sx-ink"
                              onClick={() => handleStatusUpdate(order._id, 'confirmed')}
                            >
                              Confirm
                            </button>
                          )}
                          {order.orderStatus === 'confirmed' && (
                            <button
                              type="button"
                              className="rounded-md border border-sx-primary/25 bg-sx-primary-soft px-2.5 py-1.5 text-[11px] font-bold text-sx-primary-text-text transition-colors hover:bg-sx-primary hover:text-sx-ink"
                              onClick={() => handleStatusUpdate(order._id, 'completed')}
                            >
                              Mark completed
                            </button>
                          )}
                          {(order.orderStatus === 'pending' || order.orderStatus === 'confirmed') && (
                            <button
                              type="button"
                              className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-sx-danger transition-colors hover:bg-sx-danger hover:text-white"
                              onClick={() => handleStatusUpdate(order._id, 'cancelled')}
                            >
                              Cancel
                            </button>
                          )}
                          {order.orderStatus === 'completed' && (
                            <a
                              className="rounded-md border border-sx-border bg-white px-2.5 py-1.5 text-[11px] font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
                              href="#/reviews"
                            >
                              Leave review
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5">
            <EmptyState
              icon="bag"
              title="No orders yet"
              description="Browse the marketplace and place an order on any available item."
              action={
                <a
                  className="rounded-md inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-6 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
                  href="#/"
                >
                  Browse gear
                </a>
              }
            />
          </div>
        )}
      </section>

      <div className="rounded-lg mt-5 flex flex-col gap-1 border-l-2 border-sx-primary bg-sx-primary-soft px-5 py-4 text-xs leading-relaxed text-sx-ink">
        <strong className="font-bold uppercase tracking-wider text-sx-primary-text-text">
          Marketplace safety
        </strong>
        <span>
          Inspect items carefully before completing a handover, and keep all coordination inside
          SportX messages.
        </span>
      </div>
    </PageFrame>
  )
}
