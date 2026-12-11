import { useEffect, useState } from 'react'
import { authApi } from '../api/index.js'
import { setAuthToken } from '../api/client.js'
import Icon from './Icon'

export default function AuthDialog({ onClose, onAuthenticated }) {
  const [mode, setMode] = useState('login')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    const formData = new FormData(event.currentTarget)
    const email = String(formData.get('email') || '').trim()
    const password = String(formData.get('password') || '')

    try {
      let response
      if (mode === 'register') {
        response = await authApi.register({
          fullName: String(formData.get('fullName') || '').trim(),
          email,
          password,
          phone: String(formData.get('phone') || '').trim(),
          role: String(formData.get('role') || 'buyer'),
          location: {
            city: String(formData.get('city') || '').trim(),
          },
        })
      } else {
        response = await authApi.login({ email, password })
      }

      const { token, user } = response.data
      setAuthToken(token)
      onAuthenticated(user)
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="modal form-modal auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="modal-close" onClick={onClose} aria-label="Close">
          <Icon name="close" />
        </button>
        <img className="auth-logo-icon" src="/sportx-logo-icon.svg" alt="SportX" />
        <h2 id="auth-title">{mode === 'login' ? 'Welcome to SportX' : 'Create your account'}</h2>
        <p>
          {mode === 'login'
            ? 'Sign in to save gear, message sellers, and manage orders.'
            : 'Join SportX as a buyer or seller.'}
        </p>

        {error && (
          <p className="form-notice" role="alert" style={{ color: '#b42318', marginBottom: '0.75rem' }}>
            {error}
          </p>
        )}

        <form onSubmit={submit}>
          {mode === 'register' && (
            <>
              <label>
                Full name
                <input name="fullName" required minLength={2} autoComplete="name" placeholder="Your full name" />
              </label>
              <label>
                Account type
                <select name="role" defaultValue="buyer">
                  <option value="buyer">Buyer</option>
                  <option value="seller">Seller</option>
                </select>
              </label>
              <label>
                City
                <input name="city" autoComplete="address-level2" placeholder="e.g. Lahore, Karachi, Islamabad" />
              </label>
              <label>
                Phone (optional)
                <input name="phone" autoComplete="tel" placeholder="+92 300 1234567" />
              </label>
            </>
          )}
          <label>
            Email
            <input name="email" required type="email" autoComplete="email" placeholder="you@example.com" />
          </label>
          <label>
            Password
            <input
              name="password"
              required
              type="password"
              minLength={8}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="At least 8 characters"
            />
          </label>
          <button className="primary-action full-width" type="submit" disabled={submitting}>
            {submitting
              ? mode === 'login'
                ? 'Signing in...'
                : 'Creating account...'
              : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>

        <button
          className="auth-switch"
          type="button"
          onClick={() => {
            setError('')
            setMode(mode === 'login' ? 'register' : 'login')
          }}
        >
          {mode === 'login' ? 'New to SportX? Create an account' : 'Already have an account? Sign in'}
        </button>
      </section>
    </div>
  )
}
