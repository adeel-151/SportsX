import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { adminApi, categoriesApi } from '../api'
import EmptyState from '../components/EmptyState'
import {
  AdminLoginLogsPanel,
  AdminOrdersPanel,
  AdminSystemAuditPanel,
  AdminUserDetailsModal,
} from '../components/AdminOperationsPanels'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { AnalyticsSkeleton, StatGridSkeleton, TableSkeleton } from '../components/Skeletons'
import {
  formatDate,
  formatPrice,
  getStatusBadgeClasses,
  getStatusLabel,
} from '../utils/formatters'

const AdminAnalytics = lazy(() => import('../components/AdminAnalytics'))
const TABS = [
  'Overview',
  'System Audit',
  'Listings',
  'Users',
  'Orders',
  'Login Logs',
  'Reports',
  'Categories',
]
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
  const [listingSearch, setListingSearch] = useState('')
  const [userSearch, setUserSearch] = useState('')
  const [selectedUserId, setSelectedUserId] = useState('')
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
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) loadAll()
    })
    return () => {
      cancelled = true
    }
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
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) loadReports()
    })
    return () => {
      cancelled = true
    }
  }, [loadReports])

  if (!user) {
    return (
      <PageFrame>
        <EmptyState
          icon="shield"
          title="Administrator sign-in required"
          description="Sign in with an administrator account to access platform moderation."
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

  if (!isAdmin) {
    return (
      <PageFrame>
        <EmptyState
          icon="shield"
          title="Access restricted"
          description="Only SportX administrators can view and manage platform moderation tools."
          action={
            <a
              className="rounded-md inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-6 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
              href="#/"
            >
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

  const handleToggleFeatureListing = async (item) => {
    setNotice({ type: '', text: '' })
    const nextFeatured = !item.isFeatured
    try {
      await adminApi.featureListing(item._id, nextFeatured)
      setNotice({
        type: 'success',
        text: nextFeatured
          ? `"${item.title}" featured on marketplace.`
          : `Removed "${item.title}" from featured listings.`,
      })
      await loadAll()
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not update featured status.' })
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

  const inputClass =
    'rounded-md mt-1.5 w-full min-w-0 border border-sx-border bg-white px-3 py-2 text-xs text-sx-ink outline-none placeholder:text-sx-subtle focus:border-sx-primary focus:ring-1 focus:ring-sx-primary'

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Administration"
        title="Marketplace moderation"
        description="Monitor platform KPIs, moderate listings, resolve reports, and manage users and sport categories."
      />

      {loading && !overview ? (
        <StatGridSkeleton label="Loading platform metrics" />
      ) : (
        overview && (
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-lg flex flex-col border border-sx-border bg-white p-5 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                Users
              </span>
              <strong className="mt-3 font-display text-3xl font-extrabold text-sx-ink">
                {overview.users.total}
              </strong>
              <small className="mt-1 text-xs text-sx-subtle">
                {overview.users.active} active · {overview.users.suspended} suspended
              </small>
            </div>
            <div className="rounded-lg flex flex-col border border-sx-border bg-white p-5 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                Products
              </span>
              <strong className="mt-3 font-display text-3xl font-extrabold text-sx-primary-text">
                {overview.products.total}
              </strong>
              <small className="mt-1 text-xs text-sx-subtle">
                {overview.products.active} active · {overview.products.flagged} flagged
              </small>
            </div>
            <div className="rounded-lg flex flex-col border border-sx-border bg-white p-5 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                Orders
              </span>
              <strong className="mt-3 font-display text-3xl font-extrabold text-sx-ink">
                {overview.orders.total}
              </strong>
              <small className="mt-1 text-xs text-sx-subtle">
                {overview.orders.completed} completed
              </small>
            </div>
            <div className="rounded-lg flex flex-col border border-sx-border bg-white p-5 shadow-sm">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                Open reports
              </span>
              <strong className="mt-3 font-display text-3xl font-extrabold text-amber-700">
                {overview.reports.open}
              </strong>
              <small className="mt-1 text-xs text-sx-subtle">Pending moderation review</small>
            </div>
          </div>
        )
      )}

      <div
        className="rounded-md mb-5 inline-flex w-full flex-wrap gap-1 border border-sx-border bg-white p-1 sm:w-auto"
        role="tablist"
        aria-label="Admin sections"
      >
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            className={`flex-1 px-4 py-2 text-xs font-bold transition-colors sm:flex-initial ${
              activeTab === tab
                ? 'bg-sx-ink text-white'
                : 'bg-transparent text-sx-muted hover:bg-sx-canvas hover:text-sx-ink'
            }`}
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

      <Suspense fallback={<AnalyticsSkeleton />}>
        <AdminAnalytics active={activeTab === 'Overview'} refreshKey={analyticsRefreshKey} />
      </Suspense>

      {activeTab !== 'Overview' && (
        <section className="rounded-lg overflow-hidden border border-sx-border bg-white shadow-sm">
          {loading ? (
            <div className="p-5">
              <TableSkeleton rows={6} cols={5} label="Loading moderation data" />
            </div>
          ) : (
            <>
              {activeTab === 'System Audit' && <AdminSystemAuditPanel />}

              {activeTab === 'Login Logs' && <AdminLoginLogsPanel />}

              {activeTab === 'Orders' && <AdminOrdersPanel />}

              {activeTab === 'Listings' && (() => {
                const needle = listingSearch.trim().toLowerCase()
                const filteredListings = needle
                  ? listings.filter(
                      (item) =>
                        item.title?.toLowerCase().includes(needle) ||
                        item.brand?.toLowerCase().includes(needle) ||
                        item.sellerId?.fullName?.toLowerCase().includes(needle),
                    )
                  : listings

                return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sx-border px-5 py-4 md:px-6">
                    <div>
                      <h2 className="m-0 font-display text-lg font-bold text-sx-ink">
                        Product listings
                      </h2>
                      <p className="mt-1 text-xs text-sx-muted">
                        {filteredListings.length} listings shown · {listings.filter((i) => i.isFeatured).length} featured
                      </p>
                    </div>
                    <input
                      type="search"
                      value={listingSearch}
                      onChange={(e) => setListingSearch(e.target.value)}
                      placeholder="Filter listings by title, brand, seller…"
                      className="rounded-md w-full max-w-xs border border-sx-border bg-white px-3 py-2 text-xs text-sx-ink outline-none focus:border-sx-primary"
                    />
                  </div>
                  {filteredListings.length ? (
                    <div className="w-full overflow-x-auto">
                      <table className="w-full border-collapse text-left whitespace-nowrap">
                        <thead>
                          <tr className="border-b border-sx-border bg-sx-canvas text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                            <th className="px-5 py-3.5">Listing</th>
                            <th className="px-5 py-3.5">Seller</th>
                            <th className="px-5 py-3.5">Price</th>
                            <th className="px-5 py-3.5">Status</th>
                            <th className="px-5 py-3.5">Featured</th>
                            <th className="px-5 py-3.5">Moderation</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-sx-border text-xs text-sx-muted">
                          {filteredListings.map((item) => (
                            <tr key={item._id} className="hover:bg-sx-canvas/60">
                              <td className="px-5 py-4">
                                <strong className="text-sm font-bold text-sx-ink">{item.title}</strong>
                                <small className="mt-0.5 block text-[11px] text-sx-subtle">
                                  {item.categoryId?.name || item.categorySlug}
                                </small>
                              </td>
                              <td className="px-5 py-4 text-sx-ink">
                                {item.sellerId?.fullName || 'Seller'}
                              </td>
                              <td className="px-5 py-4 font-display text-sm font-bold text-sx-ink">
                                {formatPrice(item.price)}
                              </td>
                              <td className="px-5 py-4">
                                <span
                                  className={`inline-flex items-center border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${getStatusBadgeClasses(item.status)}`}
                                >
                                  {getStatusLabel(item.status)}
                                </span>
                              </td>
                              <td className="px-5 py-4">
                                {item.status === 'active' ? (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleFeatureListing(item)}
                                    className={`border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                                      item.isFeatured
                                        ? 'border-sx-ink bg-sx-accent text-sx-ink hover:bg-sx-accent-hover'
                                        : 'border-sx-border bg-white text-sx-muted hover:border-sx-primary hover:text-sx-primary-text-text'
                                    }`}
                                  >
                                    {item.isFeatured ? '★ Featured' : '☆ Feature'}
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-sx-subtle">—</span>
                                )}
                              </td>
                              <td className="px-5 py-4">
                                <div className="flex items-center gap-1.5">
                                  {item.status !== 'active' && (
                                    <button
                                      type="button"
                                      className="rounded-md border border-sx-primary/25 bg-sx-primary-soft px-2.5 py-1.5 text-[11px] font-bold text-sx-primary-text-text hover:bg-sx-primary hover:text-sx-ink"
                                      onClick={() => handleModerateListing(item._id, 'active')}
                                    >
                                      Approve
                                    </button>
                                  )}
                                  {item.status !== 'flagged' && (
                                    <button
                                      type="button"
                                      className="rounded-md border border-sx-border bg-white px-2.5 py-1.5 text-[11px] font-bold text-sx-ink hover:border-sx-ink"
                                      onClick={() => handleModerateListing(item._id, 'flagged')}
                                    >
                                      Flag
                                    </button>
                                  )}
                                  {item.status !== 'removed' && (
                                    <button
                                      type="button"
                                      className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-sx-danger hover:bg-sx-danger hover:text-white"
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
                    <div className="p-10 text-center text-sm text-sx-muted">No listings found.</div>
                  )}
                </>
                )
              })()}

              {activeTab === 'Users' && (() => {
                const needle = userSearch.trim().toLowerCase()
                const filteredUsers = needle
                  ? users.filter(
                      (u) =>
                        u.fullName?.toLowerCase().includes(needle) ||
                        u.email?.toLowerCase().includes(needle) ||
                        u.role?.toLowerCase().includes(needle),
                    )
                  : users

                return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sx-border px-5 py-4 md:px-6">
                    <div>
                      <h2 className="m-0 font-display text-lg font-bold text-sx-ink">
                        User accounts
                      </h2>
                      <p className="mt-1 text-xs text-sx-muted">
                        {filteredUsers.length} registered accounts
                      </p>
                    </div>
                    <input
                      type="search"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Filter users by name, email, role…"
                      className="rounded-md w-full max-w-xs border border-sx-border bg-white px-3 py-2 text-xs text-sx-ink outline-none focus:border-sx-primary"
                    />
                  </div>
                  <div className="w-full overflow-x-auto">
                    <table className="w-full border-collapse text-left whitespace-nowrap">
                      <thead>
                        <tr className="border-b border-sx-border bg-sx-canvas text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                          <th className="px-5 py-3.5">Name</th>
                          <th className="px-5 py-3.5">Email &amp; Last Login</th>
                          <th className="px-5 py-3.5">Role</th>
                          <th className="px-5 py-3.5">Status</th>
                          <th className="px-5 py-3.5">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sx-border text-xs text-sx-muted">
                        {filteredUsers.map((u) => (
                          <tr key={u._id} className="hover:bg-sx-canvas/60">
                            <td className="px-5 py-4">
                              <strong className="text-sm font-bold text-sx-ink">{u.fullName}</strong>
                              <small className="block text-[11px] text-sx-subtle">
                                {u.isEmailVerified === false ? 'Unverified email' : 'Verified'}
                              </small>
                            </td>
                            <td className="px-5 py-4 text-sx-ink">
                              <span>{u.email}</span>
                              <small className="block text-[11px] text-sx-subtle">
                                {u.lastLoginAt ? `Last login: ${formatDate(u.lastLoginAt)}` : 'No recent login'}
                              </small>
                            </td>
                            <td className="px-5 py-4">
                              {String(u._id) !== String(user._id) ? (
                                <select
                                  aria-label={`Role for ${u.fullName}`}
                                  value={u.role}
                                  onChange={(e) => handleRoleChange(u, e.target.value)}
                                  className="rounded-md border border-sx-border bg-white px-2.5 py-1 text-xs font-semibold text-sx-ink outline-none focus:border-sx-primary"
                                >
                                  <option value="buyer">buyer</option>
                                  <option value="seller">seller</option>
                                  <option value="admin">admin</option>
                                </select>
                              ) : (
                                <span className="font-bold text-sx-ink">{u.role}</span>
                              )}
                            </td>
                            <td className="px-5 py-4">
                              <span
                                className={`inline-flex items-center border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${getStatusBadgeClasses(u.accountStatus)}`}
                              >
                                {getStatusLabel(u.accountStatus)}
                              </span>
                            </td>
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  className="rounded-md border border-sx-border bg-white px-3 py-1.5 text-[11px] font-bold text-sx-ink hover:border-sx-primary hover:text-sx-primary-text-text"
                                  onClick={() => setSelectedUserId(u._id)}
                                >
                                  Inspect
                                </button>
                                {String(u._id) !== String(user._id) ? (
                                  <button
                                    type="button"
                                    className={`border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                                      u.accountStatus === 'suspended'
                                        ? 'border-sx-primary/25 bg-sx-primary-soft text-sx-primary-text-text hover:bg-sx-primary hover:text-sx-ink'
                                        : 'border-red-200 bg-red-50 text-sx-danger hover:bg-sx-danger hover:text-white'
                                    }`}
                                    onClick={() => handleToggleUserStatus(u)}
                                  >
                                    {u.accountStatus === 'suspended' ? 'Activate' : 'Suspend'}
                                  </button>
                                ) : (
                                  <small className="text-sx-subtle">Current admin</small>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
                )
              })()}

              {activeTab === 'Reports' && (
                <>
                  <div className="border-b border-sx-border px-5 py-4 md:px-6">
                    <h2 className="m-0 font-display text-lg font-bold text-sx-ink">
                      Reports queue
                    </h2>
                    <p className="mt-1 text-xs text-sx-muted">
                      {reportPagination.total} report{reportPagination.total === 1 ? '' : 's'} match
                      the filters · {overview?.reports?.open ?? 0} open platform-wide
                    </p>
                  </div>
                  <div className="px-5 pt-3 text-xs text-sx-muted md:px-6">
                    Open reports are shown oldest first. Search by report reason/details, target ID,
                    reporter name, or email.
                  </div>
                  <div className="grid grid-cols-1 items-end gap-3 p-5 md:grid-cols-[minmax(240px,2fr)_repeat(3,minmax(130px,1fr))] md:px-6">
                    <form
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2"
                      onSubmit={(event) => {
                        event.preventDefault()
                        setReportPage(1)
                        setReportQuery(reportSearchText.trim())
                        setSelectedReport(null)
                      }}
                    >
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-sx-ink">
                        Search reports
                        <input
                          className={inputClass}
                          value={reportSearchText}
                          onChange={(event) => setReportSearchText(event.target.value)}
                          maxLength={100}
                          placeholder="Reason, detail, reporter, or target ID"
                        />
                      </label>
                      <div className="flex gap-1.5">
                        <button
                          className="rounded-md h-[34px] border border-sx-primary bg-sx-primary px-3 text-xs font-bold text-sx-ink hover:bg-sx-primary-hover"
                          type="submit"
                        >
                          Search
                        </button>
                        <button
                          type="button"
                          className="rounded-md h-[34px] border border-sx-border bg-white px-3 text-xs font-bold text-sx-ink hover:border-sx-primary"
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
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-sx-ink">
                      Status
                      <select
                        className={inputClass}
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
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-sx-ink">
                      Target
                      <select
                        className={inputClass}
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
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-sx-ink">
                      Report age
                      <select
                        className={inputClass}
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
                    <div className="w-full overflow-x-auto">
                      <table className="w-full border-collapse text-left whitespace-nowrap">
                        <thead>
                          <tr className="border-b border-sx-border bg-sx-canvas text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                            <th className="px-5 py-3.5">Type</th>
                            <th className="px-5 py-3.5">Reason &amp; Details</th>
                            <th className="px-5 py-3.5">Reporter</th>
                            <th className="px-5 py-3.5">Date</th>
                            <th className="px-5 py-3.5">Status</th>
                            <th className="px-5 py-3.5">Review</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-sx-border text-xs text-sx-muted">
                          {reports.map((rep) => (
                            <tr key={rep._id} className="hover:bg-sx-canvas/60">
                              <td className="px-5 py-4">
                                <strong className="text-sm font-bold uppercase text-sx-ink">
                                  {rep.targetType}
                                </strong>
                                {rep.target?.title && (
                                  <small className="mt-0.5 block text-[11px] text-sx-subtle">
                                    {rep.target.title}
                                  </small>
                                )}
                                {rep.target?.fullName && (
                                  <small className="mt-0.5 block text-[11px] text-sx-subtle">
                                    {rep.target.fullName}
                                  </small>
                                )}
                                <small className="mt-0.5 block text-[11px] text-sx-subtle">
                                  Target {String(rep.targetId)}
                                </small>
                              </td>
                              <td className="px-5 py-4">
                                <strong className="text-sm font-bold text-sx-ink">
                                  {getReportReasonLabel(rep.reason)}
                                </strong>
                                {rep.details && (
                                  <small className="mt-0.5 block max-w-xs whitespace-normal text-[11px] text-sx-subtle">
                                    {rep.details}
                                  </small>
                                )}
                              </td>
                              <td className="px-5 py-4 text-sx-ink">
                                {rep.reporterId?.fullName || 'User'}
                                {rep.reporterId?.email && (
                                  <small className="mt-0.5 block text-[11px] text-sx-subtle">
                                    {rep.reporterId.email}
                                  </small>
                                )}
                              </td>
                              <td className="px-5 py-4 text-sx-ink">{formatDate(rep.createdAt)}</td>
                              <td className="px-5 py-4">
                                <span
                                  className={`inline-flex items-center border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${getStatusBadgeClasses(rep.status)}`}
                                >
                                  {getStatusLabel(rep.status)}
                                </span>
                              </td>
                              <td className="px-5 py-4">
                                <button
                                  type="button"
                                  className={`border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                                    rep.status === 'open'
                                      ? 'border-sx-primary/25 bg-sx-primary-soft text-sx-primary-text-text hover:bg-sx-primary hover:text-sx-ink'
                                      : 'border-sx-border bg-white text-sx-ink hover:border-sx-primary'
                                  }`}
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
                    <div className="p-10 text-center text-sm text-sx-muted">
                      {reportStatusFilter === 'open' &&
                      reportTypeFilter === 'all' &&
                      reportAgeFilter === 'any' &&
                      !reportQuery
                        ? 'All caught up. No open reports match this queue.'
                        : 'No reports match these filters.'}
                    </div>
                  )}

                  {reportPagination.totalPages > 1 && (
                    <div className="rounded-lg flex items-center justify-center gap-3 border-t border-sx-border p-4">
                      <button
                        type="button"
                        className="rounded-md h-9 border border-sx-border bg-white px-3.5 text-xs font-bold text-sx-ink disabled:opacity-45"
                        disabled={!reportPagination.hasPrevPage || reportsLoading}
                        onClick={() => setReportPage((page) => Math.max(1, page - 1))}
                      >
                        Previous
                      </button>
                      <span className="text-xs text-sx-muted">
                        Page {reportPagination.page} of {reportPagination.totalPages}
                      </span>
                      <button
                        type="button"
                        className="rounded-md h-9 border border-sx-border bg-white px-3.5 text-xs font-bold text-sx-ink disabled:opacity-45"
                        disabled={!reportPagination.hasNextPage || reportsLoading}
                        onClick={() => setReportPage((page) => page + 1)}
                      >
                        Next
                      </button>
                    </div>
                  )}

                  {selectedReport && (
                    <section
                      className="rounded-lg m-5 border border-sx-border bg-sx-canvas p-5"
                      aria-labelledby="report-detail-title"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="m-0 text-[11px] font-bold uppercase tracking-[0.14em] text-sx-primary-text">
                            Report details
                          </p>
                          <h3
                            id="report-detail-title"
                            className="mt-1 font-display text-lg font-bold capitalize text-sx-ink"
                          >
                            {selectedReport.targetType} report
                          </h3>
                        </div>
                        <button
                          type="button"
                          className="rounded-md border border-sx-border bg-white px-3 py-1.5 text-xs font-bold text-sx-ink hover:border-sx-ink"
                          onClick={() => setSelectedReport(null)}
                        >
                          Close
                        </button>
                      </div>

                      <dl className="my-4 grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-2">
                        <div>
                          <dt className="mb-1 text-[10px] font-bold uppercase text-sx-subtle">
                            Report ID
                          </dt>
                          <dd className="m-0 break-all text-xs text-sx-ink">{selectedReport._id}</dd>
                        </div>
                        <div>
                          <dt className="mb-1 text-[10px] font-bold uppercase text-sx-subtle">
                            Target ID
                          </dt>
                          <dd className="m-0 break-all text-xs text-sx-ink">
                            {String(selectedReport.targetId)}
                          </dd>
                        </div>
                        <div>
                          <dt className="mb-1 text-[10px] font-bold uppercase text-sx-subtle">
                            Reported target
                          </dt>
                          <dd className="m-0 text-xs text-sx-ink">
                            {selectedReport.target?.title ||
                              selectedReport.target?.fullName ||
                              'Target is no longer available'}
                            {selectedReport.target?.status &&
                              ` · ${getStatusLabel(selectedReport.target.status)}`}
                            {selectedReport.target?.accountStatus &&
                              ` · ${getStatusLabel(selectedReport.target.accountStatus)}`}
                          </dd>
                        </div>
                        <div>
                          <dt className="mb-1 text-[10px] font-bold uppercase text-sx-subtle">
                            Reason
                          </dt>
                          <dd className="m-0 text-xs text-sx-ink">
                            {getReportReasonLabel(selectedReport.reason)}
                          </dd>
                        </div>
                        <div>
                          <dt className="mb-1 text-[10px] font-bold uppercase text-sx-subtle">
                            Reported by
                          </dt>
                          <dd className="m-0 text-xs text-sx-ink">
                            {selectedReport.reporterId?.fullName || 'User'}
                            {selectedReport.reporterId?.email &&
                              ` · ${selectedReport.reporterId.email}`}
                          </dd>
                        </div>
                        <div>
                          <dt className="mb-1 text-[10px] font-bold uppercase text-sx-subtle">
                            Submitted
                          </dt>
                          <dd className="m-0 text-xs text-sx-ink">
                            {formatDate(selectedReport.createdAt)}
                          </dd>
                        </div>
                        <div>
                          <dt className="mb-1 text-[10px] font-bold uppercase text-sx-subtle">
                            Current status
                          </dt>
                          <dd className="m-0 text-xs text-sx-ink">
                            {getStatusLabel(selectedReport.status)}
                          </dd>
                        </div>
                        <div className="sm:col-span-2">
                          <dt className="mb-1 text-[10px] font-bold uppercase text-sx-subtle">
                            Reporter details
                          </dt>
                          <dd className="m-0 text-xs leading-relaxed text-sx-ink">
                            {selectedReport.details || 'No additional details were provided.'}
                          </dd>
                        </div>
                        {selectedReport.resolutionNote && (
                          <div className="sm:col-span-2">
                            <dt className="mb-1 text-[10px] font-bold uppercase text-sx-subtle">
                              Previous moderation note
                            </dt>
                            <dd className="m-0 text-xs leading-relaxed text-sx-ink">
                              {selectedReport.resolutionNote}
                            </dd>
                          </div>
                        )}
                      </dl>

                      {selectedReport.status === 'open' ? (
                        <form
                          className="rounded-lg flex flex-col gap-4 border-t border-sx-border pt-4"
                          onSubmit={handleResolveReport}
                        >
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <label className="block text-xs font-bold text-sx-ink">
                              Decision
                              <select
                                className={inputClass}
                                value={reportDecisionStatus}
                                onChange={(event) => setReportDecisionStatus(event.target.value)}
                              >
                                <option value="reviewed">Reviewed</option>
                                <option value="resolved">Resolved</option>
                                <option value="dismissed">Dismissed</option>
                              </select>
                            </label>
                            <label className="block text-xs font-bold text-sx-ink">
                              Moderation action
                              <select
                                className={inputClass}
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
                          <label className="block text-xs font-bold text-sx-ink">
                            Moderation reason
                            <textarea
                              className={`${inputClass} resize-y`}
                              value={resolutionNote}
                              onChange={(event) => setResolutionNote(event.target.value)}
                              rows={3}
                              minLength={5}
                              maxLength={500}
                              required
                              placeholder="Explain the review and why this decision or action was taken."
                            />
                          </label>
                          <div className="flex flex-wrap items-center gap-3">
                            <button
                              className="rounded-md inline-flex h-10 items-center justify-center border border-sx-primary bg-sx-primary px-5 text-xs font-bold text-sx-ink hover:bg-sx-primary-hover disabled:opacity-50"
                              type="submit"
                              disabled={resolutionNote.trim().length < 5}
                            >
                              Save moderation decision
                            </button>
                            <span className="text-xs text-sx-muted">
                              The reason is saved with the report&apos;s moderation decision.
                            </span>
                          </div>
                        </form>
                      ) : (
                        <p className="rounded-lg m-0 border-l-2 border-sx-primary bg-sx-primary-soft px-3.5 py-2.5 text-xs leading-relaxed text-sx-ink">
                          {selectedReport.resolutionNote || 'No moderation note was recorded.'}
                        </p>
                      )}
                    </section>
                  )}
                </>
              )}

              {activeTab === 'Categories' && (
                <>
                  <div className="border-b border-sx-border px-5 py-4 md:px-6">
                    <h2 className="m-0 font-display text-lg font-bold text-sx-ink">
                      Sports categories
                    </h2>
                    <p className="mt-1 text-xs text-sx-muted">
                      Maintain the active sport taxonomy across the marketplace.
                    </p>
                  </div>
                  <form className="rounded-lg border-b border-sx-border p-5 md:px-6" onSubmit={handleAddCategory}>
                    <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[minmax(0,360px)_auto]">
                      <label className="block text-xs font-bold text-sx-ink">
                        New sport category
                        <input
                          className="rounded-md mt-2 w-full border border-sx-border bg-white px-3.5 py-2.5 text-sm text-sx-ink outline-none placeholder:text-sx-subtle focus:border-sx-primary focus:ring-1 focus:ring-sx-primary"
                          value={categoryName}
                          onChange={(event) => setCategoryName(event.target.value)}
                          placeholder="e.g. Table Tennis, Hockey"
                          required
                        />
                      </label>
                      <div>
                        <button
                          className="rounded-md inline-flex h-[42px] items-center justify-center border border-sx-primary bg-sx-primary px-5 text-xs font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
                          type="submit"
                        >
                          Add category
                        </button>
                      </div>
                    </div>
                  </form>
                  <div className="w-full overflow-x-auto">
                    <table className="w-full border-collapse text-left whitespace-nowrap">
                      <thead>
                        <tr className="border-b border-sx-border bg-sx-canvas text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                          <th className="px-5 py-3.5">Name</th>
                          <th className="px-5 py-3.5">Slug</th>
                          <th className="px-5 py-3.5">Status</th>
                          <th className="px-5 py-3.5">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sx-border text-xs text-sx-muted">
                        {categories.map((cat) => (
                          <tr key={cat._id} className="hover:bg-sx-canvas/60">
                            <td className="px-5 py-4">
                              <strong className="text-sm font-bold text-sx-ink">{cat.name}</strong>
                            </td>
                            <td className="px-5 py-4">
                              <code className="rounded-full bg-sx-canvas px-2 py-0.5 text-xs text-sx-ink">
                                {cat.slug}
                              </code>
                            </td>
                            <td className="px-5 py-4">
                              <span
                                className={`inline-flex items-center border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${getStatusBadgeClasses(cat.isActive ? 'active' : 'removed')}`}
                              >
                                {cat.isActive ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                            <td className="px-5 py-4">
                              <button
                                type="button"
                                className="rounded-md border border-sx-border bg-white px-3 py-1.5 text-[11px] font-bold text-sx-ink hover:border-sx-primary hover:text-sx-primary-text-text"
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

      <AdminUserDetailsModal
        userId={selectedUserId}
        currentAdminId={user._id}
        onClose={() => setSelectedUserId('')}
        onUserChanged={loadAll}
      />
    </PageFrame>
  )
}
