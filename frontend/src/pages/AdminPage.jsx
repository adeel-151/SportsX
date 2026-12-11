import { useCallback, useEffect, useState } from 'react'
import { adminApi, categoriesApi } from '../api'
import EmptyState from '../components/EmptyState'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { formatDate, formatPrice, getStatusLabel } from '../utils/formatters'

const TABS = ['Listings', 'Users', 'Reports', 'Categories']

export default function AdminPage({ user, onCategoriesChanged, onRequireAuth }) {
  const [activeTab, setActiveTab] = useState('Listings')
  const [overview, setOverview] = useState(null)
  const [listings, setListings] = useState([])
  const [users, setUsers] = useState([])
  const [reports, setReports] = useState([])
  const [categories, setCategories] = useState([])
  const [categoryName, setCategoryName] = useState('')
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState({ type: '', text: '' })

  const isAdmin = user?.role === 'admin'

  const loadAll = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [ovRes, listRes, usersRes, repRes, catRes] = await Promise.all([
        adminApi.getOverview(),
        adminApi.listListings({ status: 'all', limit: 50 }),
        adminApi.listUsers({ limit: 50 }),
        adminApi.listReports({ status: 'all', limit: 50 }),
        categoriesApi.list({ includeInactive: true }),
      ])
      setOverview(ovRes?.data?.overview || null)
      setListings(listRes?.data?.products || [])
      setUsers(usersRes?.data?.users || [])
      setReports(repRes?.data?.reports || [])
      setCategories(catRes?.data?.categories || [])
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not load admin dashboard.' })
    } finally {
      setLoading(false)
    }
  }, [isAdmin])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  if (!user) {
    return (
      <PageFrame>
        <EmptyState
          icon="shield"
          title="Administrator sign-in required"
          description="Sign in with an administrator account to access platform moderation."
          action={
            <button className="primary-action page-action" onClick={onRequireAuth}>
              Sign in
            </button>
          }
        />
      </PageFrame>
    )
  }

  if (!isAdmin) {
    return (
      <PageFrame>
        <EmptyState
          icon="shield"
          title="Access restricted"
          description="Only SportX administrators can view and manage platform moderation tools."
          action={
            <a className="primary-action page-action" href="#/">
              Return to Marketplace
            </a>
          }
        />
      </PageFrame>
    )
  }

  const handleModerateListing = async (id, status) => {
    setNotice({ type: '', text: '' })
    try {
      await adminApi.moderateListing(id, status)
      setNotice({ type: 'success', text: `Listing updated to "${status}".` })
      await loadAll()
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Moderation failed.' })
    }
  }

  const handleToggleUserStatus = async (targetUser) => {
    const nextStatus = targetUser.accountStatus === 'suspended' ? 'active' : 'suspended'
    if (
      nextStatus === 'suspended' &&
      typeof window !== 'undefined' &&
      typeof window.confirm === 'function' &&
      !window.confirm(`Suspend user "${targetUser.fullName}"?`)
    ) {
      return
    }
    setNotice({ type: '', text: '' })
    try {
      await adminApi.updateUserStatus(targetUser._id, nextStatus)
      setNotice({ type: 'success', text: `${targetUser.fullName} set to "${nextStatus}".` })
      await loadAll()
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not update user status.' })
    }
  }

  const handleRoleChange = async (targetUser, nextRole) => {
    if (!nextRole || nextRole === targetUser.role) return
    setNotice({ type: '', text: '' })
    try {
      await adminApi.updateUserRole(targetUser._id, nextRole)
      setNotice({ type: 'success', text: `${targetUser.fullName} role updated to "${nextRole}".` })
      await loadAll()
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not update user role.' })
    }
  }

  const handleResolveReport = async (reportId, status, action = 'none') => {
    setNotice({ type: '', text: '' })
    try {
      await adminApi.resolveReport(reportId, {
        status,
        action,
        resolutionNote: `Resolved via Admin Dashboard (${action})`,
      })
      setNotice({ type: 'success', text: `Report marked "${status}".` })
      await loadAll()
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not resolve report.' })
    }
  }

  const handleAddCategory = async (event) => {
    event.preventDefault()
    const name = categoryName.trim()
    if (!name) return
    setNotice({ type: '', text: '' })
    try {
      await categoriesApi.create({ name })
      setCategoryName('')
      setNotice({ type: 'success', text: `Category "${name}" created.` })
      await loadAll()
      onCategoriesChanged?.()
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not create category.' })
    }
  }

  const handleDeactivateCategory = async (cat) => {
    setNotice({ type: '', text: '' })
    try {
      if (cat.isActive) {
        await categoriesApi.deactivate(cat._id)
      } else {
        await categoriesApi.update(cat._id, { isActive: true })
      }
      await loadAll()
      onCategoriesChanged?.()
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not update category.' })
    }
  }

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Administration"
        title="Marketplace moderation"
        description="Monitor platform KPIs, moderate listings, resolve reports, and manage users and sport categories."
      />

      {overview && (
        <div className="stat-grid">
          <div className="stat-card">
            <span>Users</span>
            <strong>{overview.users.total}</strong>
            <small>
              {overview.users.active} active · {overview.users.suspended} suspended
            </small>
          </div>
          <div className="stat-card">
            <span>Products</span>
            <strong>{overview.products.total}</strong>
            <small>
              {overview.products.active} active · {overview.products.flagged} flagged
            </small>
          </div>
          <div className="stat-card">
            <span>Orders</span>
            <strong>{overview.orders.total}</strong>
            <small>{overview.orders.completed} completed</small>
          </div>
          <div className="stat-card">
            <span>Open reports</span>
            <strong>{overview.reports.open}</strong>
            <small>Pending moderation review</small>
          </div>
        </div>
      )}

      <div className="admin-tabs" role="tablist" aria-label="Admin sections">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            className={activeTab === tab ? 'selected' : ''}
            onClick={() => {
              setActiveTab(tab)
              setNotice({ type: '', text: '' })
            }}
          >
            {tab}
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
        {loading ? (
          <div className="admin-empty">Loading moderation data...</div>
        ) : (
          <>
            {activeTab === 'Listings' && (
              <>
                <div className="panel-heading">
                  <div>
                    <h2>Product listings</h2>
                    <p>{listings.length} total listings</p>
                  </div>
                </div>
                {listings.length ? (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Listing</th>
                          <th>Seller</th>
                          <th>Price</th>
                          <th>Status</th>
                          <th>Moderation</th>
                        </tr>
                      </thead>
                      <tbody>
                        {listings.map((item) => (
                          <tr key={item._id}>
                            <td>
                              <strong>{item.title}</strong>
                              <small className="cell-subtitle">{item.categoryId?.name || item.categorySlug}</small>
                            </td>
                            <td>{item.sellerId?.fullName || 'Seller'}</td>
                            <td>{formatPrice(item.price)}</td>
                            <td>
                              <span className={`status-pill ${item.status}`}>
                                {getStatusLabel(item.status)}
                              </span>
                            </td>
                            <td>
                              <div className="row-actions">
                                {item.status !== 'active' && (
                                  <button
                                    type="button"
                                    className="quiet-button approve-button"
                                    onClick={() => handleModerateListing(item._id, 'active')}
                                  >
                                    Approve
                                  </button>
                                )}
                                {item.status !== 'flagged' && (
                                  <button
                                    type="button"
                                    className="quiet-button"
                                    onClick={() => handleModerateListing(item._id, 'flagged')}
                                  >
                                    Flag
                                  </button>
                                )}
                                {item.status !== 'removed' && (
                                  <button
                                    type="button"
                                    className="quiet-button danger-button"
                                    onClick={() => handleModerateListing(item._id, 'removed')}
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="admin-empty">No listings found.</div>
                )}
              </>
            )}

            {activeTab === 'Users' && (
              <>
                <div className="panel-heading">
                  <div>
                    <h2>User accounts</h2>
                    <p>{users.length} registered accounts</p>
                  </div>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Role</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u._id}>
                          <td><strong>{u.fullName}</strong></td>
                          <td>{u.email}</td>
                          <td>
                            {String(u._id) !== String(user._id) ? (
                              <select
                                aria-label={`Role for ${u.fullName}`}
                                value={u.role}
                                onChange={(e) => handleRoleChange(u, e.target.value)}
                                style={{ padding: '4px 8px', borderRadius: 4, border: '1px solid #dce5ea' }}
                              >
                                <option value="buyer">buyer</option>
                                <option value="seller">seller</option>
                                <option value="admin">admin</option>
                              </select>
                            ) : (
                              u.role
                            )}
                          </td>
                          <td>
                            <span className={`status-pill ${u.accountStatus}`}>
                              {getStatusLabel(u.accountStatus)}
                            </span>
                          </td>
                          <td>
                            {String(u._id) !== String(user._id) ? (
                              <button
                                type="button"
                                className={`quiet-button ${u.accountStatus === 'suspended' ? 'approve-button' : 'danger-button'}`}
                                onClick={() => handleToggleUserStatus(u)}
                              >
                                {u.accountStatus === 'suspended' ? 'Activate' : 'Suspend'}
                              </button>
                            ) : (
                              <small>Current admin</small>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {activeTab === 'Reports' && (
              <>
                <div className="panel-heading">
                  <div>
                    <h2>User reports queue</h2>
                    <p>{reports.length} submitted reports</p>
                  </div>
                </div>
                {reports.length ? (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Type</th>
                          <th>Reason &amp; Details</th>
                          <th>Reporter</th>
                          <th>Date</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reports.map((rep) => (
                          <tr key={rep._id}>
                            <td><strong>{rep.targetType}</strong></td>
                            <td>
                              <strong>{rep.reason}</strong>
                              {rep.details && <small className="cell-subtitle">{rep.details}</small>}
                            </td>
                            <td>{rep.reporterId?.fullName || 'User'}</td>
                            <td>{formatDate(rep.createdAt)}</td>
                            <td>
                              <span className={`status-pill ${rep.status}`}>
                                {getStatusLabel(rep.status)}
                              </span>
                            </td>
                            <td>
                              {rep.status === 'open' ? (
                                <div className="row-actions">
                                  {rep.targetType === 'product' && (
                                    <button
                                      type="button"
                                      className="quiet-button danger-button"
                                      onClick={() => handleResolveReport(rep._id, 'resolved', 'remove_product')}
                                    >
                                      Remove item
                                    </button>
                                  )}
                                  {rep.targetType === 'user' && (
                                    <button
                                      type="button"
                                      className="quiet-button danger-button"
                                      onClick={() => handleResolveReport(rep._id, 'resolved', 'suspend_user')}
                                    >
                                      Suspend user
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="quiet-button"
                                    onClick={() => handleResolveReport(rep._id, 'dismissed', 'none')}
                                  >
                                    Dismiss
                                  </button>
                                </div>
                              ) : (
                                <small>{rep.resolutionNote || 'Reviewed'}</small>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="admin-empty">All caught up. No user reports pending.</div>
                )}
              </>
            )}

            {activeTab === 'Categories' && (
              <>
                <div className="panel-heading">
                  <div>
                    <h2>Sports categories</h2>
                    <p>Maintain the active sport taxonomy across the marketplace.</p>
                  </div>
                </div>
                <form className="listing-form" onSubmit={handleAddCategory} style={{ marginBottom: '1.25rem' }}>
                  <div className="form-row">
                    <label>
                      New sport category
                      <input
                        value={categoryName}
                        onChange={(event) => setCategoryName(event.target.value)}
                        placeholder="e.g. Table Tennis, Hockey"
                        required
                      />
                    </label>
                    <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                      <button className="primary-action" type="submit">
                        Add category
                      </button>
                    </div>
                  </div>
                </form>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Slug</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {categories.map((cat) => (
                        <tr key={cat._id}>
                          <td><strong>{cat.name}</strong></td>
                          <td><code>{cat.slug}</code></td>
                          <td>
                            <span className={`status-pill ${cat.isActive ? 'active' : 'removed'}`}>
                              {cat.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="quiet-button"
                              onClick={() => handleDeactivateCategory(cat)}
                            >
                              {cat.isActive ? 'Deactivate' : 'Reactivate'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        )}
      </section>
    </PageFrame>
  )
}
