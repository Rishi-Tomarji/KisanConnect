import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PageHeader, StatCard } from '@/components/DashboardParts'
import { Button } from '@/components/ui'
import { api } from '@/services/api'

interface AdminStats {
  totalUsers: number
  totalProducts: number
  totalOrders: number
  totalDeliveries: number
  totalAuctions?: number
  totalGroups?: number
  totalReceipts?: number
  activeNegotiations: number
  totalRevenue: number
}

interface AuditEntry {
  id: string
  actorId: string
  action: string
  entityType: string
  entityId: string
  createdAt: string
}

export default function AdminDashboard() {
  const queryClient = useQueryClient()
  const { data: stats } = useQuery<AdminStats>({
    queryKey: ['admin-stats'],
    queryFn: async () => {
      const res = await api.get<AdminStats>('/admin/stats')
      return res.data
    },
  })

  const { data: auditLogs = [] } = useQuery<AuditEntry[]>({
    queryKey: ['admin-audit-logs'],
    queryFn: async () => {
      const res = await api.get<{ data: AuditEntry[] }>('/admin/audit-logs')
      return res.data.data
    },
  })

  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      <PageHeader
        title="Admin Operations & Audit"
        subtitle="Platform health, marketplace volume, verification, and immutable audit logs"
        action={
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              await queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
              await queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] })
              toast.success('Refreshed')
            }}
          >
            Refresh
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Users" value={stats?.totalUsers ?? 0} icon="users" />
        <StatCard label="Auctions" value={stats?.totalAuctions ?? 0} icon="package" />
        <StatCard label="Orders" value={stats?.totalOrders ?? 0} icon="shopping-cart" />
        <StatCard label="Gross Value" value={`₹${(stats?.totalRevenue ?? 0).toLocaleString('en-IN')}`} icon="rupee-sign" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Link to="/admin/users" className="card p-5 hover:border-primary-500">
          <h3 className="font-semibold text-stone-900">Manage & Verify Users</h3>
          <p className="text-xs text-stone-500 mt-1">Verify or suspend farmer, buyer, and transport accounts</p>
        </Link>
        <Link to="/admin/products" className="card p-5 hover:border-primary-500">
          <h3 className="font-semibold text-stone-900">Moderate Listings</h3>
          <p className="text-xs text-stone-500 mt-1">Review active agricultural listings</p>
        </Link>
        <Link to="/admin/orders" className="card p-5 hover:border-primary-500">
          <h3 className="font-semibold text-stone-900">Inspect Orders</h3>
          <p className="text-xs text-stone-500 mt-1">Audit order lifecycle and fulfilment</p>
        </Link>
      </div>

      <div className="card p-6 space-y-3">
        <h2 className="font-bold text-stone-900">Recent Audit Logs</h2>
        <div className="divide-y divide-stone-100 text-xs">
          {auditLogs.slice(0, 12).map((log) => (
            <div key={log.id} className="py-2.5 flex flex-wrap justify-between gap-2">
              <span><strong>{log.action}</strong> · {log.entityType} ({log.entityId})</span>
              <span className="text-stone-500">{log.actorId} · {log.createdAt.slice(0, 19).replace('T', ' ')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
