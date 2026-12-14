import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { adminApi, categoriesApi } from '../api'
import EmptyState from '../components/EmptyState'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { AnalyticsSkeleton, StatGridSkeleton, TableSkeleton } from '../components/Skeletons'
import { formatDate, formatPrice, getStatusLabel } from '../utils/formatters'

const AdminAnalytics = lazy(() => import('../components/AdminAnalytics'))
const TABS = ['Overview', 'Listings', 'Users', 'Reports', 'Categories']
const REPORT_PAGE_SIZE = 10
const REPORT_REASON_LABELS = {
  counterfeit: 'Counterfeit / fake item',
  spam: 'Spam / duplicate listing',
  inappropriate: 'Inappropriate content',
  misleading_condition: 'Misleading condition',
  other: 'Other',
}

function getReportReasonLabel(reason) {
  return REPORT_REASON_LABELS[reason] || reason || 'Other'
}

export default function AdminPage({ user, onCategoriesChanged, onRequireAuth }) {
  const [activeTab, setActiveTab] = useState('Overview')
  const [analyticsRefreshKey, setAnalyticsRefreshKey] = useState(0)
  const [overview, setOverview] = useState(null)
  const [listings, setListings] = useState([])
  const [users, setUsers] = useState([])
  const [reports, setReports] = useState([])
  const [reportPagination, setReportPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [reportPage, setReportPage] = useState(1)
  const [reportStatusFilter, setReportStatusFilter] = useState('open')
  const [reportTypeFilter, setReportTypeFilter] = useState('all')
  const [reportAgeFilter, setReportAgeFilter] = useState('any')
  const [reportSearchText, setReportSearchText] = useState('')
  const [reportQuery, setReportQuery] = useState('')
  const [reportsLoading, setReportsLoading] = useState(false)
  const [selectedReport, setSelectedReport] = useState(null)
  const [reportDecisionStatus, setReportDecisionStatus] = useState('resolved')
  const [reportDecisionAction, setReportDecisionAction] = useState('none')
  const [resolutionNote, setResolutionNote] = useState('')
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
      const [ovRes, listRes, usersRes, catRes] = await Promise.all([
        adminApi.getOverview(),
        adminApi.listListings({ status: 'all', limit: 50 }),
        adminApi.listUsers({ limit: 50 }),
        categoriesApi.list({ includeInactive: true }),
      ])
      setOverview(ovRes?.data?.overview || null)
      setListings(listRes?.data?.products || [])
      setUsers(usersRes?.data?.users || [])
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

  const loadReports = useCallback(async () => {
    if (!isAdmin) {
      setReportsLoading(false)
      return
    }
    setReportsLoading(true)
    try {
      const res = await adminApi.listReports({
        status: reportStatusFilter,
        targetType: reportTypeFilter,
        age: reportAgeFilter,
        q: reportQuery,
        page: reportPage,
        limit: REPORT_PAGE_SIZE,
      })
      setReports(res?.data?.reports || [])
      setReportPagination(
        res?.data?.pagination || { page: reportPage, totalPages: 1, total: 0 },
      )
    } catch (err) {
      setReports([])
      setReportPagination({ page: reportPage, totalPages: 1, total: 0 })
      setNotice({ type: 'error', text: err.message || 'Could not load reports queue.' })
    } finally {
      setReportsLoading(false)
    }
  }, [
    isAdmin,
    reportAgeFilter,
    reportPage,
    reportQuery,
    reportStatusFilter,
    reportTypeFilter,
  ])

  useEffect(() => {
    loadReports()
  }, [loadReports])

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
      setAnalyticsRefreshKey((key) => key + 1)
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

  const handleResolveReport = async (event) => {
    event.preventDefault()
    if (!selectedReport) return
    setNotice({ type: '', text: '' })
    try {
      await adminApi.resolveReport(selectedReport._id, {
        status: reportDecisionStatus,
        action: reportDecisionAction,
        resolutionNote: resolutionNote.trim(),
      })
      setSelectedReport(null)
      setResolutionNote('')
      setNotice({
        type: 'success',
        text: `Report marked "${reportDecisionStatus}" with the moderation note saved.`,
      })
      setAnalyticsRefreshKey((key) => key + 1)
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not resolve report.' })
      return
    }

    const [, overviewResult] = await Promise.allSettled([
      loadReports(),
      adminApi.getOverview().then((res) => setOverview(res?.data?.overview || null)),
    ])
    if (overviewResult.status === 'rejected') {
      setNotice({
        type: 'error',
        text: `Report was saved, but the dashboard summary could not refresh: ${overviewResult.reason?.message || 'Unknown error.'}`,
      })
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

      {loading && !overview ? (
        <StatGridSkeleton label="Loading platform metrics" />
      ) : overview && (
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

      <Suspense fallback={<AnalyticsSkeleton />}>
        <AdminAnalytics active={activeTab === 'Overview'} refreshKey={analyticsRefreshKey} />
      </Suspense>

      {activeTab !== 'Overview' && (
      <section className="panel table-panel">
        {loading ? (
          <div className="p-5">
            <TableSkeleton rows={6} cols={5} label="Loading moderation data" />
          </div>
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
                    <h2>Reports queue</h2>
                    <p>
                      {reportPagination.total} report{reportPagination.total === 1 ? '' : 's'} match
                      the filters · {overview?.reports?.open ?? 0} open platform-wide
                    </p>
                  </div>
                </div>
                <div className="report-queue-note">
                  Open reports are shown oldest first. Search by report reason/details, target ID,
                  reporter name, or email.
                </div>
                <div className="report-filters">
                  <form
                    className="report-search-form"
                    onSubmit={(event) => {
                      event.preventDefault()
                      setReportPage(1)
                      setReportQuery(reportSearchText.trim())
                      setSelectedReport(null)
                    }}
                  >
                    <label>
                      Search reports
                      <input
                        value={reportSearchText}
                        onChange={(event) => setReportSearchText(event.target.value)}
                        maxLength={100}
                        placeholder="Reason, detail, reporter, or target ID"
                      />
                    </label>
                    <div className="report-filter-actions">
                      <button className="primary-action" type="submit">Search</button>
                      <button
                        type="button"
                        className="secondary-action"
                        onClick={() => {
                          setReportSearchText('')
                          setReportQuery('')
                          setReportPage(1)
                          setSelectedReport(null)
                        }}
                      >
                        Clear
                      </button>
                    </div>
                  </form>
                  <label>
                    Status
                    <select
                      value={reportStatusFilter}
                      onChange={(event) => {
                        setReportPage(1)
                        setReportStatusFilter(event.target.value)
                        setSelectedReport(null)
                      }}
                    >
                      <option value="open">Open first</option>
                      <option value="reviewed">Reviewed</option>
                      <option value="resolved">Resolved</option>
                      <option value="dismissed">Dismissed</option>
                      <option value="all">All statuses</option>
                    </select>
                  </label>
                  <label>
                    Target
                    <select
                      value={reportTypeFilter}
                      onChange={(event) => {
                        setReportPage(1)
                        setReportTypeFilter(event.target.value)
                        setSelectedReport(null)
                      }}
                    >
                      <option value="all">All targets</option>
                      <option value="product">Product</option>
                      <option value="user">User</option>
                    </select>
                  </label>
                  <label>
                    Report age
                    <select
                      value={reportAgeFilter}
                      onChange={(event) => {
                        setReportPage(1)
                        setReportAgeFilter(event.target.value)
                        setSelectedReport(null)
                      }}
                    >
                      <option value="any">Any age</option>
                      <option value="24h">Last 24 hours</option>
                      <option value="1-7d">1 to 7 days</option>
                      <option value="7d">Last 7 days</option>
                      <option value="30d">Last 30 days</option>
                      <option value="older_7d">Older than 7 days</option>
                    </select>
                  </label>
                </div>
                {reportsLoading ? (
                  <div className="p-5">
                    <TableSkeleton rows={6} cols={6} label="Loading reports queue" />
                  </div>
                ) : reports.length ? (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Type</th>
                          <th>Reason &amp; Details</th>
                          <th>Reporter</th>
                          <th>Date</th>
                          <th>Status</th>
                          <th>Review</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reports.map((rep) => (
                          <tr key={rep._id}>
                            <td>
                              <strong>{rep.targetType}</strong>
                              {rep.target?.title && <small className="cell-subtitle">{rep.target.title}</small>}
                              {rep.target?.fullName && <small className="cell-subtitle">{rep.target.fullName}</small>}
                              <small className="cell-subtitle">Target {String(rep.targetId)}</small>
                            </td>
                            <td>
                              <strong>{getReportReasonLabel(rep.reason)}</strong>
                              {rep.details && <small className="cell-subtitle">{rep.details}</small>}
                            </td>
                            <td>
                              {rep.reporterId?.fullName || 'User'}
                              {rep.reporterId?.email && (
                                <small className="cell-subtitle">{rep.reporterId.email}</small>
                              )}
                            </td>
                            <td>{formatDate(rep.createdAt)}</td>
                            <td>
                              <span className={`status-pill ${rep.status}`}>
                                {getStatusLabel(rep.status)}
                              </span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className={`quiet-button ${rep.status === 'open' ? 'approve-button' : ''}`}
                                onClick={() => {
                                  setSelectedReport(rep)
                                  setReportDecisionStatus('resolved')
                                  setReportDecisionAction('none')
                                  setResolutionNote('')
                                }}
                              >
                                {rep.status === 'open' ? 'Review report' : 'View details'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="admin-empty">
                    {reportStatusFilter === 'open' && reportTypeFilter === 'all' && reportAgeFilter === 'any' && !reportQuery
                      ? 'All caught up. No open reports match this queue.'
                      : 'No reports match these filters.'}
                  </div>
                )}
                {reportPagination.totalPages > 1 && (
                  <div className="report-pagination">
                    <button
                      type="button"
                      className="secondary-action"
                      disabled={!reportPagination.hasPrevPage || reportsLoading}
                      onClick={() => setReportPage((page) => Math.max(1, page - 1))}
                    >
                      Previous
                    </button>
                    <span>Page {reportPagination.page} of {reportPagination.totalPages}</span>
                    <button
                      type="button"
                      className="secondary-action"
                      disabled={!reportPagination.hasNextPage || reportsLoading}
                      onClick={() => setReportPage((page) => page + 1)}
                    >
                      Next
                    </button>
                  </div>
                )}
                {selectedReport && (
                  <section className="report-detail-panel" aria-labelledby="report-detail-title">
                    <div className="report-detail-heading">
                      <div>
                        <p className="eyebrow">Report details</p>
                        <h3 id="report-detail-title">{selectedReport.targetType} report</h3>
                      </div>
                      <button
                        type="button"
                        className="quiet-button"
                        onClick={() => setSelectedReport(null)}
                      >
                        Close
                      </button>
                    </div>
                    <dl className="report-detail-list">
                      <div><dt>Report ID</dt><dd>{selectedReport._id}</dd></div>
                      <div><dt>Target ID</dt><dd>{String(selectedReport.targetId)}</dd></div>
                      <div>
                        <dt>Reported target</dt>
                        <dd>
                          {selectedReport.target?.title ||
                            selectedReport.target?.fullName ||
                            'Target is no longer available'}
                          {selectedReport.target?.status && ` · ${getStatusLabel(selectedReport.target.status)}`}
                          {selectedReport.target?.accountStatus &&
                            ` · ${getStatusLabel(selectedReport.target.accountStatus)}`}
                        </dd>
                      </div>
                      <div><dt>Reason</dt><dd>{getReportReasonLabel(selectedReport.reason)}</dd></div>
                      <div>
                        <dt>Reported by</dt>
                        <dd>
                          {selectedReport.reporterId?.fullName || 'User'}
                          {selectedReport.reporterId?.email && ` · ${selectedReport.reporterId.email}`}
                        </dd>
                      </div>
                      <div><dt>Submitted</dt><dd>{formatDate(selectedReport.createdAt)}</dd></div>
                      <div><dt>Current status</dt><dd>{getStatusLabel(selectedReport.status)}</dd></div>
                      <div className="report-detail-description">
                        <dt>Reporter details</dt>
                        <dd>{selectedReport.details || 'No additional details were provided.'}</dd>
                      </div>
                      {selectedReport.resolutionNote && (
                        <div className="report-detail-description">
                          <dt>Previous moderation note</dt>
                          <dd>{selectedReport.resolutionNote}</dd>
                        </div>
                      )}
                    </dl>
                    {selectedReport.status === 'open' ? (
                      <form className="listing-form report-decision-form" onSubmit={handleResolveReport}>
                        <div className="form-row">
                          <label>
                            Decision
                            <select
                              value={reportDecisionStatus}
                              onChange={(event) => setReportDecisionStatus(event.target.value)}
                            >
                              <option value="reviewed">Reviewed</option>
                              <option value="resolved">Resolved</option>
                              <option value="dismissed">Dismissed</option>
                            </select>
                          </label>
                          <label>
                            Moderation action
                            <select
                              value={reportDecisionAction}
                              onChange={(event) => setReportDecisionAction(event.target.value)}
                            >
                              <option value="none">No account or listing change</option>
                              {selectedReport.targetType === 'product' && (
                                <>
                                  <option value="flag_product">Flag listing</option>
                                  <option value="remove_product">Remove listing</option>
                                </>
                              )}
                              {selectedReport.targetType === 'user' && (
                                <option value="suspend_user">Suspend user</option>
                              )}
                            </select>
                          </label>
                        </div>
                        <label>
                          Moderation reason
                          <textarea
                            value={resolutionNote}
                            onChange={(event) => setResolutionNote(event.target.value)}
                            rows={3}
                            minLength={5}
                            maxLength={500}
                            required
                            placeholder="Explain the review and why this decision or action was taken."
                          />
                        </label>
                        <div className="report-decision-actions">
                          <button
                            className="primary-action"
                            type="submit"
                            disabled={resolutionNote.trim().length < 5}
                          >
                            Save moderation decision
                          </button>
                          <span>The reason is saved with the report's moderation decision.</span>
                        </div>
                      </form>
                    ) : (
                      <p className="report-saved-note">
                        {selectedReport.resolutionNote || 'No moderation note was recorded.'}
                      </p>
                    )}
                  </section>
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
      )}
    </PageFrame>
  )
}
