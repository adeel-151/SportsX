import { useEffect, useState } from 'react'
import { authApi } from '../api/index.js'
import { setAuthToken } from '../api/client.js'
import Icon from '../components/Icon'
import { footballImage } from '../utils/categoryMedia'

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/
const PHONE_REGEX = /^[+\d][\d\s()-]{6,24}$/
const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  '10minutemail.com',
  'tempmail.com',
  'guerrillamail.com',
  'yopmail.com',
  'trashmail.com',
  'sharklasers.com',
  'throwawaymail.com',
])

function validateFormFields(values, isSignUp) {
  const errors = {}
  const emailTrimmed = values.email.trim().toLowerCase()

  if (!emailTrimmed) {
    errors.email = 'Email address is required.'
  } else if (!EMAIL_REGEX.test(emailTrimmed) || emailTrimmed.length > 254) {
    errors.email = 'Enter a valid email address (e.g. player@example.com).'
  } else if (isSignUp && DISPOSABLE_DOMAINS.has(emailTrimmed.split('@')[1] || '')) {
    errors.email = 'Temporary or disposable email domains are not allowed.'
  }

  if (isSignUp) {
    const nameTrimmed = values.fullName.trim()
    if (!nameTrimmed) {
      errors.fullName = 'Full name is required.'
    } else if (nameTrimmed.length < 2) {
      errors.fullName = 'Full name must be at least 2 characters.'
    } else if (nameTrimmed.length > 100) {
      errors.fullName = 'Full name cannot exceed 100 characters.'
    } else if (/[<>]/.test(nameTrimmed)) {
      errors.fullName = 'Full name cannot contain "<" or ">".'
    }

    const phoneTrimmed = values.phone.trim()
    const digitCount = phoneTrimmed.replace(/\D/g, '').length
    if (!phoneTrimmed) {
      errors.phone = 'Mobile or phone number is required.'
    } else if (!PHONE_REGEX.test(phoneTrimmed) || digitCount < 7 || digitCount > 15) {
      errors.phone = 'Enter a valid phone number (e.g. +92 300 1234567).'
    }

    const cityTrimmed = values.city.trim()
    if (cityTrimmed.length > 80 || /[<>]/.test(cityTrimmed)) {
      errors.city = 'Enter a valid city name (max 80 characters).'
    }

    if (!values.password || values.password.trim().length < 8) {
      errors.password = 'Password must be at least 8 non-whitespace characters.'
    } else if (!/[A-Za-z]/.test(values.password) || !/\d/.test(values.password)) {
      errors.password = 'Password must include at least one letter and one number.'
    } else if (values.password.length > 128) {
      errors.password = 'Password cannot exceed 128 characters.'
    }

    if (!values.confirmPassword) {
      errors.confirmPassword = 'Please confirm your password.'
    } else if (values.confirmPassword !== values.password) {
      errors.confirmPassword = 'Passwords do not match.'
    }
  } else if (!values.password) {
    errors.password = 'Password is required.'
  }

  return errors
}

