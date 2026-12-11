import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { ListingCard } from '@/components/listing-card'
import { PreviewPage } from '@/components/preview-page'
import { Badge, Button, Modal, SkeletonCard } from '@/components/ui'
import { useCart } from '@/contexts/CartContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { api } from '@/services/api'
import type { CatalogueItem, Category, Product } from '@/types/product'

export default function Marketplace() {
  const [urlParams] = useSearchParams()
  const navigate = useNavigate()
  const { addItem } = useCart()
  const { lang, t } = useLanguage()

  const initialQuery = [urlParams.get('search'), urlParams.get('location')].filter(Boolean).join(' ')
  const [search, setSearch] = useState(initialQuery)
  const [categoryId, setCategoryId] = useState('')
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'distance_asc'>('newest')
  const [buyerDistrict, setBuyerDistrict] = useState('Pune')
  const [isOrganic, setIsOrganic] = useState(false)
  const [verifiedOnly, setVerifiedOnly] = useState(false)
  const [showCatalogue, setShowCatalogue] = useState(false)
  const [compareName, setCompareName] = useState<string | null>(null)

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: async () => {
      const res = await api.get<{ data: Category[] }>('/products/categories')
      return res.data.data
    },
  })

  const { data: catalogue = [] } = useQuery<CatalogueItem[]>({
    queryKey: ['catalogue', search, categoryId],
    queryFn: async () => {
      const res = await api.get<{ data: CatalogueItem[] }>('/products/catalogue', {
        search: search || undefined,
        categoryId: categoryId || undefined,
      })
      return res.data.data
    },
  })

  const { data: products = [], isLoading } = useQuery<Product[]>({
    queryKey: ['products', search, categoryId, sortBy, buyerDistrict, isOrganic, verifiedOnly],
    queryFn: async () => {
      const res = await api.get<{ data: Product[] }>('/products', {
        search: search || undefined,
        categoryId: categoryId || undefined,
        sortBy,
        buyerDistrict,
        isOrganic: isOrganic || undefined,
        verifiedOnly: verifiedOnly || undefined,
      })
      return res.data.data
    },
  })

  const { data: compareList = [] } = useQuery<Product[]>({
    queryKey: ['compare-products', compareName, buyerDistrict],
    enabled: !!compareName,
    queryFn: async () => {
      const res = await api.get<{ data: Product[] }>('/products/compare', {
        name: compareName,
        buyerDistrict,
      })
      return res.data.data
    },
  })

  return (
    <PreviewPage
      eyebrow={t('KisanConnect Marketplace', 'किसान कनेक्ट बाज़ार')}
      title={t('Fresh Vegetables, Grains & Pulses Direct from Farmers', 'सब्ज़ियां, अनाज और दालें — सीधे किसानों से खरीदें')}
      description={t(
        'Search in Hindi or English, compare multiple farmers, check mandi reference prices, and negotiate directly.',
        'हिंदी या अंग्रेजी में खोजें, कई किसानों के भाव की तुलना करें, मंडी संदर्भ भाव देखें और सीधे सौदा करें।'
      )}
    >
      {/* Filters & Search */}
      <div className="card p-4 mb-6 space-y-4">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="md:col-span-2">
            <label className="label">{t('Search crop (Hindi / English) or village', 'फसल (हिंदी / English) या गांव खोजें')}</label>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('Try आलू, Potato, अरहर दाल, Onion, Nashik...', 'जैसे आलू, Potato, प्याज, अरहर दाल, गेहूं...')}
              className="input"
            />
          </div>
          <div>
            <label className="label">{t('Category', 'श्रेणी')}</label>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="input">
              <option value="">{t('All Categories', 'सभी श्रेणियां')}</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {lang === 'hi' && cat.nameHi ? `${cat.nameHi} (${cat.name})` : cat.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">{t('Sort By', 'क्रमबद्ध करें')}</label>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)} className="input">
              <option value="newest">{t('Newest Listings', 'नवीनतम')}</option>
              <option value="price_asc">{t('Price: Low to High', 'भाव: कम से अधिक')}</option>
              <option value="price_desc">{t('Price: High to Low', 'भाव: अधिक से कम')}</option>
              <option value="distance_asc">{t('Nearest Distance', 'सबसे नज़दीक')}</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1 border-t border-stone-100">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-stone-600">{t('Your District:', 'आपका जिला:')}</span>
              <select value={buyerDistrict} onChange={(e) => setBuyerDistrict(e.target.value)} className="input py-1.5 px-2.5 text-xs w-auto">
                {['Pune', 'Nashik', 'Mumbai', 'Kolar', 'Bengaluru', 'Agra', 'Sehore', 'Indore'].map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
              <input type="checkbox" checked={isOrganic} onChange={(e) => setIsOrganic(e.target.checked)} />
              {t('Organic only', 'केवल जैविक')}
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
              <input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} />
              {t('Verified farms', 'सत्यापित किसान')}
            </label>
          </div>

          <Button type="button" size="sm" variant="outline" onClick={() => setShowCatalogue((v) => !v)}>
            📋 {showCatalogue ? t('Hide Crop Catalogue', 'कैटलॉग छिपाएं') : t(`View Full Catalogue (${catalogue.length})`, `पूरा फसल कैटलॉग देखें (${catalogue.length})`)}
          </Button>
        </div>
      </div>

      {/* Reference Catalogue Drawer */}
      {showCatalogue && (
        <div className="card p-5 mb-8 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-stone-900">
                {t('Indian Vegetables, Grains & Pulses Reference Catalogue', 'सब्ज़ियां, अनाज और दालें — संदर्भ मूल्य सूची')}
              </h2>
              <p className="text-xs text-stone-500">
                {t('Indicative sample reference prices (1 quintal = 100 kg). Click any crop to filter listings.', 'प्रारंभिक सांकेतिक संदर्भ भाव (1 क्विंटल = 100 किलो)। खोजने के लिए किसी भी फसल पर क्लिक करें।')}
              </p>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 max-h-80 overflow-y-auto pr-1">
            {catalogue.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSearch(c.name)}
                className="rounded-xl border border-stone-200 p-2.5 text-left hover:border-primary-500 bg-stone-50 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-stone-900">{c.nameHi} · {c.name}</span>
                  <Badge variant="default">{c.defaultUnit}</Badge>
                </div>
                <p className="text-xs font-bold text-primary-800 mt-1">{c.referenceDisplay}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Listings Grid */}
      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <SkeletonCard key={n} />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="card p-12 text-center text-stone-600">
          {t('No produce listings match your filters.', 'कोई फसल नहीं मिली।')}
        </div>
      ) : (
        <>
          <p className="text-sm text-stone-500 mb-4">{t(`Showing ${products.length} listings`, `${products.length} फसलें उपलब्ध`)}</p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((p) => (
              <ListingCard
                key={p.id}
                listing={{
                  id: p.id,
                  name: p.name,
                  nameHi: p.nameHi,
                  farmerName: p.farmerName,
                  grade: p.grade,
                  location: p.farmLocation,
                  price: p.price,
                  pricePerKg: p.farmerSellingPrice?.pricePerKg,
                  quantity: `${p.availableQuantity} ${p.unit}`,
                  unit: p.unit,
                  harvestDate: p.harvestDate,
                  deliveryOption: p.deliveryOption,
                  distanceKm: p.distanceKm,
                  mandiReferencePrice: p.mandiReferencePrice,
                  image: p.images[0],
                  verified: p.farmerVerified,
                  organic: p.isOrganic,
                }}
                onAddToCart={() => {
                  addItem({
                    productId: p.id,
                    name: p.name,
                    price: p.price,
                    unit: p.unit,
                    image: p.images[0],
                    farmerName: p.farmerName,
                    farmLocation: p.farmLocation,
                  })
                  toast.success(t(`Added ${p.name} to cart`, `${p.name} कार्ट में जोड़ा गया`))
                }}
                onNegotiate={() => navigate(`/marketplace/${p.id}`)}
                onCompare={() => setCompareName(p.name)}
              />
            ))}
          </div>
        </>
      )}

      {/* Compare Multiple Farmers Modal */}
      <Modal
        isOpen={!!compareName}
        onClose={() => setCompareName(null)}
        title={`${t('Compare Farmers Selling', 'किसानों की तुलना:')} ${compareName || ''}`}
        size="xl"
      >
        {compareList.length === 0 ? (
          <p className="text-sm text-stone-500">{t('No listings to compare.', 'तुलना के लिए कोई सूची नहीं मिली।')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-stone-50 border-b border-stone-200">
                <tr>
                  <th className="p-2.5">{t('Farmer', 'किसान')}</th>
                  <th className="p-2.5">{t('Location / Dist.', 'स्थान / दूरी')}</th>
                  <th className="p-2.5">{t('Grade', 'ग्रेड')}</th>
                  <th className="p-2.5">{t('Available', 'मात्रा')}</th>
                  <th className="p-2.5">{t('Asking Price', 'किसान भाव')}</th>
                  <th className="p-2.5">{t('Action', 'खोलें')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {compareList.map((item) => (
                  <tr key={item.id}>
                    <td className="p-2.5 font-semibold">{item.farmerName}</td>
                    <td className="p-2.5">
                      {item.farmDistrict} {item.distanceKm != null ? `(~${item.distanceKm} km)` : ''}
                    </td>
                    <td className="p-2.5">{item.grade}</td>
                    <td className="p-2.5">{item.availableQuantity} {item.unit}</td>
                    <td className="p-2.5 font-bold text-primary-800">₹{item.price}/{item.unit}</td>
                    <td className="p-2.5">
                      <Button size="sm" onClick={() => { setCompareName(null); navigate(`/marketplace/${item.id}`) }}>
                        {t('View', 'देखें')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </PreviewPage>
  )
}
