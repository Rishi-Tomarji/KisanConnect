import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { PageHeader, StatCard, StatusBadge } from '@/components/DashboardParts'
import { Badge, Button } from '@/components/ui'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { api } from '@/services/api'
import type { OrderRecord } from '@/components/RoleSharedViews'

export default function ConsumerDashboard() {
  const { user } = useAuth()
  const { itemCount } = useCart()
  const { t } = useLanguage()

  const { data: orders = [] } = useQuery<OrderRecord[]>({
    queryKey: ['orders'],
    queryFn: async () => {
      const res = await api.get<{ data: OrderRecord[] }>('/orders')
      return res.data.data
    },
  })

  const cp = user?.consumerProfile as {
    reliabilityScore?: number
    purchaseHistory?: { id: string; crop: string; quantity: number; unit: string; amount: number; farmerName: string; date: string }[]
  } | undefined

  const totalSpent = orders.reduce((s, o) => s + o.totalAmount, 0) + (user?.consumerProfile?.totalSpent || 0)

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      <PageHeader
        title={t(`Welcome, ${user?.name || 'Buyer'}`, `स्वागत है, ${user?.name || 'खरीदार'}`)}
        subtitle={`${(user as { village?: string } | null)?.village || 'Buyer Account'} · Reliability Score ${cp?.reliabilityScore || 95}%`}
        action={
          <div className="flex gap-2">
            <Button asChild variant="outline">
              <Link to="/auctions">🏷️ {t('Live Auctions', 'नीलामी में बोली लगाएं')}</Link>
            </Button>
            <Button asChild>
              <Link to="/marketplace">{t('Browse Marketplace', 'बाज़ार देखें')}</Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard label={t('My Orders', 'मेरे ऑर्डर')} value={orders.length} icon="shopping-cart" />
        <StatCard label={t('Total Purchased', 'कुल खरीद')} value={`₹${totalSpent.toLocaleString('en-IN')}`} icon="rupee-sign" />
        <StatCard label={t('Buyer Reliability', 'विश्वसनीयता स्कोर')} value={`${cp?.reliabilityScore || 95}%`} icon="shield" />
        <StatCard label={t('Items in Cart', 'कार्ट में')} value={itemCount} icon="package" />
      </div>

      <div className="card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-stone-900">{t('Purchase History & Orders', 'खरीद इतिहास और ऑर्डर')}</h2>
          <Link to="/receipts" className="text-xs font-semibold text-primary-700 hover:underline">
            {t('Digital Receipts →', 'डिजिटल रसीद →')}
          </Link>
        </div>
        <div className="divide-y divide-stone-100">
          {orders.map((o) => (
            <div key={o.id} className="py-3 flex items-center justify-between text-sm">
              <div>
                <p className="font-semibold text-stone-900">{o.orderNumber}</p>
                <p className="text-xs text-stone-500">From {o.farmerName}</p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={o.status} />
                <span className="font-bold text-stone-900">₹{o.totalAmount.toLocaleString('en-IN')}</span>
              </div>
            </div>
          ))}
          {(cp?.purchaseHistory || []).map((p) => (
            <div key={p.id} className="py-3 flex items-center justify-between text-sm">
              <div>
                <p className="font-semibold text-stone-900">{p.crop} ({p.quantity} {p.unit})</p>
                <p className="text-xs text-stone-500">Farmer: {p.farmerName} · {p.date} <Badge variant="info">Demo History</Badge></p>
              </div>
              <span className="font-bold text-stone-900">₹{p.amount.toLocaleString('en-IN')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
