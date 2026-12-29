import { useEffect, useState } from 'react'
import { authApi } from '../api/index.js'
import {
  clearAllTrustedDeviceTokens,
  getRememberedEmail,
  getStaySignedInPreference,
  getTrustedDeviceToken,
  setAuthToken,
  setRememberedEmail,
  setStaySignedInPreference,
  setTrustedDeviceToken,
} from '../api/client.js'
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

function validatePasswordRules(password, confirmPassword) {
  const errors = {}
  if (!password || password.trim().length < 8) {
    errors.password = 'Password must be at least 8 non-whitespace characters.'
  } else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.password = 'Password must include at least one letter and one number.'
  } else if (password.length > 128) {
    errors.password = 'Password cannot exceed 128 characters.'
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.'
  } else if (confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match.'
  }
  return errors
}

function validateAuthFields(values, isSignUp) {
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

    Object.assign(errors, validatePasswordRules(values.password, values.confirmPassword))
  } else if (!values.password) {
    errors.password = 'Password is required.'
  }

  return errors
}

export default function AuthPage({
  mode = 'login',
  verifyToken = '',
  resetToken = '',
  initialEmail = '',
  onAuthenticated,
}) {
  const isVerifyLinkMode = mode === 'verify'
  const isForgotMode = mode === 'forgot' || mode === 'reset'
  const isResetLinkMode = mode === 'reset' && Boolean(resetToken)
  const isSignUp = mode === 'register'

  const [values, setValues] = useState({
    fullName: '',
    role: 'buyer',
    city: '',
    phone: '',
    email: initialEmail || (!isSignUp && !isForgotMode ? getRememberedEmail() : ''),
    password: '',
    confirmPassword: '',
  })
  const [staySignedIn, setStaySignedIn] = useState(() => getStaySignedInPreference())
  const [touched, setTouched] = useState({})
  const [submittedOnce, setSubmittedOnce] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // Sign-up Email Activation Link state
  const [pendingActivationEmail, setPendingActivationEmail] = useState('')
  // Sign-in Mandatory 6-digit OTP state
  const [pendingOtpEmail, setPendingOtpEmail] = useState('')
  const [otpInput, setOtpInput] = useState('')
  const [otpError, setOtpError] = useState('')

  // Forgot / Reset Password states
  const [forgotStep, setForgotStep] = useState(isResetLinkMode ? 'reset' : 'request')
  const [resetEmail, setResetEmail] = useState(initialEmail || '')
  const [resetOtp, setResetOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [resetDone, setResetDone] = useState(false)

  const [resendCooldown, setResendCooldown] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState('')
  const [statusNote, setStatusNote] = useState('')

  const [linkStatus, setLinkStatus] = useState(isVerifyLinkMode ? 'verifying' : '')
  const [linkError, setLinkError] = useState('')

  useEffect(() => {
    if (!isVerifyLinkMode || !verifyToken) return undefined
    let cancelled = false
    const shouldRemember = getStaySignedInPreference()
    authApi
      .verifyEmail({ token: verifyToken, rememberMe: shouldRemember })
      .then((res) => {
        if (cancelled) return
        const { token, user, trustedDeviceToken } = res.data || {}
        if (token && user) {
          setAuthToken(token, { persistent: shouldRemember })
          if (shouldRemember) {
            if (user.email) setRememberedEmail(user.email)
            if (user.email && trustedDeviceToken) {
              setTrustedDeviceToken(user.email, trustedDeviceToken)
            }
          }
          onAuthenticated(user)
        } else {
          setLinkStatus('error')
          setLinkError('Account activated. Please sign in to continue.')
        }
      })
      .catch((err) => {
        if (cancelled) return
        setLinkStatus('error')
        setLinkError(err.message || 'This activation link is invalid or has expired.')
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

  // Also depend cleanly on staySignedIn change via preference setter
  const emailTrimmedNormalized = values.email.trim().toLowerCase()
  const activeTrustedDeviceToken =
    !isSignUp && !isForgotMode && staySignedIn ? getTrustedDeviceToken(emailTrimmedNormalized) : ''
  const hasRememberedDevice = Boolean(activeTrustedDeviceToken)

  const handleToggleStaySignedIn = (checked) => {
    setStaySignedIn(checked)
    setStaySignedInPreference(checked)
    if (!checked && emailTrimmedNormalized) {
      setTrustedDeviceToken(emailTrimmedNormalized, '')
    }
  }
  const fieldErrors = validateAuthFields(values, isSignUp)
  const visibleError = (field) => (submittedOnce || touched[field] ? fieldErrors[field] || '' : '')

  const activePw = isForgotMode ? newPassword : values.password
  const activeConfirmPw = isForgotMode ? confirmNewPassword : values.confirmPassword
  const passwordChecks = [
    { label: 'At least 8 characters', ok: activePw.trim().length >= 8 },
    { label: 'Contains a letter (A–Z)', ok: /[A-Za-z]/.test(activePw) },
    { label: 'Contains a number (0–9)', ok: /\d/.test(activePw) },
    { label: 'Passwords match', ok: Boolean(activePw) && activePw === activeConfirmPw },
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
      if (isSignUp) {
        const res = await authApi.register({
          fullName: values.fullName.trim(),
          email: emailNormalized,
          password: values.password,
          phone: values.phone.trim(),
          role: values.role,
          location: { city: values.city.trim() },
        })
        const data = res?.data || {}
        setPendingActivationEmail(data.email || emailNormalized)
        setResendCooldown(Number(data.resendCooldownSeconds || 60))
        setStatusNote(res?.message || `Activation link sent to ${emailNormalized}.`)
        return
      }

      const existingTrustedToken = staySignedIn ? getTrustedDeviceToken(emailNormalized) : ''
      if (!staySignedIn) {
        setTrustedDeviceToken(emailNormalized, '')
        setRememberedEmail('')
      }

      const res = await authApi.login({
        email: emailNormalized,
        password: values.password,
        rememberMe: staySignedIn,
        ...(existingTrustedToken ? { trustedDeviceToken: existingTrustedToken } : {}),
      })
      const data = res?.data || {}

      if (data.requiresOtp) {
        if (existingTrustedToken) {
          setTrustedDeviceToken(emailNormalized, '')
        }
        setPendingOtpEmail(data.email || emailNormalized)
        setOtpInput('')
        setOtpError('')
        setResendCooldown(Number(data.resendCooldownSeconds || 60))
        setStatusNote(res?.message || `We sent a 6-digit OTP to ${data.email || emailNormalized}.`)
        return
      }

      if (data.token && data.user) {
        setAuthToken(data.token, { persistent: staySignedIn })
        if (staySignedIn) {
          setRememberedEmail(emailNormalized)
        }
        onAuthenticated(data.user)
      }
    } catch (requestError) {
      if (requestError?.details?.code === 'EMAIL_NOT_VERIFIED') {
        setPendingActivationEmail(requestError.details.email || emailNormalized)
        setResendCooldown(60)
        setStatusNote(requestError.message)
        return
      }
      setServerError(requestError.message || 'We could not complete your request. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const submitLoginOtp = async (event) => {
    event.preventDefault()
    setOtpError('')
    setStatusNote('')

    const cleanedOtp = otpInput.trim()
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setOtpError('Enter the 6-digit numeric OTP sent to your email.')
      return
    }

    setSubmitting(true)
    try {
      const res = await authApi.verifyOtp({
        email: pendingOtpEmail,
        otp: cleanedOtp,
        rememberMe: staySignedIn,
      })
      const { token, user, trustedDeviceToken } = res.data || {}
      if (token && user) {
        setAuthToken(token, { persistent: staySignedIn })
        if (staySignedIn) {
          setRememberedEmail(pendingOtpEmail)
          if (trustedDeviceToken) {
            setTrustedDeviceToken(pendingOtpEmail, trustedDeviceToken)
          }
        } else {
          setTrustedDeviceToken(pendingOtpEmail, '')
          setRememberedEmail('')
        }
        onAuthenticated(user)
      }
    } catch (requestError) {
      setOtpError(requestError.message || 'Could not verify OTP.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleResendAuthEmail = async (targetEmail) => {
    if (!targetEmail || resendCooldown > 0 || submitting) return
    setSubmitting(true)
    setOtpError('')
    setServerError('')
    setStatusNote('')
    try {
      const res = await authApi.resendOtp({ email: targetEmail })
      setResendCooldown(Number(res?.data?.resendCooldownSeconds || 60))
      setStatusNote(res?.message || `Email re-sent to ${targetEmail}.`)
    } catch (requestError) {
      setServerError(requestError.message || 'Could not resend email right now.')
    } finally {
      setSubmitting(false)
    }
  }

  const submitForgotRequest = async (event) => {
    event.preventDefault()
    setServerError('')
    setStatusNote('')
    const normalized = resetEmail.trim().toLowerCase()
    if (!EMAIL_REGEX.test(normalized)) {
      setServerError('Enter a valid email address to reset your password.')
      return
    }

    setSubmitting(true)
    try {
      const res = await authApi.forgotPassword({ email: normalized })
      setResetEmail(normalized)
      setForgotStep('reset')
      setResendCooldown(Number(res?.data?.resendCooldownSeconds || 60))
      setStatusNote(
        res?.message ||
          'If an active account exists for this email, reset instructions have been sent.',
      )
    } catch (requestError) {
      setServerError(requestError.message || 'Could not process password reset request.')
    } finally {
      setSubmitting(false)
    }
  }

  const submitResetPassword = async (event) => {
    event.preventDefault()
    setServerError('')
    setStatusNote('')

    if (!isResetLinkMode) {
      if (!EMAIL_REGEX.test(resetEmail.trim().toLowerCase())) {
        setServerError('Valid email address is required.')
        return
      }
      if (!/^\d{6}$/.test(resetOtp.trim())) {
        setServerError('Enter the 6-digit reset code from your email.')
        return
      }
    }

    const pwErrors = validatePasswordRules(newPassword, confirmNewPassword)
    if (pwErrors.password) {
      setServerError(pwErrors.password)
      return
    }
    if (pwErrors.confirmPassword) {
      setServerError(pwErrors.confirmPassword)
      return
    }

    setSubmitting(true)
    try {
      const payload = isResetLinkMode
        ? { token: resetToken, newPassword }
        : { email: resetEmail.trim().toLowerCase(), otp: resetOtp.trim(), newPassword }
      const res = await authApi.resetPassword(payload)
      clearAllTrustedDeviceTokens()
      setResetDone(true)
      setStatusNote(res?.message || 'Password reset successfully. Sign in with your new password.')
    } catch (requestError) {
      setServerError(requestError.message || 'Could not reset your password.')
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
    <main className="bg-sx-canvas px-3.5 pb-10 pt-5 sm:px-6 sm:pb-16 sm:pt-10 2xl:px-10">
      <div className="rounded-lg mx-auto grid max-w-[1180px] border border-sx-border bg-white md:min-h-[650px] md:grid-cols-[minmax(0,1.08fr)_minmax(390px,0.92fr)] 2xl:min-h-[700px] 2xl:max-w-[1320px] min-[2400px]:min-h-[740px] min-[2400px]:max-w-[1440px] shadow-sm">
        <section
          className="rounded-lg relative min-h-[235px] overflow-hidden bg-sx-ink text-white md:min-h-[650px] 2xl:min-h-[700px] min-[2400px]:min-h-[740px]"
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
              Protected by email link activation on registration and 6-digit OTP verification on every sign-in.
            </p>
          </div>
        </section>

        <section
          className="flex items-center justify-center px-5 py-7 sm:px-7 md:px-10 md:py-12 lg:px-16"
          aria-labelledby="auth-page-title"
        >
          <div className="w-full max-w-[440px]">
            <a
              className="mb-6 inline-flex items-center gap-2 text-xs font-bold text-sx-muted transition-colors hover:text-sx-primary-text-text md:mb-8"
              href="#/"
            >
              <Icon name="arrowLeft" size={16} /> Back to marketplace
            </a>

            {isVerifyLinkMode ? (
              <div>
                <p className="mb-2.5 text-xs font-bold uppercase tracking-[0.16em] text-sx-primary-text">
                  Account Activation
                </p>
                <h2
                  id="auth-page-title"
                  className="m-0 font-display text-3xl font-extrabold tracking-[-0.045em] text-sx-ink"
                >
                  {linkStatus === 'verifying' ? 'Activating your account…' : 'Activation failed'}
                </h2>
                {linkStatus === 'verifying' ? (
                  <p className="mt-3 text-sm leading-6 text-sx-muted" role="status">
                    Confirming your invitation link and signing you into SportX.
                  </p>
                ) : (
                  <>
                    <p
                      className="mt-4 border-l-[3px] border-sx-danger bg-[#fff3f2] px-3.5 py-3 text-xs leading-relaxed text-sx-danger"
                      role="alert"
                    >
                      {linkError || 'Could not activate your account.'}
                    </p>
                    <div className="mt-6 flex flex-wrap gap-3">
                      <a
                        href="#/signin"
                        className="rounded-md inline-flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-5 text-xs font-bold text-sx-ink hover:bg-sx-primary-hover"
                      >
                        Go to Sign In
                      </a>
                      <a
                        href="#/signup"
                        className="rounded-md inline-flex h-11 items-center justify-center border border-sx-border bg-white px-5 text-xs font-bold text-sx-ink hover:border-sx-primary hover:text-sx-primary-text-text"
                      >
                        Register Again
                      </a>
                    </div>
                  </>
                )}
              </div>
            ) : pendingActivationEmail ? (
              <div>
                <p className="mb-2.5 text-xs font-bold uppercase tracking-[0.16em] text-sx-primary-text">
                  Email Activation Link Sent
                </p>
                <h2
                  id="auth-page-title"
                  className="m-0 font-display text-3xl font-extrabold tracking-[-0.045em] text-sx-ink"
                >
                  Check your inbox
                </h2>
                <p className="mb-5 mt-3 text-sm leading-6 text-sx-muted">
                  We sent an activation link to{' '}
                  <strong className="text-sx-ink">{pendingActivationEmail}</strong>. Open that email
                  and click <strong>Activate SportX Account</strong> to verify your account.
                </p>

                {statusNote && (
                  <p
                    className="rounded-md mb-4 border-l-[3px] border-sx-primary bg-sx-primary-soft px-3.5 py-2.5 text-xs font-medium text-sx-primary-text-text"
                    role="status"
                  >
                    {statusNote}
                  </p>
                )}

                {serverError && (
                  <p
                    className="mb-4 border-l-[3px] border-sx-danger bg-[#fff3f2] px-3.5 py-2.5 text-xs leading-relaxed text-sx-danger"
                    role="alert"
                  >
                    {serverError}
                  </p>
                )}

                <div className="flex flex-col gap-3">
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || submitting}
                    onClick={() => handleResendAuthEmail(pendingActivationEmail)}
                    className="rounded-md flex h-11 items-center justify-center border border-sx-primary bg-sx-primary px-4 text-xs font-extrabold text-sx-ink transition-colors hover:bg-sx-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {resendCooldown > 0
                      ? `Resend activation link in ${resendCooldown}s`
                      : 'Resend activation link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingActivationEmail('')
                      setStatusNote('')
                      setServerError('')
                    }}
                    className="rounded-md flex h-11 items-center justify-center border border-sx-border bg-white px-4 text-xs font-bold text-sx-ink transition-colors hover:border-sx-primary hover:text-sx-primary-text-text"
                  >
                    Back to {isSignUp ? 'Sign Up' : 'Sign In'}
                  </button>
                </div>
              </div>
            ) : pendingOtpEmail ? (
              <div>
                <p className="mb-2.5 text-xs font-bold uppercase tracking-[0.16em] text-sx-primary-text">
                  Sign-In Verification
                </p>
                <h2
                  id="auth-page-title"
                  className="m-0 font-display text-3xl font-extrabold tracking-[-0.045em] text-sx-ink"
                >
                  Enter verification code
                </h2>
                <p className="mb-5 mt-3 text-sm leading-6 text-sx-muted">
                  Enter the 6-digit Sign-In OTP sent to{' '}
                  <strong className="text-sx-ink">{pendingOtpEmail}</strong>. Code expires in 10
                  minutes.
                </p>

                {statusNote && (
                  <p
                    className="rounded-md mb-4 border-l-[3px] border-sx-primary bg-sx-primary-soft px-3.5 py-2.5 text-xs font-medium text-sx-primary-text-text"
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

                <form className="flex flex-col gap-4" noValidate onSubmit={submitLoginOtp}>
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
                    className="rounded-md mt-1 flex h-12 items-center justify-between border border-sx-primary bg-sx-primary px-4 text-[13px] font-extrabold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover disabled:cursor-wait disabled:opacity-65"
                    type="submit"
                    disabled={submitting}
                  >
                    <span>{submitting ? 'Verifying code…' : 'Verify & Sign In'}</span>
                    <Icon name="arrowRight" size={16} />
                  </button>
                </form>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || submitting}
                    onClick={() => handleResendAuthEmail(pendingOtpEmail)}
                    className="rounded-lg bg-sx-primary-soft px-3 py-1.5 font-bold text-sx-primary-text transition-colors hover:bg-sx-primary hover:text-sx-ink disabled:cursor-not-allowed disabled:bg-transparent disabled:text-sx-subtle"
                  >
                    {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPendingOtpEmail('')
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
            ) : isForgotMode ? (
              <div>
                <p className="mb-2.5 text-xs font-bold uppercase tracking-[0.16em] text-sx-primary-text">
                  Password Recovery
                </p>
                <h2
                  id="auth-page-title"
                  className="m-0 font-display text-3xl font-extrabold tracking-[-0.045em] text-sx-ink"
                >
                  {resetDone
                    ? 'Password updated'
                    : forgotStep === 'request'
                      ? 'Forgot your password?'
                      : 'Choose a new password'}
                </h2>
                <p className="mb-5 mt-3 text-sm leading-6 text-sx-muted">
                  {resetDone
                    ? 'Your password has been updated and previous sessions were signed out.'
                    : forgotStep === 'request'
                      ? 'Enter your account email address and we will send a 6-digit reset code and link.'
                      : isResetLinkMode
                        ? 'Create a strong new password for your SportX account.'
                        : `Enter the 6-digit reset code sent to ${resetEmail} along with your new password.`}
                </p>

                {statusNote && (
                  <p
                    className="rounded-md mb-4 border-l-[3px] border-sx-primary bg-sx-primary-soft px-3.5 py-2.5 text-xs font-medium text-sx-primary-text-text"
                    role="status"
                  >
                    {statusNote}
                  </p>
                )}

                {serverError && (
                  <p
                    className="mb-4 border-l-[3px] border-sx-danger bg-[#fff3f2] px-3.5 py-2.5 text-xs leading-relaxed text-sx-danger"
                    role="alert"
                  >
                    {serverError}
                  </p>
                )}

                {resetDone ? (
                  <a
                    href="#/signin"
                    className="rounded-md flex h-12 items-center justify-between border border-sx-primary bg-sx-primary px-4 text-[13px] font-extrabold text-sx-ink transition-colors hover:bg-sx-primary-hover"
                  >
                    <span>Sign In with New Password</span>
                    <Icon name="arrowRight" size={16} />
                  </a>
                ) : forgotStep === 'request' ? (
                  <form className="flex flex-col gap-4" noValidate onSubmit={submitForgotRequest}>
                    <label className={labelClass}>
                      Email address
                      <input
                        className={inputClass(Boolean(serverError))}
                        name="email"
                        type="email"
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        autoComplete="email"
                        placeholder="you@example.com"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-md flex h-12 items-center justify-between border border-sx-primary bg-sx-primary px-4 text-[13px] font-extrabold text-sx-ink transition-colors hover:bg-sx-primary-hover disabled:opacity-65"
                    >
                      <span>{submitting ? 'Sending reset email…' : 'Send Reset Code & Link'}</span>
                      <Icon name="arrowRight" size={16} />
                    </button>
                  </form>
                ) : (
                  <form className="flex flex-col gap-4" noValidate onSubmit={submitResetPassword}>
                    {!isResetLinkMode && (
                      <label className={labelClass}>
                        6-Digit Reset Code
                        <input
                          className={`${inputClass(false)} text-center font-mono text-lg font-extrabold tracking-[0.35em]`}
                          name="otp"
                          inputMode="numeric"
                          maxLength={6}
                          value={resetOtp}
                          onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="000000"
                        />
                      </label>
                    )}

                    <label className={labelClass}>
                      New password
                      <div className="relative">
                        <input
                          className={`${inputClass(false)} pr-11`}
                          name="newPassword"
                          type={showPassword ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          autoComplete="new-password"
                          placeholder="At least 8 characters"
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
                    </label>

                    <label className={labelClass}>
                      Confirm new password
                      <div className="relative">
                        <input
                          className={`${inputClass(false)} pr-11`}
                          name="confirmNewPassword"
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          autoComplete="new-password"
                          placeholder="Re-enter your new password"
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
                    </label>

                    <div className="rounded-md border border-sx-border bg-sx-canvas p-3" aria-label="Password requirements">
                      <ul className="m-0 grid grid-cols-1 gap-1 p-0 sm:grid-cols-2">
                        {passwordChecks.map((rule) => (
                          <li
                            key={rule.label}
                            className={`flex list-none items-center gap-1.5 text-[11px] font-semibold ${
                              rule.ok ? 'text-sx-primary-text' : 'text-sx-muted'
                            }`}
                          >
                            <Icon name="check" size={12} />
                            <span>{rule.label}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex h-12 items-center justify-between rounded-xl border border-sx-primary bg-sx-primary px-4 text-[13px] font-extrabold text-sx-ink transition-colors hover:bg-sx-primary-hover disabled:opacity-65"
                    >
                      <span>{submitting ? 'Updating password…' : 'Reset Password'}</span>
                      <Icon name="arrowRight" size={16} />
                    </button>
                  </form>
                )}

                <p className="mt-5 text-center text-xs text-sx-muted">
                  Remembered your password?{' '}
                  <a className="font-extrabold text-sx-primary-text transition-colors hover:text-sx-ink" href="#/signin">
                    Back to Sign In
                  </a>
                </p>
              </div>
            ) : (
              <div>
                <p className="mb-2.5 text-xs font-bold uppercase tracking-[0.16em] text-sx-primary-text">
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
                    ? 'Create an account — we will email an activation link to verify your email.'
                    : 'Enter your password, then confirm your sign-in with a 6-digit email OTP.'}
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
                    <span className="flex items-center justify-between gap-2">
                      <span>Password</span>
                      {!isSignUp && (
                        <a
                          href="#/forgot-password"
                          className="text-[11px] font-bold text-sx-primary-text transition-colors hover:text-sx-ink"
                        >
                          Forgot password?
                        </a>
                      )}
                    </span>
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
                        className="rounded-md border border-sx-border bg-sx-canvas p-3"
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
                                rule.ok ? 'text-sx-primary-text' : 'text-sx-muted'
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

                  {!isSignUp && (
                    <div className="rounded-md border border-sx-border bg-sx-canvas p-3">
                      <label className="flex cursor-pointer items-start gap-2.5 text-xs font-semibold text-sx-ink">
                        <input
                          type="checkbox"
                          name="rememberMe"
                          checked={staySignedIn}
                          onChange={(e) => handleToggleStaySignedIn(e.target.checked)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-sx-primary"
                        />
                        <span>
                          <span className="block font-bold text-sx-ink">
                            Stay signed in &amp; remember this device (30 days)
                          </span>
                          <span className="mt-0.5 block text-[11px] font-normal leading-relaxed text-sx-muted">
                            {hasRememberedDevice
                              ? 'This browser is already remembered for your account — no OTP needed unless you uncheck this option.'
                              : 'Keep your session active and skip Email OTP on this browser for 30 days.'}
                          </span>
                        </span>
                      </label>
                    </div>
                  )}

                  <button
                    className="rounded-md mt-1 flex h-12 items-center justify-between border border-sx-primary bg-sx-primary px-4 text-[13px] font-extrabold text-sx-ink transition-colors hover:border-sx-primary-hover hover:bg-sx-primary-hover disabled:cursor-wait disabled:opacity-65"
                    type="submit"
                    disabled={submitting}
                  >
                    <span>
                      {submitting
                        ? isSignUp
                          ? 'Sending activation link…'
                          : hasRememberedDevice
                            ? 'Signing in…'
                            : 'Sending sign-in OTP…'
                        : isSignUp
                          ? 'Create Account & Send Link'
                          : hasRememberedDevice
                            ? 'Sign In'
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
                    className="font-extrabold text-sx-primary-text transition-colors hover:text-sx-ink"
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
