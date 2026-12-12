import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PreviewPage } from '@/components/preview-page'
import { Badge, Button, Input } from '@/components/ui'
import { SpeakButton } from '@/components/SpeechControls'
import { useAuth } from '@/contexts/AuthContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { api } from '@/services/api'

interface ReceiptRecord {
  id: string
  receiptNumber: string
  farmerName: string
  farmerVillage: string
  buyerName: string
  cropName: string
  variety: string
  agreedQuantity: number
  weighedQuantity: number
  unit: string
  ratePerQuintal: number
  ratePerKg: number
  grossAmount: number
  deductions: number
  deductionNote: string
  transportCharges: number
  finalPayable: number
  paymentStatus: string
  isLocked: boolean
  createdAt: string
  adjustments: { id: string; actorName: string; reason: string; deltaAmount: number; createdAt: string }[]
}

export default function Receipts() {
  const { user, demoLogin } = useAuth()
  const { t } = useLanguage()
  const queryClient = useQueryClient()
  const [adjReason, setAdjReason] = useState('')
  const [adjDelta, setAdjDelta] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)

  const { data: receipts = [] } = useQuery<ReceiptRecord[]>({
    queryKey: ['receipts', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const res = await api.get<{ data: ReceiptRecord[] }>('/receipts')
      return res.data.data
    },
  })

  const handleDownload = (r: ReceiptRecord) => {
    const content = [
      `KISANCONNECT DIGITAL WEIGHING & TRANSACTION RECEIPT`,
      `Receipt ID: ${r.receiptNumber}`,
      `Date: ${r.createdAt.slice(0, 10)}`,
      `Farmer: ${r.farmerName} (${r.farmerVillage})`,
      `Buyer: ${r.buyerName}`,
      `Crop: ${r.cropName} (${r.variety})`,
      `Agreed Qty: ${r.agreedQuantity} ${r.unit} | Weighed Qty: ${r.weighedQuantity} ${r.unit}`,
      `Rate: ₹${r.ratePerQuintal}/quintal (₹${r.ratePerKg}/kg)`,
      `Gross Amount: ₹${r.grossAmount}`,
      `Deductions (${r.deductionNote}): -₹${r.deductions}`,
      `Transport Charges: -₹${r.transportCharges}`,
      `Final Payable: ₹${r.finalPayable}`,
      `Payment Status: ${r.paymentStatus}`,
    ].join('\n')
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${r.receiptNumber}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleRecordAdjustment = async (e: React.FormEvent, receiptId: string) => {
    e.preventDefault()
    try {
      await api.post(`/receipts/${receiptId}/adjustments`, {
        reason: adjReason,
        deltaAmount: Number(adjDelta),
      })
      setAdjReason('')
      setAdjDelta('')
      setActiveId(null)
      toast.success(t('Auditable adjustment recorded!', 'समायोजन रिकॉर्ड दर्ज हो गया!'))
      await queryClient.invalidateQueries({ queryKey: ['receipts'] })
    } catch {
      toast.error(t('Could not record adjustment', 'समायोजन दर्ज नहीं हो सका'))
    }
  }

  if (!user) {
    return (
      <PreviewPage
        eyebrow={t('Digital Weighing & Receipts', 'डिजिटल तौल और पक्की रसीद')}
        title={t('Sign in to View Your Transaction Receipts', 'अपनी तौल व भुगतान रसीद देखने के लिए लॉगिन करें')}
      >
        <div className="card p-8 text-center space-y-4 max-w-md mx-auto">
          <p className="text-sm text-stone-600">
            {t('Use Demo Farmer Sunil or Buyer Amit to inspect immutable weighing receipts.', 'डेमो किसान सुनील या खरीदार अमित से रसीद देखें।')}
          </p>
          <div className="flex gap-3 justify-center">
            <Button onClick={() => demoLogin('farmer', 'seed-farmer-sunil')}>{t('Demo Farmer Sunil', 'किसान सुनील')}</Button>
            <Button variant="outline" onClick={() => demoLogin('consumer', 'seed-buyer-amit')}>{t('Demo Buyer Amit', 'खरीदार अमित')}</Button>
          </div>
        </div>
      </PreviewPage>
    )
  }

  return (
    <PreviewPage
      eyebrow={t('Digital Weighing & Receipts', 'डिजिटल तौल रसीद')}
      title={t('Immutable Transaction & Weighing Receipts', 'पक्की डिजिटल तौल और भुगतान रसीदें')}
      description={t(
        'Confirmed receipts are locked against silent edits; any correction creates an auditable adjustment entry.',
        'पुष्ट रसीदें बदली नहीं जा सकतीं — कोई भी सुधार अलग ऑडिट रिकॉर्ड के रूप में जुड़ता है।'
      )}
    >
      <div className="space-y-6">
        {receipts.length === 0 ? (
          <div className="card p-8 text-center text-stone-600">{t('No receipts found for this account.', 'इस खाते में कोई रसीद नहीं मिली।')}</div>
        ) : (
          receipts.map((r) => (
            <div key={r.id} className="card p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-stone-900">{r.receiptNumber}</h3>
                    <Badge variant={r.paymentStatus === 'paid' ? 'success' : 'warning'}>{r.paymentStatus}</Badge>
                    {r.isLocked && <Badge variant="info">🔒 {t('Immutable', 'लॉक')}</Badge>}
                  </div>
                  <p className="text-xs text-stone-500 mt-1">{t('Date:', 'तारीख:')} {r.createdAt.slice(0, 10)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=80x80&data=${encodeURIComponent(
                      `KisanConnect|${r.receiptNumber}|${r.cropName}|${r.weighedQuantity}${r.unit}|INR${r.finalPayable}|${r.paymentStatus}`
                    )}`}
                    alt={`QR for ${r.receiptNumber}`}
                    className="h-14 w-14 rounded-lg border border-stone-200 bg-white p-1"
                    loading="lazy"
                  />
                  <SpeakButton text={`रसीद ${r.receiptNumber}, फसल ${r.cropName}, तौल ${r.weighedQuantity} ${r.unit}, अंतिम देय राशि ₹${r.finalPayable}`} />
                  <Button size="sm" variant="outline" onClick={() => handleDownload(r)}>
                    ⬇️ {t('Download Receipt', 'डाउनलोड')}
                  </Button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
                <div><span className="text-stone-500">{t('Farmer:', 'किसान:')}</span><p className="font-semibold">{r.farmerName}</p><p className="text-xs text-stone-500">{r.farmerVillage}</p></div>
                <div><span className="text-stone-500">{t('Buyer:', 'खरीदार:')}</span><p className="font-semibold">{r.buyerName}</p></div>
                <div><span className="text-stone-500">{t('Crop & Variety:', 'फसल:')}</span><p className="font-semibold">{r.cropName} ({r.variety})</p></div>
                <div><span className="text-stone-500">{t('Weighed / Agreed:', 'तौल / तय मात्रा:')}</span><p className="font-semibold">{r.weighedQuantity} / {r.agreedQuantity} {r.unit}</p></div>
              </div>

              <div className="rounded-xl bg-stone-50 p-4 grid gap-2 sm:grid-cols-5 text-sm">
                <div><span className="text-xs text-stone-500">{t('Rate', 'दर')}</span><p className="font-bold">₹{r.ratePerQuintal}/qtl</p><p className="text-[11px] text-stone-500">₹{r.ratePerKg}/kg</p></div>
                <div><span className="text-xs text-stone-500">{t('Gross', 'कुल')}</span><p className="font-bold">₹{r.grossAmount.toLocaleString('en-IN')}</p></div>
                <div><span className="text-xs text-stone-500">{t('Deductions', 'कटौती')}</span><p className="font-bold text-red-700">-₹{r.deductions}</p></div>
                <div><span className="text-xs text-stone-500">{t('Transport', 'परिवहन')}</span><p className="font-bold text-red-700">-₹{r.transportCharges}</p></div>
                <div><span className="text-xs text-stone-500">{t('Final Payable', 'अंतिम देय')}</span><p className="text-lg font-bold text-primary-800">₹{r.finalPayable.toLocaleString('en-IN')}</p></div>
              </div>

              {r.adjustments.length > 0 && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs space-y-1">
                  <p className="font-bold text-amber-900">{t('Audit Adjustment History:', 'सुधार ऑडिट रिकॉर्ड:')}</p>
                  {r.adjustments.map((a) => (
                    <p key={a.id}>{a.createdAt.slice(0, 10)} · {a.actorName}: {a.reason} ({a.deltaAmount >= 0 ? '+' : ''}₹{a.deltaAmount})</p>
                  ))}
                </div>
              )}

              <div>
                {activeId === r.id ? (
                  <form onSubmit={(e) => handleRecordAdjustment(e, r.id)} className="grid gap-3 sm:grid-cols-3 items-end pt-2">
                    <Input label={t('Adjustment Reason', 'सुधार कारण')} value={adjReason} onChange={(e) => setAdjReason(e.target.value)} required />
                    <Input label={t('Delta ₹ (+ or -)', 'राशि बदलाव ₹')} type="number" value={adjDelta} onChange={(e) => setAdjDelta(e.target.value)} required />
                    <div className="flex gap-2">
                      <Button type="submit" size="sm">{t('Record Adjustment', 'दर्ज करें')}</Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => setActiveId(null)}>{t('Cancel', 'रद्द')}</Button>
                    </div>
                  </form>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setActiveId(r.id)}>
                    + {t('Add Auditable Adjustment', '+ सुधार रिकॉर्ड जोड़ें')}
                  </Button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </PreviewPage>
  )
}
