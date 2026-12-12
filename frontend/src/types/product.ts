export interface Category {
  id: string
  name: string
  nameHi?: string
  slug: string
  description?: string
  image?: string
  parentId?: string
  isActive: boolean
  productCount: number
  createdAt: string
}

export interface CatalogueItem {
  id: string
  slug: string
  name: string
  nameHi: string
  categoryId: string
  categoryName: string
  categoryNameHi: string
  defaultUnit: 'kg' | 'quintal' | 'ton' | 'tonne' | 'piece' | 'bunch' | 'bag' | 'box'
  referenceMin: number
  referenceMax: number
  referenceModalPerUnit: number
  referencePerKg: number | null
  referencePerQuintal: number | null
  referenceDisplay: string
  mandiName: string
  district: string
  state: string
  source: string
  isLiveVerified: boolean
  observedDate: string
  lastUpdated: string
  image: string
}

export interface MandiReferencePrice {
  available: boolean
  perKg: number | null
  perQuintal: number | null
  rangeDisplay: string
  mandiName: string
  district: string
  state: string
  source: string
  isLiveVerified: boolean
  isStale: boolean
  lastUpdated: string | null
  observedDate: string | null
}

export interface SuggestedSellingPrice {
  available: boolean
  minPerUnit: number | null
  maxPerUnit: number | null
  unit: string
  note: string
}

export interface FarmerSellingPrice {
  amount: number
  unit: string
  pricePerKg: number | null
  pricePerQuintal: number | null
  controlledByFarmer: boolean
}

export interface Product {
  id: string
  catalogueId?: string | null
  farmerId: string
  farmerName: string
  farmerAvatar?: string
  farmerVerified: boolean
  farmerRating: number
  farmerReviewCount: number
  village?: string
  farmLocation: string
  farmState: string
  farmDistrict: string
  farmPincode: string
  categoryId: string
  categoryName: string
  name: string
  nameHi?: string
  grade?: string
  description: string
  images: string[]
  price: number
  minAcceptablePrice?: number | null
  unit: 'kg' | 'quintal' | 'ton' | 'tonne' | 'piece' | 'bunch' | 'bag' | 'box'
  quantity: number
  minOrderQuantity: number
  availableQuantity: number
  reservedQuantity?: number
  soldQuantity?: number
  isScheduledHarvest?: boolean
  expectedHarvestDate?: string | null
  moisturePercent?: number | null
  packaging?: string | null
  harvestDate?: string
  deliveryOption?: 'farmer_delivery' | 'gaadiconnect' | 'both'
  isOrganic: boolean
  organicCertified: boolean
  manualPriceUnverified?: boolean
  status: 'draft' | 'active' | 'inactive' | 'sold_out' | 'expired'
  mandiReferencePrice?: MandiReferencePrice
  suggestedSellingPrice?: SuggestedSellingPrice
  farmerSellingPrice?: FarmerSellingPrice
  distanceKm?: number | null
  views: number
  inquiries: number
  orders: number
  rating: number
  reviewCount: number
  createdAt: string
  updatedAt: string
}

export interface ProductFilters {
  search?: string
  categoryId?: string
  minPrice?: number
  maxPrice?: number
  buyerDistrict?: string
  sortBy?: 'price_asc' | 'price_desc' | 'newest' | 'distance_asc'
  page?: number
  limit?: number
}

export interface PaginatedResponse<T> {
  data: T[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
    hasNext: boolean
    hasPrev: boolean
  }
}

export interface CartItem {
  id: string
  productId: string
  product: Product
  quantity: number
  addedAt: string
}

export interface Cart {
  items: CartItem[]
  subtotal: number
  deliveryFee: number
  total: number
  itemCount: number
}
