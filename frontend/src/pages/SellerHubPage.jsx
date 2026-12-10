import { useCallback, useEffect, useState } from 'react'
import { productsApi } from '../api'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { formatPrice, mapProductForUi } from '../utils/formatters'

const STATUS_TABS = ['all', 'active', 'draft', 'reserved', 'sold', 'flagged']

export default function SellerHubPage({ user, onRequireAuth }) {
  const [listings, setListings] = useState([])
  const [statusFilter, setStatusFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')

  const loadListings = useCallback(async () => {
    if (!user || (user.role !== 'seller' && user.role !== 'admin')) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const res = await productsApi.getMyListings({
        status: statusFilter === 'all' ? undefined : statusFilter,
        limit: 50,
      })
      setListings((res?.data?.products || []).map(mapProductForUi).filter(Boolean))
    } catch (err) {
      setNotice(err.message || 'Could not load your listings.')
    } finally {
      setLoading(false)
    }
  }, [user, statusFilter])

  useEffect(() => {
    loadListings()
  }, [loadListings])

  if (!user) {
    return (
      <PageFrame>
        <EmptyState
          icon="plus"
          title="Sign in to access Seller hub"
          description="Manage your sports equipment listings and track status updates."
          action={
            <button className="primary-action page-action" onClick={onRequireAuth}>
              Sign in
            </button>
          }
        />
      </PageFrame>
    )
  }

  if (user.role !== 'seller' && user.role !== 'admin') {
    return (
      <PageFrame>
        <EmptyState
          icon="plus"
          title="Seller account required"
          description="Switch your account type to Seller in your Profile to publish and manage listings."
          action={
            <a className="primary-action page-action" href="#/profile">
              Open Profile
            </a>
          }
        />
      </PageFrame>
    )
  }

  const handleStatusChange = async (id, nextStatus) => {
    setNotice('')
    try {
      await productsApi.updateStatus(id, nextStatus)
      await loadListings()
    } catch (err) {
      setNotice(err.message || 'Could not update listing status.')
    }
  }

  const handleRemove = async (id) => {
    setNotice('')
    try {
      await productsApi.remove(id)
      await loadListings()
    } catch (err) {
      setNotice(err.message || 'Could not remove listing.')
    }
  }

  const activeCount = listings.filter((item) => item.statusRaw === 'active').length
  const reservedCount = listings.filter((item) => item.statusRaw === 'reserved').length
  const soldCount = listings.filter((item) => item.statusRaw === 'sold').length

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Seller hub"
        title="Your listings"
        description="Manage your gear, update availability, and track your seller activity."
        action={
          <a className="primary-action page-action" href="#/seller/new">
            ＋ New listing
          </a>
        }
      />

      <div className="stat-grid">
        <div className="stat-card">
          <span>Visible listings</span>
          <strong>{listings.length}</strong>
          <small>Matching current filter</small>
        </div>
        <div className="stat-card">
          <span>Active</span>
          <strong>{activeCount}</strong>
          <small>Live in marketplace</small>
        </div>
        <div className="stat-card">
          <span>Reserved / Sold</span>
          <strong>{reservedCount + soldCount}</strong>
          <small>Orders in progress or done</small>
        </div>
        <div className="stat-card">
          <span>Seller rating</span>
          <strong>
            {user.ratingCount ? user.ratingAvg.toFixed(1) : '—'}{' '}
            <Icon className="star-inline" name="star" size={15} />
          </strong>
          <small>
            {user.ratingCount
              ? `Based on ${user.ratingCount} verified review${user.ratingCount === 1 ? '' : 's'}`
              : 'No reviews yet'}
          </small>
        </div>
      </div>

      <div className="admin-tabs" role="tablist" aria-label="Filter listings by status">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={statusFilter === tab}
            className={statusFilter === tab ? 'selected' : ''}
            onClick={() => setStatusFilter(tab)}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {notice && (
        <p className="form-notice" role="alert" style={{ color: '#b42318', marginBottom: '1rem' }}>
          {notice}
        </p>
      )}

      <section className="panel table-panel">
        <div className="panel-heading">
          <div>
            <h2>Manage listings</h2>
            <p>Change availability or remove an item from your storefront.</p>
          </div>
        </div>
        {loading ? (
          <div className="admin-empty">Loading your listings...</div>
        ) : listings.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Price</th>
                  <th>Qty</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {listings.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="table-product">
                        {item.image && <img src={item.image} alt="" />}
                        <span>
                          <strong>{item.name}</strong>
                          <small>
                            {item.category} · {item.condition} · {item.viewsCount} views
                          </small>
                        </span>
                      </div>
                    </td>
                    <td>{formatPrice(item.price)}</td>
                    <td>{item.quantity}</td>
                    <td>
                      <span className={`status-pill ${item.statusRaw}`}>{item.status}</span>
                    </td>
                    <td>
                      {item.statusRaw !== 'flagged' && item.statusRaw !== 'removed' ? (
                        <div className="row-actions">
                          {item.statusRaw !== 'active' && (
                            <button
                              type="button"
                              className="quiet-button"
                              onClick={() => handleStatusChange(item.id, 'active')}
                            >
                              Set active
                            </button>
                          )}
                          {item.statusRaw === 'active' && (
                            <button
                              type="button"
                              className="quiet-button"
                              onClick={() => handleStatusChange(item.id, 'reserved')}
                            >
                              Mark reserved
                            </button>
                          )}
                          {item.statusRaw !== 'sold' && (
                            <button
                              type="button"
                              className="quiet-button"
                              onClick={() => handleStatusChange(item.id, 'sold')}
                            >
                              Mark sold
                            </button>
                          )}
                          <button
                            type="button"
                            className="quiet-button danger-button"
                            onClick={() => handleRemove(item.id)}
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <small>Managed by moderation</small>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon="plus"
            title="No listings found"
            description="Publish your first item to start your SportX storefront."
            action={
              <a className="primary-action page-action" href="#/seller/new">
                Create a listing
              </a>
            }
          />
        )}
      </section>
    </PageFrame>
  )
}
