import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui'
import { Icon } from '@/components/icon'
import { StatusBadge } from '@/components/DashboardParts'
import { useAuth } from '@/contexts/AuthContext'
import { useSocket } from '@/contexts/SocketContext'
import { useLanguage } from '@/contexts/LanguageContext'
import { api } from '@/services/api'

interface ChatMessage {
  id: string
  conversationId: string
  senderId: string
  senderName: string
  content: string
  type: string
  createdAt: string
}

interface ConversationSummary {
  id: string
  productName: string
  unreadCount?: number
  participants: { userId: string; name: string; role: string }[]
  lastMessage?: ChatMessage | null
}

interface OfferItem {
  id: string
  productName: string
  fromUserName: string
  amount: number
  quantity: number
  unit: string
  originalPrice: number
  status: string
  message: string
}

export default function Chat() {
  const { conversationId = 'conv-1' } = useParams<{ conversationId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { t } = useLanguage()
  const { connected, joinConversation, leaveConversation, sendTyping, sendReadReceipt, onEvent } = useSocket()
  const queryClient = useQueryClient()
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [typingPeer, setTypingPeer] = useState<string | null>(null)
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set())

  const { data: conversations = [] } = useQuery<ConversationSummary[]>({
    queryKey: ['conversations'],
    queryFn: async () => {
      const res = await api.get<{ data: ConversationSummary[] }>('/negotiations/conversations')
      return res.data.data
    },
  })

  const { data: messages = [] } = useQuery<ChatMessage[]>({
    queryKey: ['messages', conversationId],
    queryFn: async () => {
      const res = await api.get<{ data: ChatMessage[] }>(`/negotiations/conversations/${conversationId}/messages`)
      return res.data.data
    },
    refetchInterval: connected ? false : 5000,
  })

  const { data: offers = [] } = useQuery<OfferItem[]>({
    queryKey: ['offers'],
    queryFn: async () => {
      const res = await api.get<{ data: OfferItem[] }>('/negotiations')
      return res.data.data
    },
  })

  useEffect(() => {
    joinConversation(conversationId)
    const unsubNew = onEvent('new_message', () => {
      queryClient.invalidateQueries({ queryKey: ['messages', conversationId] })
      queryClient.invalidateQueries({ queryKey: ['conversations'] })
    })
    const unsubTypingStart = onEvent('typing_start', (evt) => {
      if (evt.senderId && evt.senderId !== user?.id) {
        setTypingPeer(String(evt.senderName || 'Participant'))
      }
    })
    const unsubTypingStop = onEvent('typing_stop', (evt) => {
      if (evt.senderId !== user?.id) {
        setTypingPeer(null)
      }
    })
    const unsubRead = onEvent('mark_read', (evt) => {
      if (evt.content) {
        setReadIds((prev) => new Set(prev).add(String(evt.content)))
      }
    })

    return () => {
      unsubNew()
      unsubTypingStart()
      unsubTypingStop()
      unsubRead()
      leaveConversation()
    }
  }, [conversationId, joinConversation, leaveConversation, onEvent, queryClient, user?.id])

  useEffect(() => {
    const last = messages[messages.length - 1]
    if (last && last.senderId !== user?.id) {
      sendReadReceipt(last.id)
    }
  }, [messages, sendReadReceipt, user?.id])

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    setSending(true)
    sendTyping(false)
    try {
      await api.post(`/negotiations/conversations/${conversationId}/messages`, {
        content: text.trim(),
      })
      setText('')
      await queryClient.invalidateQueries({ queryKey: ['messages', conversationId] })
      await queryClient.invalidateQueries({ queryKey: ['conversations'] })
    } catch {
      toast.error(t('Could not send message', 'संदेश भेजा नहीं जा सका'))
    } finally {
      setSending(false)
    }
  }

  const handleOfferAction = async (offerId: string, action: 'accept' | 'reject' | 'counter', currentAmount: number) => {
    try {
      await api.post(`/negotiations/offers/${offerId}/respond`, {
        action,
        counterAmount: action === 'counter' ? Math.round(currentAmount * 1.03) : undefined,
      })
      toast.success(`Offer ${action}ed`)
      await queryClient.invalidateQueries({ queryKey: ['offers'] })
      await queryClient.invalidateQueries({ queryKey: ['messages', conversationId] })
    } catch {
      toast.error('Failed to update offer')
    }
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-stone-900 dark:text-stone-100">
              {t('Negotiations & Direct Chat', 'मोलभाव और सीधी बातचीत')}
            </h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                connected
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                  : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300'
              }`}
            >
              {connected ? t('Live WS', 'लाइव कनेक्शन') : t('Auto-Sync', 'ऑटो-सिंक')}
            </span>
          </div>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            {t('Conversation', 'बातचीत')} #{conversationId}
          </p>
        </div>
        <Link to="/marketplace" className="btn-outline py-2 px-4 text-xs">
          {t('Back to Marketplace', 'बाज़ार पर लौटें')}
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[0.85fr_1.45fr_1fr]">
        <div className="card p-4 space-y-2 h-fit">
          <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100 mb-2">
            {t('Conversations', 'बातचीत सूची')} ({conversations.length})
          </h2>
          {conversations.length === 0 ? (
            <p className="text-xs text-stone-500">{t('No active conversations yet.', 'अभी कोई बातचीत नहीं है।')}</p>
          ) : (
            conversations.map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => navigate(`/chat/${conv.id}`)}
                className={`w-full text-left rounded-xl p-3 border transition ${
                  conv.id === conversationId
                    ? 'border-primary-600 bg-primary-50 dark:bg-emerald-950/50'
                    : 'border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">{conv.productName}</p>
                  {Boolean(conv.unreadCount) && (
                    <span className="rounded-full bg-primary-600 text-white text-[10px] px-1.5 py-0.5">
                      {conv.unreadCount}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-stone-500 truncate mt-0.5">
                  {conv.lastMessage?.content || conv.participants.map((p) => p.name).join(' · ')}
                </p>
              </button>
            ))
          )}
        </div>

        <div className="card flex flex-col h-[540px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {messages.length === 0 ? (
              <p className="text-sm text-stone-500 text-center py-12">
                {t('Start negotiating price, quality, or pickup schedule.', 'भाव, गुणवत्ता या पिकअप समय पर बातचीत शुरू करें।')}
              </p>
            ) : (
              messages.map((m) => {
                const mine = m.senderId === user?.id
                return (
                  <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <span className="text-[11px] text-stone-500 mb-1">
                      {m.senderName} · {m.createdAt.slice(11, 16)}
                      {mine && readIds.has(m.id) ? ' · ✓✓' : mine ? ' · ✓' : ''}
                    </span>
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                        m.type === 'system' || m.type === 'offer'
                          ? 'bg-amber-50 border border-amber-200 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                          : mine
                            ? 'bg-primary-700 text-white'
                            : 'bg-stone-100 text-stone-900 dark:bg-stone-800 dark:text-stone-100'
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                )
              })
            )}
            {typingPeer && (
              <p className="text-xs italic text-stone-500">{typingPeer} is typing...</p>
            )}
          </div>
          <form onSubmit={handleSend} className="border-t border-stone-200 dark:border-stone-700 p-3 flex gap-2">
            <input
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                sendTyping(e.target.value.trim().length > 0)
              }}
              placeholder={t(
                'Write a message to negotiate quantity, grade, or pickup...',
                'मात्रा, ग्रेड या पिकअप के लिए संदेश लिखें...'
              )}
              className="input flex-1"
            />
            <Button type="submit" loading={sending}>
              <Icon name="send" className="h-4 w-4" /> {t('Send', 'भेजें')}
            </Button>
          </form>
        </div>

        <div className="space-y-4">
          <h2 className="font-bold text-stone-900 dark:text-stone-100">
            {t('Active Price Offers', 'सक्रिय मोलभाव ऑफर')}
          </h2>
          {offers.length === 0 ? (
            <div className="card p-5 text-xs text-stone-500">
              {t('No active offers yet.', 'अभी कोई सक्रिय ऑफर नहीं है।')}
            </div>
          ) : (
            offers.map((offer) => (
              <div key={offer.id} className="card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-stone-900 dark:text-stone-100">{offer.productName}</p>
                    <p className="text-xs text-stone-500">From {offer.fromUserName}</p>
                  </div>
                  <StatusBadge status={offer.status} />
                </div>
                <div className="text-sm text-stone-700 dark:text-stone-300">
                  <p>
                    Offer: <strong className="text-primary-800 dark:text-emerald-300">₹{offer.amount}/{offer.unit}</strong>{' '}
                    <span className="text-xs text-stone-500">(Asking ₹{offer.originalPrice})</span>
                  </p>
                  <p className="text-xs text-stone-500 mt-1">{offer.message}</p>
                </div>
                {offer.status === 'pending' && (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => handleOfferAction(offer.id, 'accept', offer.amount)}>
                      {t('Accept', 'स्वीकार')}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleOfferAction(offer.id, 'counter', offer.amount)}>
                      {t('Counter', 'काउंटर')}
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => handleOfferAction(offer.id, 'reject', offer.amount)}>
                      {t('Reject', 'अस्वीकार')}
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