export default function AuthPage({ mode = 'login', verifyToken = '', onAuthenticated }) {
  const isVerifyLinkMode = mode === 'verify'
  const isSignUp = mode === 'register'

  const [values, setValues] = useState({
    fullName: '',
    role: 'buyer',
    city: '',
    phone: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [touched, setTouched] = useState({})
  const [submittedOnce, setSubmittedOnce] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [pendingOtp, setPendingOtp] = useState(null) // { email, purpose }
  const [otpInput, setOtpInput] = useState('')
  const [otpError, setOtpError] = useState('')
  const [resendCooldown, setResendCooldown] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState('')
  const [statusNote, setStatusNote] = useState('')

  const [linkStatus, setLinkStatus] = useState(isVerifyLinkMode ? 'verifying' : '')
  const [linkError, setLinkError] = useState('')

  useEffect(() => {
    if (!isVerifyLinkMode || !verifyToken) return undefined
    let cancelled = false
    authApi
      .verifyOtp({ token: verifyToken })
      .then((res) => {
        if (cancelled) return
        const { token, user } = res.data || {}
        if (token && user) {
          setAuthToken(token)
          onAuthenticated(user)
        } else {
          setLinkStatus('error')
          setLinkError('Verification completed, please sign in to continue.')
        }
      })
      .catch((err) => {
        if (cancelled) return
        setLinkStatus('error')
        setLinkError(err.message || 'This verification link is invalid or has expired.')
      })
    return () => {
      cancelled = true
    }
  }, [isVerifyLinkMode, verifyToken, onAuthenticated])

  useEffect(() => {
    if (resendCooldown <= 0) return undefined
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [resendCooldown])

  const fieldErrors = validateFormFields(values, isSignUp)
  const visibleError = (field) => (submittedOnce || touched[field] ? fieldErrors[field] || '' : '')

  const passwordChecks = [
    { label: 'At least 8 characters', ok: values.password.trim().length >= 8 },
    { label: 'Contains a letter (A–Z)', ok: /[A-Za-z]/.test(values.password) },
    { label: 'Contains a number (0–9)', ok: /\d/.test(values.password) },
    { label: 'Passwords match', ok: Boolean(values.password) && values.password === values.confirmPassword },
  ]

  const updateField = (name, nextValue) => {
    setValues((prev) => ({ ...prev, [name]: nextValue }))
  }

  const markTouched = (name) => {
    setTouched((prev) => ({ ...prev, [name]: true }))
  }

  const submitCredentials = async (event) => {
    event.preventDefault()
    setSubmittedOnce(true)
    setServerError('')
    setStatusNote('')

    if (Object.keys(fieldErrors).length > 0) {
      return
    }

    setSubmitting(true)
    const emailNormalized = values.email.trim().toLowerCase()

    try {
      const response = isSignUp
        ? await authApi.register({
            fullName: values.fullName.trim(),
            email: emailNormalized,
            password: values.password,
            phone: values.phone.trim(),
            role: values.role,
            location: { city: values.city.trim() },
          })
        : await authApi.login({
            email: emailNormalized,
            password: values.password,
          })

      const data = response?.data || {}
      if (data.requiresOtp) {
        setPendingOtp({
          email: data.email || emailNormalized,
          purpose: data.purpose || (isSignUp ? 'register' : 'login'),
        })
        setOtpInput('')
        setOtpError('')
        setResendCooldown(Number(data.resendCooldownSeconds || 60))
        setStatusNote(
          response.message || `We sent a 6-digit verification code to ${data.email || emailNormalized}.`,
        )
        return
      }

      if (data.token && data.user) {
        setAuthToken(data.token)
        onAuthenticated(data.user)
      }
    } catch (requestError) {
      setServerError(requestError.message || 'We could not complete your request. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const submitOtp = async (event) => {
    event.preventDefault()
    setOtpError('')
    setServerError('')
    setStatusNote('')

    const cleanedOtp = otpInput.trim()
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setOtpError('Enter the 6-digit numeric verification code sent to your email.')
      return
    }

    setSubmitting(true)
    try {
      const res = await authApi.verifyOtp({
        email: pendingOtp.email,
        otp: cleanedOtp,
      })
      const { token, user } = res.data || {}
      if (token && user) {
        setAuthToken(token)
        onAuthenticated(user)
      }
    } catch (requestError) {
      setOtpError(requestError.message || 'Could not verify this OTP code.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleResendOtp = async () => {
    if (!pendingOtp?.email || resendCooldown > 0 || submitting) return
    setSubmitting(true)
    setOtpError('')
    setStatusNote('')
    try {
      const res = await authApi.resendOtp({ email: pendingOtp.email })
      setResendCooldown(Number(res?.data?.resendCooldownSeconds || 60))
      setStatusNote(res?.message || `A fresh 6-digit code has been sent to ${pendingOtp.email}.`)
    } catch (requestError) {
      setOtpError(requestError.message || 'Could not resend verification code.')
    } finally {
      setSubmitting(false)
    }
  }

  const labelClass = 'flex flex-1 flex-col gap-1.5 text-xs font-bold text-sx-ink'
  const inputBase =
    'h-[46px] w-full border bg-white px-3 text-[13px] font-normal text-sx-ink outline-none placeholder:text-sx-subtle focus:ring-2'
  const inputClass = (hasErr) =>
    `${inputBase} ${
      hasErr
        ? 'border-sx-danger focus:border-sx-danger focus:ring-red-100'
        : 'border-sx-border focus:border-sx-primary focus:ring-sx-primary-soft'
    }`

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
              SportX Verified Marketplace
            </span>
            <h1 className="m-0 max-w-[540px] font-display text-4xl font-extrabold leading-none tracking-[-0.055em] text-white md:text-5xl lg:text-6xl">
              Good gear deserves another game.
            </h1>
            <p className="mt-2.5 max-w-[470px] text-xs leading-relaxed text-white/75 md:mt-4 md:text-[15px] md:leading-7">
              Every player account is email-verified via OTP to keep SportX listings authentic and trustworthy.
            </p>
          </div>
        </section>

        <section
          className="flex items-center justify-center px-5 py-7 sm:px-7 md:px-10 md:py-12 lg:px-16"
          aria-labelledby="auth-page-title"
        >
          <div className="w-full max-w-[440px]">
            <a
              className="mb-6 inline-flex items-center gap-2 text-xs font-bold text-sx-muted transition-colors hover:text-sx-primary md:mb-8"
              href="#/"
            >
              <Icon name="arrowLeft" size={16} /> Back to marketplace
            </a>

            {isVerifyLinkMode ? (
              <div>
                <p className="mb-2.5 text-xs font-bold uppercase tracking-[0.16em] text-sx-primary">
                  Email Verification
                </p>
                <h2
                  id="auth-page-title"
                  className="m-0 font-display text-3xl font-extrabold tracking-[-0.045em] text-sx-ink"
                >
                  {linkStatus === 'verifying' ? 'Verifying your email…' : 'Verification issue'}
                </h2>
                {linkStatus === 'verifying' ? (
                  <p className="mt-3 text-sm leading-6 text-sx-muted" role="status">
                    Checking your verification link and signing you into SportX.
                  </p>
                ) : (
                  <>
                    <p
                      className="mt-4 border-l-[3px] border-sx-danger bg-[#fff3f2] px-3.5 py-3 text-xs leading-relaxed text-sx-danger"
                      role="alert"
                    >
                      {linkError || 'Could not verify your link.'}
                    </p>
                    <div className="mt-6 flex flex-wrap gap-3">
                      <a
                        href="#/signin"
                        className="inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-5 text-xs font-bold text-white hover:bg-sx-primary-hover"
                      >
                        Go to Sign In
                      </a>
                      <a
                        href="#/signup"
                        className="inline-flex h-11 items-center justify-center border border-sx-border bg-white px-5 text-xs font-bold text-sx-ink hover:border-sx-primary hover:text-sx-primary"
                      >
                        Create Account
                      </a>
                    </div>
                  </>
                )}
              </div>
            ) : pendingOtp ? (
              <div>
                <p className="mb-2.5 text-xs font-bold uppercase tracking-[0.16em] text-sx-primary">
                  Mandatory Email Verification
                </p>
                <h2
                  id="auth-page-title"
                  className="m-0 font-display text-3xl font-extrabold tracking-[-0.045em] text-sx-ink"
                >
                  Enter verification code
                </h2>
                <p className="mb-5 mt-3 text-sm leading-6 text-sx-muted">
                  Enter the 6-digit OTP sent to{' '}
                  <strong className="text-sx-ink">{pendingOtp.email}</strong>. Code expires in 10
                  minutes.
                </p>

                {statusNote && (
                  <p
                    className="mb-4 border-l-[3px] border-sx-primary bg-sx-primary-soft px-3.5 py-2.5 text-xs font-medium text-sx-primary-hover"
                    role="status"
                  >
                    {statusNote}
                  </p>
                )}

                {otpError && (
                  <p
                    className="mb-4 border-l-[3px] border-sx-danger bg-[#fff3f2] px-3.5 py-2.5 text-xs leading-relaxed text-sx-danger"
                    role="alert"
                  >
                    {otpError}
                  </p>
                )}

                <form className="flex flex-col gap-4" noValidate onSubmit={submitOtp}>
                  <label className={labelClass}>
                    6-Digit OTP Code
                    <input
                      className={`${inputClass(Boolean(otpError))} text-center font-mono text-lg font-extrabold tracking-[0.35em]`}
                      name="otp"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={otpInput}
                      onChange={(event) => {
                        const digitsOnly = event.target.value.replace(/\D/g, '').slice(0, 6)
                        setOtpInput(digitsOnly)
                        if (otpError) setOtpError('')
                      }}
                      placeholder="000000"
                      aria-invalid={Boolean(otpError)}
                    />
                  </label>

                  <button
                    className="mt-1 flex h-12 items-center justify-between border border-sx-primary bg-sx-primary px-4 text-[13px] font-extrabold text-white transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover disabled:cursor-wait disabled:opacity-65"
                    type="submit"
                    disabled={submitting}
                  >
                    <span>
                      {submitting
                        ? 'Verifying code…'
                        : pendingOtp.purpose === 'register'
                          ? 'Verify & Create Account'
                          : 'Verify & Sign In'}
                    </span>
                    <Icon name="arrowRight" size={16} />
                  </button>
                </form>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || submitting}
                    onClick={handleResendOtp}
                    className="font-bold text-sx-primary hover:underline disabled:cursor-not-allowed disabled:text-sx-subtle disabled:no-underline"
                  >
                    {resendCooldown > 0
                      ? `Resend code in ${resendCooldown}s`
                      : 'Resend verification code'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPendingOtp(null)
                      setOtpInput('')
                      setOtpError('')
                      setStatusNote('')
                    }}
                    className="font-semibold text-sx-muted hover:text-sx-ink"
                  >
                    Use a different email
                  </button>
                </div>
              </div>
            ) : (
              <div>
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
                    ? 'Create your account and verify your email via OTP to buy or sell gear safely.'
                    : 'Enter your credentials — we will send a 6-digit OTP to confirm your sign-in.'}
                </p>

                {serverError && (
                  <p
                    className="mb-4 border-l-[3px] border-sx-danger bg-[#fff3f2] px-3.5 py-2.5 text-xs leading-relaxed text-sx-danger"
                    role="alert"
                  >
                    {serverError}
                  </p>
                )}

                <form className="flex flex-col gap-4" noValidate onSubmit={submitCredentials}>
                  {isSignUp && (
                    <>
                      <label className={labelClass}>
                        Full name
                        <input
                          className={inputClass(Boolean(visibleError('fullName')))}
                          name="fullName"
                          value={values.fullName}
                          onChange={(e) => updateField('fullName', e.target.value)}
                          onBlur={() => markTouched('fullName')}
                          aria-invalid={Boolean(visibleError('fullName'))}
                          autoComplete="name"
                          placeholder="Your full name"
                        />
                        {visibleError('fullName') && (
                          <span className="text-[11px] font-semibold text-sx-danger" role="alert">
                            {visibleError('fullName')}
                          </span>
                        )}
                      </label>

                      <label className={labelClass}>
                        Account type
                        <select
                          className={inputClass(false)}
                          name="role"
                          value={values.role}
                          onChange={(e) => updateField('role', e.target.value)}
                        >
                          <option value="buyer">Buyer</option>
                          <option value="seller">Seller</option>
                        </select>
                      </label>

                      <div className="flex flex-col gap-3.5 sm:flex-row">
                        <label className={labelClass}>
                          City
                          <input
                            className={inputClass(Boolean(visibleError('city')))}
                            name="city"
                            list="sx-auth-cities"
                            value={values.city}
                            onChange={(e) => updateField('city', e.target.value)}
                            onBlur={() => markTouched('city')}
                            aria-invalid={Boolean(visibleError('city'))}
                            autoComplete="address-level2"
                            placeholder="e.g. Lahore"
                          />
                          {visibleError('city') && (
                            <span className="text-[11px] font-semibold text-sx-danger" role="alert">
                              {visibleError('city')}
                            </span>
                          )}
                        </label>

                        <label className={labelClass}>
                          Phone number
                          <input
                            className={inputClass(Boolean(visibleError('phone')))}
                            name="phone"
                            type="tel"
                            value={values.phone}
                            onChange={(e) => updateField('phone', e.target.value)}
                            onBlur={() => markTouched('phone')}
                            aria-invalid={Boolean(visibleError('phone'))}
                            autoComplete="tel"
                            placeholder="+92 300 1234567"
                          />
                          {visibleError('phone') && (
                            <span className="text-[11px] font-semibold text-sx-danger" role="alert">
                              {visibleError('phone')}
                            </span>
                          )}
                        </label>
                      </div>
                    </>
                  )}

                  <label className={labelClass}>
                    Email address
                    <input
                      className={inputClass(Boolean(visibleError('email')))}
                      name="email"
                      type="email"
                      value={values.email}
                      onChange={(e) => updateField('email', e.target.value)}
                      onBlur={() => markTouched('email')}
                      aria-invalid={Boolean(visibleError('email'))}
                      autoComplete="email"
                      placeholder="you@example.com"
                    />
                    {visibleError('email') && (
                      <span className="text-[11px] font-semibold text-sx-danger" role="alert">
                        {visibleError('email')}
                      </span>
                    )}
                  </label>

                  <label className={labelClass}>
                    Password
                    <div className="relative">
                      <input
                        className={`${inputClass(Boolean(visibleError('password')))} pr-11`}
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        value={values.password}
                        onChange={(e) => updateField('password', e.target.value)}
                        onBlur={() => markTouched('password')}
                        aria-invalid={Boolean(visibleError('password'))}
                        autoComplete={isSignUp ? 'new-password' : 'current-password'}
                        placeholder={isSignUp ? 'At least 8 characters' : 'Enter your password'}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-sx-muted hover:text-sx-ink"
                      >
                        <Icon name={showPassword ? 'eyeOff' : 'eye'} size={17} />
                      </button>
                    </div>
                    {visibleError('password') && (
                      <span className="text-[11px] font-semibold text-sx-danger" role="alert">
                        {visibleError('password')}
                      </span>
                    )}
                  </label>

                  {isSignUp && (
                    <>
                      <label className={labelClass}>
                        Confirm password
                        <div className="relative">
                          <input
                            className={`${inputClass(Boolean(visibleError('confirmPassword')))} pr-11`}
                            name="confirmPassword"
                            type={showConfirmPassword ? 'text' : 'password'}
                            value={values.confirmPassword}
                            onChange={(e) => updateField('confirmPassword', e.target.value)}
                            onBlur={() => markTouched('confirmPassword')}
                            aria-invalid={Boolean(visibleError('confirmPassword'))}
                            autoComplete="new-password"
                            placeholder="Re-enter your password"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword((v) => !v)}
                            aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-sx-muted hover:text-sx-ink"
                          >
                            <Icon name={showConfirmPassword ? 'eyeOff' : 'eye'} size={17} />
                          </button>
                        </div>
                        {visibleError('confirmPassword') && (
                          <span className="text-[11px] font-semibold text-sx-danger" role="alert">
                            {visibleError('confirmPassword')}
                          </span>
                        )}
                      </label>

                      <div
                        className="border border-sx-border bg-sx-canvas p-3"
                        aria-label="Password requirements"
                      >
                        <p className="m-0 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-sx-muted">
                          Password requirements
                        </p>
                        <ul className="m-0 grid grid-cols-1 gap-1 p-0 sm:grid-cols-2">
                          {passwordChecks.map((rule) => (
                            <li
                              key={rule.label}
                              className={`flex list-none items-center gap-1.5 text-[11px] font-semibold ${
                                rule.ok ? 'text-sx-primary' : 'text-sx-muted'
                              }`}
                            >
                              <Icon name="check" size={12} />
                              <span>{rule.label}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </>
                  )}

                  <button
                    className="mt-1 flex h-12 items-center justify-between border border-sx-primary bg-sx-primary px-4 text-[13px] font-extrabold text-white transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover disabled:cursor-wait disabled:opacity-65"
                    type="submit"
                    disabled={submitting}
                  >
                    <span>
                      {submitting
                        ? isSignUp
                          ? 'Sending verification OTP…'
                          : 'Sending sign-in OTP…'
                        : isSignUp
                          ? 'Continue & Verify Email'
                          : 'Continue & Get OTP'}
                    </span>
                    <Icon name="arrowRight" size={16} />
                  </button>
                </form>

                <datalist id="sx-auth-cities">
                  <option value="Lahore" />
                  <option value="Karachi" />
                  <option value="Islamabad" />
                  <option value="Rawalpindi" />
                  <option value="Faisalabad" />
                  <option value="Peshawar" />
                  <option value="Multan" />
                </datalist>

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
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
