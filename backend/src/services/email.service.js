import { ApiError } from '../utils/ApiError.js'

let lastSentEmailForTest = null

export function getLastSentAuthEmailForTest() {
  return lastSentEmailForTest
}

export function clearLastSentAuthEmailForTest() {
  lastSentEmailForTest = null
}

function escapeHtml(text) {
  return String(text || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

export async function sendAuthOtpEmail({
  to,
  fullName = 'Player',
  otp,
  verifyToken = '',
  purpose = 'login',
}) {
  const isRegister = purpose === 'register'
  const subject = isRegister
    ? `Verify your SportX account — Code ${otp}`
    : `Your SportX Sign-In OTP — ${otp}`

  const frontendBase = String(process.env.FRONTEND_ORIGIN || 'https://sports-x-five.vercel.app')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '')

  const verifyUrl =
    isRegister && verifyToken ? `${frontendBase}/#/verify-email?token=${encodeURIComponent(verifyToken)}` : ''

  lastSentEmailForTest = {
    to,
    purpose,
    otp,
    verifyToken,
    verifyUrl,
    subject,
    sentAt: new Date().toISOString(),
  }

  const resendApiKey = String(process.env.RESEND_API_KEY || '').trim()
  const fromAddress = String(process.env.EMAIL_FROM || 'SportX <onboarding@resend.dev>').trim()

  if (!resendApiKey) {
    if (process.env.NODE_ENV === 'production') {
      throw new ApiError(
        503,
        'Email verification service is not configured yet. Please set RESEND_API_KEY on the server.',
      )
    }

    if (process.env.NODE_ENV !== 'test') {
      console.info(
        `[SportX Email Dev] To: ${to} | Purpose: ${purpose} | OTP: ${otp}${verifyUrl ? ` | Link: ${verifyUrl}` : ''}`,
      )
    }
    return { delivered: true, provider: 'console-dev' }
  }

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #101C2B; border: 1px solid #DFE6E1; padding: 28px; background: #FFFFFF;">
      <p style="margin: 0 0 8px; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #16877F;">
        SportX Security Verification
      </p>
      <h1 style="margin: 0 0 12px; font-size: 22px; color: #101C2B;">
        ${isRegister ? 'Confirm your email address' : 'Verify your sign-in'}
      </h1>
      <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.6; color: #4B5563;">
        Hi ${escapeHtml(fullName)}, enter the 6-digit verification code below on SportX. This code expires in <strong>10 minutes</strong>.
      </p>
      <div style="background: #F4F7F3; border: 1px solid #DFE6E1; padding: 16px; text-align: center; margin-bottom: 20px;">
        <span style="font-size: 30px; font-weight: 800; letter-spacing: 8px; color: #101C2B;">${escapeHtml(otp)}</span>
      </div>
      ${
        verifyUrl
          ? `<p style="margin: 0 0 18px; font-size: 13px; color: #4B5563;">
              Or verify in one click:
              <br />
              <a href="${verifyUrl}" style="display: inline-block; margin-top: 10px; background: #16877F; color: #FFFFFF; text-decoration: none; padding: 10px 18px; font-weight: 700;">
                Verify Email &amp; Sign In
              </a>
            </p>`
          : ''
      }
      <p style="margin: 0; font-size: 12px; color: #687580;">
        If you did not request this on SportX, you can safely ignore this email. Never share your code with anyone.
      </p>
    </div>
  `

  const text = [
    `Hi ${fullName},`,
    '',
    `Your SportX verification code is: ${otp}`,
    'This code expires in 10 minutes.',
    verifyUrl ? `Or open this verification link: ${verifyUrl}` : '',
    '',
    'If you did not request this, ignore this email.',
  ]
    .filter(Boolean)
    .join('\n')

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromAddress,
      to: [to],
      subject,
      html,
      text,
    }),
  })

  if (!response.ok) {
    const errText = await response.text().catch(() => '')
    throw new ApiError(
      502,
      `Could not deliver verification email (${response.status}). ${errText ? errText.slice(0, 120) : ''}`.trim(),
    )
  }

  return { delivered: true, provider: 'resend' }
}
