import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PageHeader, StatCard, StatusBadge } from './DashboardParts'
import { Button, Input, LoadingSpinner } from './ui'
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
  const { user, saveProfile, changePassword } = useAuth()
  const [name, setName] = useState(user?.name || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [village, setVillage] = useState(user?.village || '')
  const [district, setDistrict] = useState(user?.district || '')
  const [stateName, setStateName] = useState(user?.state || '')
  const [preferredLanguage, setPreferredLanguage] = useState<'hi' | 'en'>(user?.preferredLanguage || 'hi')
  const [savingProfile, setSavingProfile] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [savingPw, setSavingPw] = useState(false)

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      await saveProfile({
        name,
        phone: phone || undefined,
        village: village || undefined,
        district: district || undefined,
        state: stateName || undefined,
        preferredLanguage,
      })
      toast.success('Profile updated')
    } catch {
      toast.error('Failed to update profile')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 8) {
      toast.error('New password must be at least 8 characters')
      return
    }
    setSavingPw(true)
    try {
      await changePassword(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      toast.success('Password updated successfully')
    } catch {
      toast.error('Current password is incorrect')
    } finally {
      setSavingPw(false)
    }
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl space-y-6">
      <PageHeader title={title} subtitle="Account, village location, and security settings" />

      <div className="card p-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-3 text-sm">
          <div>
            <p className="text-stone-500">Email</p>
            <p className="font-semibold text-stone-900 dark:text-stone-100">{user?.email}</p>
          </div>
          <div>
            <p className="text-stone-500">Role</p>
            <p className="font-semibold uppercase text-primary-800 dark:text-primary-400">{user?.role}</p>
          </div>
          <div>
            <p className="text-stone-500">Verification</p>
            <StatusBadge status={user?.isVerified ? 'accepted' : 'pending'} />
          </div>
        </div>
      </div>

      <form onSubmit={handleSaveProfile} className="card p-6 space-y-4">
        <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">Edit Profile Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
          <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Input label="Village / Town" value={village} onChange={(e) => setVillage(e.target.value)} />
          <Input label="District" value={district} onChange={(e) => setDistrict(e.target.value)} />
          <Input label="State" value={stateName} onChange={(e) => setStateName(e.target.value)} />
          <div>
            <label className="label">Preferred Language</label>
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as 'hi' | 'en')}
              className="input"
            >
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>
        <Button type="submit" loading={savingProfile}>Save Profile</Button>
      </form>

      <form onSubmit={handleChangePassword} className="card p-6 space-y-4">
        <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">Change Password</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Current Password"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
          <Input
            label="New Password (min 8 chars)"
            type="password"
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
        </div>
        <Button type="submit" variant="secondary" loading={savingPw}>Update Password</Button>
      </form>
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
