import { useCallback, useEffect, useState } from 'react'
import { productsApi } from '../api/index.js'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { StatGridSkeleton, TableSkeleton } from '../components/Skeletons'
import { formatPrice, getStatusBadgeClasses, mapProductForUi } from '../utils/formatters.js'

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
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) loadListings()
    })
    return () => {
      cancelled = true
    }
  }, [loadListings])

  if (!user) {
    return (
      <PageFrame>
        <EmptyState
          icon="plus"
          title="Sign in to access Seller hub"
          description="Manage your sports equipment listings and track status updates."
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

  if (user.role !== 'seller' && user.role !== 'admin') {
    return (
      <PageFrame>
        <EmptyState
          icon="plus"
          title="Seller account required"
          description="Switch your account type to Seller in your Profile to publish and manage listings."
          action={
            <a
              className="rounded-md inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-6 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
              href="#/profile"
            >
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
          <a
            className="rounded-md inline-flex h-11 items-center justify-center gap-2 border border-sx-accent bg-sx-accent px-5 text-sm font-bold text-sx-ink transition-colors hover:border-sx-accent-hover hover:bg-sx-accent-hover"
            href="#/seller/new"
          >
            <Icon name="plus" size={16} />
            New listing
          </a>
        }
      />

      {loading ? (
        <StatGridSkeleton label="Loading seller metrics" />
      ) : (
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-lg flex flex-col border border-sx-border bg-white p-5 shadow-sm">
            <span className="text-[11px] font-bold uppercase tracking-wider text-sx-muted">
              Total listings
            </span>
            <strong className="mt-3 font-display text-3xl font-extrabold text-sx-ink">
              {totalStorefrontCount}
            </strong>
            <small className="mt-1 text-xs text-sx-subtle">Across your storefront</small>
          </div>
          <div className="rounded-lg flex flex-col border border-sx-border bg-white p-5 shadow-sm">
            <span className="text-[11px] font-bold uppercase tracking-wider text-sx-muted">
              Active
            </span>
            <strong className="mt-3 font-display text-3xl font-extrabold text-sx-primary-text">
              {activeCount}
            </strong>
            <small className="mt-1 text-xs text-sx-subtle">Live in marketplace</small>
          </div>
          <div className="rounded-lg flex flex-col border border-sx-border bg-white p-5 shadow-sm">
            <span className="text-[11px] font-bold uppercase tracking-wider text-sx-muted">
              Reserved / Sold
            </span>
            <strong className="mt-3 font-display text-3xl font-extrabold text-sx-ink">
              {reservedCount + soldCount}
            </strong>
            <small className="mt-1 text-xs text-sx-subtle">Orders in progress or done</small>
          </div>
          <div className="rounded-lg flex flex-col border border-sx-border bg-white p-5 shadow-sm">
            <span className="text-[11px] font-bold uppercase tracking-wider text-sx-muted">
              Seller rating
            </span>
            <strong className="mt-3 inline-flex items-center gap-1.5 font-display text-3xl font-extrabold text-sx-ink">
              {user.ratingCount ? user.ratingAvg.toFixed(1) : '—'}
              <Icon className="fill-amber-400 text-amber-400" name="star" size={18} />
            </strong>
            <small className="mt-1 text-xs text-sx-subtle">
              {user.ratingCount
                ? `Based on ${user.ratingCount} verified review${user.ratingCount === 1 ? '' : 's'}`
                : 'No reviews yet'}
            </small>
          </div>
        </div>
      )}

      <div
        className="rounded-md mb-5 inline-flex flex-wrap gap-1 border border-sx-border bg-white p-1"
        role="tablist"
        aria-label="Filter listings by status"
      >
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={statusFilter === tab}
            className={`px-4 py-2 text-xs font-bold transition-colors ${
              statusFilter === tab
                ? 'bg-sx-ink text-white'
                : 'bg-transparent text-sx-muted hover:bg-sx-canvas hover:text-sx-ink'
            }`}
            onClick={() => setStatusFilter(tab)}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {notice && (
        <p
          className="rounded-lg mb-4 border-l-2 border-sx-danger bg-red-50 px-4 py-3 text-sm font-medium text-sx-danger"
          role="alert"
        >
          {notice}
        </p>
      )}

      <section className="rounded-lg overflow-hidden border border-sx-border bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sx-border px-5 py-4 md:px-6">
          <div>
            <h2 className="m-0 font-display text-lg font-bold text-sx-ink">Manage listings</h2>
            <p className="mt-1 text-xs text-sx-muted">
              Edit details, change availability, or remove an item from your storefront.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-5">
            <TableSkeleton rows={5} cols={5} label="Loading your listings" />
          </div>
        ) : visibleListings.length ? (
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left whitespace-nowrap">
              <thead>
                <tr className="border-b border-sx-border bg-sx-canvas text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                  <th className="px-5 py-3.5">Item</th>
                  <th className="px-5 py-3.5">Price</th>
                  <th className="px-5 py-3.5">Qty</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sx-border text-xs text-sx-muted">
                {visibleListings.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-sx-canvas/60">
                    <td className="px-5 py-4">
                      <div className="flex min-w-[230px] items-center gap-3">
                        {item.image && (
                          <img
                            className="rounded-md h-11 w-11 shrink-0 border border-sx-border bg-sx-soft object-cover"
                            src={item.image}
                            alt=""
                          />
                        )}
                        <span className="flex flex-col gap-0.5">
                          <strong className="text-sm font-bold text-sx-ink">{item.name}</strong>
                          <small className="text-[11px] text-sx-subtle">
                            {item.category} · {item.condition} · {item.viewsCount} views
                          </small>
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-display text-sm font-bold text-sx-ink">
                      {formatPrice(item.price)}
                    </td>
                    <td className="px-5 py-4 text-sx-ink">{item.quantity}</td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${getStatusBadgeClasses(item.statusRaw)}`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      {item.statusRaw !== 'flagged' && item.statusRaw !== 'removed' ? (
                        <div className="flex items-center gap-1.5">
                          <a
                            className="rounded-md border border-sx-border bg-white px-2.5 py-1.5 text-[11px] font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
                            href={`#/seller/edit/${item.id}`}
                          >
                            Edit
                          </a>
                          {item.statusRaw !== 'active' && (
                            <button
                              type="button"
                              className="rounded-md border border-sx-primary/25 bg-sx-primary-soft px-2.5 py-1.5 text-[11px] font-bold text-sx-primary-text-text transition-colors hover:bg-sx-primary hover:text-sx-ink"
                              onClick={() => handleStatusChange(item.id, 'active')}
                            >
                              Set active
                            </button>
                          )}
                          {item.statusRaw === 'active' && (
                            <button
                              type="button"
                              className="rounded-md border border-sx-border bg-sx-canvas px-2.5 py-1.5 text-[11px] font-bold text-sx-ink transition-colors hover:border-sx-ink"
                              onClick={() => handleStatusChange(item.id, 'reserved')}
                            >
                              Mark reserved
                            </button>
                          )}
                          {item.statusRaw !== 'sold' && (
                            <button
                              type="button"
                              className="rounded-md border border-sx-border bg-sx-canvas px-2.5 py-1.5 text-[11px] font-bold text-sx-ink transition-colors hover:border-sx-ink"
                              onClick={() => handleStatusChange(item.id, 'sold')}
                            >
                              Mark sold
                            </button>
                          )}
                          <button
                            type="button"
                            className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-sx-danger transition-colors hover:bg-sx-danger hover:text-white"
                            onClick={() => handleRemove(item)}
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <small className="text-sx-subtle">Managed by moderation</small>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5">
            <EmptyState
              icon="plus"
              title="No listings found"
              description="Publish your first item to start your SportX storefront."
              action={
                <a
                  className="rounded-md inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-6 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover"
                  href="#/seller/new"
                >
                  Create a listing
                </a>
              }
            />
          </div>
        )}
      </section>
    </PageFrame>
  )
}
