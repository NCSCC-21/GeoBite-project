import 'dotenv/config'
import crypto from 'node:crypto'
import { pathToFileURL } from 'node:url'
import express from 'express'
import nodemailer from 'nodemailer'

const OTP_TTL_MS = 5 * 60 * 1000
const RESEND_DELAY_MS = 30 * 1000
const RATE_WINDOW_MS = 60 * 60 * 1000
const MAX_DESTINATION_REQUESTS = 5
const MAX_IP_REQUESTS = 10
const MAX_VERIFY_ATTEMPTS = 5
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60
const COOKIE_NAME = 'geobite_session'
const DEFAULT_WEB_ORIGIN = 'http://localhost:5173'

function hash(value, secret) {
  return crypto.createHmac('sha256', secret).update(value).digest()
}

function parseCookies(header = '') {
  const cookies = new Map()
  for (const part of header.split(';')) {
    const separator = part.indexOf('=')
    if (separator > 0) {
      cookies.set(part.slice(0, separator).trim(), part.slice(separator + 1).trim())
    }
  }
  return cookies
}

function normalizeDestination(channel, value) {
  if (typeof value !== 'string') return null
  const destination = value.trim()
  if (channel === 'email') {
    const normalized = destination.toLowerCase()
    return normalized.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)
      ? normalized
      : null
  }
  if (channel === 'phone') {
    const normalized = destination.replace(/[\s()-]/g, '')
    return /^\+[1-9]\d{7,14}$/.test(normalized) ? normalized : null
  }
  return null
}

function makeUser(channel, destination, users) {
  const key = `${channel}:${destination}`
  if (!users.has(key)) {
    const name = channel === 'email'
      ? destination.split('@')[0].replace(/[._-]+/g, ' ').slice(0, 40)
      : 'GeoBite member'
    users.set(key, {
      id: crypto.randomUUID(),
      name: name.replace(/\b\w/g, (letter) => letter.toUpperCase()),
      [channel]: destination,
    })
  }
  return users.get(key)
}

function checkRateLimit(map, key, limit, now) {
  const requests = (map.get(key) || []).filter((time) => now - time < RATE_WINDOW_MS)
  if (requests.length >= limit) {
    map.set(key, requests)
    return Math.max(1, Math.ceil((requests[0] + RATE_WINDOW_MS - now) / 1000))
  }
  requests.push(now)
  map.set(key, requests)
  return 0
}

