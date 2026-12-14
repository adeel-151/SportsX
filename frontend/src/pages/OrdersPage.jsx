import { useCallback, useEffect, useState } from 'react'
import { ordersApi } from '../api'
import EmptyState from '../components/EmptyState'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { TableSkeleton } from '../components/Skeletons'
import { formatDate, formatPrice, getStatusLabel } from '../utils/formatters'

export default function OrdersPage({ user, onRequireAuth }) {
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
    loadOrders()
  }, [loadOrders])

  if (!user) {
    return (
      <PageFrame>
        <EmptyState
          icon="bag"
          title="Sign in to track your orders"
          description="Place orders, coordinate handovers, and track status updates."
          action={
            <button className="primary-action page-action" onClick={onRequireAuth}>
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
      />

      <div className="admin-tabs" role="tablist" aria-label="Order role filter">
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
            className={roleTab === key ? 'selected' : ''}
            onClick={() => setRoleTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {notice.text && (
        <p
          className={`form-notice ${notice.type === 'success' ? 'success-notice' : ''}`}
          role="status"
          style={notice.type === 'error' ? { color: '#b42318', marginBottom: '0.75rem' } : { marginBottom: '0.75rem' }}
        >
          {notice.text}
        </p>
      )}

      <section className="panel table-panel">
        <div className="panel-heading">
          <div>
            <h2>Order history</h2>
            <p>{orders.length} order{orders.length === 1 ? '' : 's'} found</p>
          </div>
        </div>

        {loading ? (
          <div className="p-5">
            <TableSkeleton rows={5} cols={6} label="Loading your orders" />
          </div>
        ) : orders.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Item</th>
                  <th>Date</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const isSeller = String(order.sellerId?._id || order.sellerId) === String(user._id)
                  const counterpartName = isSeller
                    ? `Buyer: ${order.buyerId?.fullName || 'Buyer'}`
                    : `Seller: ${order.sellerId?.fullName || 'Seller'}`

                  return (
                    <tr key={order._id}>
                      <td>
                        <a className="order-detail-link" href={`#/orders/${order._id}`}>
                          <strong>{order.orderNumber}</strong>
                          <span>View details</span>
                        </a>
                        <small className="cell-subtitle">
                          {order.paymentMethod === 'cod' ? 'COD' : 'Meetup Cash'}
                        </small>
                      </td>
                      <td>
                        {order.productSnapshot?.title || 'Sports item'} × {order.quantity}
                        <small className="cell-subtitle">
                          {counterpartName} · {order.shippingAddress?.city || ''}
                        </small>
                      </td>
                      <td>{formatDate(order.createdAt)}</td>
                      <td>{formatPrice(order.totalAmount)}</td>
                      <td>
                        <span className={`status-pill ${order.orderStatus}`}>
                          {getStatusLabel(order.orderStatus)}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          {order.orderStatus === 'pending' && isSeller && (
                            <button
                              type="button"
                              className="quiet-button approve-button"
                              onClick={() => handleStatusUpdate(order._id, 'confirmed')}
                            >
                              Confirm
                            </button>
                          )}
                          {order.orderStatus === 'confirmed' && (
                            <button
                              type="button"
                              className="quiet-button approve-button"
                              onClick={() => handleStatusUpdate(order._id, 'completed')}
                            >
                              Mark completed
                            </button>
                          )}
                          {(order.orderStatus === 'pending' || order.orderStatus === 'confirmed') && (
                            <button
                              type="button"
                              className="quiet-button danger-button"
                              onClick={() => handleStatusUpdate(order._id, 'cancelled')}
                            >
                              Cancel
                            </button>
                          )}
                          {order.orderStatus === 'completed' && (
                            <a className="quiet-button" href="#/reviews">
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
          <EmptyState
            icon="bag"
            title="No orders yet"
            description="Browse the marketplace and place an order on any available item."
            action={
              <a className="primary-action page-action" href="#/">
                Browse gear
              </a>
            }
          />
        )}
      </section>

      <div className="info-banner">
        <strong>Marketplace safety</strong>
        <span>
          Inspect items carefully before completing a handover, and keep all coordination inside
          SportX messages.
        </span>
      </div>
    </PageFrame>
  )
}
