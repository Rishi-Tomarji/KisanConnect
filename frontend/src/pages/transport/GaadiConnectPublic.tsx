import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PreviewPage } from '@/components/preview-page'
import { Badge, Button, Input } from '@/components/ui'
import { Icon } from '@/components/icon'
import { useAuth } from '@/contexts/AuthContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { api } from '@/services/api'

interface Vehicle {
  id: string
  providerName: string
  vehicleCategory?: string
  vehicleType: string
  registrationNumber: string
  capacityKg: number
  baseFare?: number
  ratePerKm: number
  baseLocation: string
  isAvailable: boolean
  isDemo?: boolean
}

interface FareEstimate {
  baseFare: number
  ratePerKm: number
  distanceKm: number
  distanceCharge: number
  weightSurcharge: number
  estimatedTotal: number
  note: string
}

export default function GaadiConnectPublic() {
  const { user, demoLogin } = useAuth()
  const { t } = useLanguage()
  const queryClient = useQueryClient()

  const [bookingMode, setBookingMode] = useState<'farmer_delivery' | 'buyer_pickup'>('farmer_delivery')
  const [pickupLocation, setPickupLocation] = useState('Demo Village: Pimpalgaon Baswant, Nashik')
  const [destination, setDestination] = useState('Pune Market Yard (Demo), Pune')
  const [vehicleType, setVehicleType] = useState('Mini Truck (Tata Ace)')
  const [distanceKm, setDistanceKm] = useState('120')
  const [loadWeight, setLoadWeight] = useState('800')
  const [loadDescription, setLoadDescription] = useState('Nashik Red Onion (8 quintals)')
  const [submitting, setSubmitting] = useState(false)
  const [createdDelivery, setCreatedDelivery] = useState<{ id: string; deliveryOtp: string; estimatedFare: number } | null>(null)

  const { data: vehicles = [] } = useQuery<Vehicle[]>({
    queryKey: ['vehicles'],
    queryFn: async () => {
      const res = await api.get<{ data: Vehicle[] }>('/deliveries/vehicles')
      return res.data.data
    },
  })

  const { data: fare } = useQuery<FareEstimate>({
    queryKey: ['fare-estimate', vehicleType, distanceKm, loadWeight],
    queryFn: async () => {
      const res = await api.get<FareEstimate>('/deliveries/estimate-fare', {
        vehicleType,
        distanceKm: Number(distanceKm || 45),
        loadWeight: Number(loadWeight || 500),
      })
      return res.data
    },
  })

  const handleRequestDelivery = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      if (!user) {
        await demoLogin(bookingMode === 'farmer_delivery' ? 'farmer' : 'consumer')
        toast.success(t('Signed into demo account to book transport', 'बुकिंग के लिए डेमो खाते से लॉगिन हुआ'))
      }
      const res = await api.post<{ id: string; deliveryOtp: string; estimatedFare: number }>('/deliveries', {
        bookingMode,
        pickupLocation,
        destination,
        vehicleType,
        distanceKm: Number(distanceKm),
        loadWeight: Number(loadWeight),
        loadDescription,
      })
      setCreatedDelivery(res.data)
      toast.success(t('GaadiConnect booking requested!', 'गाड़ी कनेक्ट बुकिंग हो गई!'))
      await queryClient.invalidateQueries({ queryKey: ['deliveries'] })
    } catch {
      toast.error(t('Could not submit delivery request', 'बुकिंग अनुरोध विफल रहा'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PreviewPage
      eyebrow={t('GaadiConnect Transport', 'गाड़ी कनेक्ट · कृषि परिवहन')}
      title={t('Farm-to-Market Transport with Transparent Fare & Delivery OTP', 'खेत से मंडी तक किराया अनुमान और ओटीपी सुरक्षा के साथ वाहन')}
      description={t(
        'Supports farmer delivery, buyer pickup, and independent vehicle drivers. Estimates and fleet below are clearly labelled demo values (no fake live GPS).',
        'किसान डिलीवरी, खरीदार पिकअप और वाहन चालकों के लिए — नीचे दिखाए वाहन और किराया अनुमानित डेमो डेटा हैं।'
      )}
    >
      <div className="grid gap-8 lg:grid-cols-[1.1fr_.9fr]">
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-stone-900">
            {t('Available Demo Fleet & Categories', 'उपलब्ध वाहन श्रेणियां (डेमो डेटा)')}
          </h2>
          {vehicles.map((v) => (
            <div key={v.id} className="card p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                  <Icon name="truck" className="h-6 w-6" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-stone-900">{v.vehicleType}</h3>
                    {v.vehicleCategory && <Badge variant="info">{v.vehicleCategory}</Badge>}
                  </div>
                  <p className="text-xs text-stone-500">
                    {v.providerName} · {v.registrationNumber} · {v.baseLocation}
                  </p>
                  <p className="text-xs text-stone-700 mt-1">
                    {t('Max Load:', 'क्षमता:')} {v.capacityKg} kg · Base ₹{v.baseFare || 450} + ₹{v.ratePerKm}/km
                  </p>
                </div>
              </div>
              <Badge variant="success">{t('Demo Available', 'उपलब्ध')}</Badge>
            </div>
          ))}
        </div>

        <form onSubmit={handleRequestDelivery} className="card p-6 space-y-4 h-fit">
          <h2 className="text-lg font-bold text-stone-900">{t('Request Agricultural Transport', 'गाड़ी बुक करें')}</h2>

          <div>
            <label className="label">{t('Booking Mode', 'बुकिंग प्रकार')}</label>
            <select
              value={bookingMode}
              onChange={(e) => setBookingMode(e.target.value as 'farmer_delivery' | 'buyer_pickup')}
              className="input"
            >
              <option value="farmer_delivery">{t('Farmer Delivery (Farm → Mandi/Buyer)', 'किसान डिलीवरी (खेत → मंडी/खरीदार)')}</option>
              <option value="buyer_pickup">{t('Buyer Pickup (Farm Gate → Warehouse)', 'खरीदार पिकअप (खेत → गोदाम)')}</option>
            </select>
          </div>

          <Input label={t('Pickup Address', 'पिकअप पता')} value={pickupLocation} onChange={(e) => setPickupLocation(e.target.value)} required />
          <Input label={t('Delivery Address', 'डिलीवरी पता')} value={destination} onChange={(e) => setDestination(e.target.value)} required />

          <div>
            <label className="label">{t('Vehicle Category', 'वाहन चुनें')}</label>
            <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value)} className="input">
              {vehicles.map((v) => (
                <option key={v.id} value={v.vehicleType}>
                  {v.vehicleType} (max {v.capacityKg} kg)
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input label={t('Est. Distance (km)', 'दूरी (किमी)')} type="number" min={5} value={distanceKm} onChange={(e) => setDistanceKm(e.target.value)} required />
            <Input label={t('Load Weight (kg)', 'वजन (किलो)')} type="number" min={50} value={loadWeight} onChange={(e) => setLoadWeight(e.target.value)} required />
          </div>
          <Input label={t('Cargo Description', 'फसल विवरण')} value={loadDescription} onChange={(e) => setLoadDescription(e.target.value)} required />

          {fare && (
            <div className="rounded-xl bg-primary-50 border border-primary-200 p-4 text-xs space-y-1">
              <p className="font-bold text-primary-900">{t('Transparent Fare Estimate', 'किराया विवरण')}</p>
              <p>{t('Base Fare:', 'न्यूनतम शुल्क:')} ₹{fare.baseFare} · {t('Distance:', 'दूरी:')} ₹{fare.distanceCharge} ({fare.distanceKm} km × ₹{fare.ratePerKm}/km)</p>
              {fare.weightSurcharge > 0 && <p>{t('Heavy Load Surcharge:', 'अतिरिक्त वजन शुल्क:')} ₹{fare.weightSurcharge}</p>}
              <p className="text-sm font-bold text-stone-900 pt-1">{t('Estimated Total:', 'अनुमानित कुल किराया:')} ₹{fare.estimatedTotal.toLocaleString('en-IN')}</p>
              <p className="text-[11px] text-stone-600">{fare.note}</p>
            </div>
          )}

          <Button type="submit" fullWidth loading={submitting}>
            {t('Book GaadiConnect Pickup', 'गाड़ी बुक करें')}
          </Button>

          {createdDelivery && (
            <div className="rounded-xl bg-green-50 border border-green-300 p-4 text-sm text-green-900 space-y-1">
              <p className="font-bold">{t('Booking Confirmed! Share Delivery OTP at unloading:', 'बुकिंग पक्की! अनलोडिंग के समय यह OTP दें:')}</p>
              <p className="text-xl font-mono font-bold tracking-widest">OTP: {createdDelivery.deliveryOtp}</p>
            </div>
          )}
        </form>
      </div>
    </PreviewPage>
  )
}
