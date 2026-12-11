import { useQuery } from '@tanstack/react-query'
import { PageHeader, StatusBadge } from '@/components/DashboardParts'
import { api } from '@/services/api'
import type { Product } from '@/types/product'

export default function AdminProducts() {
  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ['products'],
    queryFn: async () => {
      const res = await api.get<{ data: Product[] }>('/products')
      return res.data.data
    },
  })

  return (
    <div className="container mx-auto px-4 py-8">
      <PageHeader title="All Marketplace Listings" subtitle="Moderation view across all farmers" />
      <div className="space-y-3">
        {products.map((p) => (
          <div key={p.id} className="card p-4 flex items-center justify-between">
            <div>
              <p className="font-semibold text-stone-900">{p.name}</p>
              <p className="text-xs text-stone-500">{p.farmerName} · {p.farmLocation}</p>
            </div>
            <div className="flex items-center gap-3">
              <StatusBadge status={p.status} />
              <span className="font-bold">₹{p.price}/{p.unit}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
