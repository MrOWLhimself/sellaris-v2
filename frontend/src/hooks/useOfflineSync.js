import { useEffect, useState, useCallback } from 'react'
import { startSyncEngine } from '@/lib/offlineSync'
import { sellingPlaces } from '@/lib/business'
import { pendingCount as getPendingCount, getAllQueuedSales } from '@/lib/offlineQueue'

// Staff who sell nowhere see counts but don't sync.
export function useOfflineSync(staff) {
  const places = JSON.stringify(sellingPlaces(staff))
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [pending, setPending] = useState(0)
  const [failedCount, setFailedCount] = useState(0)

  const refreshCounts = useCallback(async () => {
    const [count, all] = await Promise.all([getPendingCount(), getAllQueuedSales()])
    setPending(count)
    setFailedCount(all.filter((s) => s.status === 'failed').length)
  }, [])

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    refreshCounts()
    const list = JSON.parse(places)
    const stopSync = list.length ? startSyncEngine(list, () => refreshCounts()) : () => {}
    const refreshInterval = setInterval(refreshCounts, 5000)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      stopSync()
      clearInterval(refreshInterval)
    }
  }, [refreshCounts, places])

  return { isOnline, pending, failedCount, refreshCounts }
}
