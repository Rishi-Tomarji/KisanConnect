import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PreviewPage } from '@/components/preview-page'
import { Badge, Button, Input } from '@/components/ui'
import { useAuth } from '@/contexts/AuthContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { api } from '@/services/api'

interface Auction {
  id: string
  farmerId: string
  farmerName: string
  village: string
  district: string
  cropName: string
  variety: string
  qualityGrade: string
  image: string
  totalQuantity: number
  availableQuantity: number
  unit: string
  reservePrice: number
  minIncrement: number
  biddingMode: 'open' | 'sealed'
  status: string
  endsAt: string
  bidCount: number
  interestedBuyers: number
  highestBidPerQuintal: number | null
  highestBidPerKg: number | null
}

interface BuyerRequirement {
  id: string
  buyerName: string
  buyerType: string
  buyerReliability: number
  cropName: string
  variety: string
  requiredQuantity: number
  targetPricePerQuintal: number
  deliveryLocation: string
  neededByDate: string
  paymentTerms: string
  status: string
  offers: {
    id: string
    farmerName: string
    village: string
    quantity: number
    pricePerQuintal: number
    pickupDate: string
    paymentTerms: string
    status: string
  }[]
}

export default function Auctions() {
  const { user, demoLogin } = useAuth()
  const { t } = useLanguage()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<'auctions' | 'requirements'>('auctions')

  // Create auction form state
  const [cropName, setCropName] = useState('')
  const [variety, setVariety] = useState('Standard')
  const [totalQuantity, setTotalQuantity] = useState('20')
  const [reservePrice, setReservePrice] = useState('1650')
  const [biddingMode, setBiddingMode] = useState<'open' | 'sealed'>('open')
  const [creating, setCreating] = useState(false)

  // Buyer bulk requirement form state
  const [reqCrop, setReqCrop] = useState('')
  const [reqQty, setReqQty] = useState('25')
  const [reqPrice, setReqPrice] = useState('1900')
  const [reqLocation, setReqLocation] = useState('Pune Market Yard')

  const { data: auctions = [] } = useQuery<Auction[]>({
    queryKey: ['auctions', user?.id],
    queryFn: async () => {
      const res = await api.get<{ data: Auction[] }>('/auctions')
      return res.data.data
    },
  })

  const { data: requirements = [] } = useQuery<BuyerRequirement[]>({
    queryKey: ['buyer-requirements'],
    queryFn: async () => {
      const res = await api.get<{ data: BuyerRequirement[] }>('/auctions/requirements')
      return res.data.data
    },
  })

  const handleCreateAuction = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreating(true)
    try {
      if (!user || user.role !== 'farmer') {
        await demoLogin('farmer', 'seed-farmer-sunil')
        toast.success(t('Signed into Demo Farmer Sunil to list auction', 'डेमो किसान सुनील से लॉगिन हुआ'))
      }
      await api.post('/auctions', {
        cropName,
        variety,
        totalQuantity: Number(totalQuantity),
        reservePrice: Number(reservePrice),
        biddingMode,
        durationHours: 48,
      })
      setCropName('')
      toast.success(t('Crop auction published!', 'फसल नीलामी शुरू हो गई!'))
      await queryClient.invalidateQueries({ queryKey: ['auctions'] })
    } catch {
      toast.error(t('Could not create auction', 'नीलामी बनाने में समस्या हुई'))
    } finally {
      setCreating(false)
    }
  }

  const handleCreateRequirement = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (!user) {
        await demoLogin('consumer', 'seed-buyer-neha')
      }
      await api.post('/auctions/requirements', {
        cropName: reqCrop,
        requiredQuantity: Number(reqQty),
        targetPricePerQuintal: Number(reqPrice),
        deliveryLocation: reqLocation,
        neededByDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
      })
      setReqCrop('')
      toast.success(t('Bulk buyer requirement posted!', 'थोक खरीद मांग पोस्ट हो गई!'))
      await queryClient.invalidateQueries({ queryKey: ['buyer-requirements'] })
    } catch {
      toast.error(t('Could not post requirement', 'मांग पोस्ट नहीं हो सकी'))
    }
  }

  const handleFarmerOffer = async (reqId: string, targetPrice: number) => {
    try {
      if (!user || user.role !== 'farmer') {
        await demoLogin('farmer', 'seed-farmer-shankar')
      }
      await api.post(`/auctions/requirements/${reqId}/offers`, {
        quantity: 15,
        pricePerQuintal: targetPrice,
        pickupDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
        paymentTerms: 'Instant UPI on weighing',
      })
      toast.success(t('Offer submitted to buyer!', 'खरीदार को ऑफर भेज दिया गया!'))
      await queryClient.invalidateQueries({ queryKey: ['buyer-requirements'] })
    } catch {
      toast.error(t('Failed to submit offer', 'ऑफर भेजने में त्रुटि'))
    }
  }

  return (
    <PreviewPage
      eyebrow={t('Multiple Buyer Bidding', 'खरीदार बोली प्रणाली')}
      title={t('Crop Auctions & Bulk Buyer Requirements', 'फसल नीलामी और थोक खरीदार मांग')}
      description={t(
        'Farmers choose open or sealed bidding with reserve price protection; only explicit farmer acceptance closes a deal.',
        'किसान खुद आरक्षित मूल्य और खुली/गुप्त बोली तय करते हैं — किसान की सहमति के बाद ही सौदा पक्का होता है।'
      )}
    >
      <div className="flex gap-3 mb-6">
        <Button variant={tab === 'auctions' ? 'primary' : 'outline'} onClick={() => setTab('auctions')}>
          🏷️ {t('Farmer Crop Auctions', 'किसान फसल नीलामी')} ({auctions.length})
        </Button>
        <Button variant={tab === 'requirements' ? 'primary' : 'outline'} onClick={() => setTab('requirements')}>
          📦 {t('Buyer Bulk Requirements', 'खरीदार थोक मांग')} ({requirements.length})
        </Button>
      </div>

      {tab === 'auctions' ? (
        <div className="space-y-8">
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {auctions.map((a) => (
              <div key={a.id} className="card overflow-hidden flex flex-col justify-between">
                <img src={a.image} alt={a.cropName} className="h-44 w-full object-cover bg-stone-100" />
                <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={a.biddingMode === 'sealed' ? 'warning' : 'success'}>
                        {a.biddingMode === 'sealed' ? t('Sealed Bids', 'गुप्त बोली') : t('Open Auction', 'खुली बोली')}
                      </Badge>
                      <span className="text-xs font-semibold text-stone-500">{a.interestedBuyers} {t('buyers', 'खरीदार')}</span>
                    </div>
                    <h3 className="text-lg font-bold text-stone-900">{a.cropName}</h3>
                    <p className="text-xs text-stone-600">{a.farmerName} · {a.village}, {a.district}</p>
                    <div className="rounded-xl bg-stone-50 p-3 text-xs space-y-1">
                      <div className="flex justify-between">
                        <span>{t('Available:', 'उपलब्ध:')}</span>
                        <strong>{a.availableQuantity} / {a.totalQuantity} {a.unit}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>{t('Reserve Price:', 'न्यूनतम मूल्य:')}</span>
                        <strong>₹{a.reservePrice}/{a.unit}</strong>
                      </div>
                      <div className="flex justify-between text-primary-800">
                        <span>{t('Leading Bid:', 'सबसे ऊंची बोली:')}</span>
                        <strong>
                          {a.biddingMode === 'sealed' && a.highestBidPerQuintal === null
                            ? t('Hidden (Sealed)', 'गुप्त (केवल किसान देखें)')
                            : a.highestBidPerQuintal
                              ? `₹${a.highestBidPerQuintal}/qtl (₹${a.highestBidPerKg}/kg)`
                              : t('No bids yet', 'अभी कोई बोली नहीं')}
                        </strong>
                      </div>
                    </div>
                  </div>
                  <Link to={`/auctions/${a.id}`} className="btn-primary w-full text-center text-sm">
                    {t('Open Bidding & Compare', 'बोली देखें / लगाएं')}
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleCreateAuction} className="card p-6 space-y-4">
            <h2 className="text-lg font-bold text-stone-900">{t('Start New Crop Auction (Farmer)', 'नई फसल नीलामी शुरू करें')}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <Input label={t('Crop Name', 'फसल का नाम')} value={cropName} onChange={(e) => setCropName(e.target.value)} placeholder="e.g., Red Onion" required />
              <Input label={t('Variety', 'किस्म')} value={variety} onChange={(e) => setVariety(e.target.value)} />
              <Input label={t('Quantity (qtl)', 'मात्रा (क्विंटल)')} type="number" value={totalQuantity} onChange={(e) => setTotalQuantity(e.target.value)} required />
              <Input label={t('Reserve ₹/qtl', 'न्यूनतम भाव ₹/क्विंटल')} type="number" value={reservePrice} onChange={(e) => setReservePrice(e.target.value)} required />
              <div>
                <label className="label">{t('Mode', 'बोली प्रकार')}</label>
                <select value={biddingMode} onChange={(e) => setBiddingMode(e.target.value as 'open' | 'sealed')} className="input">
                  <option value="open">{t('Open Bidding', 'खुली बोली')}</option>
                  <option value="sealed">{t('Sealed Offers', 'गुप्त बोली')}</option>
                </select>
              </div>
            </div>
            <Button type="submit" loading={creating}>{t('Launch Crop Auction', 'नीलामी प्रकाशित करें')}</Button>
          </form>
        </div>
      ) : (
        <div className="space-y-6">
          <form onSubmit={handleCreateRequirement} className="card p-6 space-y-4">
            <h2 className="text-lg font-bold text-stone-900">{t('Post Buyer Bulk Requirement', 'खरीदार थोक आवश्यकता पोस्ट करें')}</h2>
            <div className="grid gap-4 sm:grid-cols-4">
              <Input label={t('Crop Needed', 'फसल')} value={reqCrop} onChange={(e) => setReqCrop(e.target.value)} placeholder="e.g., Sharbati Wheat" required />
              <Input label={t('Qty (quintal)', 'मात्रा (क्विंटल)')} type="number" value={reqQty} onChange={(e) => setReqQty(e.target.value)} required />
              <Input label={t('Target ₹/qtl', 'लक्ष्य भाव ₹/क्विंटल')} type="number" value={reqPrice} onChange={(e) => setReqPrice(e.target.value)} required />
              <Input label={t('Delivery Hub', 'डिलीवरी स्थान')} value={reqLocation} onChange={(e) => setReqLocation(e.target.value)} required />
            </div>
            <Button type="submit">{t('Post Requirement', 'मांग पोस्ट करें')}</Button>
          </form>

          {requirements.map((req) => (
            <div key={req.id} className="card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-stone-900">{req.cropName} · {req.requiredQuantity} quintal</h3>
                  <p className="text-xs text-stone-600">
                    {req.buyerName} ({req.buyerType}) · Reliability {req.buyerReliability}% · {req.deliveryLocation}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-primary-800">Target ₹{req.targetPricePerQuintal}/qtl</span>
                  {req.status === 'open' && (
                    <Button size="sm" onClick={() => handleFarmerOffer(req.id, req.targetPricePerQuintal)}>
                      {t('Submit Farmer Offer', 'किसान ऑफर भेजें')}
                    </Button>
                  )}
                </div>
              </div>
              {req.offers.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-stone-50">
                      <tr>
                        <th className="p-2">{t('Farmer', 'किसान')}</th>
                        <th className="p-2">{t('Qty', 'मात्रा')}</th>
                        <th className="p-2">{t('Price', 'भाव')}</th>
                        <th className="p-2">{t('Pickup Date', 'पिकअप तारीख')}</th>
                        <th className="p-2">{t('Terms', 'शर्तें')}</th>
                        <th className="p-2">{t('Action', 'कार्य')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {req.offers.map((o) => (
                        <tr key={o.id}>
                          <td className="p-2 font-medium">{o.farmerName}</td>
                          <td className="p-2">{o.quantity} qtl</td>
                          <td className="p-2 font-bold">₹{o.pricePerQuintal}/qtl</td>
                          <td className="p-2">{o.pickupDate}</td>
                          <td className="p-2">{o.paymentTerms}</td>
                          <td className="p-2">
                            {o.status === 'pending' && req.status === 'open' ? (
                              <Button
                                size="sm"
                                onClick={async () => {
                                  if (!user) await demoLogin('consumer', 'seed-buyer-neha')
                                  await api.post(`/auctions/requirements/${req.id}/offers/${o.id}/accept`)
                                  toast.success(t('Offer accepted & receipt generated!', 'ऑफर स्वीकार हुआ और रसीद बन गई!'))
                                  await queryClient.invalidateQueries({ queryKey: ['buyer-requirements'] })
                                }}
                              >
                                {t('Accept', 'स्वीकार करें')}
                              </Button>
                            ) : (
                              <Badge variant="success">{o.status}</Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </PreviewPage>
  )
}
