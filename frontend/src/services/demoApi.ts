import rawSeed from '../data/demoSeed.json'

type AnyRecord = Record<string, any>

interface DemoState {
  users: Record<string, AnyRecord>
  categories: AnyRecord[]
  product_catalogue: AnyRecord[]
  products: AnyRecord[]
  mandi_observations: AnyRecord[]
  price_alerts: AnyRecord[]
  auctions: AnyRecord[]
  bids: AnyRecord[]
  buyer_requirements: AnyRecord[]
  group_listings: AnyRecord[]
  receipts: AnyRecord[]
  orders: AnyRecord[]
  conversations: AnyRecord[]
  messages: Record<string, AnyRecord[]>
  offers: AnyRecord[]
  vehicles: AnyRecord[]
  deliveries: AnyRecord[]
  return_trips?: AnyRecord[]
  notifications: AnyRecord[]
  audit_logs: AnyRecord[]
  favorites?: AnyRecord[]
  saved_searches?: AnyRecord[]
  reviews?: AnyRecord[]
  services?: AnyRecord[]
  service_bookings?: AnyRecord[]
  support_tickets?: AnyRecord[]
  complaints?: AnyRecord[]
}

const STORAGE_KEY = 'kisanconnect_demo_state_v1'
const DISTRICT_COORDS: Record<string, [number, number, string]> = {
  nashik: [19.9975, 73.7898, 'Nashik, Maharashtra'],
  pune: [18.5204, 73.8567, 'Pune, Maharashtra'],
  kolar: [13.1362, 78.1291, 'Kolar, Karnataka'],
  sehore: [23.203, 77.0844, 'Sehore, Madhya Pradesh'],
  agra: [27.1767, 78.0081, 'Agra, Uttar Pradesh'],
  sangli: [16.8524, 74.5815, 'Sangli, Maharashtra'],
  ratnagiri: [16.9902, 73.312, 'Ratnagiri, Maharashtra'],
}

const EN_TO_HI: Array<[string, string]> = [
  ['from farm to home, without the middleman', 'खेत से घर तक, बिना बिचौलिए के'],
  ['mandi modal price', 'मंडी मॉडल भाव'],
  ['suggested selling range', 'सुझाया गया बिक्री भाव'],
  ['heavy rainfall alert', 'भारी बारिश की चेतावनी'],
  ['place bid', 'बोली लगाएं'],
  ['highest bid', 'सबसे ऊंची बोली'],
  ['reserve price', 'न्यूनतम आरक्षित मूल्य'],
  ['digital receipt', 'डिजिटल रसीद'],
  ['red onion', 'लाल प्याज'],
  ['tomato', 'टमाटर'],
  ['onion', 'प्याज'],
  ['potato', 'आलू'],
  ['wheat', 'गेहूं'],
  ['soybean', 'सोयाबीन'],
  ['turmeric', 'हल्दी'],
  ['mango', 'आम'],
  ['farmer', 'किसान'],
  ['buyer', 'खरीदार'],
  ['price', 'भाव'],
  ['quantity', 'मात्रा'],
]

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`
}

function nowIso(): string {
  return new Date().toISOString()
}

function cloneSeed(): DemoState {
  return JSON.parse(JSON.stringify(rawSeed)) as DemoState
}

function loadState(): DemoState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) return JSON.parse(saved) as DemoState
  } catch {
    // Ignore storage read errors
  }
  return cloneSeed()
}

function saveState(state: DemoState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota errors
  }
}

function getCurrentUserFromStorage(state: DemoState): AnyRecord | null {
  try {
    const rawUser = localStorage.getItem('auth_user')
    if (rawUser) {
      const parsed = JSON.parse(rawUser) as AnyRecord
      if (parsed?.id && state.users[parsed.id]) return state.users[parsed.id]
      if (parsed?.id) return parsed
    }
  } catch {
    // Ignore
  }
  return null
}

function makeTokens(user: AnyRecord) {
  return {
    accessToken: `demo-access-${user.id}`,
    refreshToken: `demo-refresh-${user.id}`,
    expiresIn: 86400,
    tokenType: 'Bearer',
  }
}

function enrichProduct(p: AnyRecord): AnyRecord {
  const price = Number(p.price || 0)
  const unit = p.unit || 'kg'
  const perKg = unit === 'quintal' ? +(price / 100).toFixed(2) : unit === 'kg' ? price : null
  const perQtl = unit === 'kg' ? +(price * 100).toFixed(2) : unit === 'quintal' ? price : null
  return {
    ...p,
    farmerSellingPrice: p.farmerSellingPrice || {
      amount: price,
      unit,
      pricePerKg: perKg,
      pricePerQuintal: perQtl,
      controlledByFarmer: true,
    },
  }
}

function serializeAuction(state: DemoState, auction: AnyRecord): AnyRecord {
  const auctionBids = state.bids
    .filter((b) => b.auctionId === auction.id)
    .sort((a, b) => Number(b.pricePerQuintal) - Number(a.pricePerQuintal))
  const activeBids = auctionBids.filter((b) => ['active', 'countered', 'accepted'].includes(b.status))
  const highest = activeBids.length ? Math.max(...activeBids.map((b) => Number(b.pricePerQuintal))) : null
  return {
    ...auction,
    bidCount: activeBids.length,
    interestedBuyers: new Set(activeBids.map((b) => b.buyerId)).size,
    highestBidPerQuintal: auction.biddingMode === 'sealed' ? null : highest,
    highestBidPerKg: auction.biddingMode === 'sealed' || !highest ? null : +(highest / 100).toFixed(2),
    bids: auctionBids,
  }
}

function computeFare(state: DemoState, vehicleType: string, distanceKm: number, loadWeight: number) {
  const matched = state.vehicles.find((v) => v.vehicleType === vehicleType)
  const baseFare = Number(matched?.baseFare ?? 450)
  const ratePerKm = Number(matched?.ratePerKm ?? 24)
  const distanceCharge = +(distanceKm * ratePerKm).toFixed(2)
  const weightSurcharge = +(Math.max(0, loadWeight - 1000) * 0.5).toFixed(2)
  return {
    baseFare,
    ratePerKm,
    distanceKm,
    distanceCharge,
    weightSurcharge,
    estimatedTotal: +(baseFare + distanceCharge + weightSurcharge).toFixed(2),
    note: 'Estimated demo fare (not live GPS metered)',
  }
}

function listObservations(state: DemoState, params?: AnyRecord): AnyRecord[] {
  let rows = [...state.mandi_observations]
  if (params?.commodity) {
    const q = String(params.commodity).toLowerCase()
    rows = rows.filter((r) => String(r.commodity).toLowerCase().includes(q))
  }
  if (params?.state) {
    const s = String(params.state).toLowerCase()
    rows = rows.filter((r) => String(r.state).toLowerCase().includes(s))
  }
  if (params?.district) {
    const d = String(params.district).toLowerCase()
    rows = rows.filter(
      (r) => String(r.district).toLowerCase().includes(d) || String(r.mandi).toLowerCase().includes(d)
    )
  }
  return rows.map((r) => ({
    ...r,
    minPricePerKg: +(Number(r.minPrice) / 100).toFixed(2),
    maxPricePerKg: +(Number(r.maxPrice) / 100).toFixed(2),
    modalPricePerKg: +(Number(r.modalPrice) / 100).toFixed(2),
    isOutdated: false,
  }))
}

async function fetchWeather(district = 'Nashik', crop = 'Onion') {
  const key = district.trim().toLowerCase()
  const [lat, lon, label] = DISTRICT_COORDS[key] || DISTRICT_COORDS.nashik
  const advisories = [
    {
      severity: 'info',
      type: 'crop_reminder',
      titleEn: `Seasonal ${crop} Harvest & Storage Check`,
      titleHi: `${crop} कटाई और भंडारण सलाह`,
      adviceEn: 'Sort Grade A produce separately and keep moisture under 12% before weighing.',
      adviceHi: 'ग्रेड A उपज अलग छांटें और तौल से पहले नमी 12% से कम रखें।',
    },
  ]

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max` +
      `&forecast_days=3&timezone=Asia%2FKolkata`
    const resp = await fetch(url)
    if (!resp.ok) throw new Error('weather fetch failed')
    const data = (await resp.json()) as AnyRecord
    const current = data.current || {}
    const daily = data.daily || {}
    const maxTemps: number[] = daily.temperature_2m_max || [31]
    const minTemps: number[] = daily.temperature_2m_min || [19]
    const rains: number[] = daily.precipitation_sum || [0]
    const dates: string[] = daily.time || []
    return {
      location: label,
      latitude: lat,
      longitude: lon,
      source: 'Open-Meteo Live Weather API',
      isCached: false,
      fetchedAt: nowIso(),
      current: {
        temperatureC: Number(current.temperature_2m ?? 29),
        humidityPercent: Number(current.relative_humidity_2m ?? 55),
        windKmh: Number(current.wind_speed_10m ?? 8),
        precipitationMm: Number(current.precipitation ?? 0),
      },
      daily: maxTemps.slice(0, 3).map((maxT, i) => ({
        date: dates[i] || '',
        tempMaxC: maxT,
        tempMinC: minTemps[i] ?? maxT - 8,
        rainMm: rains[i] ?? 0,
      })),
      advisories,
    }
  } catch {
    return {
      location: label,
      latitude: lat,
      longitude: lon,
      source: 'Demo Weather Snapshot',
      isCached: true,
      fetchedAt: nowIso(),
      current: { temperatureC: 29, humidityPercent: 54, windKmh: 9, precipitationMm: 0 },
      daily: [
        { date: nowIso().slice(0, 10), tempMaxC: 31, tempMinC: 19, rainMm: 0 },
      ],
      advisories,
    }
  }
}

