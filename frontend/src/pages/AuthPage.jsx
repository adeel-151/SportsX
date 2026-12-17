import { useState } from 'react'
import { authApi } from '../api/index.js'
import { setAuthToken } from '../api/client.js'
import Icon from '../components/Icon'
import footballImage from '../assets/sports/football.jpg'

export default function AuthPage({ mode = 'login', onAuthenticated }) {
  const isSignUp = mode === 'register'
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') || '').trim()
    const password = String(form.get('password') || '')

    try {
      const response = isSignUp
        ? await authApi.register({
            fullName: String(form.get('fullName') || '').trim(),
            email,
            password,
            phone: String(form.get('phone') || '').trim(),
            role: String(form.get('role') || 'buyer'),
            location: { city: String(form.get('city') || '').trim() },
          })
        : await authApi.login({ email, password })

      const { token, user } = response.data
      setAuthToken(token)
      onAuthenticated(user)
    } catch (requestError) {
      setError(requestError.message || 'We could not complete your request. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="sx-auth-page">
      <div className="sx-auth-layout">
        <section className="sx-auth-story" aria-label="SportX marketplace">
          <img src={footballImage} alt="Sports equipment ready for the next game" />
          <div className="sx-auth-story-shade" />
          <div className="sx-auth-story-copy">
            <span className="sx-auth-kicker">SportX Marketplace</span>
            <h1>Good gear deserves another game.</h1>
            <p>Find equipment from local players, compare listings, and connect directly with sellers.</p>
          </div>
        </section>

        <section className="sx-auth-panel" aria-labelledby="auth-page-title">
          <div className="sx-auth-form-wrap">
            <a className="sx-auth-back" href="#/">
              <Icon name="arrowLeft" size={16} /> Back to marketplace
            </a>
            <p className="sx-eyebrow">{isSignUp ? 'Join the community' : 'Welcome back'}</p>
            <h2 id="auth-page-title">{isSignUp ? 'Create your account' : 'Sign in to SportX'}</h2>
            <p className="sx-auth-intro">
              {isSignUp
                ? 'Create an account to buy, sell, and manage your sports equipment in one place.'
                : 'Access your saved equipment, conversations, and orders.'}
            </p>

            {error && <p className="sx-auth-error" role="alert">{error}</p>}

            <form className="sx-auth-form" onSubmit={submit}>
              {isSignUp && (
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
                  <div className="sx-auth-fields-row">
                    <label>
                      City
                      <input name="city" autoComplete="address-level2" placeholder="e.g. Lahore" />
                    </label>
                    <label>
                      Phone <span>(optional)</span>
                      <input name="phone" autoComplete="tel" placeholder="+92 300 1234567" />
                    </label>
                  </div>
                </>
              )}
              <label>
                Email address
                <input name="email" required type="email" autoComplete="email" placeholder="you@example.com" />
              </label>
              <label>
                Password
                <input
                  name="password"
                  required
                  type="password"
                  minLength={8}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  placeholder={isSignUp ? 'At least 8 characters' : 'Enter your password'}
                />
              </label>
              <button className="sx-auth-submit" type="submit" disabled={submitting}>
                {submitting
                  ? isSignUp ? 'Creating account…' : 'Signing in…'
                  : isSignUp ? 'Create account' : 'Sign in'}
                <Icon name="arrowRight" size={16} />
              </button>
            </form>

            <p className="sx-auth-switch">
              {isSignUp ? 'Already have an account?' : 'New to SportX?'}{' '}
              <a href={isSignUp ? '#/signin' : '#/signup'}>{isSignUp ? 'Sign in' : 'Create an account'}</a>
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}
