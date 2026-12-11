import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PreviewPage } from '@/components/preview-page'
import { Button, Input } from '@/components/ui'
import { SpeakButton } from '@/components/SpeechControls'
import { useLanguage } from '@/contexts/LanguageContext'
import { useAuth } from '@/contexts/AuthContext'
import { api } from '@/services/api'

interface MandiObservation {
  id: string
  commodity: string
  variety: string
  state: string
  district: string
  mandi: string
  minPrice: number
  maxPrice: number
  modalPrice: number
  minPricePerKg: number
  maxPricePerKg: number
  modalPricePerKg: number
  observedDate: string
  source: string
  lastFetchedAt: string
  isOutdated: boolean
  demandIndicator: string
  trend: string
  history: { date: string; modalPrice: number }[]
}

interface PriceSuggestion {
  available: boolean
  commodity: string
  mandi?: string
  observedDate?: string
  source?: string
  isOutdated?: boolean
  freshnessNote?: string
  mandiModalPrice?: number
  mandiModalPricePerKg?: number
  suggestedMinPerQuintal?: number
  suggestedMaxPerQuintal?: number
  suggestedMinPerKg?: number
  suggestedMaxPerKg?: number
  breakdown?: {
    baseModalPrice: number
    qualityAdjustment: number
    varietyAdjustment: number
    moistureAdjustment: number
    estimatedTransportAdjustment: number
    trendAdjustment: number
  }
  hindiExplanation?: string
  disclaimer?: string
  nearbyMandis?: { mandi: string; district: string; state: string; modalPrice: number; modalPricePerKg: number; observedDate: string }[]
  manualPriceAllowed?: boolean
  manualPriceDisclaimer?: string
}

interface AlertItem {
  id: string
  commodity: string
  mandi: string
  direction: string
  thresholdPerQuintal: number
  lastTriggeredDate: string | null
}

