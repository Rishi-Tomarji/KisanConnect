import { io, Socket } from 'socket.io-client'

class SocketService {
  private socket: Socket | null = null

  connect(token: string) {
    if (this.socket?.connected) {
      this.socket.disconnect()
    }

    this.socket = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:8000', {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    })

    this.socket.on('connect', () => {
      console.log('Socket connected')
    })

    this.socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason)
    })

    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error.message)
    })

    return this.socket
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect()
      this.socket = null
    }
  }

  getSocket(): Socket | null {
    return this.socket
  }

  isConnected(): boolean {
    return this.socket?.connected ?? false
  }

  // Event emitters
  joinConversation(conversationId: string) {
    this.socket?.emit('join_conversation', { conversationId })
  }

  leaveConversation(conversationId: string) {
    this.socket?.emit('leave_conversation', { conversationId })
  }

  sendMessage(data: { conversationId: string; content: string; type?: string; metadata?: Record<string, unknown> }) {
    this.socket?.emit('send_message', data)
  }

  sendOffer(data: { conversationId: string; productId: string; amount: number; unit: string; message?: string }) {
    this.socket?.emit('send_offer', data)
  }

  respondToOffer(data: { offerId: string; action: 'accept' | 'reject' | 'counter'; counterAmount?: number; message?: string }) {
    this.socket?.emit('respond_offer', data)
  }

  requestDelivery(data: { pickupLocation: string; destination: string; vehicleType: string; loadWeight: number; loadDescription: string }) {
    this.socket?.emit('request_delivery', data)
  }

  updateDeliveryStatus(data: { deliveryId: string; status: string; location?: { lat: number; lng: number }; note?: string }) {
    this.socket?.emit('update_delivery_status', data)
  }

  startTyping(conversationId: string) {
    this.socket?.emit('typing_start', { conversationId })
  }

  stopTyping(conversationId: string) {
    this.socket?.emit('typing_stop', { conversationId })
  }

  markAsRead(conversationId: string, messageId: string) {
    this.socket?.emit('mark_read', { conversationId, messageId })
  }

  // Event listeners
  on(event: string, callback: (...args: unknown[]) => void) {
    this.socket?.on(event, callback)
  }

  off(event: string, callback?: (...args: unknown[]) => void) {
    this.socket?.off(event, callback)
  }
}

export const socket = new SocketService()