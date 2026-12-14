import { useCallback, useEffect, useState } from 'react'
import { productsApi } from '../api/index.js'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { StatGridSkeleton, TableSkeleton } from '../components/Skeletons'
import { formatPrice, mapProductForUi } from '../utils/formatters.js'

const STATUS_TABS = ['all', 'active', 'draft', 'reserved', 'sold', 'flagged']

export default function SellerHubPage({ user, onRequireAuth }) {
  const [allListings, setAllListings] = useState([])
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
      const res = await productsApi.getMyListings({ limit: 50 })
      setAllListings((res?.data?.products || []).map(mapProductForUi).filter(Boolean))
    } catch (err) {
      setNotice(err.message || 'Could not load your listings.')
    } finally {
      setLoading(false)
    }
  }, [user])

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

  const handleRemove = async (item) => {
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      if (!window.confirm(`Remove listing "${item.name}"?`)) return
    }
    setNotice('')
    try {
      await productsApi.remove(item.id)
      await loadListings()
    } catch (err) {
      setNotice(err.message || 'Could not remove listing.')
    }
  }

  const totalStorefrontCount = allListings.filter((item) => item.statusRaw !== 'removed').length
  const activeCount = allListings.filter((item) => item.statusRaw === 'active').length
  const reservedCount = allListings.filter((item) => item.statusRaw === 'reserved').length
  const soldCount = allListings.filter((item) => item.statusRaw === 'sold').length

  const visibleListings =
    statusFilter === 'all'
      ? allListings.filter((item) => item.statusRaw !== 'removed')
      : allListings.filter((item) => item.statusRaw === statusFilter)

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Seller hub"
        title="Your listings"
        description="Manage your gear, edit details, update availability, and track your seller activity."
        action={
          <a className="primary-action page-action" href="#/seller/new">
            ＋ New listing
          </a>
        }
      />

      {loading ? (
        <StatGridSkeleton label="Loading seller metrics" />
      ) : (
      <div className="stat-grid">
        <div className="stat-card">
          <span>Total listings</span>
          <strong>{totalStorefrontCount}</strong>
          <small>Across your storefront</small>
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
      )}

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
            <p>Edit details, change availability, or remove an item from your storefront.</p>
          </div>
        </div>
        {loading ? (
          <div className="p-5">
            <TableSkeleton rows={5} cols={5} label="Loading your listings" />
          </div>
        ) : visibleListings.length ? (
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
                {visibleListings.map((item) => (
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
                          <a className="quiet-button" href={`#/seller/edit/${item.id}`}>
                            Edit
                          </a>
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
                            onClick={() => handleRemove(item)}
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
