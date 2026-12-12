export interface User {
  id: string
  email: string
  name: string
  role: 'farmer' | 'consumer' | 'transport' | 'admin'
  phone?: string
  village?: string
  district?: string
  state?: string
  preferredLanguage?: 'hi' | 'en'
  avatar?: string
  isDemo?: boolean
  isVerifiedReal?: boolean
  isVerified: boolean
  createdAt: string
  farmerProfile?: FarmerProfile
  consumerProfile?: ConsumerProfile
  transportProfile?: TransportProfile
}

export interface FarmerProfile {
  id: string
  userId: string
  farmName: string
  farmLocation: string
  farmDescription?: string
  address?: string
  state?: string
  district?: string
  pincode?: string
  latitude?: number
  longitude?: number
  verificationStatus: 'pending' | 'verified' | 'rejected'
  verificationDocuments?: string[]
  totalProducts: number
  totalSales: number
  rating: number
  reviewCount: number
}

export interface ConsumerProfile {
  id: string
  userId: string
  deliveryAddresses: DeliveryAddress[]
  defaultAddressId?: string
  totalOrders: number
  totalSpent: number
  rating: number
  reviewCount: number
}

export interface DeliveryAddress {
  id: string
  label: string
  name: string
  phone: string
  address: string
  city: string
  state: string
  pincode: string
  latitude?: number
  longitude?: number
  isDefault: boolean
}

export interface TransportProfile {
  id: string
  userId: string
  companyName?: string
  licenseNumber: string
  serviceAreas: string[]
  isAvailable: boolean
  rating: number
  reviewCount: number
  totalDeliveries: number
  earnings: number
}

export interface AuthTokens {
  accessToken: string
  refreshToken: string
  expiresIn: number
  tokenType: 'Bearer'
}

export interface LoginCredentials {
  email: string
  password: string
}

export interface RegisterData {
  name: string
  email: string
  password: string
  role: 'farmer' | 'consumer' | 'transport'
  phone?: string
}