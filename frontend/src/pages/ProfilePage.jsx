import { useCallback, useEffect, useState } from 'react'
import { authApi, reportsApi, usersApi } from '../api'
import { clearAllTrustedDeviceTokens, setAuthToken } from '../api/client.js'
import EmptyState from '../components/EmptyState'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { TableSkeleton } from '../components/Skeletons'
import {
  formatDate,
  formatTime,
  getInitials,
  getStatusBadgeClasses,
  getStatusLabel,
} from '../utils/formatters'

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

export default function ProfilePage({ user, onUserUpdated, onSignOut, onRequireAuth }) {
  const [fullName, setFullName] = useState(user?.fullName || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [role, setRole] = useState(user?.role || 'buyer')
  const [city, setCity] = useState(user?.location?.city || '')
  const [area, setArea] = useState(user?.location?.area || '')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState({ type: '', text: '' })
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)
  const [passwordNotice, setPasswordNotice] = useState({ type: '', text: '' })
  const [reports, setReports] = useState([])
  const [reportsLoading, setReportsLoading] = useState(false)
  const [reportsError, setReportsError] = useState('')
  const [loginHistory, setLoginHistory] = useState([])
  const [loginHistoryLoading, setLoginHistoryLoading] = useState(false)

  const loadReports = useCallback(async () => {
    if (!user) return
    setReportsLoading(true)
    setReportsError('')
    try {
      const res = await reportsApi.getMine()
      setReports(res?.data?.reports || [])
    } catch (err) {
      setReportsError(err.message || 'Could not load your submitted reports.')
    } finally {
      setReportsLoading(false)
    }
  }, [user])

  const loadLoginHistory = useCallback(async () => {
    if (!user) return
    setLoginHistoryLoading(true)
    try {
      const res = await usersApi.getLoginHistory()
      setLoginHistory(res?.data?.logs || [])
    } catch {
      setLoginHistory([])
    } finally {
      setLoginHistoryLoading(false)
    }
  }, [user])

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => {
      if (!cancelled) {
        loadReports()
        loadLoginHistory()
      }
    })
    return () => {
      cancelled = true
    }
  }, [loadReports, loadLoginHistory])

  if (!user) {
    return (
      <PageFrame narrow>
        <EmptyState
          icon="user"
          title="Sign in to view your profile"
          description="Update your contact details, city, and buyer/seller account settings."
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

  const submitProfile = async (event) => {
    event.preventDefault()
    setSaving(true)
    setNotice({ type: '', text: '' })

    try {
      const payload = {
        fullName: fullName.trim(),
        phone: phone.trim(),
        location: { city: city.trim(), area: area.trim() },
      }
      if (user.role !== 'admin') {
        payload.role = role
      }

      const res = await usersApi.updateMe(payload)
      const updatedUser = res?.data?.user
      if (updatedUser) {
        setFullName(updatedUser.fullName || '')
        setPhone(updatedUser.phone || '')
        setRole(updatedUser.role || 'buyer')
        setCity(updatedUser.location?.city || '')
        setArea(updatedUser.location?.area || '')
        onUserUpdated(updatedUser)
      }
      setNotice({ type: 'success', text: 'Profile saved successfully.' })
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Could not update profile.' })
    } finally {
      setSaving(false)
    }
  }

  const handleLogoutAll = async () => {
    try {
      await authApi.logoutAll()
    } catch {
      // Sign out locally even if token already expired
    } finally {
      clearAllTrustedDeviceTokens()
      onSignOut()
    }
  }

  const submitPasswordChange = async (event) => {
    event.preventDefault()
    setPasswordNotice({ type: '', text: '' })

    if (newPassword !== confirmPassword) {
      setPasswordNotice({ type: 'error', text: 'New password and confirmation do not match.' })
      return
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setPasswordNotice({
        type: 'error',
        text: 'New password must be at least 8 characters and include a letter and a number.',
      })
      return
    }

    setChangingPassword(true)
    try {
      const res = await authApi.changePassword({
        currentPassword,
        newPassword,
      })
      if (res?.data?.token) {
        setAuthToken(res.data.token)
      }
      clearAllTrustedDeviceTokens()
      if (res?.data?.user) {
        onUserUpdated(res.data.user)
      }
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordNotice({
        type: 'success',
        text: 'Password updated. Other sessions have been signed out automatically.',
      })
    } catch (err) {
      setPasswordNotice({ type: 'error', text: err.message || 'Could not update password.' })
    } finally {
      setChangingPassword(false)
    }
  }

  const inputClass =
    'rounded-md mt-2 w-full border border-sx-border bg-white px-3.5 py-2.5 text-sm text-sx-ink outline-none placeholder:text-sx-subtle focus:border-sx-primary focus:ring-1 focus:ring-sx-primary disabled:bg-sx-canvas disabled:text-sx-muted'

  return (
    <PageFrame narrow>
      <PageHeader
        eyebrow="Your account"
        title="Profile"
        description="Keep your contact, location, and role settings up to date for smoother handovers."
      />

      <section className="rounded-lg mb-6 border border-sx-border bg-white p-6 md:p-8 shadow-sm">
        <div className="rounded-lg mb-6 flex items-center gap-4 border-b border-sx-border pb-6">
          <span className="rounded-md grid h-14 w-14 shrink-0 place-items-center bg-sx-ink font-display text-lg font-extrabold text-white">
            {getInitials(fullName || user.fullName)}
          </span>
          <div className="min-w-0">
            <h2 className="m-0 truncate font-display text-xl font-bold text-sx-ink">
              {fullName || user.fullName}
            </h2>
            <p className="mt-1 truncate text-xs font-medium text-sx-muted">
              <span className="font-bold uppercase tracking-wider text-sx-primary-text">
                {user.role || 'buyer'}
              </span>{' '}
              account · {user.email}
            </p>
          </div>
        </div>

        <form className="flex flex-col gap-4" onSubmit={submitProfile}>
          <label className="block text-xs font-bold text-sx-ink">
            Full name
            <input
              className={inputClass}
              required
              minLength={2}
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
            />
          </label>

          <label className="block text-xs font-bold text-sx-ink">
            Email address
            <input className={inputClass} type="email" value={user.email} disabled />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-xs font-bold text-sx-ink">
              Phone
              <input
                className={inputClass}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="+92 300 1234567"
              />
            </label>
            <label className="block text-xs font-bold text-sx-ink">
              Account role
              {user.role === 'admin' ? (
                <input className={inputClass} value="Administrator" disabled />
              ) : (
                <select
                  className={inputClass}
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                >
                  <option value="buyer">Buyer</option>
                  <option value="seller">Seller</option>
                </select>
              )}
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-xs font-bold text-sx-ink">
              City
              <input
                className={inputClass}
                value={city}
                onChange={(event) => setCity(event.target.value)}
                placeholder="e.g. Lahore, Karachi"
              />
            </label>
            <label className="block text-xs font-bold text-sx-ink">
              Area <span className="font-medium text-sx-subtle">(optional)</span>
              <input
                className={inputClass}
                value={area}
                onChange={(event) => setArea(event.target.value)}
                placeholder="e.g. Gulberg, Clifton"
              />
            </label>
          </div>

          <button
            className="rounded-md mt-2 inline-flex h-12 w-full items-center justify-center border border-sx-primary bg-sx-primary px-6 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover disabled:opacity-50"
            type="submit"
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save profile'}
          </button>

          {notice.text && (
            <p
              className={`border-l-2 px-4 py-3 text-sm font-medium ${
                notice.type === 'success'
                  ? 'border-sx-primary bg-sx-primary-soft text-sx-primary-text-text'
                  : 'border-sx-danger bg-red-50 text-sx-danger'
              }`}
              role="status"
            >
              {notice.text}
            </p>
          )}
        </form>

        <div className="rounded-lg mt-6 flex items-center justify-between gap-4 border-t border-sx-border pt-5">
          <span className="text-xs text-sx-muted">
            Revoke active sessions across browsers and devices.
          </span>
          <button
            type="button"
            className="rounded-md shrink-0 border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-sx-danger transition-colors hover:bg-sx-danger hover:text-white"
            onClick={handleLogoutAll}
          >
            Sign out of all devices
          </button>
        </div>
      </section>

      <section className="rounded-lg mb-6 overflow-hidden border border-sx-border bg-white shadow-sm">
        <div className="border-b border-sx-border px-5 py-4 md:px-6">
          <h2 className="m-0 font-display text-lg font-bold text-sx-ink">Account security</h2>
          <p className="mt-1 text-xs text-sx-muted">
            Update your password. Changing your password invalidates older sessions on other devices.
          </p>
        </div>
        <form className="flex flex-col gap-4 p-6 md:p-8" onSubmit={submitPasswordChange}>
          <label className="block text-xs font-bold text-sx-ink">
            Current password
            <input
              className={inputClass}
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              placeholder="Enter your current password"
            />
          </label>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-xs font-bold text-sx-ink">
              New password
              <input
                className={inputClass}
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                placeholder="Min 8 chars, letters & numbers"
              />
            </label>
            <label className="block text-xs font-bold text-sx-ink">
              Confirm new password
              <input
                className={inputClass}
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Re-enter new password"
              />
            </label>
          </div>
          <button
            className="rounded-md mt-1 inline-flex h-11 w-full items-center justify-center border border-sx-ink bg-sx-ink px-6 text-sm font-bold text-sx-ink transition-colors hover:border-sx-primary hover:bg-sx-primary disabled:opacity-50 sm:w-auto sm:self-start"
            type="submit"
            disabled={changingPassword}
          >
            {changingPassword ? 'Updating password...' : 'Update password'}
          </button>
          {passwordNotice.text && (
            <p
              className={`border-l-2 px-4 py-3 text-sm font-medium ${
                passwordNotice.type === 'success'
                  ? 'border-sx-primary bg-sx-primary-soft text-sx-primary-text-text'
                  : 'border-sx-danger bg-red-50 text-sx-danger'
              }`}
              role="status"
            >
              {passwordNotice.text}
            </p>
          )}
        </form>
      </section>

      <section className="rounded-lg overflow-hidden border border-sx-border bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sx-border px-5 py-4 md:px-6">
          <div>
            <h2 className="m-0 font-display text-lg font-bold text-sx-ink">
              Reports you submitted
            </h2>
            <p className="mt-1 text-xs text-sx-muted">
              Track the moderation status of reports you have filed from listings.
            </p>
          </div>
          <button
            type="button"
            className="rounded-md border border-sx-border bg-white px-3.5 py-2 text-xs font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text disabled:opacity-50"
            onClick={loadReports}
            disabled={reportsLoading}
          >
            Refresh
          </button>
        </div>

        {reportsError ? (
          <div
            className="rounded-lg m-5 flex flex-wrap items-center justify-between gap-3 border-l-2 border-sx-danger bg-red-50 px-4 py-3 text-sm text-sx-danger"
            role="alert"
          >
            <span>{reportsError}</span>
            <button
              type="button"
              className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-sx-ink"
              onClick={loadReports}
            >
              Try again
            </button>
          </div>
        ) : reportsLoading ? (
          <div className="p-5">
            <TableSkeleton rows={3} cols={4} label="Loading your submitted reports" />
          </div>
        ) : reports.length ? (
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left whitespace-nowrap">
              <thead>
                <tr className="border-b border-sx-border bg-sx-canvas text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                  <th className="px-5 py-3.5">Reason</th>
                  <th className="px-5 py-3.5">Target</th>
                  <th className="px-5 py-3.5">Submitted</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sx-border text-xs text-sx-muted">
                {reports.map((report) => (
                  <tr key={report._id} className="hover:bg-sx-canvas/60">
                    <td className="px-5 py-4">
                      <strong className="text-sm font-bold text-sx-ink">
                        {getReportReasonLabel(report.reason)}
                      </strong>
                      {report.details && (
                        <small className="mt-1 block max-w-xs whitespace-normal text-[11px] text-sx-subtle">
                          {report.details}
                        </small>
                      )}
                      {report.resolutionNote && (
                        <small className="mt-1 block max-w-xs whitespace-normal text-[11px] text-sx-primary-text">
                          Moderation note: {report.resolutionNote}
                        </small>
                      )}
                    </td>
                    <td className="px-5 py-4 text-sx-ink">
                      {report.targetType === 'product' ? 'Listing' : 'Member account'}
                      <small className="mt-1 block text-[11px] text-sx-subtle">
                        Target {String(report.targetId)}
                      </small>
                    </td>
                    <td className="px-5 py-4 text-sx-ink">{formatDate(report.createdAt)}</td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${getStatusBadgeClasses(report.status)}`}
                      >
                        {getStatusLabel(report.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-6 py-10 text-center text-xs leading-6 text-sx-muted">
            You have not submitted any reports. Use &ldquo;Report this listing&rdquo; in a
            product&apos;s details to flag a concern for moderation.
          </div>
        )}
      </section>

      <section className="rounded-lg mt-6 overflow-hidden border border-sx-border bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sx-border px-5 py-4 md:px-6">
          <div>
            <h2 className="m-0 font-display text-lg font-bold text-sx-ink">
              Recent login &amp; security activity
            </h2>
            <p className="mt-1 text-xs text-sx-muted">
              Latest sign-ins, remembered-device sessions, and security actions on your account.
            </p>
          </div>
          <button
            type="button"
            className="rounded-md border border-sx-border bg-white px-3 py-1.5 text-xs font-bold text-sx-ink hover:border-sx-primary hover:text-sx-primary-text-text"
            onClick={loadLoginHistory}
          >
            Refresh
          </button>
        </div>

        {loginHistoryLoading ? (
          <div className="p-5">
            <TableSkeleton rows={3} cols={4} label="Loading your login history" />
          </div>
        ) : loginHistory.length ? (
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left whitespace-nowrap">
              <thead>
                <tr className="border-b border-sx-border bg-sx-canvas text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                  <th className="px-5 py-3.5">Event</th>
                  <th className="px-5 py-3.5">Device / IP</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sx-border text-xs text-sx-muted">
                {loginHistory.map((item) => (
                  <tr key={item._id || `${item.createdAt}-${item.eventType}`} className="hover:bg-sx-canvas/60">
                    <td className="px-5 py-3.5">
                      <strong className="font-bold text-sx-ink">{item.eventType.replaceAll('_', ' ')}</strong>
                      <small className="block text-[11px] text-sx-subtle">Method: {item.method}</small>
                    </td>
                    <td className="px-5 py-3.5 text-sx-ink">
                      {item.deviceSummary || 'Browser'}
                      <small className="block font-mono text-[11px] text-sx-subtle">{item.ip || '—'}</small>
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center border px-2 py-0.5 text-[10px] font-bold uppercase ${getStatusBadgeClasses(item.status)}`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-sx-ink">
                      {formatDate(item.createdAt)} {formatTime(item.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-6 py-8 text-center text-xs text-sx-muted">
            No login activity recorded yet.
          </div>
        )}
      </section>
    </PageFrame>
  )
}
