type EventHandler = (data: Record<string, unknown>) => void

function buildWebSocketBaseUrl(): string {
  const envWs = import.meta.env.VITE_SOCKET_URL
  if (envWs) return envWs.replace(/^http/, 'ws').replace(/\/$/, '')
  const apiUrl = import.meta.env.VITE_API_URL
  if (apiUrl && /^https?:\/\//.test(apiUrl)) {
    const parsed = new URL(apiUrl)
    const proto = parsed.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${proto}//${parsed.host}`
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${window.location.host}`
}

class NativeSocketService {
  private ws: WebSocket | null = null
  private activeConversationId: string | null = null
  private token: string | null = null
  private reconnectTimer: number | null = null
  private attempts = 0
  private manualClose = false
  private listeners: Map<string, Set<EventHandler>> = new Map()

  connectRoom(conversationId: string, token: string): void {
    if (!token || token.startsWith('demo-access-')) {
      this.emitLocal('status', { connected: false, mode: 'polling' })
      return
    }
    if (
      this.ws &&
      this.activeConversationId === conversationId &&
      this.token === token &&
      this.ws.readyState <= WebSocket.OPEN
    ) {
      return
    }
    this.disconnect()
    this.manualClose = false
    this.activeConversationId = conversationId
    this.token = token
    this.openSocket()
  }

  private openSocket(): void {
    if (!this.activeConversationId || !this.token) return
    try {
      const base = buildWebSocketBaseUrl()
      const url = `${base}/api/v1/negotiations/ws/${encodeURIComponent(this.activeConversationId)}?token=${encodeURIComponent(this.token)}`
      const ws = new WebSocket(url)
      this.ws = ws

      ws.onopen = () => {
        this.attempts = 0
        this.emitLocal('status', { connected: true, mode: 'websocket' })
      }

      ws.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(String(evt.data)) as Record<string, unknown>
          const evtType = String(parsed.type || 'message')
          this.emitLocal(evtType, parsed)
          this.emitLocal('*', parsed)
        } catch {
          // Ignore malformed frame
        }
      }

      ws.onclose = () => {
        this.emitLocal('status', { connected: false, mode: 'polling' })
        if (!this.manualClose && this.attempts < 5) {
          this.attempts += 1
          const delay = Math.min(10000, 1000 * 2 ** (this.attempts - 1))
          this.reconnectTimer = window.setTimeout(() => this.openSocket(), delay)
        }
      }

      ws.onerror = () => {
        ws.close()
      }
    } catch {
      this.emitLocal('status', { connected: false, mode: 'polling' })
    }
  }

  disconnect(): void {
    this.manualClose = true
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
    this.activeConversationId = null
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN
  }

  sendEvent(event: Record<string, unknown>): boolean {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(event))
      return true
    }
    return false
  }

  on(event: string, handler: EventHandler): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set())
    }
    this.listeners.get(event)!.add(handler)
    return () => {
      this.listeners.get(event)?.delete(handler)
    }
  }

  private emitLocal(event: string, payload: Record<string, unknown>): void {
    this.listeners.get(event)?.forEach((cb) => cb(payload))
  }
}

export const socket = new NativeSocketService()
