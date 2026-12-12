import { api } from './api'

const QUEUE_KEY = 'kisanconnect_safe_offline_queue_v1'

export interface QueuedMutation {
  id: string
  method: 'POST' | 'PATCH' | 'DELETE'
  url: string
  data?: unknown
  label: string
  createdAt: string
}

export function getOfflineQueue(): QueuedMutation[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveQueue(items: QueuedMutation[]): void {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(items))
  window.dispatchEvent(new Event('kc-offline-queue-updated'))
}

/** Queue ONLY safe, idempotent mutations (never duplicate payment/order creation). */
export function enqueueSafeMutation(item: Omit<QueuedMutation, 'id' | 'createdAt'>): QueuedMutation {
  const entry: QueuedMutation = {
    ...item,
    id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  }
  const current = getOfflineQueue()
  current.push(entry)
  saveQueue(current)
  return entry
}

export async function flushOfflineQueue(): Promise<{ synced: number; failed: number }> {
  if (!navigator.onLine) return { synced: 0, failed: 0 }
  const items = getOfflineQueue()
  if (!items.length) return { synced: 0, failed: 0 }

  const remaining: QueuedMutation[] = []
  let synced = 0
  for (const item of items) {
    try {
      if (item.method === 'POST') await api.post(item.url, item.data)
      else if (item.method === 'PATCH') await api.patch(item.url, item.data)
      else if (item.method === 'DELETE') await api.delete(item.url)
      synced += 1
    } catch {
      remaining.push(item)
    }
  }
  saveQueue(remaining)
  return { synced, failed: remaining.length }
}
