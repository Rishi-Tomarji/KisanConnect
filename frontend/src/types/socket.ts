export interface Message {
  id: string
  conversationId: string
  senderId: string
  senderName: string
  senderAvatar?: string
  content: string
  type: 'text' | 'image' | 'system' | 'offer'
  metadata?: Record<string, unknown>
  readBy: string[]
  createdAt: string
  updatedAt: string
}

export interface Conversation {
  id: string
  participants: ConversationParticipant[]
  productId?: string
  productName?: string
  productImage?: string
  lastMessage?: Message
  unreadCount: number
  createdAt: string
  updatedAt: string
}

export interface ConversationParticipant {
  userId: string
  name: string
  avatar?: string
  role: 'farmer' | 'consumer' | 'transport'
  isOnline: boolean
  lastSeen?: string
}

export interface PriceOffer {
  id: string
  conversationId: string
  productId: string
  productName: string
  productImage?: string
  fromUserId: string
  fromUserName: string
  toUserId: string
  amount: number
  unit: string
  originalPrice?: number
  status: 'pending' | 'accepted' | 'rejected' | 'countered' | 'expired'
  message?: string
  counterOfferId?: string
  createdAt: string
  updatedAt: string
  respondedAt?: string
}

export interface NegotiationUpdate {
  type: 'offer_created' | 'offer_accepted' | 'offer_rejected' | 'offer_countered' | 'offer_expired'
  offer: PriceOffer
  conversationId: string
}

export interface Notification {
  id: string
  userId: string
  type: 'order' | 'message' | 'offer' | 'delivery' | 'payment' | 'review' | 'system'
  title: string
  message: string
  data?: Record<string, unknown>
  read: boolean
  createdAt: string
}

export interface DeliveryUpdate {
  id: string
  deliveryId: string
  status: 'requested' | 'searching' | 'provider_assigned' | 'pickup_pending' | 'picked_up' | 'in_transit' | 'delivered' | 'cancelled'
  providerId?: string
  providerName?: string
  vehicleType?: string
  vehicleNumber?: string
  location?: { lat: number; lng: number }
  note?: string
  estimatedArrival?: string
  createdAt: string
}

export interface Delivery {
  id: string
  orderId?: string
  requesterId: string
  requesterName: string
  requesterPhone: string
  providerId?: string
  providerName?: string
  providerPhone?: string
  vehicleId?: string
  vehicleType: string
  vehicleNumber?: string
  pickupLocation: string
  destination: string
  loadWeight: number
  loadDescription: string
  status: 'requested' | 'searching' | 'provider_assigned' | 'pickup_pending' | 'picked_up' | 'in_transit' | 'delivered' | 'cancelled'
  distance?: number
  estimatedFare?: number
  finalFare?: number
  pickupTime?: string
  deliveryTime?: string
  createdAt: string
  updatedAt: string
}