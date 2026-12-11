import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { PageHeader, StatCard, StatusBadge } from '@/components/DashboardParts'
import { Button } from '@/components/ui'
import { useAuth } from '@/contexts/AuthContext'
import { api } from '@/services/api'

interface DeliveryItem {
  id: string
  pickupLocation: string
  destination: string
  loadDescription: string
  estimatedFare: number
  status: string
}

export default function TransportDashboard() {
  const { user } = useAuth()
  const { data: deliveries = [] } = useQuery<DeliveryItem[]>({
    queryKey: ['deliveries'],
    queryFn: async () => {
      const res = await api.get<{ data: DeliveryItem[] }>('/deliveries')
      return res.data.data
    },
  })

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      <PageHeader
        title={`GaadiConnect · ${user?.name || 'Transport Partner'}`}
        subtitle={user?.transportProfile?.companyName || 'Manage vehicles and active produce dispatches'}
        action={
          <Button asChild>
            <Link to="/transport/deliveries">View Dispatch Board</Link>
          </Button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Active Requests" value={deliveries.length} icon="truck" />
        <StatCard label="Total Deliveries" value={user?.transportProfile?.totalDeliveries || 84} icon="check-circle" />
        <StatCard label="Fleet Earnings" value={`₹${(user?.transportProfile?.earnings || 215000).toLocaleString('en-IN')}`} icon="rupee-sign" />
      </div>

      <div className="card p-6 space-y-4">
        <h2 className="font-bold text-stone-900">Recent Transport Jobs</h2>
        <div className="divide-y divide-stone-100">
          {deliveries.map((d) => (
            <div key={d.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <div>
                <p className="font-semibold text-stone-900">{d.pickupLocation} → {d.destination}</p>
                <p className="text-xs text-stone-500">{d.loadDescription}</p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={d.status} />
                <span className="font-bold text-stone-900">₹{d.estimatedFare.toLocaleString('en-IN')}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
