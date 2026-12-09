import { useEffect, useMemo, useRef, useState } from 'react'
import AuthPage from './Auth.jsx'
import './App.css'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

async function readAuthResponse(response) {
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Authentication API is not connected. Start or configure the backend.')
  }
  try {
    return await response.json()
  } catch {
    throw new Error('Authentication API returned an invalid response.')
  }
}

const initialListings = [
  {
    id: 1,
    name: 'Veg Puff & Masala Bun',
    vendor: 'Campus Oven',
    location: 'North Canteen',
    distance: 0.4,
    pickupUntil: '8:30 PM',
    minutesLeft: 72,
    basePrice: 85,
    price: 45,
    quantity: 8,
    category: 'Bakery',
    dietary: 'Vegetarian',
    emoji: '🥐',
    accent: 'orange',
  },
  {
    id: 2,
    name: 'Paneer Fried Rice',
    vendor: 'Anna Kitchen',
    location: 'Block C',
    distance: 0.8,
    pickupUntil: '9:00 PM',
    minutesLeft: 102,
    basePrice: 180,
    price: 99,
    quantity: 5,
    category: 'Meals',
    dietary: 'Vegetarian',
    emoji: '🍛',
    accent: 'green',
  },
  {
    id: 3,
    name: 'Chocolate Croissants',
    vendor: 'Sweet Corner',
    location: 'Main Gate',
    distance: 1.2,
    pickupUntil: '8:45 PM',
    minutesLeft: 87,
    basePrice: 120,
    price: 65,
    quantity: 6,
    category: 'Bakery',
    dietary: 'Vegetarian',
    emoji: '🥐',
    accent: 'pink',
  },
  {
    id: 4,
    name: 'Chicken Rolls',
    vendor: 'Street Plate',
    location: 'Sports Complex',
    distance: 1.4,
    pickupUntil: '8:15 PM',
    minutesLeft: 57,
    basePrice: 150,
    price: 75,
    quantity: 4,
    category: 'Snacks',
    dietary: 'Non-vegetarian',
    emoji: '🌯',
    accent: 'yellow',
  },
]

