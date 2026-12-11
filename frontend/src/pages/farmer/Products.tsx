import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { PageHeader, StatusBadge } from '@/components/DashboardParts'
import { Button } from '@/components/ui'
import { useAuth } from '@/contexts/AuthContext'
import { api } from '@/services/api'
import type { Product } from '@/types/product'

export default function FarmerProducts() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ['farmer-products', user?.id],
    queryFn: async () => {
      const res = await api.get<{ data: Product[] }>('/products', { farmerId: user?.id })
      return res.data.data
    },
  })

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/products/${id}`)
      toast.success('Listing removed')
      await queryClient.invalidateQueries({ queryKey: ['farmer-products'] })
      await queryClient.invalidateQueries({ queryKey: ['products'] })
    } catch {
      toast.error('Failed to remove listing')
    }
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <PageHeader
        title="My Produce Listings"
        subtitle="Manage inventory, prices, and stock levels"
        action={
          <Button asChild>
            <Link to="/farmer/products/add">+ Add New Product</Link>
          </Button>
        }
      />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => (
          <div key={p.id} className="card p-4 flex flex-col justify-between gap-3">
            <div className="flex gap-3">
              <img src={p.images[0]} alt={p.name} className="h-20 w-20 rounded-xl object-cover bg-stone-100" />
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-stone-900 truncate">{p.name}</h3>
                  <StatusBadge status={p.status} />
                </div>
                <p className="text-xs text-stone-500 mt-1">{p.farmLocation}</p>
                <p className="text-sm font-bold text-primary-800 mt-2">
                  ₹{p.price}/{p.unit} · {p.availableQuantity} {p.unit}
                </p>
              </div>
            </div>
            <div className="flex gap-2 border-t border-stone-100 pt-3">
              <Button asChild variant="outline" size="sm" className="flex-1">
                <Link to={`/farmer/products/edit/${p.id}`}>Edit</Link>
              </Button>
              <Button variant="destructive" size="sm" onClick={() => handleDelete(p.id)}>
                Delete
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
