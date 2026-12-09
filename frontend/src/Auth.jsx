import { useEffect, useState } from 'react'
import './Auth.css'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

async function readJson(response) {
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Authentication API is not connected. Start or configure the backend.')
  }
  try {
    return await response.json()
  } catch {
    throw new Error('Authentication API returned an invalid response.')
  }
}

function getErrorMessage(payload, fallback) {
  return typeof payload.message === 'string' ? payload.message : fallback
}

function maskDestination(destination, channel) {
  if (channel === 'email') {
    const [name, domain] = destination.split('@')
    return `${name.slice(0, 1)}${'*'.repeat(Math.max(3, name.length - 1))}@${domain}`
  }
  return `${'*'.repeat(Math.max(0, destination.length - 4))}${destination.slice(-4)}`
}

function AuthPage({ onAuthenticated, onSkip, sessionError }) {
  const [channel, setChannel] = useState('email')
  const [stage, setStage] = useState('contact')
  const [contact, setContact] = useState('')
  const [destination, setDestination] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [resendIn, setResendIn] = useState(0)

  useEffect(() => {
    if (resendIn <= 0) return undefined
    const timer = setTimeout(() => setResendIn((time) => time - 1), 1000)
    return () => clearTimeout(timer)
  }, [resendIn])

  const normalizedContact = channel === 'email'
    ? contact.trim().toLowerCase()
    : contact.replace(/[\s()-]/g, '')

  const requestCode = async (event) => {
    event.preventDefault()
    setError('')

    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedContact)
    const isValidPhone = /^\+[1-9]\d{7,14}$/.test(normalizedContact)
    if (channel === 'email' ? !isValidEmail : !isValidPhone) {
      setError(channel === 'email'
        ? 'Enter a valid email address.'
        : 'Enter a valid number with country code, such as +91 98765 43210.')
      return
    }

    setBusy(true)
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/otp/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ channel, destination: normalizedContact }),
      })
      const payload = await readJson(response)
      if (!response.ok) {
        throw new Error(getErrorMessage(payload, 'Could not send the code. Try again.'))
      }

      setDestination(normalizedContact)
      setCode('')
      setStage('verify')
      setResendIn(30)
    } catch (requestError) {
      setError(requestError instanceof Error
        ? requestError.message
        : 'Could not connect to the authentication service.')
    } finally {
      setBusy(false)
    }
  }

  const verifyCode = async (event) => {
    event.preventDefault()
    setError('')
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code.')
      return
    }

    setBusy(true)
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ channel, destination, code }),
      })
      const payload = await readJson(response)
      if (!response.ok) {
        throw new Error(getErrorMessage(payload, 'That code could not be verified. Try again.'))
      }
      if (!payload.user || typeof payload.user !== 'object') {
        throw new Error('The authentication service returned an invalid user session.')
      }
      onAuthenticated(payload.user)
    } catch (verifyError) {
      setError(verifyError instanceof Error
        ? verifyError.message
        : 'Could not connect to the authentication service.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-story">
        <div className="auth-story-top">
          <div className="auth-brand">
            <span className="brand-mark" />
            <span className="logo-word" aria-label="GeoBite">
              Ge
              <svg className="world-o" viewBox="0 0 32 32" aria-hidden="true">
                <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="2.2" />
                <ellipse cx="16" cy="16" rx="6" ry="13" fill="none" stroke="currentColor" strokeWidth="1.7" />
                <path d="M4 16h24M6.3 9.5c5.8 2.2 13.6 2.2 19.4 0M6.3 22.5c5.8-2.2 13.6-2.2 19.4 0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
              Bite
            </span>
          </div>
          <span className="auth-tagline">GOOD FOOD, NOT WASTE</span>
        </div>
        <div className="auth-story-copy">
          <span className="auth-kicker"><span /> FOOD RESCUE, CLOSE TO HOME</span>
          <h1>Every bite<br />makes a <em>difference.</em></h1>
          <p>Find fresh surplus food around campus, save on your next meal, and help keep good food out of the bin.</p>
        </div>
        <div className="auth-story-bottom">
          <div className="auth-food-art" aria-hidden="true">
            <span className="art-sun" />
            <span className="art-leaf leaf-one">✦</span>
            <span className="art-leaf leaf-two">✦</span>
            <span className="art-plate"><span>🥗</span></span>
            <span className="art-sparkle sparkle-one">✳</span>
            <span className="art-sparkle sparkle-two">✳</span>
          </div>
          <div className="impact-note"><span className="impact-icon">✳</span><span><strong>Good for you.</strong> Better for the planet.</span></div>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-panel-inner">
          <div className="auth-mobile-brand">
            <span className="brand-mark" />
            <span className="logo-word" aria-label="GeoBite">
              Ge
              <svg className="world-o" viewBox="0 0 32 32" aria-hidden="true">
                <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="2.2" />
                <ellipse cx="16" cy="16" rx="6" ry="13" fill="none" stroke="currentColor" strokeWidth="1.7" />
                <path d="M4 16h24M6.3 9.5c5.8 2.2 13.6 2.2 19.4 0M6.3 22.5c5.8-2.2 13.6-2.2 19.4 0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
              Bite
            </span>
          </div>
          <div className="auth-top-actions">
            <button type="button" className="auth-skip" onClick={onSkip}>Skip to home <span aria-hidden="true">→</span></button>
          </div>
          {stage === 'contact' ? (
            <>
              <span className="auth-step">WELCOME TO GEOBITE</span>
              <h2>Sign in or create<br />your account</h2>
              <p className="auth-description">Get a one-time code to continue. No password needed.</p>

              <div className="auth-method-tabs" role="tablist" aria-label="Choose sign-in method">
                <button type="button" role="tab" aria-selected={channel === 'email'} className={channel === 'email' ? 'selected' : ''} onClick={() => { setChannel('email'); setContact(''); setError('') }}>
                  <span aria-hidden="true">✉</span> Email
                </button>
                <button type="button" role="tab" aria-selected={channel === 'phone'} className={channel === 'phone' ? 'selected' : ''} onClick={() => { setChannel('phone'); setContact('+91 '); setError('') }}>
                  <span aria-hidden="true">⌕</span> Mobile number
                </button>
              </div>

              <form className="auth-form" onSubmit={requestCode}>
                <label htmlFor="auth-contact">{channel === 'email' ? 'Email address' : 'Mobile number'}</label>
                <div className="auth-input-wrap">
                  <span aria-hidden="true">{channel === 'email' ? '@' : 'IN'}</span>
                  <input
                    id="auth-contact"
                    autoComplete={channel === 'email' ? 'email' : 'tel'}
                    inputMode={channel === 'email' ? 'email' : 'tel'}
                    type={channel === 'email' ? 'email' : 'tel'}
                    value={contact}
                    onChange={(event) => setContact(event.target.value)}
                    placeholder={channel === 'email' ? 'you@example.com' : '98765 43210'}
                    required
                  />
                </div>
                {sessionError && <p className="auth-error" role="alert">{sessionError}</p>}
                {error && <p className="auth-error" role="alert">{error}</p>}
                <button className="auth-submit" type="submit" disabled={busy}>
                  {busy ? 'Sending code…' : 'Send one-time code'} <span aria-hidden="true">→</span>
                </button>
              </form>

              <p className="auth-terms">By continuing, you agree to our <a href="#terms">Terms</a> and <a href="#privacy">Privacy Policy</a>.</p>
            </>
          ) : (
            <>
              <button type="button" className="auth-back" onClick={() => { setStage('contact'); setError('') }}>← <span>Change {channel === 'email' ? 'email' : 'number'}</span></button>
              <span className="auth-step">VERIFY YOUR ACCOUNT</span>
              <h2>Check your<br />{channel === 'email' ? 'inbox' : 'phone'}.</h2>
              <p className="auth-description">Enter the 6-digit code sent to <strong>{maskDestination(destination, channel)}</strong>.</p>
              <form className="auth-form verify-form" onSubmit={verifyCode}>
                <label htmlFor="auth-code">One-time code</label>
                <input
                  className="otp-input"
                  id="auth-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength="6"
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="· · · · · ·"
                  required
                />
                {error && <p className="auth-error" role="alert">{error}</p>}
                <button className="auth-submit" type="submit" disabled={busy || code.length !== 6}>
                  {busy ? 'Verifying…' : 'Verify and continue'} <span aria-hidden="true">→</span>
                </button>
              </form>
              <p className="resend-code">
                Didn’t get a code?{' '}
                <button type="button" disabled={busy || resendIn > 0} onClick={requestCode}>
                  {resendIn > 0 ? `Resend in 0:${String(resendIn).padStart(2, '0')}` : 'Resend code'}
                </button>
              </p>
            </>
          )}
          <div className="auth-secure-note"><span>◇</span> Your details stay private and secure.</div>
        </div>
      </section>
    </main>
  )
}

export default AuthPage
