import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { PageHeader, StatCard, StatusBadge } from '@/components/DashboardParts'
import { Badge, Button } from '@/components/ui'
import { SpeakButton } from '@/components/SpeechControls'
import { useAuth } from '@/contexts/AuthContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { api } from '@/services/api'
import type { Product } from '@/types/product'
import type { OrderRecord } from '@/components/RoleSharedViews'

interface NotificationItem {
  id: string
  titleEn: string
  titleHi: string
  messageEn: string
  messageHi: string
  read: boolean
}

export default function FarmerDashboard() {
  const { user } = useAuth()
  const { lang, t } = useLanguage()

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ['farmer-products', user?.id],
    queryFn: async () => {
      const res = await api.get<{ data: Product[] }>('/products', { farmerId: user?.id })
      return res.data.data
    },
  })

  const { data: orders = [] } = useQuery<OrderRecord[]>({
    queryKey: ['orders'],
    queryFn: async () => {
      const res = await api.get<{ data: OrderRecord[] }>('/orders')
      return res.data.data
    },
  })

  const { data: notifications = [] } = useQuery<NotificationItem[]>({
    queryKey: ['notifications', user?.id],
    queryFn: async () => {
      const res = await api.get<{ data: NotificationItem[] }>('/translate/notifications')
      return res.data.data
    },
  })

  const revenue = orders.reduce((s, o) => s + o.totalAmount, 0) + (user?.farmerProfile?.totalSales || 0)
  const salesHistory = (user?.farmerProfile as { salesHistory?: { id: string; crop: string; quantity: number; unit: string; amount: number; buyerName: string; date: string }[] } | undefined)?.salesHistory || []

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      <PageHeader
        title={t(`Namaste, ${user?.name || 'Farmer'}`, `नमस्ते, ${user?.name || 'किसान जी'}`)}
        subtitle={`${(user as { village?: string } | null)?.village || user?.farmerProfile?.farmLocation || 'Village Farm'} · ${(user as { demoLabel?: string } | null)?.demoLabel || ''}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link to="/auctions">🏷️ {t('Crop Auctions', 'नीलामी')}</Link>
            </Button>
            <Button asChild>
              <Link to="/farmer/products/add">+ {t('Add Produce', 'फसल जोड़ें')}</Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t('Active Listings', 'सक्रिय फसलें')} value={products.length} icon="package" />
        <StatCard label={t('Orders', 'ऑर्डर')} value={orders.length} icon="shopping-cart" />
        <StatCard label={t('Total Sales', 'कुल बिक्री')} value={`₹${revenue.toLocaleString('en-IN')}`} icon="rupee-sign" />
        <StatCard label={t('Rating', 'रेटिंग')} value={`${user?.farmerProfile?.rating || 4.8} ★`} icon="star" />
      </div>

      {/* Quick Farmer Tools */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/mandi" className="card p-4 hover:border-primary-500">
          <p className="font-bold text-stone-900">📊 {t('Mandi Price Engine', 'मंडी भाव व सलाह')}</p>
          <p className="text-xs text-stone-500 mt-1">{t('Check ₹/kg, trends & alerts', '₹/किलो भाव और अलर्ट देखें')}</p>
        </Link>
        <Link to="/groups" className="card p-4 hover:border-primary-500">
          <p className="font-bold text-stone-900">🤝 {t('Group Selling', 'समूह बिक्री')}</p>
          <p className="text-xs text-stone-500 mt-1">{t('Pool produce with village farmers', 'गांव के किसानों संग थोक बेचें')}</p>
        </Link>
        <Link to="/weather" className="card p-4 hover:border-primary-500">
          <p className="font-bold text-stone-900">🌦️ {t('Weather Advisories', 'मौसम चेतावनी')}</p>
          <p className="text-xs text-stone-500 mt-1">{t('Rain, heat & harvest alerts', 'बारिश, गर्मी व कटाई सलाह')}</p>
        </Link>
        <Link to="/lens" className="card p-4 hover:border-primary-500">
          <p className="font-bold text-stone-900">📷 {t('Kisan Lens (OCR)', 'अनुवाद लेंस')}</p>
          <p className="text-xs text-stone-500 mt-1">{t('Scan receipts & fertilizer bags', 'रसीद व लेबल पढ़ें/अनुवाद करें')}</p>
        </Link>
      </div>

      {notifications.length > 0 && (
        <div className="card p-5 space-y-3">
          <h2 className="font-bold text-stone-900">🔔 {t('Alerts & Bid Notifications', 'ताज़ा सूचनाएं')}</h2>
          <div className="space-y-2">
            {notifications.slice(0, 4).map((n) => (
              <div key={n.id} className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <p className="font-semibold text-stone-900">{lang === 'hi' ? n.titleHi : n.titleEn}</p>
                  <p className="text-xs text-stone-600">{lang === 'hi' ? n.messageHi : n.messageEn}</p>
                </div>
                <SpeakButton text={`${n.titleHi}. ${n.messageHi}`} />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-stone-900">{t('My Produce Listings', 'मेरी फसल सूची')}</h2>
            <Link to="/farmer/products" className="text-xs font-semibold text-primary-700 hover:underline">{t('Manage all', 'सभी देखें')}</Link>
          </div>
          <div className="divide-y divide-stone-100">
            {products.slice(0, 4).map((p) => (
              <div key={p.id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <p className="font-semibold text-stone-900">{p.name}</p>
                  <p className="text-xs text-stone-500">{p.availableQuantity} {p.unit} left</p>
                </div>
                <span className="font-bold text-stone-900">₹{p.price}/{p.unit}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-stone-900">{t('Sales & Order History', 'बिक्री और ऑर्डर इतिहास')}</h2>
            <Link to="/receipts" className="text-xs font-semibold text-primary-700 hover:underline">{t('Digital Receipts →', 'डिजिटल रसीद →')}</Link>
          </div>
          <div className="divide-y divide-stone-100">
            {orders.slice(0, 3).map((o) => (
              <div key={o.id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <p className="font-semibold text-stone-900">{o.orderNumber}</p>
                  <p className="text-xs text-stone-500">{o.buyerName}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={o.status} />
                  <span className="font-bold text-stone-900">₹{o.totalAmount.toLocaleString('en-IN')}</span>
                </div>
              </div>
            ))}
            {salesHistory.map((s) => (
              <div key={s.id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <p className="font-semibold text-stone-900">{s.crop} ({s.quantity} {s.unit})</p>
                  <p className="text-xs text-stone-500">{s.buyerName} · {s.date} <Badge variant="info">Demo History</Badge></p>
                </div>
                <span className="font-bold text-primary-800">₹{s.amount.toLocaleString('en-IN')}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
