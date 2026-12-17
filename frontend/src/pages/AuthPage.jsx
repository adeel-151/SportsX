import { useState } from 'react'
import { authApi } from '../api/index.js'
import { setAuthToken } from '../api/client.js'
import Icon from '../components/Icon'
import { footballImage } from '../utils/categoryMedia'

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

  const labelClass = 'flex flex-1 flex-col gap-2 text-xs font-bold text-sx-ink'
  const inputClass =
    'h-[46px] w-full border border-sx-border bg-white px-3 text-[13px] font-normal text-sx-ink outline-none placeholder:text-sx-subtle focus:border-sx-primary focus:ring-2 focus:ring-sx-primary-soft'

  return (
    <main className="bg-sx-canvas px-3.5 pb-10 pt-5 sm:px-6 sm:pb-16 sm:pt-10">
      <div className="mx-auto grid max-w-[1180px] border border-sx-border bg-white md:min-h-[650px] md:grid-cols-[minmax(0,1.08fr)_minmax(390px,0.92fr)]">
        <section
          className="relative min-h-[235px] overflow-hidden bg-sx-ink text-white md:min-h-[650px]"
          aria-label="SportX marketplace"
        >
          <img
            src={footballImage}
            alt="Sports equipment ready for the next game"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#101c2bf0] via-[#101c2b33] to-transparent"
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full max-w-[680px] flex-col justify-end p-6 md:p-12 lg:p-16">
            <span className="mb-2.5 inline-block text-[11px] font-extrabold uppercase tracking-[0.16em] text-sx-accent md:mb-4">
              SportX Marketplace
            </span>
            <h1 className="m-0 max-w-[540px] font-display text-4xl font-extrabold leading-none tracking-[-0.055em] text-white md:text-5xl lg:text-6xl">
              Good gear deserves another game.
            </h1>
            <p className="mt-2.5 max-w-[470px] text-xs leading-relaxed text-white/75 md:mt-4 md:text-[15px] md:leading-7">
              Find equipment from local players, compare listings, and connect directly with sellers.
            </p>
          </div>
        </section>

        <section
          className="flex items-center justify-center px-5 py-7 sm:px-7 md:px-10 md:py-12 lg:px-16"
          aria-labelledby="auth-page-title"
        >
          <div className="w-full max-w-[440px]">
            <a
              className="mb-6 inline-flex items-center gap-2 text-xs font-bold text-sx-muted transition-colors hover:text-sx-primary md:mb-9"
              href="#/"
            >
              <Icon name="arrowLeft" size={16} /> Back to marketplace
            </a>
            <p className="mb-2.5 text-xs font-bold uppercase tracking-[0.16em] text-sx-primary">
              {isSignUp ? 'Join the community' : 'Welcome back'}
            </p>
            <h2
              id="auth-page-title"
              className="m-0 font-display text-3xl font-extrabold tracking-[-0.045em] text-sx-ink md:text-[38px]"
            >
              {isSignUp ? 'Create your account' : 'Sign in to SportX'}
            </h2>
            <p className="mb-6 mt-3 text-sm leading-7 text-sx-muted">
              {isSignUp
                ? 'Create an account to buy, sell, and manage your sports equipment in one place.'
                : 'Access your saved equipment, conversations, and orders.'}
            </p>

            {error && (
              <p
                className="mb-4 border-l-[3px] border-sx-danger bg-[#fff3f2] px-3.5 py-2.5 text-xs leading-relaxed text-sx-danger"
                role="alert"
              >
                {error}
              </p>
            )}

            <form className="flex flex-col gap-4" onSubmit={submit}>
              {isSignUp && (
                <>
                  <label className={labelClass}>
                    Full name
                    <input
                      className={inputClass}
                      name="fullName"
                      required
                      minLength={2}
                      autoComplete="name"
                      placeholder="Your full name"
                    />
                  </label>
                  <label className={labelClass}>
                    Account type
                    <select className={inputClass} name="role" defaultValue="buyer">
                      <option value="buyer">Buyer</option>
                      <option value="seller">Seller</option>
                    </select>
                  </label>
                  <div className="flex flex-col gap-3.5 sm:flex-row">
                    <label className={labelClass}>
                      City
                      <input
                        className={inputClass}
                        name="city"
                        autoComplete="address-level2"
                        placeholder="e.g. Lahore"
                      />
                    </label>
                    <label className={labelClass}>
                      <span>
                        Phone <span className="font-medium text-sx-subtle">(optional)</span>
                      </span>
                      <input
                        className={inputClass}
                        name="phone"
                        autoComplete="tel"
                        placeholder="+92 300 1234567"
                      />
                    </label>
                  </div>
                </>
              )}
              <label className={labelClass}>
                Email address
                <input
                  className={inputClass}
                  name="email"
                  required
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                />
              </label>
              <label className={labelClass}>
                Password
                <input
                  className={inputClass}
                  name="password"
                  required
                  type="password"
                  minLength={8}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  placeholder={isSignUp ? 'At least 8 characters' : 'Enter your password'}
                />
              </label>
              <button
                className="mt-1 flex h-12 items-center justify-between border border-sx-primary bg-sx-primary px-4 text-[13px] font-extrabold text-white transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover disabled:cursor-wait disabled:opacity-65"
                type="submit"
                disabled={submitting}
              >
                {submitting
                  ? isSignUp
                    ? 'Creating account…'
                    : 'Signing in…'
                  : isSignUp
                    ? 'Create account'
                    : 'Sign in'}
                <Icon name="arrowRight" size={16} />
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-sx-muted">
              {isSignUp ? 'Already have an account?' : 'New to SportX?'}{' '}
              <a
                className="font-extrabold text-sx-primary hover:underline"
                href={isSignUp ? '#/signin' : '#/signup'}
              >
                {isSignUp ? 'Sign in' : 'Create an account'}
              </a>
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}
