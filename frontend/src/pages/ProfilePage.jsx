import { useCallback, useEffect, useState } from 'react'
import { authApi, reportsApi, usersApi } from '../api'
import EmptyState from '../components/EmptyState'
import PageFrame from '../components/PageFrame'
import PageHeader from '../components/PageHeader'
import { TableSkeleton } from '../components/Skeletons'
import { formatDate, getInitials, getStatusLabel } from '../utils/formatters'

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
  const [reports, setReports] = useState([])
  const [reportsLoading, setReportsLoading] = useState(false)
  const [reportsError, setReportsError] = useState('')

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

  useEffect(() => {
    loadReports()
  }, [loadReports])

  if (!user) {
    return (
      <PageFrame className="narrow-page">
        <EmptyState
          icon="user"
          title="Sign in to view your profile"
          description="Update your contact details, city, and buyer/seller account settings."
          action={
            <button className="primary-action page-action" onClick={onRequireAuth}>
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
        // Reflect server-normalized values in the form without remounting the screen.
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
      onSignOut()
    }
  }

  return (
    <PageFrame className="narrow-page">
      <PageHeader
        eyebrow="Your account"
        title="Profile"
        description="Keep your contact, location, and role settings up to date for smoother handovers."
      />
      <section className="panel profile-panel">
        <div className="profile-summary">
          <span className="profile-avatar">{getInitials(fullName || user.fullName)}</span>
          <div>
            <h2>{fullName || user.fullName}</h2>
            <p>
              {(user.role || 'buyer').toUpperCase()} account · {user.email}
            </p>
          </div>
        </div>

        <form className="listing-form" onSubmit={submitProfile}>
          <label>
            Full name
            <input
              required
              minLength={2}
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
            />
          </label>

          <label>
            Email address
            <input type="email" value={user.email} disabled />
          </label>

          <div className="form-row">
            <label>
              Phone
              <input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="+92 300 1234567"
              />
            </label>
            <label>
              Account role
              {user.role === 'admin' ? (
                <input value="Administrator" disabled />
              ) : (
                <select value={role} onChange={(event) => setRole(event.target.value)}>
                  <option value="buyer">Buyer</option>
                  <option value="seller">Seller</option>
                </select>
              )}
            </label>
          </div>

          <div className="form-row">
            <label>
              City
              <input
                value={city}
                onChange={(event) => setCity(event.target.value)}
                placeholder="e.g. Lahore, Karachi"
              />
            </label>
            <label>
              Area (optional)
              <input
                value={area}
                onChange={(event) => setArea(event.target.value)}
                placeholder="e.g. Gulberg, Clifton"
              />
            </label>
          </div>

          <button className="primary-action full-width" type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save profile'}
          </button>

          {notice.text && (
            <p
              className={`form-notice ${notice.type === 'success' ? 'success-notice' : ''}`}
              role="status"
              style={notice.type === 'error' ? { color: '#b42318' } : undefined}
            >
              {notice.text}
            </p>
          )}
        </form>

        <div style={{ marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid rgba(0,0,0,0.08)' }}>
          <button type="button" className="quiet-button danger-button" onClick={handleLogoutAll}>
            Sign out of all devices
          </button>
        </div>
      </section>

      <section className="panel table-panel profile-reports-panel">
        <div className="panel-heading">
          <div>
            <h2>Reports you submitted</h2>
            <p>Track the moderation status of reports you have filed from listings.</p>
          </div>
          <button type="button" className="quiet-button" onClick={loadReports} disabled={reportsLoading}>
            Refresh
          </button>
        </div>

        {reportsError ? (
          <p className="form-notice messages-error" role="alert">
            <span>{reportsError}</span>
            <button type="button" className="quiet-button" onClick={loadReports}>
              Try again
            </button>
          </p>
        ) : reportsLoading ? (
          <div className="p-5">
            <TableSkeleton rows={3} cols={4} label="Loading your submitted reports" />
          </div>
        ) : reports.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Reason</th>
                  <th>Target</th>
                  <th>Submitted</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((report) => (
                  <tr key={report._id}>
                    <td>
                      <strong>{getReportReasonLabel(report.reason)}</strong>
                      {report.details && (
                        <small className="cell-subtitle">{report.details}</small>
                      )}
                      {report.resolutionNote && (
                        <small className="cell-subtitle">Moderation note: {report.resolutionNote}</small>
                      )}
                    </td>
                    <td>
                      {report.targetType === 'product' ? 'Listing' : 'Member account'}
                      <small className="cell-subtitle">Target {String(report.targetId)}</small>
                    </td>
                    <td>{formatDate(report.createdAt)}</td>
                    <td>
                      <span className={`status-pill ${report.status}`}>
                        {getStatusLabel(report.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="admin-empty">
              You have not submitted any reports. Use "Report this listing" in a product's details
              to flag a concern for moderation.
          </div>
        )}
      </section>
    </PageFrame>
  )
}
