import React, { createContext, useContext, useState, useCallback, useEffect } from 'react'
import { socket } from '@/services/socket'
import { useAuth } from '@/contexts/AuthContext'

interface SocketContextType {
  connected: boolean
  joinConversation: (conversationId: string) => void
  leaveConversation: () => void
  sendTyping: (isTyping: boolean) => void
  sendReadReceipt: (messageId: string) => void
  onEvent: (event: string, callback: (payload: Record<string, unknown>) => void) => () => void
}

const SocketContext = createContext<SocketContextType | undefined>(undefined)

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { tokens } = useAuth()
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    const unsub = socket.on('status', (data) => {
      setConnected(Boolean(data.connected))
    })
    return () => {
      unsub()
      socket.disconnect()
    }
  }, [])

  const joinConversation = useCallback(
    (conversationId: string) => {
      if (tokens?.accessToken) {
        socket.connectRoom(conversationId, tokens.accessToken)
      }
    },
    [tokens?.accessToken]
  )

  const leaveConversation = useCallback(() => {
    socket.disconnect()
    setConnected(false)
  }, [])

  const sendTyping = useCallback((isTyping: boolean) => {
    socket.sendEvent({ type: isTyping ? 'typing_start' : 'typing_stop' })
  }, [])

  const sendReadReceipt = useCallback((messageId: string) => {
    socket.sendEvent({ type: 'mark_read', content: messageId })
  }, [])

  const onEvent = useCallback(
    (event: string, callback: (payload: Record<string, unknown>) => void) => {
      return socket.on(event, callback)
    },
    []
  )

  return (
    <SocketContext.Provider
      value={{
        connected,
        joinConversation,
        leaveConversation,
        sendTyping,
        sendReadReceipt,
        onEvent,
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
