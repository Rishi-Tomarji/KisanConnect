import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Badge, Button, Input, LoadingScreen } from '@/components/ui'
import { SpeakButton } from '@/components/SpeechControls'
import { useAuth } from '@/contexts/AuthContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { api } from '@/services/api'

interface BidItem {
  id: string
  buyerId: string
  buyerName: string
  buyerReliability: number
  pricePerQuintal: number
  pricePerKg: number
  quantity: number
  totalValue: number
  pickupDate: string
  paymentTerms: string
  status: string
  note: string
}

interface AuctionDetailData {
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
  interestedBuyers: number
  highestBidPerQuintal: number | null
  bids: BidItem[]
}

export default function AuctionDetail() {
  const { id } = useParams<{ id: string }>()
  const { user, demoLogin } = useAuth()
  const { t } = useLanguage()
  const queryClient = useQueryClient()

  const [priceAmount, setPriceAmount] = useState('')
  const [priceUnit, setPriceUnit] = useState<'quintal' | 'kg'>('quintal')
  const [quantity, setQuantity] = useState('10')
  const [paymentTerms, setPaymentTerms] = useState('Instant UPI on weighing')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const { data: auction, isLoading } = useQuery<AuctionDetailData>({
    queryKey: ['auction', id, user?.id],
    enabled: !!id,
    queryFn: async () => {
      const res = await api.get<AuctionDetailData>(`/auctions/${id}`)
      return res.data
    },
  })

  if (isLoading) return <LoadingScreen />
  if (!auction) return <div className="p-10 text-center">Auction not found</div>

  const isFarmerOwner = user?.id === auction.farmerId || user?.role === 'admin'
  const summaryText = `${auction.cropName}, ${auction.availableQuantity} ${auction.unit} उपलब्ध है। न्यूनतम मूल्य ₹${auction.reservePrice} प्रति क्विंटल।`

  const handlePlaceBid = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      if (!user || user.role === 'farmer') {
        await demoLogin('consumer', 'seed-buyer-amit')
        toast.success(t('Signed into Buyer Demo Amit to place bid', 'डेमो खरीदार अमित से लॉगिन हुआ'))
      }
      await api.post(`/auctions/${auction.id}/bids`, {
        priceAmount: Number(priceAmount),
        priceUnit,
        quantity: Number(quantity),
        paymentTerms,
        note,
      })
      setPriceAmount('')
      toast.success(t('Bid submitted!', 'बोली लग गई!'))
      await queryClient.invalidateQueries({ queryKey: ['auction', id] })
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string }; detail?: string } } })?.response?.data?.error?.message ||
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        t('Bid rejected by validation rules', 'बोली अस्वीकार हुई')
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const handleRespond = async (bidId: string, action: 'accept' | 'reject' | 'counter', currentPrice: number) => {
    try {
      await api.post(`/auctions/${auction.id}/bids/${bidId}/respond`, {
        action,
        counterPricePerQuintal: action === 'counter' ? currentPrice + 50 : undefined,
      })
      toast.success(t(`Bid ${action}ed!`, `बोली पर कार्रवाई (${action}) पूरी हुई!`))
      await queryClient.invalidateQueries({ queryKey: ['auction', id] })
    } catch {
      toast.error(t('Action failed', 'कार्रवाई विफल रही'))
    }
  }

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <Link to="/auctions" className="text-sm font-semibold text-primary-700 hover:underline">
          ← {t('Back to Auctions', 'नीलामी सूची पर वापस जाएं')}
        </Link>
        <SpeakButton text={summaryText} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6 space-y-4">
          <img src={auction.image} alt={auction.cropName} className="h-56 w-full rounded-xl object-cover" />
          <div className="flex flex-wrap gap-2">
            <Badge variant={auction.biddingMode === 'sealed' ? 'warning' : 'success'}>
              {auction.biddingMode === 'sealed' ? t('Sealed Offer Auction', 'गुप्त बोली') : t('Open Bidding', 'खुली बोली')}
            </Badge>
            <Badge variant="info">{auction.status}</Badge>
          </div>
          <h1 className="text-2xl font-bold text-stone-900">{auction.cropName} ({auction.variety})</h1>
          <p className="text-sm text-stone-600">{auction.farmerName} · {auction.village}, {auction.district}</p>
          <div className="grid grid-cols-2 gap-3 text-sm bg-stone-50 p-4 rounded-xl">
            <div><span className="text-stone-500">{t('Available:', 'उपलब्ध:')}</span> <strong>{auction.availableQuantity} {auction.unit}</strong></div>
            <div><span className="text-stone-500">{t('Reserve:', 'न्यूनतम:')}</span> <strong>₹{auction.reservePrice}/qtl</strong></div>
            <div><span className="text-stone-500">{t('Min Increment:', 'न्यूनतम बढ़त:')}</span> <strong>₹{auction.minIncrement}</strong></div>
            <div><span className="text-stone-500">{t('Buyers:', 'खरीदार:')}</span> <strong>{auction.interestedBuyers}</strong></div>
          </div>

          {isFarmerOwner && (
            <div className="flex gap-2 pt-2">
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  const next = auction.status === 'active' ? 'paused' : 'active'
                  await api.patch(`/auctions/${auction.id}/status`, { status: next })
                  await queryClient.invalidateQueries({ queryKey: ['auction', id] })
                }}
              >
                {auction.status === 'active' ? t('Pause Auction', 'रोकें') : t('Resume Auction', 'फिर शुरू करें')}
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={async () => {
                  await api.patch(`/auctions/${auction.id}/status`, { status: 'closed' })
                  await queryClient.invalidateQueries({ queryKey: ['auction', id] })
                }}
              >
                {t('Close Bidding', 'नीलामी बंद करें')}
              </Button>
            </div>
          )}
        </div>

        <form onSubmit={handlePlaceBid} className="card p-6 space-y-4 h-fit">
          <h2 className="text-lg font-bold text-stone-900">{t('Submit Buyer Bid', 'खरीदार बोली लगाएं')}</h2>
          <p className="text-xs text-stone-600">
            {t(
              'You can bid per quintal or per kg. Only explicit farmer acceptance creates a final deal.',
              'आप ₹/क्विंटल या ₹/किलो में बोली लगा सकते हैं। किसान की स्वीकृति पर ही सौदा पक्का होगा।'
            )}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label={t('Offer Amount (₹)', 'बोली दाम (₹)')}
              type="number"
              step="0.5"
              placeholder={priceUnit === 'kg' ? '18' : String(auction.reservePrice + 50)}
              value={priceAmount}
              onChange={(e) => setPriceAmount(e.target.value)}
              required
            />
            <div>
              <label className="label">{t('Rate Unit', 'इकाई')}</label>
              <select value={priceUnit} onChange={(e) => setPriceUnit(e.target.value as 'quintal' | 'kg')} className="input">
                <option value="quintal">₹ / quintal (100 kg)</option>
                <option value="kg">₹ / kg</option>
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label={t('Quantity Wanted (quintal)', 'मात्रा (क्विंटल)')}
              type="number"
              max={auction.availableQuantity}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
            />
            <Input
              label={t('Payment Terms', 'भुगतान शर्तें')}
              value={paymentTerms}
              onChange={(e) => setPaymentTerms(e.target.value)}
            />
          </div>
          <Input label={t('Note to Farmer', 'किसान के लिए संदेश')} value={note} onChange={(e) => setNote(e.target.value)} />
          <Button type="submit" fullWidth loading={submitting} disabled={auction.status !== 'active'}>
            {t('Place Validated Bid', 'बोली जमा करें')}
          </Button>
        </form>
      </div>

      {/* Bid Comparison Table */}
      <div className="card p-6 space-y-4">
        <h2 className="text-lg font-bold text-stone-900">
          {t('Bid History & Farmer Comparison View', 'सभी बोलियों की तुलना और इतिहास')}
        </h2>
        {auction.bids.length === 0 ? (
          <p className="text-sm text-stone-500">
            {auction.biddingMode === 'sealed' && !isFarmerOwner
              ? t('Sealed bids from other buyers are kept private.', 'गुप्त नीलामी में अन्य खरीदारों की बोली छिपी रहती है।')
              : t('No bids placed yet.', 'अभी तक कोई बोली नहीं लगी है।')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 border-b border-stone-200">
                <tr>
                  <th className="p-3">{t('Buyer', 'खरीदार')}</th>
                  <th className="p-3">{t('Rate', 'भाव')}</th>
                  <th className="p-3">{t('Qty', 'मात्रा')}</th>
                  <th className="p-3">{t('Total Value', 'कुल मूल्य')}</th>
                  <th className="p-3">{t('Pickup & Terms', 'पिकअप व भुगतान')}</th>
                  <th className="p-3">{t('Status', 'स्थिति')}</th>
                  <th className="p-3">{t('Actions', 'कार्रवाई')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {auction.bids.map((b) => (
                  <tr key={b.id}>
                    <td className="p-3">
                      <p className="font-semibold">{b.buyerName}</p>
                      <p className="text-xs text-stone-500">Reliability {b.buyerReliability}%</p>
                    </td>
                    <td className="p-3">
                      <p className="font-bold text-primary-800">₹{b.pricePerQuintal}/qtl</p>
                      <p className="text-xs text-stone-500">₹{b.pricePerKg}/kg</p>
                    </td>
                    <td className="p-3">{b.quantity} qtl</td>
                    <td className="p-3 font-bold">₹{b.totalValue.toLocaleString('en-IN')}</td>
                    <td className="p-3 text-xs text-stone-600">{b.pickupDate} · {b.paymentTerms}</td>
                    <td className="p-3"><Badge variant={b.status === 'accepted' ? 'success' : b.status === 'rejected' ? 'error' : 'info'}>{b.status}</Badge></td>
                    <td className="p-3">
                      {isFarmerOwner && (b.status === 'active' || b.status === 'countered') && (
                        <div className="flex flex-wrap gap-1.5">
                          <Button size="sm" onClick={() => handleRespond(b.id, 'accept', b.pricePerQuintal)}>{t('Accept', 'स्वीकार')}</Button>
                          <Button size="sm" variant="outline" onClick={() => handleRespond(b.id, 'counter', b.pricePerQuintal)}>{t('Counter', 'काउंटर')}</Button>
                          <Button size="sm" variant="destructive" onClick={() => handleRespond(b.id, 'reject', b.pricePerQuintal)}>{t('Reject', 'अस्वीकार')}</Button>
                        </div>
                      )}
                      {user?.id === b.buyerId && b.status === 'active' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            await api.post(`/auctions/${auction.id}/bids/${b.id}/withdraw`)
                            toast.success(t('Bid withdrawn', 'बोली वापस ली गई'))
                            await queryClient.invalidateQueries({ queryKey: ['auction', id] })
                          }}
                        >
                          {t('Withdraw', 'वापस लें')}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
