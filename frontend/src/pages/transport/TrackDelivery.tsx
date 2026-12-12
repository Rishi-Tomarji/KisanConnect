import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { PreviewPage } from '@/components/preview-page'
import { Badge, LoadingScreen } from '@/components/ui'
import { api } from '@/services/api'

interface TrackingInfo {
  bookingRef: string
  status: string
  pickupLocation: string
  destination: string
  vehicleType: string
  pickupVerified: boolean
  otpVerified: boolean
  estimatedArrival: string
  updatedAt: string
}

export default function TrackDelivery() {
  const { token } = useParams<{ token: string }>()

  const { data, isLoading, isError } = useQuery<TrackingInfo>({
    queryKey: ['public-track', token],
    enabled: !!token,
    queryFn: async () => {
      const res = await api.get<TrackingInfo>(`/deliveries/track/${token}`)
      return res.data
    },
    refetchInterval: 15000,
  })

  if (isLoading) return <LoadingScreen />

  return (
    <PreviewPage
      eyebrow="GaadiConnect Shareable Tracking"
      title="Shipment Status Verification"
      description="Privacy-safe delivery status tracking without exposing personal contact numbers or raw live coordinates."
    >
      {isError || !data ? (
        <div className="card p-8 text-center space-y-3 max-w-lg mx-auto">
          <p className="font-bold text-stone-900 dark:text-stone-100">Tracking link expired or revoked</p>
          <p className="text-xs text-stone-500">Ask the booking owner for a fresh GaadiConnect share link.</p>
          <Link to="/transport" className="btn-primary inline-flex">Go to GaadiConnect</Link>
        </div>
      ) : (
        <div className="card p-6 max-w-xl mx-auto space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-stone-500">Booking Reference</p>
              <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">{data.bookingRef}</h2>
            </div>
            <Badge variant={data.otpVerified ? 'success' : 'info'}>{data.status.replace(/_/g, ' ').toUpperCase()}</Badge>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 text-sm bg-stone-50 dark:bg-stone-900/50 rounded-xl p-4">
            <div>
              <p className="text-xs text-stone-500">Pickup</p>
              <p className="font-semibold text-stone-900 dark:text-stone-100">{data.pickupLocation}</p>
            </div>
            <div>
              <p className="text-xs text-stone-500">Destination</p>
              <p className="font-semibold text-stone-900 dark:text-stone-100">{data.destination}</p>
            </div>
            <div>
              <p className="text-xs text-stone-500">Vehicle</p>
              <p className="font-semibold">{data.vehicleType}</p>
            </div>
            <div>
              <p className="text-xs text-stone-500">Estimated Arrival</p>
              <p className="font-semibold">{data.estimatedArrival}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            <Badge variant={data.pickupVerified ? 'success' : 'default'}>
              {data.pickupVerified ? '✓ Pickup OTP Verified' : 'Pending Pickup OTP'}
            </Badge>
            <Badge variant={data.otpVerified ? 'success' : 'default'}>
              {data.otpVerified ? '✓ Delivery OTP Verified' : 'Pending Delivery OTP'}
            </Badge>
            <span className="ml-auto text-stone-500">Last updated: {data.updatedAt.slice(0, 16).replace('T', ' ')}</span>
          </div>
        </div>
      )}
    </PreviewPage>
  )
}
