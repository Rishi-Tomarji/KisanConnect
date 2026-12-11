import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui'
import { Icon } from '@/components/icon'
import { StatusBadge } from '@/components/DashboardParts'
import { useAuth } from '@/contexts/AuthContext'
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
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)

  const { data: messages = [] } = useQuery<ChatMessage[]>({
    queryKey: ['messages', conversationId],
    queryFn: async () => {
      const res = await api.get<{ data: ChatMessage[] }>(`/negotiations/conversations/${conversationId}/messages`)
      return res.data.data
    },
    refetchInterval: 4000,
  })

  const { data: offers = [] } = useQuery<OfferItem[]>({
    queryKey: ['offers'],
    queryFn: async () => {
      const res = await api.get<{ data: OfferItem[] }>('/negotiations')
      return res.data.data
    },
  })

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    setSending(true)
    try {
      await api.post(`/negotiations/conversations/${conversationId}/messages`, {
        content: text.trim(),
      })
      setText('')
      await queryClient.invalidateQueries({ queryKey: ['messages', conversationId] })
    } catch {
      toast.error('Could not send message')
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
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Negotiations & Direct Chat</h1>
          <p className="text-sm text-stone-600">Conversation #{conversationId}</p>
        </div>
        <Link to="/marketplace" className="btn-outline py-2 px-4 text-xs">
          Back to Marketplace
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="card flex flex-col h-[540px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {messages.map((m) => {
              const mine = m.senderId === user?.id
              return (
                <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                  <span className="text-[11px] text-stone-500 mb-1">{m.senderName}</span>
                  <div
                    className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                      m.type === 'system' || m.type === 'offer'
                        ? 'bg-amber-50 border border-amber-200 text-amber-900'
                        : mine
                          ? 'bg-primary-700 text-white'
                          : 'bg-stone-100 text-stone-900'
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              )
            })}
          </div>
          <form onSubmit={handleSend} className="border-t border-stone-200 p-3 flex gap-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write a message to negotiate quantity, grade, or pickup..."
              className="input flex-1"
            />
            <Button type="submit" loading={sending}>
              <Icon name="send" className="h-4 w-4" /> Send
            </Button>
          </form>
        </div>

        <div className="space-y-4">
          <h2 className="font-bold text-stone-900">Active Price Offers</h2>
          {offers.map((offer) => (
            <div key={offer.id} className="card p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-stone-900">{offer.productName}</p>
                  <p className="text-xs text-stone-500">From {offer.fromUserName}</p>
                </div>
                <StatusBadge status={offer.status} />
              </div>
              <div className="text-sm text-stone-700">
                <p>
                  Offer: <strong className="text-primary-800">₹{offer.amount}/{offer.unit}</strong>{' '}
                  <span className="text-xs text-stone-500">(Asking ₹{offer.originalPrice})</span>
                </p>
                <p className="text-xs text-stone-500 mt-1">{offer.message}</p>
              </div>
              {offer.status === 'pending' && (
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => handleOfferAction(offer.id, 'accept', offer.amount)}>
                    Accept
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleOfferAction(offer.id, 'counter', offer.amount)}>
                    Counter
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => handleOfferAction(offer.id, 'reject', offer.amount)}>
                    Reject
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
