import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PageHeader, StatusBadge } from '@/components/DashboardParts'
import { Badge, Button } from '@/components/ui'
import { api } from '@/services/api'

interface AdminUser {
  id: string
  name: string
  email: string
  role: string
  village?: string
  isVerified?: boolean
  isActive?: boolean
  isDemo?: boolean
}

export default function AdminUsers() {
  const queryClient = useQueryClient()
  const { data: users = [] } = useQuery<AdminUser[]>({
    queryKey: ['admin-users'],
    queryFn: async () => {
      const res = await api.get<{ data: AdminUser[] }>('/admin/users')
      return res.data.data
    },
  })

  const handleToggle = async (id: string, kind: 'toggle' | 'verify') => {
    try {
      await api.patch(`/admin/users/${id}/${kind}`)
      toast.success('User updated')
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] })
    } catch {
      toast.error('Failed to update user')
    }
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <PageHeader title="Platform Users & Verification" subtitle="Manage verification status and active access" />
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-stone-50 border-b border-stone-200">
            <tr>
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">Location</th>
              <th className="px-4 py-3 font-semibold">Verified</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <p className="font-medium text-stone-900">{u.name} {u.isDemo && <Badge variant="info">Demo</Badge>}</p>
                  <p className="text-xs text-stone-500">{u.email}</p>
                </td>
                <td className="px-4 py-3 uppercase text-xs font-semibold">{u.role}</td>
                <td className="px-4 py-3 text-xs text-stone-600">{u.village || '-'}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={u.isVerified ? 'accepted' : 'pending'} />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={u.isActive !== false ? 'active' : 'cancelled'} />
                </td>
                <td className="px-4 py-3 flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleToggle(u.id, 'verify')}>
                    {u.isVerified ? 'Unverify' : 'Verify'}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleToggle(u.id, 'toggle')}>
                    {u.isActive !== false ? 'Suspend' : 'Activate'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
