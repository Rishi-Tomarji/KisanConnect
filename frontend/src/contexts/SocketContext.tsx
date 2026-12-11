import React, { createContext, useContext, useState, useCallback } from 'react'
import type { Message, Notification, DeliveryUpdate, NegotiationUpdate } from '../types/socket'

interface SocketContextType {
  connected: boolean
  joinConversation: (conversationId: string) => void
  leaveConversation: (conversationId: string) => void
  sendMessage: (data: { conversationId: string; content: string; type?: string }) => void
  onNewMessage: (callback: (message: Message) => void) => () => void
  onNewNotification: (callback: (notification: Notification) => void) => () => void
  onDeliveryUpdate: (callback: (update: DeliveryUpdate) => void) => () => void
  onNegotiationUpdate: (callback: (update: NegotiationUpdate) => void) => () => void
}

const SocketContext = createContext<SocketContextType | undefined>(undefined)

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const [connected] = useState(true)

  const joinConversation = useCallback((_conversationId: string) => {}, [])
  const leaveConversation = useCallback((_conversationId: string) => {}, [])
  const sendMessage = useCallback((_data: { conversationId: string; content: string; type?: string }) => {}, [])
  const noopUnsub = useCallback(() => () => {}, [])

  return (
    <SocketContext.Provider
      value={{
        connected,
        joinConversation,
        leaveConversation,
        sendMessage,
        onNewMessage: noopUnsub,
        onNewNotification: noopUnsub,
        onDeliveryUpdate: noopUnsub,
        onNegotiationUpdate: noopUnsub,
      }}
    >
      {children}
    </SocketContext.Provider>
  )
}

export function useSocket() {
  const context = useContext(SocketContext)
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider')
  }
  return context
}
