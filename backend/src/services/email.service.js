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

function parseSender(rawFrom) {
  const cleaned = String(rawFrom || '').trim()
  const match = cleaned.match(/^(.*?)<([^<>@\s]+@[^<>@\s]+)>$/)
  if (match) {
    return {
      name: match[1].trim().replace(/^["']|["']$/g, '') || 'SportX',
      email: match[2].trim(),
    }
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
    return { name: 'SportX', email: cleaned }
  }
  return { name: 'SportX', email: 'onboarding@resend.dev' }
}

function buildFrontendBase() {
  return String(process.env.FRONTEND_ORIGIN || 'https://sports-x-five.vercel.app')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '')
}

function buildEmailContent({ fullName = 'Player', purpose = 'login', otp = '', token = '', to = '' }) {
  const frontendBase = buildFrontendBase()

  if (purpose === 'register') {
    const activateUrl = `${frontendBase}/#/verify-email?token=${encodeURIComponent(token)}`
    return {
      actionUrl: activateUrl,
      subject: 'Activate your SportX account',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #101C2B; border: 1px solid #DFE6E1; padding: 28px; background: #FFFFFF;">
          <p style="margin: 0 0 8px; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #16877F;">
            SportX Account Activation
          </p>
          <h1 style="margin: 0 0 12px; font-size: 22px; color: #101C2B;">
            Confirm your email address
          </h1>
          <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #4B5563;">
            Hi ${escapeHtml(fullName)}, click the invitation link below to activate your SportX account. This link stays valid for <strong>24 hours</strong>.
          </p>
          <div style="margin: 0 0 22px;">
            <a href="${activateUrl}" style="display: inline-block; background: #16877F; color: #FFFFFF; text-decoration: none; padding: 12px 22px; font-weight: 700; font-size: 14px;">
              Activate SportX Account
            </a>
          </div>
          <p style="margin: 0 0 14px; font-size: 12px; line-height: 1.5; color: #687580; word-break: break-all;">
            If the button does not open, paste this link into your browser:<br />
            <a href="${activateUrl}" style="color: #16877F;">${escapeHtml(activateUrl)}</a>
          </p>
          <p style="margin: 0; font-size: 12px; color: #687580;">
            If you did not create a SportX account, you can safely ignore this email.
          </p>
        </div>
      `,
      text: [
        `Hi ${fullName},`,
        '',
        'Activate your SportX account by opening this link (valid for 24 hours):',
        activateUrl,
        '',
        'If you did not create a SportX account, you can safely ignore this email.',
      ].join('\n'),
    }
  }

  if (purpose === 'reset') {
    const resetUrl = `${frontendBase}/#/reset-password?token=${encodeURIComponent(token)}&email=${encodeURIComponent(to)}`
    return {
      actionUrl: resetUrl,
      subject: `Reset your SportX password — Code ${otp}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #101C2B; border: 1px solid #DFE6E1; padding: 28px; background: #FFFFFF;">
          <p style="margin: 0 0 8px; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #16877F;">
            SportX Password Recovery
          </p>
          <h1 style="margin: 0 0 12px; font-size: 22px; color: #101C2B;">
            Reset your password
          </h1>
          <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.6; color: #4B5563;">
            Hi ${escapeHtml(fullName)}, enter the 6-digit reset code below or use the reset link to choose a new password. Expires in <strong>15 minutes</strong>.
          </p>
          <div style="background: #F4F7F3; border: 1px solid #DFE6E1; padding: 16px; text-align: center; margin-bottom: 20px;">
            <span style="font-size: 30px; font-weight: 800; letter-spacing: 8px; color: #101C2B;">${escapeHtml(otp)}</span>
          </div>
          <div style="margin: 0 0 20px;">
            <a href="${resetUrl}" style="display: inline-block; background: #101C2B; color: #C6F36A; text-decoration: none; padding: 12px 22px; font-weight: 700; font-size: 14px;">
              Reset Password Directly
            </a>
          </div>
          <p style="margin: 0; font-size: 12px; color: #687580;">
            If you did not request a password reset, no changes were made to your account.
          </p>
        </div>
      `,
      text: [
        `Hi ${fullName},`,
        '',
        `Your SportX password reset code is: ${otp} (expires in 15 minutes)`,
        `Or open this reset link: ${resetUrl}`,
        '',
        'If you did not request a password reset, safely ignore this email.',
      ].join('\n'),
    }
  }

  return {
    actionUrl: '',
    subject: `Your SportX Sign-In OTP — ${otp}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #101C2B; border: 1px solid #DFE6E1; padding: 28px; background: #FFFFFF;">
        <p style="margin: 0 0 8px; font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #16877F;">
          SportX Sign-In Verification
        </p>
        <h1 style="margin: 0 0 12px; font-size: 22px; color: #101C2B;">
          Verify your sign-in
        </h1>
        <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.6; color: #4B5563;">
          Hi ${escapeHtml(fullName)}, enter the 6-digit OTP below to complete signing in to SportX. Expires in <strong>10 minutes</strong>.
        </p>
        <div style="background: #F4F7F3; border: 1px solid #DFE6E1; padding: 16px; text-align: center; margin-bottom: 20px;">
          <span style="font-size: 30px; font-weight: 800; letter-spacing: 8px; color: #101C2B;">${escapeHtml(otp)}</span>
        </div>
        <p style="margin: 0; font-size: 12px; color: #687580;">
          Never share this OTP with anyone. If you did not try to sign in, consider resetting your password immediately.
        </p>
      </div>
    `,
    text: [
      `Hi ${fullName},`,
      '',
      `Your SportX sign-in OTP is: ${otp}`,
      'This code expires in 10 minutes. Never share it with anyone.',
    ].join('\n'),
  }
}

async function sendViaBrevo({ apiKey, sender, to, fullName, subject, html, text }) {
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: sender.name, email: sender.email },
      to: [{ email: to, name: fullName || to }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
  })
  if (!response.ok) {
    const errText = await response.text().catch(() => '')
    throw new Error(`Brevo ${response.status}: ${errText.slice(0, 140)}`)
  }
  return { delivered: true, provider: 'brevo' }
}

