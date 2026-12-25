import { useEffect } from 'react'

// Keeps the screen from going dark while a wall display is open.
export function useWakeLock(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return
    let lock = null; let over = false
    const hold = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return
      try { const l = await navigator.wakeLock.request('screen'); if (over) l.release(); else lock = l } catch { /* low battery: the browser refuses */ }
    }
    hold()
    document.addEventListener('visibilitychange', hold)
    document.addEventListener('pointerdown', hold)
    return () => { over = true; document.removeEventListener('visibilitychange', hold); document.removeEventListener('pointerdown', hold); lock?.release().catch(() => {}) }
  }, [active])
}
