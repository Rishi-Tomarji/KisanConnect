import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { flushOfflineQueue, getOfflineQueue } from '@/services/offlineQueue'

export function OfflineBanner() {
  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true))
  const [queuedCount, setQueuedCount] = useState(() => getOfflineQueue().length)

  useEffect(() => {
    const refreshQueue = () => setQueuedCount(getOfflineQueue().length)
    const handleOnline = async () => {
      setOnline(true)
      const res = await flushOfflineQueue()
      if (res.synced > 0) {
        toast.success(`Synced ${res.synced} pending action(s)`)
      }
      refreshQueue()
    }
    const handleOffline = () => setOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    window.addEventListener('kc-offline-queue-updated', refreshQueue)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('kc-offline-queue-updated', refreshQueue)
    }
  }, [])

  if (online && queuedCount === 0) return null

  return (
    <div
      role="status"
      className="bg-amber-100 dark:bg-amber-950/90 border-b border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100 text-xs px-4 py-2 text-center font-medium"
    >
      {!online
        ? '📡 You are offline — cached marketplace data remains viewable. Orders require internet.'
        : `🔄 ${queuedCount} offline item(s) waiting to sync.`}
    </div>
  )
}
