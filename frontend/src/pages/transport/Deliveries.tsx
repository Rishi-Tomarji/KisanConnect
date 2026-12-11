import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PageHeader, StatusBadge } from '@/components/DashboardParts'
import { Button, Input } from '@/components/ui'
import { api } from '@/services/api'

interface DeliveryItem {
  id: string
  bookingMode?: string
  pickupLocation: string
  destination: string
  vehicleType: string
  loadWeight: number
  loadDescription: string
  estimatedFare: number
  deliveryOtp?: string
  otpVerified?: boolean
  proofOfDelivery?: string | null
  driverRating?: number | null
  status: string
}

export default function TransportDeliveries() {
  const queryClient = useQueryClient()
  const [otpInput, setOtpInput] = useState<Record<string, string>>({})
  const [podInput, setPodInput] = useState<Record<string, string>>({})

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

  const confirmOtp = async (id: string) => {
    try {
      await api.post(`/deliveries/${id}/confirm-delivery`, {
        otp: otpInput[id] || '',
        proofOfDelivery: podInput[id] || 'Delivered & signed at destination gate',
      })
      toast.success('Delivery confirmed with OTP & proof of delivery!')
      await queryClient.invalidateQueries({ queryKey: ['deliveries'] })
    } catch {
      toast.error('Invalid OTP — verify the 4-digit OTP with the recipient')
    }
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <PageHeader title="Delivery Dispatch Board" subtitle="Accept pickups, verify Delivery OTP, and record proof of delivery" />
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
                {d.deliveryOtp && (
                  <p className="text-xs text-stone-500">Demo Reference OTP: <strong className="font-mono">{d.deliveryOtp}</strong></p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className="font-bold text-stone-900">₹{d.estimatedFare.toLocaleString('en-IN')}</span>
                {d.status === 'requested' && (
                  <Button size="sm" onClick={() => updateStatus(d.id, 'in_transit')}>Accept & Pick Up</Button>
                )}
              </div>
            </div>

            {d.status === 'in_transit' && (
              <div className="border-t border-stone-100 pt-3 grid gap-3 sm:grid-cols-3 items-end">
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