export default function MandiPrices() {
  const { t } = useLanguage()
  const { user, demoLogin } = useAuth()
  const queryClient = useQueryClient()

  const [query, setQuery] = useState('')
  const [selectedCommodity, setSelectedCommodity] = useState('Onion')
  const [qualityGrade, setQualityGrade] = useState('Grade A')
  const [moisturePercent, setMoisturePercent] = useState('12')
  const [distanceKm, setDistanceKm] = useState('30')
  const [manualPrice, setManualPrice] = useState('')
  const [syncing, setSyncing] = useState(false)

  const [alertMandi, setAlertMandi] = useState('Lasalgaon APMC')
  const [alertDirection, setAlertDirection] = useState<'above' | 'below'>('above')
  const [alertThreshold, setAlertThreshold] = useState('1700')

  const { data: mandiData } = useQuery<{ observations: MandiObservation[] }>({
    queryKey: ['mandi-observations'],
    queryFn: async () => {
      const res = await api.get<{ observations: MandiObservation[] }>('/mandi/prices')
      return res.data
    },
  })

  const { data: suggestion } = useQuery<PriceSuggestion>({
    queryKey: ['mandi-suggest', selectedCommodity, qualityGrade, moisturePercent, distanceKm],
    queryFn: async () => {
      const res = await api.get<PriceSuggestion>('/mandi/suggest-price', {
        commodity: selectedCommodity,
        qualityGrade,
        moisturePercent: Number(moisturePercent || 12),
        distanceKm: Number(distanceKm || 30),
      })
      return res.data
    },
  })

  const { data: alerts = [] } = useQuery<AlertItem[]>({
    queryKey: ['mandi-alerts', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const res = await api.get<{ data: AlertItem[] }>('/mandi/alerts')
      return res.data.data
    },
  })

  const observations = (mandiData?.observations || []).filter(
    (r) =>
      r.commodity.toLowerCase().includes(query.toLowerCase()) ||
      r.mandi.toLowerCase().includes(query.toLowerCase()) ||
      r.district.toLowerCase().includes(query.toLowerCase())
  )

  const activeObs = observations.find((o) => o.commodity.toLowerCase() === selectedCommodity.toLowerCase()) || observations[0]

  const handleSync = async () => {
    setSyncing(true)
    try {
      const res = await api.post<{ status: string; message?: string }>('/mandi/sync')
      toast(res.data.message || t('Mandi sync completed', 'मंडी डेटा अपडेट जांच पूरी हुई'))
      await queryClient.invalidateQueries({ queryKey: ['mandi-observations'] })
    } catch {
      toast.error(t('Could not sync AGMARKNET', 'मंडी सिंक विफल रहा'))
    } finally {
      setSyncing(false)
    }
  }

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (!user) {
        await demoLogin('farmer', 'seed-farmer-sunil')
      }
      await api.post('/mandi/alerts', {
        commodity: selectedCommodity,
        mandi: alertMandi,
        direction: alertDirection,
        thresholdPerQuintal: Number(alertThreshold),
      })
      toast.success(t('Price alert saved!', 'मंडी भाव अलर्ट सहेजा गया!'))
      await queryClient.invalidateQueries({ queryKey: ['mandi-alerts'] })
    } catch {
      toast.error(t('Failed to create alert', 'अलर्ट बनाने में समस्या हुई'))
    }
  }

  return (
    <PreviewPage
      eyebrow={t('AGMARKNET & Mandi Intelligence', 'मंडी भाव बुद्धिमत्ता · AGMARKNET')}
      title={t('Live / Cached Mandi Prices & Suggested Price Engine', 'मंडी भाव, प्रति किलो दर और सही बिक्री मूल्य सलाह')}
      description={t(
        'Shows ₹/quintal and ₹/kg (1 quintal = 100 kg), data dates, sources, trends, and transparent price justification.',
        'हर फसल का ₹/क्विंटल और ₹/किलो भाव, डेटा तारीख, स्रोत और आसान हिंदी में भाव समझ।'
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex-1 min-w-[240px] max-w-md">
          <Input
            placeholder={t('Search crop, district, or APMC mandi...', 'फसल, जिला या मंडी खोजें...')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Button type="button" variant="outline" onClick={handleSync} loading={syncing}>
          🔄 {t('Sync Official AGMARKNET', 'सरकारी AGMARKNET से जांचें')}
        </Button>
      </div>

      {/* Mandi Table */}
      <div className="card overflow-hidden mb-8">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
              <tr>
                <th className="px-4 py-3 font-semibold">{t('Crop & Variety', 'फसल और किस्म')}</th>
                <th className="px-4 py-3 font-semibold">{t('Mandi / District', 'मंडी / जिला')}</th>
                <th className="px-4 py-3 font-semibold">{t('Min–Max (₹/qtl)', 'न्यूनतम–अधिकतम')}</th>
                <th className="px-4 py-3 font-semibold">{t('Modal (₹/qtl & ₹/kg)', 'मॉडल भाव')}</th>
                <th className="px-4 py-3 font-semibold">{t('Demand & Trend', 'मांग व रुझान')}</th>
                <th className="px-4 py-3 font-semibold">{t('Date & Source', 'तारीख व स्रोत')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {observations.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => setSelectedCommodity(item.commodity)}
                  className="hover:bg-primary-50/40 cursor-pointer"
                >
                  <td className="px-4 py-3">
                    <p className="font-bold text-stone-900">{item.commodity}</p>
                    <p className="text-xs text-stone-500">{item.variety}</p>
                  </td>
                  <td className="px-4 py-3 text-stone-700">
                    <p className="font-medium">{item.mandi}</p>
                    <p className="text-xs text-stone-500">{item.district}, {item.state}</p>
                  </td>
                  <td className="px-4 py-3 text-stone-700">
                    ₹{item.minPrice.toLocaleString('en-IN')} – ₹{item.maxPrice.toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-primary-800">₹{item.modalPrice.toLocaleString('en-IN')}/qtl</p>
                    <p className="text-xs font-semibold text-stone-600">₹{item.modalPricePerKg}/kg</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`badge ${item.trend === 'rising' ? 'badge-success' : item.trend === 'falling' ? 'badge-error' : 'badge-info'}`}>
                      {item.trend} · {item.demandIndicator} demand
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-stone-500">
                    <p>{item.observedDate} {item.isOutdated && <span className="text-amber-700 font-semibold">(Outdated)</span>}</p>
                    <p>{item.source}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Price Justification Engine + History Chart */}
      <div className="grid gap-6 lg:grid-cols-2 mb-8">
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-stone-900">
              {t('Suggested Selling Price Engine', 'सही बिक्री मूल्य कैलकुलेटर')}
            </h2>
            {suggestion?.hindiExplanation && <SpeakButton text={suggestion.hindiExplanation} />}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">{t('Crop', 'फसल')}</label>
              <select value={selectedCommodity} onChange={(e) => setSelectedCommodity(e.target.value)} className="input">
                {['Onion', 'Tomato', 'Wheat', 'Soybean', 'Potato', 'Turmeric', 'Custom / Other'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">{t('Quality Grade', 'गुणवत्ता ग्रेड')}</label>
              <select value={qualityGrade} onChange={(e) => setQualityGrade(e.target.value)} className="input">
                <option value="Premium">Premium (+₹80)</option>
                <option value="Grade A">Grade A (+₹40)</option>
                <option value="Grade B">Grade B (-₹40)</option>
              </select>
            </div>
            <Input label={t('Moisture %', 'नमी %')} type="number" value={moisturePercent} onChange={(e) => setMoisturePercent(e.target.value)} />
            <Input label={t('Mandi Distance (km)', 'मंडी दूरी (किमी)')} type="number" value={distanceKm} onChange={(e) => setDistanceKm(e.target.value)} />
          </div>

          {suggestion?.available ? (
            <div className="rounded-2xl bg-primary-50 border border-primary-200 p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-stone-600">{t('Mandi Modal Price', 'मंडी मॉडल भाव')} ({suggestion.mandi}):</span>
                <strong>₹{suggestion.mandiModalPrice}/qtl (₹{suggestion.mandiModalPricePerKg}/kg)</strong>
              </div>
              <div className="flex justify-between text-base text-primary-900">
                <span className="font-semibold">{t('Suggested Range:', 'सुझाया गया भाव:')}</span>
                <strong>
                  ₹{suggestion.suggestedMinPerQuintal}–₹{suggestion.suggestedMaxPerQuintal}/qtl (₹{suggestion.suggestedMinPerKg}–₹{suggestion.suggestedMaxPerKg}/kg)
                </strong>
              </div>
              {suggestion.breakdown && (
                <div className="border-t border-primary-200 pt-2 text-xs text-stone-700 grid grid-cols-2 gap-1">
                  <span>{t('Quality adj:', 'गुणवत्ता:')} {suggestion.breakdown.qualityAdjustment >= 0 ? '+' : ''}₹{suggestion.breakdown.qualityAdjustment}</span>
                  <span>{t('Transport adj:', 'परिवहन:')} ₹{suggestion.breakdown.estimatedTransportAdjustment}</span>
                  <span>{t('Moisture adj:', 'नमी:')} ₹{suggestion.breakdown.moistureAdjustment}</span>
                  <span>{t('Trend adj:', 'रुझान:')} {suggestion.breakdown.trendAdjustment >= 0 ? '+' : ''}₹{suggestion.breakdown.trendAdjustment}</span>
                </div>
              )}
              <p className="text-xs text-stone-800 bg-white/80 rounded-xl p-3 mt-2">
                {suggestion.hindiExplanation}
              </p>
              <p className="text-[11px] text-stone-500">
                {t('Data date:', 'डेटा तारीख:')} {suggestion.observedDate} · {suggestion.source} · {suggestion.disclaimer}
              </p>
            </div>
          ) : (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-2 text-sm text-amber-900">
              <p>{t('No mandi data available for this crop. Enter a manual price below:', 'इस फसल का मंडी डेटा उपलब्ध नहीं है। आप स्वयं भाव लिख सकते हैं:')}</p>
              <Input
                label={t('Manual Price (₹/quintal) — Not independently verified', 'स्वयं का भाव (₹/क्विंटल) — स्वतंत्र रूप से सत्यापित नहीं')}
                type="number"
                value={manualPrice}
                onChange={(e) => setManualPrice(e.target.value)}
              />
            </div>
          )}
        </div>

        {/* History & Nearby Mandis */}
        <div className="card p-6 space-y-5">
          <h2 className="text-lg font-bold text-stone-900">
            {t('Price Trend & Nearby Mandis', 'पिछले दिनों का रुझान और नज़दीकी मंडियां')}
          </h2>
          {activeObs?.history && activeObs.history.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-stone-500">{activeObs.commodity} · {activeObs.mandi}</p>
              <div className="flex items-end gap-3 h-36 bg-stone-50 rounded-xl p-4 border border-stone-200">
                {activeObs.history.map((pt) => {
                  const maxVal = Math.max(...activeObs.history.map((h) => h.modalPrice), 1)
                  const pct = Math.max(20, Math.round((pt.modalPrice / maxVal) * 100))
                  return (
                    <div key={pt.date} className="flex-1 flex flex-col items-center justify-end h-full gap-1">
                      <span className="text-[10px] font-bold text-stone-700">₹{pt.modalPrice}</span>
                      <div className="w-full rounded-t-lg bg-primary-600" style={{ height: `${pct}%` }} />
                      <span className="text-[10px] text-stone-500">{pt.date.slice(5)}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {suggestion?.nearbyMandis && suggestion.nearbyMandis.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-stone-800 mb-2">{t('Mandi Comparison', 'मंडी तुलना')}</h3>
              <div className="space-y-2">
                {suggestion.nearbyMandis.map((nm) => (
                  <div key={nm.mandi} className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2 text-xs">
                    <span><strong>{nm.mandi}</strong> ({nm.district})</span>
                    <span className="font-bold text-primary-800">₹{nm.modalPrice}/qtl (₹{nm.modalPricePerKg}/kg)</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Price Alerts */}
      <div className="card p-6 space-y-4">
        <h2 className="text-lg font-bold text-stone-900">
          🔔 {t('Mandi Price Alerts', 'मंडी भाव अलर्ट सेट करें')}
        </h2>
        <form onSubmit={handleCreateAlert} className="grid gap-3 md:grid-cols-4 items-end">
          <Input label={t('Mandi', 'मंडी')} value={alertMandi} onChange={(e) => setAlertMandi(e.target.value)} required />
          <div>
            <label className="label">{t('Notify When Price Goes', 'कब सूचना दें')}</label>
            <select value={alertDirection} onChange={(e) => setAlertDirection(e.target.value as 'above' | 'below')} className="input">
              <option value="above">{t('Above threshold', 'तय भाव से ऊपर')}</option>
              <option value="below">{t('Below threshold', 'तय भाव से नीचे')}</option>
            </select>
          </div>
          <Input label={t('Threshold (₹/quintal)', 'सीमा भाव (₹/क्विंटल)')} type="number" value={alertThreshold} onChange={(e) => setAlertThreshold(e.target.value)} required />
          <Button type="submit">{t('Save Price Alert', 'अलर्ट जोड़ें')}</Button>
        </form>

        {alerts.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-2">
            {alerts.map((a) => (
              <span key={a.id} className="inline-flex items-center gap-2 rounded-full bg-primary-50 border border-primary-200 px-3 py-1 text-xs font-medium text-primary-900">
                {a.commodity} @ {a.mandi} ({a.direction} ₹{a.thresholdPerQuintal})
                <button
                  type="button"
                  onClick={async () => {
                    await api.delete(`/mandi/alerts/${a.id}`)
                    await queryClient.invalidateQueries({ queryKey: ['mandi-alerts'] })
                  }}
                  className="text-red-600 font-bold"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </PreviewPage>
  )
}
