import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Icon } from '@/components/icon'
import { ListingCard } from '@/components/listing-card'
import { SectionHeading } from '@/components/section-heading'
import { SpeakButton } from '@/components/SpeechControls'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { api } from '@/services/api'
import { mandiPrices as fallbackMandi } from '@/lib/mock-data'
import type { Product } from '@/types/product'

interface DemoPerson {
  id: string
  name: string
  nameHi?: string
  role: 'farmer' | 'consumer'
  avatar?: string
  village?: string
  district?: string
  state?: string
  demoLabel?: string
}

export default function Home() {
  const { user, demoLogin } = useAuth()
  const { addItem } = useCart()
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [searchCrop, setSearchCrop] = useState('')
  const [searchLocation, setSearchLocation] = useState('')

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ['featured-products'],
    queryFn: async () => {
      const res = await api.get<{ data: Product[] }>('/products', { limit: 4 })
      return res.data.data
    },
  })

  const { data: mandi = fallbackMandi } = useQuery({
    queryKey: ['mandi-snapshot'],
    queryFn: async () => {
      const res = await api.get<{ data: typeof fallbackMandi }>('/mandi/prices')
      return res.data.data
    },
  })

  const { data: directory } = useQuery<{ farmers: DemoPerson[]; buyers: DemoPerson[] }>({
    queryKey: ['demo-directory'],
    queryFn: async () => {
      const res = await api.get<{ farmers: DemoPerson[]; buyers: DemoPerson[] }>('/auth/demo-directory')
      return res.data
    },
  })

  const handleDemoUser = async (person: DemoPerson) => {
    try {
      const logged = await demoLogin(person.role, person.id)
      toast.success(t(`Signed in as ${logged.name} (${logged.role})`, `${logged.name} के रूप में लॉगिन सफल`))
      navigate(person.role === 'farmer' ? '/farmer/dashboard' : '/consumer/dashboard')
    } catch {
      toast.error(t('Could not sign into demo account', 'डेमो लॉगिन विफल रहा'))
    }
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const params = new URLSearchParams()
    if (searchCrop.trim()) params.set('search', searchCrop.trim())
    if (searchLocation.trim()) params.set('location', searchLocation.trim())
    navigate(`/marketplace${params.toString() ? `?${params.toString()}` : ''}`)
  }

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary-900 via-primary-800 to-emerald-950 text-white">
        <div className="container mx-auto px-4 py-14 lg:py-20 grid gap-10 lg:grid-cols-[1.15fr_.85fr] items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold text-lime-200">
              <Icon name="sprout" className="h-4 w-4" />
              {t('Village Marketplace · Hindi-First Agricultural Hub', 'ग्रामीण किसान बाज़ार · हिंदी में सरल कृषि मंच')}
            </span>
            <h1 className="mt-5 text-4xl font-bold leading-tight sm:text-5xl">
              {t('Direct Farm Trade, Fair Mandi Prices & Buyer Bidding.', 'खेत से सीधा बाज़ार, सही मंडी भाव और खरीदार बोली।')}
            </h1>
            <p className="mt-4 text-lg text-white/85">
              {t(
                'Compare AGMARKNET rates in ₹/kg & ₹/quintal, run open or sealed crop auctions, pool village harvests, and scan labels with Kisan Lens.',
                'मंडी के ₹/किलो व ₹/क्विंटल भाव देखें, अपनी फसल की बोली लगवाएं, समूह में बेचें और अनुवाद लेंस से रसीद पढ़वाएं।'
              )}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/auctions" className="inline-flex items-center gap-2 rounded-xl bg-lime-300 px-6 py-3.5 text-sm font-bold text-primary-950 hover:bg-lime-200">
                🏷️ {t('Open Crop Bidding', 'फसल बोली देखें')}
              </Link>
              <Link to="/lens" className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3.5 text-sm font-semibold text-white hover:bg-white/20">
                📷 {t('Kisan Lens (OCR)', 'अनुवाद लेंस')}
              </Link>
              <Link to={user ? `/${user.role}/dashboard` : '/login'} className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3.5 text-sm font-semibold text-white hover:bg-white/20">
                {user ? t('My Dashboard', 'मेरा डैशबोर्ड') : t('20+ Demo Profiles', 'डेमो खाते')}
              </Link>
            </div>
          </div>

          <div className="rounded-2xl bg-white text-stone-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <p className="text-xs font-bold uppercase text-stone-500">{t('Mandi Snapshot', 'आज के मंडी भाव')}</p>
                <h2 className="text-lg font-bold">{t('₹/quintal & ₹/kg', 'क्विंटल और प्रति किलो दर')}</h2>
              </div>
              <SpeakButton text="आज लासलगांव मंडी में प्याज सोलह सौ पचास रुपये प्रति क्विंटल यानी सोलह रुपये पचास पैसे प्रति किलो है।" />
            </div>
            <div className="divide-y divide-stone-100">
              {mandi.slice(0, 4).map((row) => (
                <div key={`${row.crop}-${row.market}`} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-semibold text-stone-900">{row.crop}</p>
                    <p className="text-xs text-stone-500">{row.market}</p>
                  </div>
                  <div className="text-right">
                    {(() => {
                      const numericPrice = Number(String(row.price).replace(/,/g, '')) || 0
                      return (
                        <>
                          <p className="font-bold text-primary-800">₹{numericPrice.toLocaleString('en-IN')}/qtl</p>
                          <p className="text-xs text-stone-500">₹{(numericPrice / 100).toFixed(2)}/kg</p>
                        </>
                      )
                    })()}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between text-xs pt-1">
              <Link to="/mandi" className="font-bold text-primary-700 hover:underline">
                {t('Price Justification Engine →', 'सही भाव कैलकुलेटर →')}
              </Link>
              <Link to="/weather" className="font-bold text-amber-700 hover:underline">
                🌦️ {t('Weather Alerts →', 'मौसम चेतावनी →')}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Search */}
      <section className="container mx-auto px-4 -mt-6 relative z-20">
        <form onSubmit={handleSearchSubmit} className="rounded-2xl bg-white p-3 shadow-lg border border-stone-200 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <input
            value={searchCrop}
            onChange={(e) => setSearchCrop(e.target.value)}
            placeholder={t('Search onion, tomato, wheat, turmeric...', 'प्याज, टमाटर, गेहूं, हल्दी खोजें...')}
            className="input"
          />
          <input
            value={searchLocation}
            onChange={(e) => setSearchLocation(e.target.value)}
            placeholder={t('Village or district (e.g., Nashik, Pune)', 'गांव या जिला (जैसे नासिक, पुणे)')}
            className="input"
          />
          <button type="submit" className="btn-primary px-6">
            {t('Browse Produce', 'फसल खोजें')}
          </button>
        </form>
      </section>

      {/* Village Farmers & Buyers Quick Demo Switcher */}
      {Array.isArray(directory?.farmers) && Array.isArray(directory?.buyers) && (
        <section className="container mx-auto px-4 pt-12 space-y-6">
          <div className="rounded-2xl border border-primary-200 bg-primary-50/60 p-6 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-stone-900">
                {t('Village Farmer & Buyer Demo Profiles (Clearly Labelled Fictional Data)', 'ग्रामीण किसान और खरीदार डेमो खाते (काल्पनिक डेमो डेटा)')}
              </h2>
              <p className="text-xs text-stone-600 mt-1">
                {t(
                  'Tap any farmer or buyer to explore their listings, village location, purchase/sales history, and dashboards.',
                  'किसी भी किसान या खरीदार पर क्लिक करें और उनका डैशबोर्ड, गांव और इतिहास देखें।'
                )}
              </p>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-primary-800 mb-2">
                🌾 {t(`Village Farmers (${directory.farmers.length} Demo)`, `ग्रामीण किसान (${directory.farmers.length} डेमो)`)}
              </p>
              <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-4 lg:grid-cols-6">
                {directory.farmers.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleDemoUser(f)}
                    className="flex items-center gap-2.5 rounded-xl bg-white p-2.5 border border-stone-200 hover:border-primary-500 text-left transition"
                  >
                    {f.avatar && <img src={f.avatar} alt={f.name} className="h-9 w-9 rounded-full shrink-0" />}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-stone-900 truncate">{f.name} ({f.nameHi})</p>
                      <p className="text-[11px] text-stone-500 truncate">{f.district}, {f.state}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-blue-800 mb-2">
                🛒 {t('10 Buyers & Traders (Demo)', '10 खरीदार डेमो खाते')}
              </p>
              <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-5">
                {directory.buyers.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleDemoUser(b)}
                    className="flex items-center gap-2.5 rounded-xl bg-white p-2.5 border border-stone-200 hover:border-blue-500 text-left transition"
                  >
                    {b.avatar && <img src={b.avatar} alt={b.name} className="h-9 w-9 rounded-full shrink-0" />}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-stone-900 truncate">{b.name} ({b.nameHi})</p>
                      <p className="text-[11px] text-stone-500 truncate">{b.district}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Featured Produce */}
      <section className="py-12">
        <div className="container mx-auto px-4">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <SectionHeading
              eyebrow={t('Fresh Farm Harvests', 'ताजा फसल')}
              title={t('Featured Village Listings', 'किसानों की ताजा उपज')}
            />
            <Link to="/marketplace" className="text-sm font-bold text-primary-700 hover:underline">
              {t('View all listings →', 'सभी फसलें देखें →')}
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {(Array.isArray(products) ? products : []).slice(0, 4).map((p) => (
              <ListingCard
                key={p.id}
                listing={{
                  id: p.id,
                  name: p.name,
                  grade: p.grade,
                  location: p.farmLocation,
                  price: p.price,
                  quantity: `${p.availableQuantity} ${p.unit}`,
                  unit: p.unit,
                  image: p.images[0],
                  verified: p.farmerVerified,
                  organic: p.isOrganic,
                }}
                onAddToCart={() => {
                  addItem({
                    productId: p.id,
                    name: p.name,
                    price: p.price,
                    unit: p.unit,
                    image: p.images[0],
                    farmerName: p.farmerName,
                    farmLocation: p.farmLocation,
                  })
                  toast.success(t(`Added ${p.name} to cart`, `${p.name} कार्ट में जोड़ा गया`))
                }}
                onNegotiate={() => navigate(`/marketplace/${p.id}`)}
              />
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
