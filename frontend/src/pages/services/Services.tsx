import { Suspense, lazy, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PreviewPage } from '@/components/preview-page'
import { Badge, Button, Input } from '@/components/ui'
import { Icon } from '@/components/icon'
import { useAuth } from '@/contexts/AuthContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { api } from '@/services/api'

const Kisan3DViewer = lazy(() => import('@/components/three/Kisan3DViewer'))

interface AgriServiceItem {
  id: string
  category: string
  title: string
  titleHi?: string
  providerName: string
  location: string
  capacity: string
  price: number
  unit: string
  rating: number
}

interface FaqItem {
  id: string
  category: string
  qEn: string
  qHi: string
  aEn: string
  aHi: string
}

export default function Services() {
  const { user, demoLogin } = useAuth()
  const { lang, t } = useLanguage()
  const queryClient = useQueryClient()

  const [categoryFilter, setCategoryFilter] = useState('')
  const [show3D, setShow3D] = useState(false)

  // Support / Dispute form state
  const [cmpSubject, setCmpSubject] = useState('')
  const [cmpCategory, setCmpCategory] = useState('quality_mismatch')
  const [cmpDesc, setCmpDesc] = useState('')
  const [submittingCmp, setSubmittingCmp] = useState(false)

  const { data: services = [] } = useQuery<AgriServiceItem[]>({
    queryKey: ['agri-services', categoryFilter],
    queryFn: async () => {
      const res = await api.get<{ data: AgriServiceItem[] }>('/services', {
        category: categoryFilter || undefined,
      })
      return res.data.data
    },
  })

  const { data: faqs = [] } = useQuery<FaqItem[]>({
    queryKey: ['support-faqs'],
    queryFn: async () => {
      const res = await api.get<{ data: FaqItem[] }>('/services/support/faqs')
      return res.data.data
    },
  })

  const handleBookService = async (serviceId: string) => {
    try {
      if (!user) {
        await demoLogin('farmer')
      }
      await api.post(`/services/${serviceId}/book`, {
        bookingDate: new Date().toISOString().slice(0, 10),
        durationUnits: 1,
        notes: 'Booked via KisanConnect Services',
      })
      toast.success(t('Service booked successfully!', 'सेवा सफलतापूर्वक बुक हो गई!'))
      await queryClient.invalidateQueries({ queryKey: ['service-bookings'] })
    } catch {
      toast.error(t('Could not book service', 'सेवा बुक नहीं हो सकी'))
    }
  }

  const handleCreateDispute = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmittingCmp(true)
    try {
      if (!user) {
        await demoLogin('consumer', 'seed-buyer-amit')
      }
      await api.post('/complaints', {
        category: cmpCategory,
        subject: cmpSubject,
        description: cmpDesc,
      })
      setCmpSubject('')
      setCmpDesc('')
      toast.success(t('Support / dispute ticket submitted!', 'शिकायत / सहायता टिकट दर्ज हो गया!'))
    } catch {
      toast.error(t('Failed to submit ticket', 'टिकट दर्ज नहीं हो सका'))
    } finally {
      setSubmittingCmp(false)
    }
  }

  return (
    <PreviewPage
      eyebrow={t('Storage, Equipment & Help Centre', 'भंडारण, कृषि यंत्र और सहायता केंद्र')}
      title={t('Cold Storage, Warehouses, Tractor Rental & Dispute Support', 'शीतगृह, गोदाम, ट्रैक्टर किराया और सहायता केंद्र')}
      description={t(
        'Discover agricultural warehouses, cold storages, harvesting rentals, 3D capacity previews, and bilingual dispute resolution.',
        'शीतगृह, गोदाम, ट्रैक्टर व हार्वेस्टर किराए पर बुक करें और शिकायत व सहायता टिकट दर्ज करें।'
      )}
    >
      <div className="space-y-10">
        {/* Category Filter + Optional 3D Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {[
              { id: '', label: t('All Services', 'सभी सेवाएं') },
              { id: 'cold_storage', label: t('Cold Storage', 'शीतगृह') },
              { id: 'warehouse', label: t('Warehouses', 'गोदाम') },
              { id: 'equipment', label: t('Tractor & Equipment', 'कृषि यंत्र') },
              { id: 'harvesting', label: t('Harvesters', 'हार्वेस्टर') },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                  categoryFilter === tab.id
                    ? 'bg-primary-700 text-white'
                    : 'bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <Button size="sm" variant="outline" onClick={() => setShow3D((v) => !v)}>
            🧊 {show3D ? t('Hide 3D Warehouse View', '3D गोदाम बंद करें') : t('Open 3D Warehouse & Journey View', '3D गोदाम व सफर देखें')}
          </Button>
        </div>

        {show3D && (
          <Suspense fallback={<div className="card p-6 text-sm text-stone-500">Loading 3D view...</div>}>
            <Kisan3DViewer initialMode="warehouse" />
          </Suspense>
        )}

        {/* Services Grid */}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {services.map((srv) => (
            <article key={srv.id} className="card p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="info">{srv.category.replace('_', ' ')}</Badge>
                  <span className="text-xs font-bold text-amber-600">★ {srv.rating}</span>
                </div>
                <h3 className="font-bold text-stone-900 dark:text-stone-100">
                  {lang === 'hi' && srv.titleHi ? srv.titleHi : srv.title}
                </h3>
                <p className="text-xs text-stone-600 dark:text-stone-400">
                  <Icon name="pin" className="inline h-3.5 w-3.5 mr-1 text-primary-700" />
                  {srv.location}
                </p>
                <p className="text-xs text-stone-500">{srv.capacity}</p>
                <p className="text-base font-bold text-primary-800 dark:text-emerald-300">
                  ₹{srv.price.toLocaleString('en-IN')}/{srv.unit}
                </p>
              </div>
              <Button size="sm" fullWidth onClick={() => handleBookService(srv.id)}>
                {t('Book Slot', 'बुक करें')}
              </Button>
            </article>
          ))}
        </div>

        {/* Help Centre FAQs + Dispute Form */}
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="card p-6 space-y-4">
            <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
              ❓ {t('Help Centre & Frequently Asked Questions', 'सहायता केंद्र (FAQs)')}
            </h2>
            <div className="space-y-3">
              {faqs.map((faq) => (
                <div key={faq.id} className="rounded-xl bg-stone-50 dark:bg-stone-900/50 border border-stone-200 dark:border-stone-700 p-4 space-y-1">
                  <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
                    {lang === 'hi' ? faq.qHi : faq.qEn}
                  </p>
                  <p className="text-xs text-stone-600 dark:text-stone-400">
                    {lang === 'hi' ? faq.aHi : faq.aEn}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleCreateDispute} className="card p-6 space-y-4">
            <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
              🛡️ {t('Report Issue / Order Dispute', 'शिकायत या विवाद दर्ज करें')}
            </h2>
            <div>
              <label className="label">{t('Category', 'श्रेणी')}</label>
              <select value={cmpCategory} onChange={(e) => setCmpCategory(e.target.value)} className="input">
                <option value="quality_mismatch">{t('Quality Mismatch', 'गुणवत्ता में अंतर')}</option>
                <option value="short_weighing">{t('Short Weighing', 'कम तौल')}</option>
                <option value="payment_dispute">{t('Payment Dispute', 'भुगतान विवाद')}</option>
                <option value="delivery_delay">{t('Delivery Delay', 'डिलीवरी देरी')}</option>
                <option value="fraud_report">{t('Fraud Report', 'धोखाधड़ी की रिपोर्ट')}</option>
              </select>
            </div>
            <Input
              label={t('Subject', 'विषय')}
              value={cmpSubject}
              onChange={(e) => setCmpSubject(e.target.value)}
              minLength={4}
              required
            />
            <div>
              <label className="label">{t('Details', 'विवरण')}</label>
              <textarea
                rows={3}
                value={cmpDesc}
                onChange={(e) => setCmpDesc(e.target.value)}
                minLength={8}
                required
                className="input"
                placeholder={t('Describe order ID, issue, and expected resolution...', 'ऑर्डर नंबर और समस्या का विवरण लिखें...')}
              />
            </div>
            <Button type="submit" loading={submittingCmp}>
              {t('Submit Ticket for Admin Review', 'समीक्षा के लिए भेजें')}
            </Button>
          </form>
        </div>
      </div>
    </PreviewPage>
  )
}