export async function handleDemoRequest(
  method: string,
  rawUrl: string,
  body?: unknown,
  params?: Record<string, unknown>
): Promise<unknown> {
  const state = loadState()
  const cleanPath = rawUrl.split('?')[0].replace(/^\/api\/v1/, '') || '/'
  const m = method.toUpperCase()
  const payload = (body && typeof body === 'object' ? body : {}) as AnyRecord
  const activeUser = getCurrentUserFromStorage(state) || Object.values(state.users)[0]

  // Health
  if (cleanPath === '/health') return { status: 'ok', mode: 'demo-fallback' }

  // Auth
  if (cleanPath === '/auth/capabilities' && m === 'GET') {
    return {
      demoLoginEnabled: true,
      databaseBackend: 'local_fallback',
      environment: 'browser_demo',
    }
  }

  if (cleanPath === '/auth/demo-directory' && m === 'GET') {
    const users = Object.values(state.users)
    return {
      notice: 'Running in interactive browser demo mode.',
      farmers: users.filter((u) => u.role === 'farmer'),
      buyers: users.filter((u) => u.role === 'consumer'),
      others: users.filter((u) => u.role === 'transport' || u.role === 'admin'),
    }
  }

  if (cleanPath === '/auth/demo-login' && m === 'POST') {
    const users = Object.values(state.users)
    const target =
      (payload.userId && state.users[String(payload.userId)]) ||
      users.find((u) => u.role === (payload.role || 'farmer')) ||
      users[0]
    return { user: target, tokens: makeTokens(target) }
  }

  if (cleanPath === '/auth/login' && m === 'POST') {
    const email = String(payload.email || '').toLowerCase()
    const users = Object.values(state.users)
    const found =
      users.find((u) => String(u.email).toLowerCase() === email) ||
      users.find((u) => u.role === 'farmer') ||
      users[0]
    return { user: found, tokens: makeTokens(found) }
  }

  if (cleanPath === '/auth/register' && m === 'POST') {
    const id = uid('user')
    const newUser: AnyRecord = {
      id,
      name: payload.name || 'Demo User',
      email: payload.email || `${id}@kisanconnect.demo`,
      role: payload.role || 'farmer',
      phone: payload.phone || '',
      village: payload.village || 'Demo Village',
      district: payload.district || 'Nashik',
      state: payload.state || 'Maharashtra',
      preferredLanguage: payload.preferredLanguage || 'hi',
      isVerified: true,
      isActive: true,
      rating: 4.8,
      reviewCount: 0,
      createdAt: nowIso(),
    }
    state.users[id] = newUser
    saveState(state)
    return { user: newUser, tokens: makeTokens(newUser) }
  }

  if (cleanPath === '/auth/refresh' && m === 'POST') return makeTokens(activeUser)
  if (cleanPath === '/auth/logout' && m === 'POST') return { status: 'logged_out' }
  if (cleanPath === '/auth/me' && m === 'GET') return { user: activeUser }
  if (cleanPath === '/auth/me' && m === 'PATCH') {
    const updated = {
      ...activeUser,
      ...(payload.name ? { name: payload.name } : {}),
      ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
      ...(payload.village !== undefined ? { village: payload.village } : {}),
      ...(payload.district !== undefined ? { district: payload.district } : {}),
      ...(payload.state !== undefined ? { state: payload.state } : {}),
      ...(payload.preferredLanguage ? { preferredLanguage: payload.preferredLanguage } : {}),
    }
    state.users[activeUser.id] = updated
    saveState(state)
    return { user: updated }
  }
  if (cleanPath === '/auth/change-password' && m === 'POST') return { status: 'password_updated' }

  // Products
  if (cleanPath === '/products/categories' && m === 'GET') return { data: state.categories }
  if (cleanPath === '/products/catalogue' && m === 'GET') {
    let items = [...state.product_catalogue]
    if (params?.search) {
      const q = String(params.search).toLowerCase()
      items = items.filter(
        (c) => String(c.name).toLowerCase().includes(q) || String(c.nameHi || '').toLowerCase().includes(q)
      )
    }
    if (params?.categoryId) items = items.filter((c) => c.categoryId === params.categoryId)
    return { data: items, count: items.length }
  }

  if (cleanPath === '/products/compare' && m === 'GET') {
    const q = String(params?.name || '').toLowerCase()
    const matches = state.products
      .filter(
        (p) =>
          String(p.name).toLowerCase().includes(q) ||
          String(p.nameHi || '').toLowerCase().includes(q) ||
          String(p.catalogueId || '').toLowerCase() === q
      )
      .map(enrichProduct)
    return { query: params?.name || '', count: matches.length, data: matches }
  }

  if (cleanPath === '/products' && m === 'GET') {
    let items = state.products.map(enrichProduct)
    if (params?.search) {
      const q = String(params.search).toLowerCase()
      items = items.filter(
        (p) =>
          String(p.name).toLowerCase().includes(q) ||
          String(p.nameHi || '').toLowerCase().includes(q) ||
          String(p.farmLocation || '').toLowerCase().includes(q) ||
          String(p.village || '').toLowerCase().includes(q)
      )
    }
    if (params?.categoryId) items = items.filter((p) => p.categoryId === params.categoryId)
    if (params?.farmerId) items = items.filter((p) => p.farmerId === params.farmerId)
    if (params?.isOrganic) items = items.filter((p) => Boolean(p.isOrganic))
    if (params?.verifiedOnly) items = items.filter((p) => Boolean(p.farmerVerified))
    if (params?.sortBy === 'price_asc') items.sort((a, b) => Number(a.price) - Number(b.price))
    if (params?.sortBy === 'price_desc') items.sort((a, b) => Number(b.price) - Number(a.price))
    const limit = Number(params?.limit || 36)
    const page = Number(params?.page || 1)
    const start = (page - 1) * limit
    const total = items.length
    const totalPages = Math.max(1, Math.ceil(total / limit))
    return {
      data: items.slice(start, start + limit),
      meta: { total, page, limit, totalPages, hasNext: page < totalPages, hasPrev: page > 1 },
    }
  }

  if (cleanPath === '/products' && m === 'POST') {
    const created = enrichProduct({
      id: uid('prod'),
      farmerId: activeUser.id,
      farmerName: activeUser.name,
      farmerAvatar: activeUser.avatar,
      farmerVerified: Boolean(activeUser.isVerified),
      farmerRating: activeUser.rating || 4.8,
      farmerReviewCount: activeUser.reviewCount || 12,
      village: payload.village || activeUser.village || 'Demo Village',
      farmDistrict: payload.district || activeUser.district || 'Nashik',
      farmState: payload.state || activeUser.state || 'Maharashtra',
      farmLocation: payload.farmLocation || `${payload.district || activeUser.district || 'Nashik'}, ${payload.state || activeUser.state || 'Maharashtra'}`,
      farmPincode: '422001',
      categoryName: state.categories.find((c) => c.id === payload.categoryId)?.name || 'Vegetables',
      availableQuantity: Number(payload.quantity || 100),
      images: payload.images?.length ? payload.images : ['https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=800&q=80'],
      organicCertified: Boolean(payload.isOrganic),
      status: 'active',
      createdAt: nowIso(),
      ...payload,
    })
    state.products.unshift(created)
    saveState(state)
    return created
  }

  const prodMatch = cleanPath.match(/^\/products\/([^/]+)$/)
  if (prodMatch) {
    const id = prodMatch[1]
    const idx = state.products.findIndex((p) => p.id === id)
    if (m === 'GET' && idx >= 0) return enrichProduct(state.products[idx])
    if (m === 'PATCH' && idx >= 0) {
      state.products[idx] = enrichProduct({ ...state.products[idx], ...payload })
      saveState(state)
      return state.products[idx]
    }
    if (m === 'DELETE' && idx >= 0) {
      state.products.splice(idx, 1)
      saveState(state)
      return { status: 'deleted' }
    }
  }

  // Geo PIN lookup (India Post public API)
  const pinMatch = cleanPath.match(/^\/geo\/pincode\/(\d{6})$/)
  if (pinMatch && m === 'GET') {
    const resp = await fetch(`https://api.postalpincode.in/pincode/${pinMatch[1]}`)
    const data = (await resp.json()) as AnyRecord[]
    const offices = (Array.isArray(data) && data[0]?.Status === 'Success' ? data[0].PostOffice : []) as AnyRecord[]
    if (!offices.length) throw new Error('PIN code not found')
    return {
      pincode: pinMatch[1],
      district: offices[0].District || '',
      state: offices[0].State || '',
      block: offices[0].Block || '',
      villageSuggestions: offices.map((o) => String(o.Name || '')).filter(Boolean).slice(0, 10),
      source: 'India Post PostalPinCode Public API',
    }
  }

  // Mandi
  if (cleanPath === '/mandi/prices' && m === 'GET') {
    const obs = listObservations(state, params)
    return {
      data: state.mandi_observations.map((mRow) => ({
        crop: mRow.commodity,
        market: `${mRow.mandi}, ${mRow.state}`,
        price: Number(mRow.modalPrice),
        pricePerKg: +(Number(mRow.modalPrice) / 100).toFixed(2),
        unit: mRow.unit,
        change: mRow.trend === 'rising' ? '+2.4%' : mRow.trend === 'falling' ? '-1.1%' : '0.0%',
        observedDate: mRow.observedDate,
        source: mRow.source,
      })),
      observations: obs,
      sources: [
        { name: 'AGMARKNET via Mandi-API (GODL)', url: 'https://mandi-api.vercel.app/docs', integrationType: 'Keyless REST API + cached fallback' },
      ],
    }
  }

  if (cleanPath === '/mandi/sync' && m === 'POST') {
    try {
      const qs = new URLSearchParams()
      if (params?.commodity) qs.set('commodity', String(params.commodity))
      if (params?.state) qs.set('state', String(params.state))
      const resp = await fetch(`https://mandi-api.onrender.com/v1/prices?${qs.toString()}`)
      if (!resp.ok) throw new Error('Mandi API unreachable')
      const body = (await resp.json()) as { data?: AnyRecord[] }
      const rows = (body.data || []).slice(0, 30)
      const now = nowIso()
      let syncedCount = 0
      for (const rec of rows) {
        const modal = Number(rec.modal_price || 0)
        if (modal <= 0) continue
        const obsDate = String(rec.arrival_date || now.slice(0, 10))
        const obsId = `agm-${rec.state || ''}-${rec.market || ''}-${rec.commodity || ''}-${obsDate}`
          .toLowerCase()
          .replace(/\s+/g, '-')
        const obs: AnyRecord = {
          id: obsId,
          commodity: String(rec.commodity || 'Unknown'),
          variety: String(rec.variety || 'FAQ'),
          state: String(rec.state || 'India'),
          district: String(rec.district || ''),
          mandi: String(rec.market || ''),
          minPrice: Number(rec.min_price || modal),
          maxPrice: Number(rec.max_price || modal),
          modalPrice: modal,
          unit: 'quintal',
          observedDate: obsDate,
          source: 'AGMARKNET via Mandi-API (data.gov.in GODL)',
          lastFetchedAt: now,
          demandIndicator: 'high',
          trend: 'steady',
          history: [{ date: obsDate, modalPrice: modal }],
        }
        const existingIdx = state.mandi_observations.findIndex((x) => x.id === obsId)
        if (existingIdx >= 0) state.mandi_observations[existingIdx] = obs
        else state.mandi_observations.unshift(obs)
        syncedCount += 1
      }
      if (syncedCount > 0) saveState(state)
      return {
        status: 'synced',
        liveSourceConfigured: true,
        source: 'AGMARKNET via Mandi-API (data.gov.in GODL)',
        syncedCount,
        lastFetchedAt: now,
        records: listObservations(state, params),
      }
    } catch {
      return {
        status: 'cached_fallback',
        liveSourceConfigured: true,
        message: 'Live mandi source unreachable; showing latest cached observations.',
        records: listObservations(state, params),
      }
    }
  }

  if (cleanPath === '/mandi/suggest-price' && m === 'GET') {
    const commodity = String(params?.commodity || 'Onion')
    let matches = listObservations(state, { commodity, district: params?.district })
    if (!matches.length) matches = listObservations(state, { commodity })
    if (!matches.length) {
      return {
        available: false,
        commodity,
        message: 'No cached mandi observation found. Manual price entry enabled.',
        manualPriceAllowed: true,
      }
    }
    const primary = matches[0]
    const modal = Number(primary.modalPrice)
    const minP = Number(primary.minPrice)
    const maxP = Number(primary.maxPrice)
    const qualityAdj = params?.qualityGrade === 'Premium' ? 80 : params?.qualityGrade === 'Grade A' ? 40 : 0
    const moisture = Number(params?.moisturePercent ?? 12)
    const dist = Number(params?.distanceKm ?? 30)
    const moistureAdj = -Math.round(Math.max(0, moisture - 12) * 15)
    const transportAdj = -Math.round(Math.min(250, dist * 1.1))
    const center = modal + qualityAdj + moistureAdj + transportAdj
    const spread = Math.max(50, Math.round((maxP - minP) * 0.25))
    const suggestedMin = Math.max(minP * 0.9, center - spread)
    const suggestedMax = Math.max(suggestedMin + 40, center + spread)
    return {
      available: true,
      commodity: primary.commodity,
      variety: params?.variety || primary.variety,
      mandi: primary.mandi,
      state: primary.state,
      observedDate: primary.observedDate,
      source: primary.source,
      isOutdated: false,
      freshnessNote: 'Cached reference observation.',
      mandiMinPrice: minP,
      mandiMaxPrice: maxP,
      mandiModalPrice: modal,
      mandiModalPricePerKg: +(modal / 100).toFixed(2),
      suggestedMinPerQuintal: +suggestedMin.toFixed(2),
      suggestedMaxPerQuintal: +suggestedMax.toFixed(2),
      suggestedMinPerKg: +(suggestedMin / 100).toFixed(2),
      suggestedMaxPerKg: +(suggestedMax / 100).toFixed(2),
      breakdown: {
        baseModalPrice: modal,
        qualityAdjustment: qualityAdj,
        varietyAdjustment: 0,
        moistureAdjustment: moistureAdj,
        estimatedTransportAdjustment: transportAdj,
        trendAdjustment: 0,
      },
      hindiSummary: `${primary.mandi} में ${primary.commodity} का मॉडल भाव ₹${Math.round(modal)}/क्विंटल है।`,
      nearbyMandis: listObservations(state, { commodity }),
    }
  }

  if (cleanPath === '/mandi/alerts' && m === 'GET') {
    return { data: state.price_alerts.filter((a) => a.userId === activeUser.id) }
  }
  if (cleanPath === '/mandi/alerts' && m === 'POST') {
    const alert = { id: uid('alert'), userId: activeUser.id, ...payload, createdAt: nowIso() }
    state.price_alerts.unshift(alert)
    saveState(state)
    return alert
  }
  const alertDel = cleanPath.match(/^\/mandi\/alerts\/([^/]+)$/)
  if (alertDel && m === 'DELETE') {
    state.price_alerts = state.price_alerts.filter((a) => a.id !== alertDel[1])
    saveState(state)
    return { status: 'deleted' }
  }

  // Weather & Translate
  if (cleanPath === '/weather' && m === 'GET') {
    return fetchWeather(String(params?.district || 'Nashik'), String(params?.crop || 'Onion'))
  }
  if (cleanPath === '/weather/districts' && m === 'GET') {
    return {
      data: Object.entries(DISTRICT_COORDS).map(([key, [latitude, longitude, label]]) => ({
        key,
        label,
        latitude,
        longitude,
      })),
    }
  }
  if (cleanPath === '/translate' && m === 'POST') {
    const text = String(payload.text || '')
    const targetLanguage = payload.targetLanguage === 'en' ? 'en' : 'hi'
    let translatedText = text
    for (const [en, hi] of EN_TO_HI) {
      const src = targetLanguage === 'hi' ? en : hi
      const dst = targetLanguage === 'hi' ? hi : en
      translatedText = translatedText.replace(new RegExp(src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), dst)
    }
    return { originalText: text, translatedText, targetLanguage, preservedTokens: [] }
  }
  if (cleanPath === '/translate/notifications' && m === 'GET') {
    return { data: state.notifications.filter((n) => n.userId === activeUser.id) }
  }
  const notifReadMatch = cleanPath.match(/^\/translate\/notifications\/([^/]+)\/read$/)
  if (notifReadMatch && m === 'POST') {
    const n = state.notifications.find((item) => item.id === notifReadMatch[1])
    if (n) {
      n.read = true
      saveState(state)
    }
    return { status: 'ok' }
  }

  // Auctions
  if (cleanPath === '/auctions/requirements' && m === 'GET') return { data: state.buyer_requirements }
  if (cleanPath === '/auctions/requirements' && m === 'POST') {
    const reqItem = {
      id: uid('req'),
      buyerId: activeUser.id,
      buyerName: activeUser.name,
      offers: [],
      status: 'open',
      createdAt: nowIso(),
      ...payload,
    }
    state.buyer_requirements.unshift(reqItem)
    saveState(state)
    return reqItem
  }
  const reqOfferMatch = cleanPath.match(/^\/auctions\/requirements\/([^/]+)\/offers$/)
  if (reqOfferMatch && m === 'POST') {
    const reqItem = state.buyer_requirements.find((r) => r.id === reqOfferMatch[1])
    if (reqItem) {
      reqItem.offers = reqItem.offers || []
      reqItem.offers.unshift({
        id: uid('roffer'),
        farmerId: activeUser.id,
        farmerName: activeUser.name,
        status: 'pending',
        createdAt: nowIso(),
        ...payload,
      })
      saveState(state)
      return reqItem
    }
  }
  const reqAcceptMatch = cleanPath.match(/^\/auctions\/requirements\/([^/]+)\/offers\/([^/]+)\/accept$/)
  if (reqAcceptMatch && m === 'POST') {
    const reqItem = state.buyer_requirements.find((r) => r.id === reqAcceptMatch[1])
    if (reqItem) {
      for (const o of reqItem.offers || []) {
        if (o.id === reqAcceptMatch[2]) o.status = 'accepted'
      }
      saveState(state)
      return reqItem
    }
  }

  if (cleanPath === '/auctions' && m === 'GET') {
    return { data: state.auctions.map((a) => serializeAuction(state, a)) }
  }
  if (cleanPath === '/auctions' && m === 'POST') {
    const auc = {
      id: uid('auc'),
      farmerId: activeUser.id,
      farmerName: activeUser.name,
      village: activeUser.village || 'Demo Village',
      district: activeUser.district || 'Nashik',
      state: activeUser.state || 'Maharashtra',
      unit: 'quintal',
      qualityGrade: 'Grade A',
      minIncrement: 25,
      allowNegotiation: true,
      status: 'active',
      image: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=800&q=80',
      endsAt: new Date(Date.now() + Number(payload.durationHours || 48) * 3600000).toISOString(),
      createdAt: nowIso(),
      ...payload,
    }
    state.auctions.unshift(auc)
    saveState(state)
    return serializeAuction(state, auc)
  }

  const aucDetailMatch = cleanPath.match(/^\/auctions\/([^/]+)$/)
  if (aucDetailMatch && m === 'GET') {
    const auc = state.auctions.find((a) => a.id === aucDetailMatch[1])
    if (auc) return serializeAuction(state, auc)
  }
  const aucStatusMatch = cleanPath.match(/^\/auctions\/([^/]+)\/status$/)
  if (aucStatusMatch && m === 'PATCH') {
    const auc = state.auctions.find((a) => a.id === aucStatusMatch[1])
    if (auc) {
      auc.status = payload.status || auc.status
      saveState(state)
      return serializeAuction(state, auc)
    }
  }
  const aucBidMatch = cleanPath.match(/^\/auctions\/([^/]+)\/bids$/)
  if (aucBidMatch && m === 'POST') {
    const pricePerQuintal =
      payload.priceUnit === 'kg' ? Number(payload.priceAmount) * 100 : Number(payload.priceAmount)
    const bid = {
      id: uid('bid'),
      auctionId: aucBidMatch[1],
      buyerId: activeUser.id,
      buyerName: activeUser.name,
      pricePerQuintal,
      pricePerKg: +(pricePerQuintal / 100).toFixed(2),
      quantity: Number(payload.quantity || 10),
      paymentTerms: payload.paymentTerms || 'Instant UPI on weighing',
      note: payload.note || '',
      status: 'active',
      createdAt: nowIso(),
    }
    state.bids.unshift(bid)
    saveState(state)
    return bid
  }
  const aucRespondMatch = cleanPath.match(/^\/auctions\/([^/]+)\/bids\/([^/]+)\/(respond|withdraw)$/)
  if (aucRespondMatch && m === 'POST') {
    const bid = state.bids.find((b) => b.id === aucRespondMatch[2])
    if (bid) {
      if (aucRespondMatch[3] === 'withdraw') bid.status = 'withdrawn'
      else if (payload.action === 'accept') bid.status = 'accepted'
      else if (payload.action === 'reject') bid.status = 'rejected'
      else if (payload.action === 'counter' && payload.counterPricePerQuintal) {
        bid.status = 'countered'
        bid.pricePerQuintal = Number(payload.counterPricePerQuintal)
      }
      saveState(state)
      return bid
    }
  }

  // Groups
  if (cleanPath === '/groups' && m === 'GET') return { data: state.group_listings }
  if (cleanPath === '/groups' && m === 'POST') {
    const grp = {
      id: uid('grp'),
      village: activeUser.village || 'Demo Village',
      district: activeUser.district || 'Nashik',
      state: activeUser.state || 'Maharashtra',
      unit: 'quintal',
      pooledQuantity: Number(payload.initialContribution || 10),
      status: 'open',
      contributions: [
        {
          id: uid('gc'),
          farmerId: activeUser.id,
          farmerName: activeUser.name,
          quantity: Number(payload.initialContribution || 10),
          allocatedQuantity: 0,
          payoutAmount: 0,
          createdAt: nowIso(),
        },
      ],
      allocations: [],
      createdAt: nowIso(),
      ...payload,
    }
    state.group_listings.unshift(grp)
    saveState(state)
    return grp
  }
  const grpAction = cleanPath.match(/^\/groups\/([^/]+)\/(contribute|allocate)$/)
  if (grpAction && m === 'POST') {
    const grp = state.group_listings.find((g) => g.id === grpAction[1])
    if (grp) {
      const qty = Number(payload.quantity || 10)
      if (grpAction[2] === 'contribute') {
        grp.contributions.push({
          id: uid('gc'),
          farmerId: activeUser.id,
          farmerName: activeUser.name,
          quantity: qty,
          allocatedQuantity: 0,
          payoutAmount: 0,
          createdAt: nowIso(),
        })
        grp.pooledQuantity = grp.contributions.reduce((s: number, c: AnyRecord) => s + Number(c.quantity), 0)
        saveState(state)
        return grp
      }
      const allocation = {
        id: uid('alloc'),
        buyerId: activeUser.id,
        buyerName: activeUser.name,
        quantity: qty,
        totalAmount: +(qty * Number(grp.askingPrice || 1600)).toFixed(2),
        splits: [],
        notes: payload.buyerNotes || '',
        createdAt: nowIso(),
      }
      grp.allocations.unshift(allocation)
      saveState(state)
      return { group: grp, allocation }
    }
  }

  // Orders
  if (cleanPath === '/orders' && m === 'GET') {
    if (activeUser.role === 'admin') return { data: state.orders }
    if (activeUser.role === 'farmer') {
      return { data: state.orders.filter((o) => o.farmerId === activeUser.id) }
    }
    return { data: state.orders.filter((o) => o.buyerId === activeUser.id) }
  }
  if (cleanPath === '/orders' && m === 'POST') {
    const firstItem = (payload.items || [])[0]
    const prod = state.products.find((p) => p.id === firstItem?.productId) || state.products[0]
    const totalAmount = (payload.items || []).reduce((sum: number, item: AnyRecord) => {
      const p = state.products.find((x) => x.id === item.productId)
      return sum + Number(p?.price || 0) * Number(item.quantity || 1)
    }, 0)
    const order = {
      id: uid('ord'),
      orderNumber: `KC-${Math.floor(10000 + Math.random() * 90000)}`,
      buyerId: activeUser.id,
      buyerName: activeUser.name,
      farmerId: prod?.farmerId || 'seed-farmer-ramesh',
      farmerName: prod?.farmerName || 'Ramesh Patil',
      items: payload.items || [],
      totalAmount,
      deliveryAddress: payload.deliveryAddress || 'Pune, Maharashtra',
      paymentMethod: payload.paymentMethod || 'razorpay_upi',
      status: 'confirmed',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    }
    state.orders.unshift(order)
    saveState(state)
    return order
  }
  const ordStatus = cleanPath.match(/^\/orders\/([^/]+)\/status$/)
  if (ordStatus && m === 'PATCH') {
    const order = state.orders.find((o) => o.id === ordStatus[1])
    if (order) {
      order.status = payload.status || order.status
      order.updatedAt = nowIso()
      saveState(state)
      return order
    }
  }

  // Marketplace extras (favorites, saved searches, recommendations, reviews)
  if (cleanPath === '/marketplace/favorites' && m === 'GET') {
    const rows = (state.favorites || []).filter((f) => f.userId === activeUser.id)
    return { data: rows }
  }
  if (cleanPath === '/marketplace/favorites' && m === 'POST') {
    state.favorites = state.favorites || []
    const fav = { id: uid('fav'), userId: activeUser.id, ...payload, createdAt: nowIso() }
    state.favorites.unshift(fav)
    saveState(state)
    return fav
  }
  const favDel = cleanPath.match(/^\/marketplace\/favorites\/([^/]+)$/)
  if (favDel && m === 'DELETE') {
    state.favorites = (state.favorites || []).filter(
      (f) => !(f.userId === activeUser.id && (f.id === favDel[1] || f.targetId === favDel[1]))
    )
    saveState(state)
    return { status: 'deleted' }
  }
  if (cleanPath === '/marketplace/saved-searches' && m === 'GET') {
    return { data: (state.saved_searches || []).filter((s) => s.userId === activeUser.id) }
  }
  if (cleanPath === '/marketplace/saved-searches' && m === 'POST') {
    state.saved_searches = state.saved_searches || []
    const item = { id: uid('srch'), userId: activeUser.id, ...payload, createdAt: nowIso() }
    state.saved_searches.unshift(item)
    saveState(state)
    return item
  }
  if (cleanPath === '/marketplace/recommendations' && m === 'GET') {
    const limit = Number(params?.limit || 4)
    return {
      data: state.products.slice(0, limit).map((p) => ({
        ...enrichProduct(p),
        reasonEn: 'Nearby verified harvest',
        reasonHi: 'नज़दीकी सत्यापित उपज',
      })),
    }
  }
  const revMatch = cleanPath.match(/^\/marketplace\/reviews\/([^/]+)$/)
  if (revMatch && m === 'GET') {
    const rows = (state.reviews || []).filter((r) => r.farmerId === revMatch[1])
    return { farmerId: revMatch[1], averageRating: 4.8, count: rows.length, data: rows }
  }
  if (cleanPath === '/marketplace/reviews' && m === 'POST') {
    state.reviews = state.reviews || []
    const rev = {
      id: uid('rev'),
      buyerId: activeUser.id,
      buyerName: activeUser.name,
      verifiedPurchase: true,
      createdAt: nowIso(),
      ...payload,
    }
    state.reviews.unshift(rev)
    saveState(state)
    return rev
  }

  // Negotiations
  if (cleanPath === '/negotiations' && m === 'GET') return { data: state.offers }
  if (cleanPath === '/negotiations/offers' && m === 'POST') {
    const prod = state.products.find((p) => p.id === payload.productId) || state.products[0]
    const convId = payload.conversationId || 'conv-1'
    const offer = {
      id: uid('offer'),
      conversationId: convId,
      productId: prod?.id || payload.productId,
      productName: prod?.name || 'Farm Produce',
      fromUserId: activeUser.id,
      fromUserName: activeUser.name,
      toUserId: prod?.farmerId || 'seed-farmer-ramesh',
      amount: Number(payload.amount || 0),
      quantity: Number(payload.quantity || 1),
      unit: payload.unit || prod?.unit || 'quintal',
      originalPrice: prod?.price || 0,
      status: 'pending',
      message: payload.message || '',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    }
    state.offers.unshift(offer)
    saveState(state)
    return offer
  }
  const offerResp = cleanPath.match(/^\/negotiations\/offers\/([^/]+)\/respond$/)
  if (offerResp && m === 'POST') {
    const offer = state.offers.find((o) => o.id === offerResp[1])
    if (offer) {
      offer.status = payload.action === 'accept' ? 'accepted' : payload.action === 'reject' ? 'rejected' : 'countered'
      if (payload.counterAmount) offer.amount = payload.counterAmount
      saveState(state)
      return offer
    }
  }
  const msgMatch = cleanPath.match(/^\/negotiations\/conversations\/([^/]+)\/messages$/)
  if (msgMatch && m === 'GET') return { data: state.messages[msgMatch[1]] || [] }
  if (msgMatch && m === 'POST') {
    const msg = {
      id: uid('msg'),
      conversationId: msgMatch[1],
      senderId: activeUser.id,
      senderName: activeUser.name,
      content: payload.content || '',
      type: 'text',
      createdAt: nowIso(),
    }
    state.messages[msgMatch[1]] = [...(state.messages[msgMatch[1]] || []), msg]
    saveState(state)
    return msg
  }

  // Deliveries & Vehicles
  if (cleanPath === '/deliveries/vehicles' && m === 'GET') return { data: state.vehicles }
  if (cleanPath === '/deliveries/vehicles' && m === 'POST') {
    const veh = { id: uid('veh'), providerId: activeUser.id, providerName: activeUser.name, isAvailable: true, ...payload }
    state.vehicles.unshift(veh)
    saveState(state)
    return veh
  }
  if (cleanPath === '/deliveries/estimate-fare' && m === 'GET') {
    return computeFare(
      state,
      String(params?.vehicleType || 'Mini Truck (Tata Ace)'),
      Number(params?.distanceKm || 45),
      Number(params?.loadWeight || 500)
    )
  }
  if (cleanPath === '/deliveries/match' && m === 'GET') {
    const loadWeight = Number(params?.loadWeight || 500)
    const dist = Number(params?.distanceKm || 60)
    const matches = state.vehicles
      .filter((v) => Number(v.capacityKg || 0) >= loadWeight)
      .map((v) => {
        const fare = computeFare(state, v.vehicleType, dist, loadWeight)
        return {
          ...v,
          score: 85,
          matchReasonEn: `Fits ${loadWeight} kg inside ${v.capacityKg} kg capacity`,
          matchReasonHi: `${v.capacityKg} किलो क्षमता में उपयुक्त`,
          fareEstimate: fare,
        }
      })
    return { count: matches.length, data: matches }
  }
  if (cleanPath === '/deliveries/return-trips' && m === 'GET') {
    return {
      data: state.return_trips || [
        {
          id: 'rt-1',
          providerName: 'Suresh Yadav',
          vehicleType: 'Mini Truck (Tata Ace)',
          origin: 'Pune APMC, Pune',
          destination: 'Lasalgaon, Nashik',
          availableCapacityKg: 1200,
          ratePerKm: 15,
          discountPercent: 30,
          departureDate: nowIso().slice(0, 10),
        },
      ],
    }
  }
  if (cleanPath === '/deliveries/return-trips' && m === 'POST') {
    state.return_trips = state.return_trips || []
    const rt = { id: uid('rt'), providerName: activeUser.name, ...payload, status: 'open' }
    state.return_trips.unshift(rt)
    saveState(state)
    return rt
  }
  const rtBook = cleanPath.match(/^\/deliveries\/return-trips\/([^/]+)\/book$/)
  if (rtBook && m === 'POST') {
    return { status: 'booked', booking: { id: uid('pool'), ...payload } }
  }
  const delPickup = cleanPath.match(/^\/deliveries\/([^/]+)\/confirm-pickup$/)
  if (delPickup && m === 'POST') {
    const del = state.deliveries.find((d) => d.id === delPickup[1])
    if (del) {
      del.pickupVerified = true
      del.status = 'in_transit'
      saveState(state)
      return del
    }
  }
  const delShare = cleanPath.match(/^\/deliveries\/([^/]+)\/share-link$/)
  if (delShare && m === 'POST') {
    const token = `demo-trk-${delShare[1]}`
    const del = state.deliveries.find((d) => d.id === delShare[1])
    if (del) {
      del.trackingToken = token
      saveState(state)
    }
    return { trackingToken: token, path: `/track/${token}` }
  }
  const delTrack = cleanPath.match(/^\/deliveries\/track\/([^/]+)$/)
  if (delTrack && m === 'GET') {
    const del = state.deliveries.find((d) => d.trackingToken === delTrack[1]) || state.deliveries[0]
    return {
      bookingRef: del?.id || 'del-demo',
      status: del?.status || 'in_transit',
      pickupLocation: del?.pickupLocation || 'Nashik',
      destination: del?.destination || 'Pune',
      vehicleType: del?.vehicleType || 'Mini Truck (Tata Ace)',
      pickupVerified: Boolean(del?.pickupVerified),
      otpVerified: Boolean(del?.otpVerified),
      estimatedArrival: 'Estimated within 24h',
      updatedAt: nowIso(),
    }
  }
  if (cleanPath === '/deliveries' && m === 'GET') return { data: state.deliveries }
  if (cleanPath === '/deliveries' && m === 'POST') {
    const fare = computeFare(
      state,
      String(payload.vehicleType || 'Mini Truck (Tata Ace)'),
      Number(payload.distanceKm || 45),
      Number(payload.loadWeight || 500)
    )
    const del = {
      id: uid('del'),
      requesterId: activeUser.id,
      requesterName: activeUser.name,
      fareBreakdown: fare,
      estimatedFare: fare.estimatedTotal,
      deliveryOtp: '4829',
      otpVerified: false,
      status: 'requested',
      createdAt: nowIso(),
      updatedAt: nowIso(),
      ...payload,
    }
    state.deliveries.unshift(del)
    saveState(state)
    return del
  }
  const delStatus = cleanPath.match(/^\/deliveries\/([^/]+)\/status$/)
  if (delStatus && m === 'PATCH') {
    const del = state.deliveries.find((d) => d.id === delStatus[1])
    if (del) {
      del.status = payload.status || del.status
      saveState(state)
      return del
    }
  }
  const delConfirm = cleanPath.match(/^\/deliveries\/([^/]+)\/confirm-delivery$/)
  if (delConfirm && m === 'POST') {
    const del = state.deliveries.find((d) => d.id === delConfirm[1])
    if (del) {
      del.otpVerified = true
      del.proofOfDelivery = payload.proofOfDelivery
      del.status = 'delivered'
      saveState(state)
      return del
    }
  }

  // Receipts
  if (cleanPath === '/receipts' && m === 'GET') {
    if (activeUser.role === 'admin') return { data: state.receipts }
    return { data: state.receipts.filter((r) => r.farmerId === activeUser.id || r.buyerId === activeUser.id) }
  }
  const recAdj = cleanPath.match(/^\/receipts\/([^/]+)\/adjustments$/)
  if (recAdj && m === 'POST') {
    const rec = state.receipts.find((r) => r.id === recAdj[1])
    if (rec) {
      const adj = { id: uid('adj'), actorId: activeUser.id, actorName: activeUser.name, ...payload, createdAt: nowIso() }
      rec.adjustments = [...(rec.adjustments || []), adj]
      rec.finalPayable = Math.max(0, Number(rec.finalPayable) + Number(payload.deltaAmount || 0))
      saveState(state)
      return rec
    }
  }

  // Admin
  if (cleanPath === '/admin/stats' && m === 'GET') {
    return {
      totalUsers: Object.keys(state.users).length,
      totalProducts: state.products.length,
      totalOrders: state.orders.length,
      totalDeliveries: state.deliveries.length,
      totalAuctions: state.auctions.length,
      totalGroups: state.group_listings.length,
      totalReceipts: state.receipts.length,
      activeNegotiations: state.offers.filter((o) => o.status === 'pending').length,
      totalRevenue: state.orders.reduce((s, o) => s + Number(o.totalAmount || 0), 0),
    }
  }
  if (cleanPath === '/admin/users' && m === 'GET') return { data: Object.values(state.users) }
  const admUser = cleanPath.match(/^\/admin\/users\/([^/]+)\/(toggle|verify)$/)
  if (admUser && m === 'PATCH') {
    const u = state.users[admUser[1]]
    if (u) {
      if (admUser[2] === 'toggle') u.isActive = !u.isActive
      else u.isVerified = !u.isVerified
      saveState(state)
      return u
    }
  }
  if (cleanPath === '/admin/audit-logs' && m === 'GET') return { data: state.audit_logs }
  if (cleanPath === '/admin/risk-indicators' && m === 'GET') {
    return {
      count: 0,
      disclaimer: 'Advisory risk indicators only.',
      data: [],
    }
  }
  if (cleanPath === '/payments/config' && m === 'GET') {
    return {
      gateway: 'Razorpay',
      gatewayConfigured: false,
      webhookConfigured: false,
      message: 'Live payment credentials unconfigured in browser demo mode.',
    }
  }
  if (cleanPath === '/complaints' && m === 'GET') return { data: state.complaints || [] }
  if (cleanPath === '/complaints' && m === 'POST') {
    state.complaints = state.complaints || []
    const cmp = { id: uid('cmp'), reporterId: activeUser.id, reporterName: activeUser.name, status: 'open', createdAt: nowIso(), ...payload }
    state.complaints.unshift(cmp)
    saveState(state)
    return cmp
  }
  if (cleanPath === '/assistant/ask' && m === 'POST') {
    const hi = payload.language === 'hi'
    return {
      answer: hi
        ? 'किसान AI (डेमो): मंडी भाव पृष्ठ पर ताज़ा दाम देखें, और अपनी उपज का बिक्री मूल्य स्वयं तय करें।'
        : 'Kisan AI (Demo): Check live APMC quotes on Mandi Rates and always set your own asking price.',
      topic: 'general',
      provider: 'KisanConnect Browser Fallback',
      disclaimer: hi ? 'नजदीकी KVK से सत्यापन करें।' : 'Verify critical crop advice with local KVK.',
    }
  }
  if (cleanPath === '/assistant/analyze-crop-image' && m === 'POST') {
    return {
      cropName: payload.cropName || 'Crop',
      isConfirmedDiagnosis: false,
      confidenceNote: 'Preliminary Visual Guidance (NOT a confirmed diagnosis)',
      possibleSymptoms: ['Check leaf spots or yellowing carefully', 'Consult your local KVK officer before treatment'],
      recommendedNextSteps: 'Verify with local agricultural extension specialist.',
    }
  }
  if (cleanPath === '/services' && m === 'GET') {
    return {
      data: state.services || [
        { id: 'srv-1', category: 'cold_storage', title: 'Cold Storage Chambers', providerName: 'Sahyadri Storage', location: 'Nashik, MH', capacity: '200 MT', price: 120, unit: 'quintal/month', rating: 4.7 },
        { id: 'srv-2', category: 'equipment', title: '45 HP Tractor + Rotavator', providerName: 'Shirur Farm Rentals', location: 'Pune, MH', capacity: 'Daily', price: 750, unit: 'hour', rating: 4.9 },
      ],
    }
  }
  if (cleanPath === '/services/support/faqs' && m === 'GET') {
    return {
      data: [
        { id: 'faq-1', category: 'Pricing', qEn: 'Who controls crop price?', qHi: 'फसल का दाम कौन तय करता है?', aEn: 'Farmers always control their asking price.', aHi: 'किसान अपना बिक्री मूल्य स्वयं तय करते हैं।' },
      ],
    }
  }
  if (cleanPath === '/services/bookings' && m === 'GET') {
    return { data: state.service_bookings || [] }
  }
  const svcBookMatch = cleanPath.match(/^\/services\/([^/]+)\/book$/)
  if (svcBookMatch && m === 'POST') {
    state.service_bookings = state.service_bookings || []
    const srv = (state.services || []).find((s) => s.id === svcBookMatch[1])
    const booking = {
      id: uid('sbk'),
      serviceId: svcBookMatch[1],
      serviceTitle: srv?.title || 'Agri Service',
      userId: activeUser.id,
      bookingDate: payload.bookingDate,
      quantity: payload.quantity || 1,
      status: 'confirmed',
      createdAt: nowIso(),
    }
    state.service_bookings.unshift(booking)
    saveState(state)
    return booking
  }
  if (cleanPath === '/services/support/tickets' && m === 'GET') {
    return { data: state.support_tickets || [] }
  }
  if (cleanPath === '/services/support/tickets' && m === 'POST') {
    state.support_tickets = state.support_tickets || []
    const tkt = { id: uid('tkt'), userId: activeUser.id, status: 'open', replies: [], createdAt: nowIso(), ...payload }
    state.support_tickets.unshift(tkt)
    saveState(state)
    return tkt
  }
  const cmpReviewMatch = cleanPath.match(/^\/complaints\/([^/]+)\/review$/)
  if (cmpReviewMatch && m === 'PATCH') {
    const cmp = (state.complaints || []).find((c) => c.id === cmpReviewMatch[1])
    if (cmp) {
      cmp.status = payload.status || cmp.status
      cmp.resolutionNotes = payload.resolutionNotes || ''
      cmp.refundStatus = payload.refundStatus || cmp.refundStatus
      saveState(state)
    }
    return cmp || { status: 'ok' }
  }
  if (cleanPath === '/payments/config' && m === 'GET') {
    return { gateway: 'razorpay', configured: false, keyId: null }
  }

  return { data: [] }
}
