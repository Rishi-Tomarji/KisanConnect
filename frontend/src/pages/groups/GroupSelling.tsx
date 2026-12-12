import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PreviewPage } from '@/components/preview-page'
import { Badge, Button, Input } from '@/components/ui'
import { useAuth } from '@/contexts/AuthContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { api } from '@/services/api'

interface GroupListing {
  id: string
  title: string
  cropName: string
  variety: string
  village: string
  district: string
  unit: string
  targetQuantity: number
  pooledQuantity: number
  askingPrice: number
  status: string
  isFpoCooperative?: boolean
  fpoName?: string | null
  groupAdminName?: string | null
  contributions: {
    id: string
    farmerName: string
    quantity: number
    allocatedQuantity: number
    payoutAmount: number
  }[]
}

export default function GroupSelling() {
  const { user, demoLogin } = useAuth()
  const { t } = useLanguage()
  const queryClient = useQueryClient()

  const [title, setTitle] = useState('')
  const [cropName, setCropName] = useState('')
  const [targetQty, setTargetQty] = useState('100')
  const [askingPrice, setAskingPrice] = useState('1700')
  const [initialQty, setInitialQty] = useState('25')
  const [isFpo, setIsFpo] = useState(false)
  const [fpoName, setFpoName] = useState('')

  const { data: groups = [] } = useQuery<GroupListing[]>({
    queryKey: ['groups'],
    queryFn: async () => {
      const res = await api.get<{ data: GroupListing[] }>('/groups')
      return res.data.data
    },
  })

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (!user || user.role !== 'farmer') {
        await demoLogin('farmer', 'seed-farmer-sunil')
      }
      await api.post('/groups', {
        title,
        cropName,
        targetQuantity: Number(targetQty),
        askingPrice: Number(askingPrice),
        initialContribution: Number(initialQty),
        isFpoCooperative: isFpo,
        fpoName,
      })
      setTitle('')
      setCropName('')
      setFpoName('')
      setIsFpo(false)
      toast.success(t('Village group pool created!', 'ग्राम समूह बिक्री पूल बन गया!'))
      await queryClient.invalidateQueries({ queryKey: ['groups'] })
    } catch {
      toast.error(t('Could not create pool', 'समूह पूल नहीं बन सका'))
    }
  }

  const handleJoin = async (groupId: string) => {
    try {
      if (!user || user.role !== 'farmer') {
        await demoLogin('farmer', 'seed-farmer-rajesh')
        toast.success(t('Signed into Farmer Rajesh to add produce', 'किसान राजेश के रूप में लॉगिन हुआ'))
      }
      await api.post(`/groups/${groupId}/contribute`, { quantity: 10 })
      toast.success(t('Added 10 quintals to group pool!', 'समूह पूल में 10 क्विंटल जोड़े गए!'))
      await queryClient.invalidateQueries({ queryKey: ['groups'] })
    } catch {
      toast.error(t('Could not join pool', 'पूल में जुड़ने में त्रुटि'))
    }
  }

  const handleBulkBuy = async (groupId: string) => {
    try {
      if (!user || user.role === 'farmer') {
        await demoLogin('consumer', 'seed-buyer-deepak')
        toast.success(t('Signed into Wholesaler Deepak to place bulk order', 'थोक खरीदार दीपक के रूप में लॉगिन हुआ'))
      }
      await api.post(`/groups/${groupId}/allocate`, { quantity: 20, buyerNotes: 'Institutional bulk order' })
      toast.success(t('20 quintals allocated across farmers & receipts generated!', '20 क्विंटल किसानों में आवंटित और रसीदें तैयार!'))
      await queryClient.invalidateQueries({ queryKey: ['groups'] })
    } catch {
      toast.error(t('Insufficient unallocated quantity', 'पर्याप्त मात्रा उपलब्ध नहीं'))
    }
  }

  return (
    <PreviewPage
      eyebrow={t('Collective Village Selling', 'सामूहिक ग्राम बिक्री')}
      title={t('Group Selling & Bulk Pool Allocations', 'कई किसान मिलकर एक बड़ा थोक सौदा बनाएं')}
      description={t(
        'Combine harvests from multiple farmers to attract hotels, wholesalers, and retailers with transparent individual payouts.',
        'छोटे किसान अपनी उपज जोड़कर थोक खरीदारों को बेचें — हर किसान का हिस्सा और भुगतान अलग व पारदर्शी रहता है।'
      )}
    >
      <div className="space-y-6 mb-8">
        {groups.map((g) => {
          const pct = Math.min(100, Math.round((g.pooledQuantity / g.targetQuantity) * 100))
          return (
            <div key={g.id} className="card p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-bold text-stone-900">{g.title}</h3>
                    <Badge variant={g.status === 'open' ? 'success' : 'info'}>{g.status}</Badge>
                    {g.isFpoCooperative && (
                      <Badge variant="warning">{t('FPO / Co-op', 'एफपीओ / सहकारी')}</Badge>
                    )}
                  </div>
                  <p className="text-sm text-stone-600">
                    {g.cropName} ({g.variety}) · {g.village}, {g.district}
                    {g.fpoName ? ` · ${g.fpoName}` : ''}
                    {g.groupAdminName ? ` · ${t('Admin:', 'प्रमुख:')} ${g.groupAdminName}` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xl font-bold text-primary-800">₹{g.askingPrice}/qtl</p>
                  <p className="text-xs text-stone-500">₹{(g.askingPrice / 100).toFixed(2)}/kg</p>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-medium text-stone-600 mb-1">
                  <span>{t('Pooled:', 'एकत्रित:')} {g.pooledQuantity} / {g.targetQuantity} {g.unit}</span>
                  <span>{pct}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-stone-100 overflow-hidden">
                  <div className="h-full bg-primary-600 rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-stone-50">
                    <tr>
                      <th className="p-2">{t('Farmer', 'किसान')}</th>
                      <th className="p-2">{t('Contributed', 'योगदान')}</th>
                      <th className="p-2">{t('Allocated Sold', 'बिका हिस्सा')}</th>
                      <th className="p-2">{t('Individual Payout', 'किसान का भुगतान')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {g.contributions.map((c) => (
                      <tr key={c.id}>
                        <td className="p-2 font-semibold">{c.farmerName}</td>
                        <td className="p-2">{c.quantity} {g.unit}</td>
                        <td className="p-2">{c.allocatedQuantity} {g.unit}</td>
                        <td className="p-2 font-bold text-primary-800">₹{c.payoutAmount.toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap gap-3">
                {g.status === 'open' && (
                  <Button size="sm" variant="outline" onClick={() => handleJoin(g.id)}>
                    + {t('Add 10 qtl (Farmer)', '+ 10 क्विंटल जोड़ें')}
                  </Button>
                )}
                {g.status === 'open' && (
                  <Button size="sm" onClick={() => handleBulkBuy(g.id)}>
                    🏢 {t('Allocate 20 qtl Bulk Buy (Wholesaler)', '20 क्विंटल थोक खरीदें')}
                  </Button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <form onSubmit={handleCreateGroup} className="card p-6 space-y-4">
        <h2 className="text-lg font-bold text-stone-900">{t('Start New Village Group Pool', 'नया समूह बिक्री पूल शुरू करें')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Input label={t('Pool Title', 'पूल का नाम')} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Pune Tomato Co-op Pool" required />
          <Input label={t('Crop', 'फसल')} value={cropName} onChange={(e) => setCropName(e.target.value)} placeholder="Tomato" required />
          <Input label={t('Target Qty (qtl)', 'लक्ष्य मात्रा')} type="number" value={targetQty} onChange={(e) => setTargetQty(e.target.value)} required />
          <Input label={t('Price (₹/qtl)', 'भाव (₹/क्विंटल)')} type="number" value={askingPrice} onChange={(e) => setAskingPrice(e.target.value)} required />
          <Input label={t('Your Qty (qtl)', 'आपका हिस्सा')} type="number" value={initialQty} onChange={(e) => setInitialQty(e.target.value)} required />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isFpo}
              onChange={(e) => setIsFpo(e.target.checked)}
              className="rounded border-stone-300"
            />
            {t('Register as FPO / Cooperative Group', 'एफपीओ / किसान सहकारी समिति के रूप में बनाएं')}
          </label>
          {isFpo && (
            <Input
              label={t('FPO / Cooperative Name', 'एफपीओ / सहकारी समिति का नाम')}
              value={fpoName}
              onChange={(e) => setFpoName(e.target.value)}
              placeholder="e.g., Sahyadri Kisan Producer Co."
            />
          )}
        </div>
        <Button type="submit">{t('Create Shared Pool', 'समूह पूल बनाएं')}</Button>
      </form>
    </PreviewPage>
  )
}
