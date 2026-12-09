import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createApp } from './server.js'

let server
let baseUrl
let sentCode

before(async () => {
  const app = createApp({
    deliveryMode: 'test',
    sessionSecret: 'test-session-secret-with-more-than-32-characters',
    otpHashSecret: 'test-otp-secret-with-more-than-32-characters',
    webOrigin: 'http://localhost:5173',
    sendOtp: async ({ code }) => { sentCode = code },
  })
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
})

test('requires a valid email before requesting a code', async () => {
  const response = await fetch(`${baseUrl}/api/auth/otp/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ channel: 'email', destination: 'not-an-email' }),
  })
  assert.equal(response.status, 400)
})

test('sends an OTP, verifies it, restores the session, and logs out', async () => {
  const request = await fetch(`${baseUrl}/api/auth/otp/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ channel: 'email', destination: 'Test.User@example.com' }),
  })
  assert.equal(request.status, 202)
  assert.match(sentCode, /^\d{6}$/)
  const incorrectCode = sentCode === '000000' ? '000001' : '000000'

  const blockedResend = await fetch(`${baseUrl}/api/auth/otp/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ channel: 'email', destination: 'test.user@example.com' }),
  })
  assert.equal(blockedResend.status, 429)

  const invalidAttempt = await fetch(`${baseUrl}/api/auth/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ channel: 'email', destination: 'test.user@example.com', code: incorrectCode }),
  })
  assert.equal(invalidAttempt.status, 401)

  const verified = await fetch(`${baseUrl}/api/auth/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ channel: 'email', destination: 'test.user@example.com', code: sentCode }),
  })
  assert.equal(verified.status, 200)
  const { user } = await verified.json()
  assert.equal(user.email, 'test.user@example.com')
  assert.match(verified.headers.get('set-cookie'), /HttpOnly/i)
  const cookie = verified.headers.get('set-cookie').split(';')[0]

  const session = await fetch(`${baseUrl}/api/auth/session`, { headers: { Cookie: cookie } })
  assert.equal(session.status, 200)
  assert.equal((await session.json()).user.id, user.id)

  const logout = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Cookie: cookie },
  })
  assert.equal(logout.status, 204)

  const endedSession = await fetch(`${baseUrl}/api/auth/session`, { headers: { Cookie: cookie } })
  assert.equal(endedSession.status, 401)
})
