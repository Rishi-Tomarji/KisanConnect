import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PageHeader, StatusBadge } from '@/components/DashboardParts'
import { Button, Input } from '@/components/ui'
import { api } from '@/services/api'
import { compressImageFile } from '@/utils/imageCompression'

interface DeliveryItem {
  id: string
  bookingMode?: string
  pickupLocation: string
  destination: string
  vehicleType: string
  loadWeight: number
  loadDescription: string
  estimatedFare: number
  pickupOtp?: string | null
  pickupVerified?: boolean
  deliveryOtp?: string | null
  otpVerified?: boolean
  proofOfDelivery?: string | null
  driverRating?: number | null
  status: string
}

export default function TransportDeliveries() {
  const queryClient = useQueryClient()
  const [pickupOtpInput, setPickupOtpInput] = useState<Record<string, string>>({})
  const [pickupPhoto, setPickupPhoto] = useState<Record<string, string>>({})
  const [otpInput, setOtpInput] = useState<Record<string, string>>({})
  const [podInput, setPodInput] = useState<Record<string, string>>({})
  const [deliveryPhoto, setDeliveryPhoto] = useState<Record<string, string>>({})

  const [rtOrigin, setRtOrigin] = useState('Pune APMC')
  const [rtDest, setRtDest] = useState('Lasalgaon, Nashik')
  const [rtCap, setRtCap] = useState('1000')
  const [rtRate, setRtRate] = useState('16')

  const { data: deliveries = [] } = useQuery<DeliveryItem[]>({
    queryKey: ['deliveries'],
    queryFn: async () => {
      const res = await api.get<{ data: DeliveryItem[] }>('/deliveries')
      return res.data.data
    },
  })

  const updateStatus = async (id: string, status: string) => {
    try {
      await api.patch(`/deliveries/${id}/status`, { status })
      toast.success(`Delivery updated to ${status.replace(/_/g, ' ')}`)
      await queryClient.invalidateQueries({ queryKey: ['deliveries'] })
    } catch {
      toast.error('Failed to update delivery')
    }
  }

  const handlePhotoAttach = async (
    id: string,
    file: File | undefined,
    setter: React.Dispatch<React.SetStateAction<Record<string, string>>>
  ) => {
    if (!file) return
    try {
      const compressed = await compressImageFile(file, 900, 0.72)
      setter((prev) => ({ ...prev, [id]: compressed }))
      toast.success('Photo evidence attached')
    } catch {
      toast.error('Could not process photo')
    }
  }

  const confirmPickupOtp = async (id: string) => {
    try {
      await api.post(`/deliveries/${id}/confirm-pickup`, {
        otp: pickupOtpInput[id] || '',
        pickupPhoto: pickupPhoto[id] || undefined,
        notes: 'Loaded & verified at farm gate',
      })
      toast.success('Pickup verified with OTP!')
      await queryClient.invalidateQueries({ queryKey: ['deliveries'] })
    } catch {
      toast.error('Invalid Pickup OTP')
    }
  }

  const confirmOtp = async (id: string) => {
    try {
      await api.post(`/deliveries/${id}/confirm-delivery`, {
        otp: otpInput[id] || '',
        proofOfDelivery: podInput[id] || 'Delivered & signed at destination gate',
        deliveryPhoto: deliveryPhoto[id] || undefined,
      })
      toast.success('Delivery confirmed with OTP & proof of delivery!')
      await queryClient.invalidateQueries({ queryKey: ['deliveries'] })
    } catch {
      toast.error('Invalid Delivery OTP — verify the 4-digit OTP with the recipient')
    }
  }

  const handlePublishReturnTrip = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api.post('/deliveries/return-trips', {
        vehicleType: 'Mini Truck (Tata Ace)',
        origin: rtOrigin,
        destination: rtDest,
        availableCapacityKg: Number(rtCap),
        ratePerKm: Number(rtRate),
        discountPercent: 25,
        departureDate: new Date().toISOString().slice(0, 10),
      })
      toast.success('Return trip published for farmer load pooling!')
      await queryClient.invalidateQueries({ queryKey: ['return-trips'] })
    } catch {
      toast.error('Only transport partners can publish return trips')
    }
  }

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <PageHeader
        title="Delivery Dispatch Board"
        subtitle="Verify Pickup & Delivery OTPs, attach photo proof of delivery, and publish empty return trips"
      />

      <form onSubmit={handlePublishReturnTrip} className="card p-5 grid gap-3 sm:grid-cols-5 items-end">
        <Input label="Return Origin" value={rtOrigin} onChange={(e) => setRtOrigin(e.target.value)} required />
        <Input label="Return Destination" value={rtDest} onChange={(e) => setRtDest(e.target.value)} required />
        <Input label="Spare Capacity (kg)" type="number" value={rtCap} onChange={(e) => setRtCap(e.target.value)} required />
        <Input label="Discounted ₹/km" type="number" value={rtRate} onChange={(e) => setRtRate(e.target.value)} required />
        <Button type="submit" size="sm">Publish Return Trip</Button>
      </form>

      <div className="space-y-4">
        {deliveries.map((d) => (
          <div key={d.id} className="card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-3">
                  <span className="font-bold text-stone-900">{d.pickupLocation} → {d.destination}</span>
                  <StatusBadge status={d.status} />
                </div>
                <p className="text-sm text-stone-600">{d.loadDescription} · {d.loadWeight} kg · {d.vehicleType}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-bold text-stone-900">₹{d.estimatedFare.toLocaleString('en-IN')}</span>
                {d.status === 'requested' && (
                  <Button size="sm" onClick={() => updateStatus(d.id, 'accepted')}>Accept Trip</Button>
                )}
              </div>
            </div>

            {(d.status === 'requested' || d.status === 'accepted') && (
              <div className="border-t border-stone-100 pt-3 grid gap-3 sm:grid-cols-3 items-end">
                <Input
                  label="Pickup OTP (from Farmer)"
                  placeholder="4-digit Pickup OTP"
                  value={pickupOtpInput[d.id] || ''}
                  onChange={(e) => setPickupOtpInput((prev) => ({ ...prev, [d.id]: e.target.value }))}
                />
                <div>
                  <label className="label">Loading Photo (optional)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoAttach(d.id, e.target.files?.[0], setPickupPhoto)}
                    className="input py-2 text-xs"
                  />
                </div>
                <Button size="sm" onClick={() => confirmPickupOtp(d.id)}>
                  Confirm Pickup OTP → In Transit
                </Button>
              </div>
            )}

            {d.status === 'in_transit' && (
              <div className="border-t border-stone-100 pt-3 grid gap-3 sm:grid-cols-4 items-end">
                <Input
                  label="Delivery OTP"
                  placeholder="4-digit OTP"
                  value={otpInput[d.id] || ''}
                  onChange={(e) => setOtpInput((prev) => ({ ...prev, [d.id]: e.target.value }))}
                />
                <Input
                  label="Proof of Delivery Note"
                  placeholder="Signed at Mandi Gate"
                  value={podInput[d.id] || ''}
                  onChange={(e) => setPodInput((prev) => ({ ...prev, [d.id]: e.target.value }))}
                />
                <div>
                  <label className="label">POD Photo (optional)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoAttach(d.id, e.target.files?.[0], setDeliveryPhoto)}
                    className="input py-2 text-xs"
                  />
                </div>
                <Button size="sm" variant="secondary" onClick={() => confirmOtp(d.id)}>
                  Verify OTP & Complete
                </Button>
              </div>
            )}

            {d.proofOfDelivery && (
              <p className="text-xs text-green-800 bg-green-50 rounded-lg px-3 py-2">
                ✓ Proof of Delivery: {d.proofOfDelivery} {d.driverRating ? `· Rating: ${d.driverRating}/5` : ''}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
