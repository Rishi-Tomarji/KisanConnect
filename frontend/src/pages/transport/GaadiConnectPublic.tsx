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
  loadingCharges?: number
  unloadingCharges?: number
  waitingCharges?: number
  estimatedTotal: number
  note: string
}

interface MatchedVehicle extends Vehicle {
  score: number
  matchReasonEn: string
  matchReasonHi: string
  fareEstimate: FareEstimate
}

interface ReturnTripItem {
  id: string
  providerName: string
  vehicleType: string
  origin: string
  destination: string
  availableCapacityKg: number
  ratePerKm: number
  discountPercent: number
  departureDate: string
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
  const [requireRefrigerated, setRequireRefrigerated] = useState(false)
  const [show3D, setShow3D] = useState(false)
  const [sharePath, setSharePath] = useState<string | null>(null)
  const [createdDelivery, setCreatedDelivery] = useState<{
    id: string
    pickupOtp?: string
    deliveryOtp: string
    estimatedFare: number
  } | null>(null)

  const { data: vehicles = [] } = useQuery<Vehicle[]>({
    queryKey: ['vehicles'],
    queryFn: async () => {
      const res = await api.get<{ data: Vehicle[] }>('/deliveries/vehicles')
      return res.data.data
    },
  })

  const { data: smartMatches = [] } = useQuery<MatchedVehicle[]>({
    queryKey: ['vehicle-match', pickupLocation, destination, distanceKm, loadWeight, requireRefrigerated],
    queryFn: async () => {
      const res = await api.get<{ data: MatchedVehicle[] }>('/deliveries/match', {
        pickupLocation,
        destination,
        distanceKm: Number(distanceKm || 60),
        loadWeight: Number(loadWeight || 500),
        requireRefrigerated,
      })
      return res.data.data
    },
  })

  const { data: returnTrips = [] } = useQuery<ReturnTripItem[]>({
    queryKey: ['return-trips'],
    queryFn: async () => {
      const res = await api.get<{ data: ReturnTripItem[] }>('/deliveries/return-trips')
      return res.data.data
    },
  })

  const handleShareTracking = async (deliveryId: string) => {
    try {
      const res = await api.post<{ path: string }>(`/deliveries/${deliveryId}/share-link`)
      setSharePath(res.data.path)
      toast.success(t('Shareable tracking link created!', 'ट्रैकिंग लिंक तैयार!'))
    } catch {
      toast.error('Could not generate tracking link')
    }
  }

  const handleBookReturnTrip = async (tripId: string) => {
    try {
      if (!user) {
        await demoLogin('farmer')
      }
      await api.post(`/deliveries/return-trips/${tripId}/book`, {
        loadWeightKg: Math.min(500, Number(loadWeight || 300)),
        loadDescription,
        pickupPoint: pickupLocation,
      })
      toast.success(t('Pooled onto discounted return trip!', 'वापसी ट्रिप में लोड बुक हो गया!'))
      await queryClient.invalidateQueries({ queryKey: ['return-trips'] })
    } catch {
      toast.error(t('Could not book return pool capacity', 'क्षमता बुक नहीं हो सकी'))
    }
  }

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
      const res = await api.post<{ id: string; pickupOtp?: string; deliveryOtp: string; estimatedFare: number }>('/deliveries', {
        bookingMode,
        pickupLocation,
        destination,
        vehicleType,
        distanceKm: Number(distanceKm),
        loadWeight: Number(loadWeight),
        loadDescription,
      })
      setCreatedDelivery(res.data)
      setSharePath(null)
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-stone-900">
              {t('Smart Matched Fleet (Tractor, Pickup, Mini/Heavy Truck, Reefer)', 'लोड के अनुसार अनुशंसित वाहन')}
            </h2>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700">
                <input
                  type="checkbox"
                  checked={requireRefrigerated}
                  onChange={(e) => setRequireRefrigerated(e.target.checked)}
                />
                ❄️ {t('Cold Chain Only', 'केवल कोल्ड वैन')}
              </label>
              <Button type="button" size="sm" variant="outline" onClick={() => setShow3D((v) => !v)}>
                🧊 {show3D ? t('Hide 3D', '3D छिपाएं') : t('3D Load View', '3D लोड देखें')}
              </Button>
            </div>
          </div>
          {show3D && (
            <Suspense fallback={<div className="card p-6 text-xs text-stone-500">Loading 3D vehicle viewer...</div>}>
              <Kisan3DViewer
                initialMode="vehicle"
                vehicleLabel={vehicleType}
                capacityKg={vehicles.find((v) => v.vehicleType === vehicleType)?.capacityKg || 1500}
                loadKg={Number(loadWeight || 800)}
              />
            </Suspense>
          )}
          {(smartMatches.length ? smartMatches : vehicles).map((v) => {
            const matchObj = 'matchReasonEn' in v ? (v as MatchedVehicle) : null
            return (
              <div key={v.id} className="card p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                    <Icon name="truck" className="h-6 w-6" />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-stone-900">{v.vehicleType}</h3>
                      {v.vehicleCategory && <Badge variant="info">{v.vehicleCategory}</Badge>}
                    </div>
                    <p className="text-xs text-stone-500">
                      {v.providerName} · {v.registrationNumber} · {v.baseLocation}
                    </p>
                    <p className="text-xs text-stone-700 mt-1">
                      {t('Max Load:', 'क्षमता:')} {v.capacityKg} kg · Base ₹{v.baseFare || 450} + ₹{v.ratePerKm}/km
                    </p>
                    {matchObj && (
                      <p className="text-[11px] font-medium text-emerald-700 mt-0.5">
                        ✓ {matchObj.matchReasonEn} · Est ₹{matchObj.fareEstimate.estimatedTotal.toLocaleString('en-IN')}
                      </p>
                    )}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant={vehicleType === v.vehicleType ? 'primary' : 'outline'}
                  onClick={() => setVehicleType(v.vehicleType)}
                >
                  {vehicleType === v.vehicleType ? t('Selected', 'चयनित') : t('Select', 'चुनें')}
                </Button>
              </div>
            )
          })}