async function sendViaResend({ apiKey, fromRaw, to, subject, html, text }) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromRaw,
      to: [to],
      subject,
      html,
      text,
    }),
  })
  if (!response.ok) {
    const errText = await response.text().catch(() => '')
    throw new Error(`Resend ${response.status}: ${errText.slice(0, 140)}`)
  }
  return { delivered: true, provider: 'resend' }
}

export async function sendAuthEmail({
  to,
  fullName = 'Player',
  otp = '',
  token = '',
  purpose = 'login',
}) {
  const { subject, html, text, actionUrl } = buildEmailContent({
    fullName,
    purpose,
    otp,
    token,
    to,
  })

  lastSentEmailForTest = {
    to,
    purpose,
    otp,
    token,
    verifyToken: purpose === 'register' ? token : '',
    resetToken: purpose === 'reset' ? token : '',
    actionUrl,
    subject,
    sentAt: new Date().toISOString(),
  }

  const brevoKey = String(process.env.BREVO_API_KEY || '').trim()
  const resendKey = String(process.env.RESEND_API_KEY || '').trim()
  const preferred = String(process.env.EMAIL_PROVIDER || '').trim().toLowerCase()

  const resendFromRaw = String(process.env.EMAIL_FROM || 'SportX <onboarding@resend.dev>').trim()
  const brevoSender = parseSender(
    process.env.BREVO_SENDER_EMAIL
      ? `${process.env.BREVO_SENDER_NAME || 'SportX'} <${process.env.BREVO_SENDER_EMAIL.trim()}>`
      : resendFromRaw,
  )

  const providers = []
  if (preferred === 'resend') {
    if (resendKey) providers.push({ name: 'resend', run: () => sendViaResend({ apiKey: resendKey, fromRaw: resendFromRaw, to, subject, html, text }) })
    if (brevoKey) providers.push({ name: 'brevo', run: () => sendViaBrevo({ apiKey: brevoKey, sender: brevoSender, to, fullName, subject, html, text }) })
  } else {
    if (brevoKey) providers.push({ name: 'brevo', run: () => sendViaBrevo({ apiKey: brevoKey, sender: brevoSender, to, fullName, subject, html, text }) })
    if (resendKey) providers.push({ name: 'resend', run: () => sendViaResend({ apiKey: resendKey, fromRaw: resendFromRaw, to, subject, html, text }) })
  }

  if (providers.length === 0) {
    if (process.env.NODE_ENV === 'production') {
      throw new ApiError(
        503,
        'Email service is not configured yet. Set BREVO_API_KEY or RESEND_API_KEY on the server.',
      )
    }
    if (process.env.NODE_ENV !== 'test') {
      console.info(
        `[SportX Email Dev] To: ${to} | Purpose: ${purpose}${otp ? ` | OTP: ${otp}` : ''}${actionUrl ? ` | Link: ${actionUrl}` : ''}`,
      )
    }
    return { delivered: true, provider: 'console-dev' }
  }

  const failures = []
  for (const provider of providers) {
    try {
      return await provider.run()
    } catch (err) {
      failures.push(err.message)
    }
  }

  throw new ApiError(502, `Could not deliver email: ${failures.join(' | ')}`)
}
