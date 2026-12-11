import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PageHeader, StatCard, StatusBadge } from './DashboardParts'
import { Button, LoadingSpinner } from './ui'
import { useAuth } from '@/contexts/AuthContext'
import { api } from '@/services/api'

export interface OrderRecord {
  id: string
  orderNumber: string
  buyerName: string
  farmerName: string
  totalAmount: number
  deliveryAddress: string
  paymentMethod: string
  status: string
  createdAt: string
  items: { productName: string; quantity: number; unit: string; subtotal: number }[]
}

export function OrdersListView({
  title,
  subtitle,
  allowStatusChange = false,
}: {
  title: string
  subtitle: string
  allowStatusChange?: boolean
}) {
  const queryClient = useQueryClient()
  const { data: orders = [], isLoading } = useQuery<OrderRecord[]>({
    queryKey: ['orders'],
    queryFn: async () => {
      const res = await api.get<{ data: OrderRecord[] }>('/orders')
      return res.data.data
    },
  })

  const handleAdvanceStatus = async (orderId: string, nextStatus: string) => {
    try {
      await api.patch(`/orders/${orderId}/status`, { status: nextStatus })
      toast.success(`Order updated to ${nextStatus.replace(/_/g, ' ')}`)
      await queryClient.invalidateQueries({ queryKey: ['orders'] })
    } catch {
      toast.error('Failed to update order status')
    }
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <PageHeader title={title} subtitle={subtitle} />
      {isLoading ? (
        <div className="py-12 flex justify-center"><LoadingSpinner /></div>
      ) : orders.length === 0 ? (
        <div className="card p-10 text-center text-stone-600">No orders yet.</div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="card p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-3">
                  <span className="font-bold text-stone-900">{order.orderNumber}</span>
                  <StatusBadge status={order.status} />
                </div>
                <p className="text-sm text-stone-700">
                  {order.items.map((i) => `${i.productName} (${i.quantity} ${i.unit})`).join(', ')}
                </p>
                <p className="text-xs text-stone-500">
                  Buyer: {order.buyerName} · Farmer: {order.farmerName} · {order.deliveryAddress}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-lg font-bold text-stone-900">
                  ₹{order.totalAmount.toLocaleString('en-IN')}
                </span>
                {allowStatusChange && order.status === 'confirmed' && (
                  <Button size="sm" onClick={() => handleAdvanceStatus(order.id, 'out_for_delivery')}>
                    Dispatch
                  </Button>
                )}
                {allowStatusChange && order.status === 'out_for_delivery' && (
                  <Button size="sm" variant="secondary" onClick={() => handleAdvanceStatus(order.id, 'delivered')}>
                    Mark Delivered
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function ProfileView({ title }: { title: string }) {
  const { user } = useAuth()
  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <PageHeader title={title} subtitle="Account and verification details" />
      <div className="card p-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 text-sm">
          <div>
            <p className="text-stone-500">Full Name</p>
            <p className="font-semibold text-stone-900">{user?.name}</p>
          </div>
          <div>
            <p className="text-stone-500">Email</p>
            <p className="font-semibold text-stone-900">{user?.email}</p>
          </div>
          <div>
            <p className="text-stone-500">Role</p>
            <p className="font-semibold uppercase text-primary-800">{user?.role}</p>
          </div>
          <div>
            <p className="text-stone-500">Verification</p>
            <StatusBadge status={user?.isVerified ? 'accepted' : 'pending'} />
          </div>
        </div>
      </div>
    </div>
  )
}

export function EarningsView({
  title,
  total,
  completedCount,
}: {
  title: string
  total: number
  completedCount: number
}) {
  return (
    <div className="container mx-auto px-4 py-8">
      <PageHeader title={title} subtitle="Payouts and settlement summary" />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total Earnings" value={`₹${total.toLocaleString('en-IN')}`} icon="rupee-sign" />
        <StatCard label="Settled Orders" value={completedCount} icon="check-circle" />
        <StatCard label="Pending Payout" value="₹0" hint="Next settlement: Friday" icon="chart" />
      </div>
    </div>
  )
}