          {/* Return-Trip Empty Vehicle Load Pooling */}
          {returnTrips.length > 0 && (
            <div className="card p-5 space-y-3 border-emerald-200 bg-emerald-50/40">
              <h3 className="font-bold text-stone-900">
                🔄 {t('Discounted Return Trips & Load Pooling', 'वापसी ट्रिप शेयरिंग (कम किराया)')}
              </h3>
              {returnTrips.map((rt) => (
                <div key={rt.id} className="rounded-xl bg-white p-3.5 border border-stone-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-bold text-stone-900">{rt.origin} → {rt.destination}</p>
                    <p className="text-stone-600">
                      {rt.vehicleType} · {rt.availableCapacityKg} kg space · ₹{rt.ratePerKm}/km ({rt.discountPercent}% off) · {rt.departureDate}
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => handleBookReturnTrip(rt.id)}>
                    {t('Pool Load', 'लोड जोड़ें')}
                  </Button>
                </div>
              ))}
            </div>
          )}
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
              <p className="font-bold text-primary-900">{t('Transparent Fare Breakdown (Estimate Only)', 'किराया विवरण (केवल अनुमान)')}</p>
              <p>{t('Base Fare:', 'न्यूनतम शुल्क:')} ₹{fare.baseFare} · {t('Distance:', 'दूरी:')} ₹{fare.distanceCharge} ({fare.distanceKm} km × ₹{fare.ratePerKm}/km)</p>
              <p>
                {t('Loading:', 'लोडिंग:')} ₹{fare.loadingCharges ?? 200} · {t('Unloading:', 'अनलोडिंग:')} ₹{fare.unloadingCharges ?? 200}
                {fare.weightSurcharge > 0 ? ` · ${t('Heavy Load:', 'अतिरिक्त वजन:')} ₹${fare.weightSurcharge}` : ''}
              </p>
              <p className="text-sm font-bold text-stone-900 pt-1">{t('Estimated Total:', 'अनुमानित कुल किराया:')} ₹{fare.estimatedTotal.toLocaleString('en-IN')}</p>
              <p className="text-[11px] text-stone-600">{fare.note}</p>
            </div>
          )}

          <Button type="submit" fullWidth loading={submitting}>
            {t('Book GaadiConnect Pickup', 'गाड़ी बुक करें')}
          </Button>

          {createdDelivery && (
            <div className="rounded-xl bg-green-50 border border-green-300 p-4 text-sm text-green-900 space-y-2">
              <p className="font-bold">{t('Booking Confirmed! Share OTPs safely at handover:', 'बुकिंग पक्की! पिकअप व डिलीवरी OTP सुरक्षित रखें:')}</p>
              <div className="grid grid-cols-2 gap-2 font-mono text-sm font-bold">
                {createdDelivery.pickupOtp && (
                  <span className="rounded-lg bg-white/80 dark:bg-stone-900 px-2.5 py-1.5">
                    Pickup OTP: {createdDelivery.pickupOtp}
                  </span>
                )}
                <span className="rounded-lg bg-white/80 dark:bg-stone-900 px-2.5 py-1.5">
                  Delivery OTP: {createdDelivery.deliveryOtp}
                </span>
              </div>
              <Button type="button" size="sm" variant="outline" onClick={() => handleShareTracking(createdDelivery.id)}>
                🔗 {t('Create Shareable Tracking Link', 'ट्रैकिंग लिंक बनाएं')}
              </Button>
              {sharePath && (
                <p className="text-xs break-all">
                  Tracking URL: <a className="underline font-semibold" href={`#${sharePath}`}>{sharePath}</a> (Route: <code>{sharePath}</code>)
                </p>
              )}
            </div>
          )}
        </form>
      </div>
    </PreviewPage>
  )
}