async function deliverWithProviders({ channel, destination, code }) {
  if (channel === 'email') {
    const { SMTP_HOST, SMTP_USER, SMTP_PASS, OTP_FROM_EMAIL } = process.env
    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !OTP_FROM_EMAIL) {
      throw new Error('Email delivery is not configured on the server.')
    }
    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    })
    await transporter.sendMail({
      from: OTP_FROM_EMAIL,
      to: destination,
      subject: 'Your GeoBite sign-in code',
      text: `Your GeoBite verification code is ${code}. It expires in 5 minutes. If you did not request this, you can ignore this message.`,
      html: `<p>Your GeoBite verification code is <strong>${code}</strong>.</p><p>It expires in 5 minutes. If you did not request this, you can ignore this message.</p>`,
    })
    return
  }

  const {
    TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN,
    TWILIO_FROM_NUMBER,
    TWILIO_MESSAGING_SERVICE_SID,
  } = process.env
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || (!TWILIO_FROM_NUMBER && !TWILIO_MESSAGING_SERVICE_SID)) {
    throw new Error('SMS delivery is not configured on the server.')
  }
  const form = new URLSearchParams({
    To: destination,
    Body: `Your GeoBite verification code is ${code}. It expires in 5 minutes.`,
  })
  if (TWILIO_MESSAGING_SERVICE_SID) {
    form.set('MessagingServiceSid', TWILIO_MESSAGING_SERVICE_SID)
  } else {
    form.set('From', TWILIO_FROM_NUMBER)
  }
  const credentials = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64')
  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(TWILIO_ACCOUNT_SID)}/Messages.json`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form,
      signal: AbortSignal.timeout(10000),
    },
  )
  if (!response.ok) {
    throw new Error('SMS provider rejected the delivery request.')
  }
}

function validateProductionConfig() {
  const failures = []
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    failures.push('SESSION_SECRET must contain at least 32 characters.')
  }
  if (!process.env.OTP_HASH_SECRET || process.env.OTP_HASH_SECRET.length < 32) {
    failures.push('OTP_HASH_SECRET must contain at least 32 characters.')
  }
  if (process.env.OTP_DELIVERY_MODE !== 'providers') {
    failures.push('OTP_DELIVERY_MODE must be "providers" in production.')
  }
  if (!process.env.WEB_ORIGIN) {
    failures.push('WEB_ORIGIN must be set in production.')
  }
  if (failures.length) {
    throw new Error(`Invalid production configuration:\n- ${failures.join('\n- ')}`)
  }
}

export function createApp(options = {}) {
  const app = express()
  const now = options.now || Date.now
  const deliveryMode = options.deliveryMode
    || process.env.OTP_DELIVERY_MODE
    || (process.env.NODE_ENV === 'production' ? 'providers' : 'console')
  const sessionSecret = options.sessionSecret || process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex')
  const otpHashSecret = options.otpHashSecret || process.env.OTP_HASH_SECRET || sessionSecret
  const sameSite = options.cookieSameSite || process.env.COOKIE_SAME_SITE || 'lax'
  const secureCookies = options.secureCookies ?? process.env.NODE_ENV === 'production'
  const allowedOrigins = (options.webOrigin || process.env.WEB_ORIGIN || DEFAULT_WEB_ORIGIN)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  const challenges = new Map()
  const sessions = new Map()
  const users = new Map()
  const destinationRequests = new Map()
  const ipRequests = new Map()
  const sendOtp = options.sendOtp || deliverWithProviders

  app.disable('x-powered-by')
  app.use((req, res, next) => {
    const origin = req.get('origin')
    if (origin && !allowedOrigins.includes(origin)) {
      return res.status(403).json({ message: 'This origin is not allowed.' })
    }
    if (origin) {
      res.set('Access-Control-Allow-Origin', origin)
      res.set('Vary', 'Origin')
      res.set('Access-Control-Allow-Credentials', 'true')
    }
    res.set('Access-Control-Allow-Headers', 'Content-Type')
    res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    if (req.method === 'OPTIONS') return res.sendStatus(204)
    next()
  })
  app.use(express.json({ limit: '4kb' }))
  app.use('/api/auth', (_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    res.set('Pragma', 'no-cache')
    next()
  })

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }))

  app.get('/api/auth/session', (req, res) => {
    const token = parseCookies(req.headers.cookie).get(COOKIE_NAME)
    if (!token) return res.status(401).json({ message: 'Not signed in.' })
    const sessionKey = hash(token, sessionSecret).toString('hex')
    const session = sessions.get(sessionKey)
    if (!session || session.expiresAt <= now()) {
      sessions.delete(sessionKey)
      res.clearCookie(COOKIE_NAME, { httpOnly: true, secure: secureCookies, sameSite, path: '/' })
      return res.status(401).json({ message: 'Not signed in.' })
    }
    res.json({ user: session.user })
  })

  app.post('/api/auth/otp/request', async (req, res) => {
    const { channel, destination: input } = req.body || {}
    const destination = normalizeDestination(channel, input)
    if (!destination) {
      return res.status(400).json({
        message: channel === 'phone'
          ? 'Enter a valid phone number in international format, such as +919876543210.'
          : 'Enter a valid email address.',
      })
    }

    const nowTime = now()
    const challengeKey = `${channel}:${destination}`
    const previousChallenge = challenges.get(challengeKey)
    if (previousChallenge && nowTime - previousChallenge.sentAt < RESEND_DELAY_MS) {
      const retryAfter = Math.ceil((RESEND_DELAY_MS - (nowTime - previousChallenge.sentAt)) / 1000)
      res.set('Retry-After', String(retryAfter))
      return res.status(429).json({ message: `Wait ${retryAfter} seconds before requesting another code.` })
    }
    const ip = req.ip || req.socket.remoteAddress || 'unknown'
    const destinationRetry = checkRateLimit(destinationRequests, challengeKey, MAX_DESTINATION_REQUESTS, nowTime)
    const ipRetry = checkRateLimit(ipRequests, ip, MAX_IP_REQUESTS, nowTime)
    if (destinationRetry || ipRetry) {
      const retryAfter = Math.max(destinationRetry, ipRetry)
      res.set('Retry-After', String(retryAfter))
      return res.status(429).json({ message: 'Too many code requests. Please try again later.' })
    }

    const code = String(crypto.randomInt(100000, 1000000))
    try {
      if (deliveryMode === 'console') {
        if (process.env.NODE_ENV === 'production') {
          throw new Error('Console OTP delivery is disabled in production.')
        }
        console.info(`[GeoBite development OTP] ${channel} ${destination}: ${code}`)
      } else {
        await sendOtp({ channel, destination, code })
      }
    } catch (error) {
      console.error('OTP delivery failed:', error.message)
      return res.status(503).json({
        message: channel === 'email'
          ? 'Could not deliver the email code. Check the email provider configuration.'
          : 'Could not deliver the SMS code. Check the SMS provider configuration.',
      })
    }

    challenges.set(challengeKey, {
      codeHash: hash(code, otpHashSecret),
      attempts: 0,
      sentAt: nowTime,
      expiresAt: nowTime + OTP_TTL_MS,
    })
    return res.status(202).json({ message: 'Verification code sent.' })
  })

  app.post('/api/auth/otp/verify', (req, res) => {
    const { channel, destination: input, code } = req.body || {}
    const destination = normalizeDestination(channel, input)
    if (!destination || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ message: 'Enter the contact and 6-digit code.' })
    }

    const challengeKey = `${channel}:${destination}`
    const challenge = challenges.get(challengeKey)
    if (!challenge || challenge.expiresAt <= now()) {
      challenges.delete(challengeKey)
      return res.status(401).json({ message: 'That code is invalid or expired. Request a new one.' })
    }

    const submittedHash = hash(code, otpHashSecret)
    const isValid = crypto.timingSafeEqual(challenge.codeHash, submittedHash)
    if (!isValid) {
      challenge.attempts += 1
      if (challenge.attempts >= MAX_VERIFY_ATTEMPTS) challenges.delete(challengeKey)
      return res.status(401).json({ message: 'That code is invalid or expired. Request a new one.' })
    }

    challenges.delete(challengeKey)
    const user = makeUser(channel, destination, users)
    const token = crypto.randomBytes(32).toString('base64url')
    const sessionKey = hash(token, sessionSecret).toString('hex')
    const expiresAt = now() + SESSION_TTL_SECONDS * 1000
    sessions.set(sessionKey, { user, expiresAt })
    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      secure: secureCookies,
      sameSite,
      path: '/',
      maxAge: SESSION_TTL_SECONDS * 1000,
    })
    return res.json({ user })
  })

  app.post('/api/auth/logout', (req, res) => {
    const token = parseCookies(req.headers.cookie).get(COOKIE_NAME)
    if (token) sessions.delete(hash(token, sessionSecret).toString('hex'))
    res.clearCookie(COOKIE_NAME, {
      httpOnly: true,
      secure: secureCookies,
      sameSite,
      path: '/',
    })
    return res.sendStatus(204)
  })

  app.use((error, _req, res, _next) => {
    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ message: 'Request body must be valid JSON.' })
    }
    if (error.type === 'entity.too.large') {
      return res.status(413).json({ message: 'Request body is too large.' })
    }
    console.error('Unhandled API error:', error)
    return res.status(500).json({ message: 'Request failed. Please try again.' })
  })

  return app
}

function startServer() {
  if (process.env.NODE_ENV === 'production') validateProductionConfig()
  const port = Number(process.env.PORT || 3000)
  const app = createApp()
  app.listen(port, () => {
    console.info(`GeoBite API listening on http://localhost:${port}`)
    if ((process.env.OTP_DELIVERY_MODE || 'console') === 'console' && process.env.NODE_ENV !== 'production') {
      console.info('Development OTP mode: codes are printed in this terminal only.')
    }
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer()
}