function Icon({ name, size = 20 }) {
  const paths = {
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
    sliders: <><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></>,
    home: <><path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10M9 20v-6h6v6"/></>,
    compass: <><circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z"/></>,
    bag: <><path d="M5 8h14l-1 12H6Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></>,
    mic: <><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    leaf: <><path d="M20 4C11 4 5 9 5 16c4 0 10-2 15-12Z"/><path d="M5 20c2-5 6-8 12-11"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    close: <path d="m6 6 12 12M18 6 6 18"/>,
    location: <><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></>,
    arrow: <path d="M5 12h14M14 7l5 5-5 5"/>,
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

function App() {
  const [user, setUser] = useState(null)
  const [guest, setGuest] = useState(false)
  const [authReady, setAuthReady] = useState(false)
  const [sessionError, setSessionError] = useState('')
  const [activeTab, setActiveTab] = useState('discover')
  const [showDealPopup, setShowDealPopup] = useState(true)
  const [listings, setListings] = useState(initialListings)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [homeFilter, setHomeFilter] = useState('All')
  const [dietaryFilter, setDietaryFilter] = useState('All')
  const [selected, setSelected] = useState(null)
  const [claimed, setClaimed] = useState([])
  const [claimPin, setClaimPin] = useState('')
  const [locationName, setLocationName] = useState('Campus Center')
  const [notifications, setNotifications] = useState(true)
  const [toast, setToast] = useState('')
  const [recording, setRecording] = useState(false)
  const [audioReady, setAudioReady] = useState(false)
  const [vendorForm, setVendorForm] = useState({
    name: '',
    quantity: '',
    price: '',
    pickup: '',
    dietary: '',
  })
  const toastTimer = useRef(null)

  useEffect(() => {
    let active = true
    fetch(`${API_BASE_URL}/api/auth/session`, { credentials: 'include' })
      .then(async (response) => {
        if (!active) return
        if (response.status === 401) {
          setAuthReady(true)
          return
        }
        const payload = await readAuthResponse(response)
        if (!response.ok) {
          throw new Error(payload.message || 'Could not check your sign-in session.')
        }
        if (!payload.user || typeof payload.user !== 'object') {
          throw new Error('The authentication service returned an invalid session.')
        }
        setUser(payload.user)
        setAuthReady(true)
      })
      .catch((error) => {
        if (!active) return
        setSessionError(error instanceof Error
          ? error.message
          : 'Could not connect to the authentication service.')
        setAuthReady(true)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const timer = setInterval(() => {
      setListings((items) => items.map((item) => ({
        ...item,
        price: Math.max(20, item.price - (item.minutesLeft % 5 === 0 ? 2 : 0)),
        minutesLeft: Math.max(0, item.minutesLeft - 1),
      })))
    }, 60000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => () => clearTimeout(toastTimer.current), [])

  const showToast = (message) => {
    setToast(message)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 3500)
  }

  const signOut = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      })
      if (!response.ok) {
        let payload = {}
        try {
          payload = await response.json()
        } catch {
          payload = {}
        }
        throw new Error(payload.message || 'Could not sign out. Please try again.')
      }
      setUser(null)
      setActiveTab('discover')
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not connect to the authentication service.')
    }
  }

  const filteredListings = useMemo(() => listings.filter((item) => {
    const matchesQuery = `${item.name} ${item.vendor} ${item.location}`.toLowerCase().includes(query.toLowerCase())
    const matchesCategory = category === 'All' || item.category === category
    const matchesHomeFilter = homeFilter === 'All'
      || (homeFilter === 'Offers' && item.price < item.basePrice)
      || (homeFilter === 'Right Food' && item.quantity > 0)
    const matchesDietaryFilter = homeFilter !== 'Right Food'
      || dietaryFilter === 'All'
      || item.dietary === dietaryFilter
    return matchesQuery && matchesCategory && matchesHomeFilter && matchesDietaryFilter
  }), [listings, query, category, homeFilter, dietaryFilter])

  if (!authReady) {
    return <div className="auth-loading">Checking your sign-in…</div>
  }

  if (!user && !guest) {
    return <AuthPage onAuthenticated={(authenticatedUser) => {
      setUser(authenticatedUser)
      setGuest(false)
      setSessionError('')
    }} onSkip={() => {
      setGuest(true)
      setActiveTab('discover')
    }} sessionError={sessionError} />
  }

  const locateMe = () => {
    if (!navigator.geolocation) {
      showToast('Location is not supported in this browser')
      return
    }
    navigator.geolocation.getCurrentPosition(
      () => {
        setLocationName('Your location')
        showToast('Location updated')
      },
      () => showToast('Location access unavailable — using campus center'),
      { enableHighAccuracy: true, timeout: 7000 },
    )
  }

  const claimItem = () => {
    if (claimPin.length !== 4) {
      showToast('Enter the 4-digit pickup PIN')
      return
    }
    setClaimed((items) => [...items, selected.id])
    setListings((items) => items.map((item) => item.id === selected.id
      ? { ...item, quantity: Math.max(0, item.quantity - 1) }
      : item))
    setSelected(null)
    setClaimPin('')
    showToast('Claim confirmed! Show your PIN at pickup.')
  }

  const publishListing = (event) => {
    event.preventDefault()
    if (!vendorForm.name || !vendorForm.quantity || !vendorForm.price || !vendorForm.dietary) {
      showToast('Complete the item details before publishing')
      return
    }
    const newListing = {
      id: Date.now(),
      name: vendorForm.name,
      vendor: 'My Food Stall',
      location: 'Campus Market',
      distance: 0.3,
      pickupUntil: vendorForm.pickup || '9:00 PM',
      minutesLeft: 60,
      basePrice: Number(vendorForm.price),
      price: Number(vendorForm.price),
      quantity: Number(vendorForm.quantity),
      category: 'Meals',
      dietary: vendorForm.dietary,
      emoji: '🍽️',
      accent: 'green',
    }
    setListings((items) => [newListing, ...items])
    setVendorForm({ name: '', quantity: '', price: '', pickup: '', dietary: '' })
    setAudioReady(false)
    setActiveTab('discover')
    showToast('Listing published and visible nearby')
  }

  const toggleRecording = () => {
    if (!recording) {
      setRecording(true)
      setTimeout(() => {
        setRecording(false)
        setAudioReady(true)
      }, 2200)
    } else {
      setRecording(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => setActiveTab('discover')} aria-label="GeoBite home">
          <span className="brand-mark"><span /></span>
          <span className="logo-word" aria-label="GeoBite">
            Ge
            <svg className="world-o" viewBox="0 0 32 32" aria-hidden="true">
              <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="2.2" />
              <ellipse cx="16" cy="16" rx="6" ry="13" fill="none" stroke="currentColor" strokeWidth="1.7" />
              <path d="M4 16h24M6.3 9.5c5.8 2.2 13.6 2.2 19.4 0M6.3 22.5c5.8-2.2 13.6-2.2 19.4 0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
            Bite
          </span>
        </button>
        <nav className="desktop-nav" aria-label="Main navigation">
          <button className={activeTab === 'discover' ? 'active' : ''} onClick={() => setActiveTab('discover')}>Discover</button>
          <button className={activeTab === 'vendor' ? 'active' : ''} onClick={() => setActiveTab('vendor')}>Sell food</button>
        </nav>
        <div className="account-actions">
          <button className="notification-button" onClick={() => setNotifications((value) => !value)} aria-label="Toggle notifications">
            <span className={notifications ? 'notification-dot' : ''}>♧</span>
          </button>
          {user ? (
            <>
              <span className="account-name">{user.name || user.email || user.phone || 'Account'}</span>
              <button className="sign-out-button" onClick={signOut}>Sign out</button>
            </>
          ) : (
            <>
              <span className="account-name">Browsing as guest</span>
              <button className="sign-out-button" onClick={() => setGuest(false)}>Sign in</button>
            </>
          )}
        </div>
      </header>

      <main>
        {activeTab === 'discover' && (
          <div className="discover-page">
            <section className="hero-section">
              <div className="hero-copy">
                <span className="eyebrow"><span className="live-dot" /> LIVE NEAR YOU</span>
                <h1>Good food.<br /><em>Great for less.</em></h1>
                <p>Rescue fresh meals from nearby canteens and stalls before closing time.</p>
              </div>
              <div className="location-card">
                <button className="location-button" onClick={locateMe}>
                  <span className="location-icon"><Icon name="location" size={18} /></span>
                  <span>
                    <small>Discovering around</small>
                    <strong>{locationName}</strong>
                  </span>
                  <span className="location-arrow"><Icon name="arrow" size={16} /></span>
                </button>
              </div>
            </section>

            <section className="search-section">
              <div className="search-row">
                <label className="search-box">
                  <Icon name="search" size={19} />
                  <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search food, stall or area" />
                </label>
                <button className="filter-button" aria-label="Filter listings"><Icon name="sliders" size={20} /></button>
              </div>
              <div className="category-row" role="group" aria-label="Browse listings">
                {['All', 'Offers', 'Right Food'].map((item) => (
                  <button
                    key={item}
                    className={homeFilter === item ? 'selected' : ''}
                    aria-pressed={homeFilter === item}
                    onClick={() => {
                      setHomeFilter(item)
                      if (item === 'Right Food') setDietaryFilter('All')
                    }}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <div className="category-row" role="list" aria-label="Food categories">
                {['All', 'Meals', 'Bakery', 'Snacks'].map((item) => (
                  <button key={item} className={category === item ? 'selected' : ''} onClick={() => setCategory(item)}>{item}</button>
                ))}
              </div>
            </section>

            <section className="listings-section">
              <div className="section-heading">
                <div>
                  <h2>Available nearby</h2>
                  <p>{filteredListings.length} offers within 1.5 km</p>
                </div>
                <button onClick={() => setListings((items) => [...items].sort((a, b) => a.distance - b.distance))}>Nearest first <span>⌄</span></button>
              </div>

              {homeFilter === 'Right Food' && (
                <div className="category-row dietary-filter-row" role="group" aria-label="Dietary preference">
                  {[
                    { label: 'All', value: 'All' },
                    { label: 'Veg', value: 'Vegetarian' },
                    { label: 'Non-Veg', value: 'Non-vegetarian' },
                  ].map(({ label, value }) => (
                    <button
                      key={value}
                      className={dietaryFilter === value ? 'selected' : ''}
                      aria-pressed={dietaryFilter === value}
                      onClick={() => setDietaryFilter(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              <div className="listing-grid">
                {filteredListings.map((item) => (
                  <article className="food-card" key={item.id}>
                    <button className="food-card-main" onClick={() => setSelected(item)}>
                      <div className={`food-visual ${item.accent}`}>
                        <span className="food-emoji">{item.emoji}</span>
                        {item.minutesLeft < 75 && <span className="urgent-badge">Ending soon</span>}
                        <span className="discount-badge">-<strong>{Math.round((1 - item.price / item.basePrice) * 100)}%</strong></span>
                      </div>
                      <div className="food-details">
                        <div className="vendor-line"><span>{item.vendor}</span><span><Icon name="pin" size={13} /> {item.distance} km</span></div>
                        <h3>{item.name}</h3>
                        <div className="meta-line">
                          <span className="dietary"><Icon name="leaf" size={14} /> {item.dietary}</span>
                          <span><Icon name="clock" size={14} /> {item.pickupUntil}</span>
                        </div>
                        <div className="price-row">
                          <div><strong>₹{item.price}</strong><del>₹{item.basePrice}</del></div>
                          <span>{item.quantity} left</span>
                        </div>
                      </div>
                    </button>
                  </article>
                ))}
              </div>
              {filteredListings.length === 0 && (
                <div className="empty-state"><span>🍽️</span><h3>No food found</h3><p>Try another search or category.</p></div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'activity' && (
          <section className="activity-page">
            <h1>My activity</h1>
            {claimed.length === 0 ? (
              <div className="empty-state large"><span>🛍️</span><h3>No claims yet</h3><p>Discover surplus food nearby and claim your first pickup.</p><button onClick={() => setActiveTab('discover')}>Browse food</button></div>
            ) : (
              <div className="claim-list">
                {listings.filter((item) => claimed.includes(item.id)).map((item) => (
                  <article className="claim-card" key={item.id}>
                    <span className={`claim-emoji ${item.accent}`}>{item.emoji}</span>
                    <div><small>Claimed</small><h3>{item.name}</h3><p>{item.vendor} · {item.location}</p></div>
                    <button onClick={() => setSelected(item)}>View pickup</button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'vendor' && (
          <section className="vendor-page">
            <div className="vendor-heading">
              <span className="eyebrow">VENDOR CONSOLE</span>
              <h1>Publish in 5 seconds</h1>
              <p>Tell us what is left. We will handle the listing.</p>
            </div>

            <form className="vendor-form" onSubmit={publishListing}>
              <div className="voice-panel">
                <button type="button" className={`mic-button ${recording ? 'recording' : ''}`} onClick={toggleRecording}>
                  <Icon name="mic" size={30} />
                </button>
                <div>
                  <strong>{recording ? 'Listening...' : audioReady ? 'Voice recording ready' : 'Record item details'}</strong>
                  <p>{recording ? 'Speak for up to five seconds' : audioReady ? 'Audio uploaded successfully' : 'Tap and say: “Five paneer rolls until 9 PM”'}</p>
                </div>
                {audioReady && <span className="ready-check"><Icon name="check" size={16} /></span>}
              </div>

              <div className="form-divider"><span>or enter details</span></div>
              <label>Food name<input value={vendorForm.name} onChange={(event) => setVendorForm({ ...vendorForm, name: event.target.value })} placeholder="e.g. Veg puff" /></label>
              <div className="form-grid">
                <label>Quantity<input type="number" min="1" value={vendorForm.quantity} onChange={(event) => setVendorForm({ ...vendorForm, quantity: event.target.value })} placeholder="Available pieces" /></label>
                <label>Price per item<input type="number" min="1" value={vendorForm.price} onChange={(event) => setVendorForm({ ...vendorForm, price: event.target.value })} placeholder="₹" /></label>
              </div>
              <fieldset className="dietary-fieldset">
                <legend>Food type</legend>
                <div className="dietary-options">
                  <label>
                    <input
                      type="radio"
                      name="dietary"
                      value="Vegetarian"
                      required
                      checked={vendorForm.dietary === 'Vegetarian'}
                      onChange={(event) => setVendorForm({ ...vendorForm, dietary: event.target.value })}
                    />
                    <span>Veg</span>
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="dietary"
                      value="Non-vegetarian"
                      checked={vendorForm.dietary === 'Non-vegetarian'}
                      onChange={(event) => setVendorForm({ ...vendorForm, dietary: event.target.value })}
                    />
                    <span>Non-Veg</span>
                  </label>
                </div>
              </fieldset>
              <label>Pickup closes at<input type="time" value={vendorForm.pickup} onChange={(event) => setVendorForm({ ...vendorForm, pickup: event.target.value })} /></label>
              <button type="submit" className="publish-button">Publish to nearby buyers <Icon name="arrow" size={18} /></button>
            </form>
          </section>
        )}
      </main>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        <button className={activeTab === 'discover' ? 'active' : ''} onClick={() => setActiveTab('discover')}><Icon name="compass" size={21} /><span>Discover</span></button>
        <button className={activeTab === 'activity' ? 'active' : ''} onClick={() => setActiveTab('activity')}><Icon name="bag" size={21} /><span>Activity</span></button>
        <button className={activeTab === 'vendor' ? 'active' : ''} onClick={() => setActiveTab('vendor')}><Icon name="mic" size={21} /><span>Sell</span></button>
      </nav>

      {showDealPopup && activeTab === 'discover' && (
        <div className="modal-backdrop deal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setShowDealPopup(false)
        }}>
          <section className="deal-popup" role="dialog" aria-modal="true" aria-labelledby="deal-title">
            <button className="modal-close deal-close" onClick={() => setShowDealPopup(false)} aria-label="Close deals"><Icon name="close" size={20} /></button>
            <div className="deal-art" aria-hidden="true">
              <span className="deal-spark deal-spark-one">✦</span>
              <span className="deal-spark deal-spark-two">✳</span>
              <span className="deal-food">🥗</span>
              <span className="deal-sticker">FRESH<br />FINDS</span>
            </div>
            <div className="deal-copy">
              <span className="deal-kicker"><span className="live-dot" /> TODAY’S DEALS</span>
              <h2 id="deal-title">Good food.<br /><em>Better prices.</em></h2>
              <p>Rescue something delicious nearby and save up to 50% on selected meals.</p>
              <button className="deal-cta" onClick={() => {
                setHomeFilter('Offers')
                setShowDealPopup(false)
              }}>
                Explore deals <Icon name="arrow" size={17} />
              </button>
              <button className="deal-dismiss" onClick={() => setShowDealPopup(false)}>Maybe later</button>
            </div>
          </section>
        </div>
      )}

      {selected && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelected(null)
        }}>
          <section className="claim-modal" role="dialog" aria-modal="true" aria-labelledby="claim-title">
            <button className="modal-close" onClick={() => setSelected(null)} aria-label="Close"><Icon name="close" size={20} /></button>
            <div className={`modal-visual ${selected.accent}`}><span>{selected.emoji}</span></div>
            <span className="modal-vendor">{selected.vendor}</span>
            <h2 id="claim-title">{selected.name}</h2>
            <p className="modal-location"><Icon name="pin" size={15} /> {selected.location} · {selected.distance} km away</p>
            <div className="modal-info">
              <div><small>Pickup before</small><strong>{selected.pickupUntil}</strong></div>
              <div><small>Price</small><strong>₹{selected.price}</strong></div>
              <div><small>Available</small><strong>{selected.quantity}</strong></div>
            </div>
            {claimed.includes(selected.id) ? (
              <div className="pickup-confirmed">
                <span><Icon name="check" size={18} /></span>
                <div><small>Your pickup PIN</small><strong>{claimPin || '4821'}</strong></div>
              </div>
            ) : (
              <>
                <label className="pin-label">Create a 4-digit pickup PIN<input inputMode="numeric" maxLength="4" value={claimPin} onChange={(event) => setClaimPin(event.target.value.replace(/\D/g, ''))} placeholder="••••" /></label>
                <button className="claim-button" onClick={claimItem}>Claim 1 item for ₹{selected.price}</button>
              </>
            )}
          </section>
        </div>
      )}

      {toast && <div className="toast"><Icon name="check" size={17} /> {toast}</div>}
    </div>
  )
}

export default App
